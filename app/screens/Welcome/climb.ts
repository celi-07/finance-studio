/** Walks a pinned section one stop at a time, the way SnipMoor's site does: each wheel push or key press,
    however fast, glides to the next stop and settles slowly, and the rest of its speed is absorbed.
    Past the last stop the page starts heavy and frees up. Touch and dragging the scroll bar stay native. */
type Stop = { at: number; ms: number };

const READY = 0.72;

// The next push counts from here, while the last bit is still settling.
const HEAVY = 0.3;

// Leaving: the share of a push that counts at first.
const FADE_MS = 1200;

// Leaving: how long the resistance takes to fade.
const PAUSE_MS = 180;

// A pause this long means the next event is a new push.
const KEEP_MS = 900;

// Someone who keeps turning the wheel moves on after this long.

export function climb(section: HTMLElement, stops: Stop[], signal: AbortSignal) {
  let frame = 0,
    gliding = false,
    target = 0,
    startedAt = 0,
    readyAt = 0;

  let last = 0,
    direction = 0,
    pending = 0,
    recent = 0,
    peak = 0,
    seen = scrollY,
    near = false,
    listening: AbortController | null = null;

  let leaving: {
    dir: number;
    edge: number;
    y: number;
    to: number;
    since: number;
    now: number;
  } | null = null;

  const places = () => {
    const top = section.getBoundingClientRect().top + scrollY,
      travel = section.offsetHeight - innerHeight;

    return travel > innerHeight * 0.5 ? stops.map(stop => top + travel * stop.at) : null;
  };

  const go = (y: number) => {
    seen = y;
    scrollTo({ top: y, behavior: "instant" });
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    gliding = false;
    leaving = null;
  };

  const glide = (to: number, ms: number) => {
    stop();
    gliding = true;
    target = to;
    startedAt = performance.now();
    readyAt = startedAt + ms * READY;
    const from = scrollY;

    const move = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startedAt) / ms));
      // A soft start and a long, fading end.
      const y = from + (to - from) * (1 - (1 - t ** 1.35) ** 4);
      // The browser may still be finishing a scroll of its own; never go back.
      go(to > from ? Math.min(to, Math.max(y, scrollY)) : Math.max(to, Math.min(y, scrollY)));
      if (t < 1) {
        frame = requestAnimationFrame(move);
      } else {
        gliding = false;
      }
    };

    frame = requestAnimationFrame(move);
  };

  const arrive = (to: number) => glide(to, Math.min(1150, 600 + Math.abs(to - scrollY)));

  /** From 0, just let go, to 1, scrolling as usual. */
  const freedom = (state: NonNullable<typeof leaving>) => {
    const x = Math.min(
      1,
      Math.max(
        Math.abs(state.y - state.edge) / (innerHeight * 0.75),
        (performance.now() - state.since) / FADE_MS,
      ),
    );

    return x * x * (3 - 2 * x);
  };

  const pull = (state: NonNullable<typeof leaving>, push: number) => {
    state.to = Math.min(
      document.documentElement.scrollHeight - innerHeight,
      Math.max(0, state.to + push * (HEAVY + (1 - HEAVY) * freedom(state))),
    );
  };

  const leave = (edge: number, dir: number, push: number) => {
    stop();

    const now = performance.now(),
      state = (leaving = { dir, edge, y: scrollY, to: scrollY, since: now, now });

    pull(state, push);

    const move = (now: number) => {
      if (leaving !== state) {
        return;
      }
      state.y +=
        (state.to - state.y) *
        (1 - Math.exp(-Math.max(0, now - state.now) / (60 + 130 * (1 - freedom(state)))));
      state.now = now;
      go(state.y);
      if (Math.abs(state.to - state.y) > 0.5 || now - last < PAUSE_MS) {
        frame = requestAnimationFrame(move);
      } else {
        leaving = null;
        listen();
      }
    };

    frame = requestAnimationFrame(move);
  };

  /** The stop to go to, or -1 when the next one is outside. */
  const next = (all: number[], dir: number) => {
    // While the last bit settles, count from the stop being settled on.
    const at = gliding ? target : scrollY,
      slack = innerHeight * 0.03;

    return dir > 0 ? all.findIndex(y => y > at + slack) : all.findLastIndex(y => y < at - slack);
  };

  const walk = (all: number[], index: number) =>
    glide(
      all[index],
      Math.max(stops[index].ms, all[index] < scrollY ? (stops[index + 1]?.ms ?? 0) : 0),
    );

  const within = (all: number[]) => scrollY >= all[0] - 2 && scrollY <= all[all.length - 1] + 2;

  /** Something under the cursor, such as the example chat, still has its own way to scroll. */
  const scrollsItself = (from: EventTarget | null, dir: number) => {
    for (
      let item = from instanceof Element ? from : null;
      item && item !== document.body;
      item = item.parentElement
    ) {
      if (
        item.scrollHeight > item.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(item).overflowY) &&
        (dir > 0 ? item.scrollTop + item.clientHeight < item.scrollHeight - 1 : item.scrollTop > 0)
      ) {
        return true;
      }
    }
    return false;
  };

  const onWheel = (event: WheelEvent) => {
    const { deltaX, deltaY, deltaMode } = event;
    if (event.ctrlKey || !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) {
      return;
    }
    const all = places();
    if (!all) {
      return;
    }

    const push = deltaY * [1, 32, innerHeight][deltaMode],
      dir = Math.sign(push),
      force = Math.abs(push),
      now = performance.now();

    if (!gliding && !leaving && scrollsItself(event.target, dir)) {
      pending = scrollY;
      return;
    }
    const turned = dir !== direction;
    // Leftover speed only fades; a jump in force is a new push.
    const fresh = turned || now - last > PAUSE_MS || (force > 24 && force > recent * 1.8);
    // Where the page is heading: it may still be moving from the last push.
    pending = (turned || now - last > 500 ? scrollY : pending) + push;
    peak = fresh ? force : Math.max(peak, force);
    recent = fresh ? force : recent * 0.6 + force * 0.4;
    last = now;
    direction = dir;
    const kept = force >= peak * 0.8 && now - startedAt > KEEP_MS;
    if (leaving) {
      if (dir === leaving.dir) {
        event.preventDefault();
        pull(leaving, push);
        return;
      }
      stop();
    }
    if (gliding || within(all)) {
      event.preventDefault();
      if (now < readyAt || !(fresh || kept)) {
        return;
      }
      const to = next(all, dir);
      if (to >= 0) {
        walk(all, to);
      } else {
        leave(dir > 0 ? all[all.length - 1] : all[0], dir, push);
      }
      return;
    }
    // On the way in: rest at the first stop, whatever the speed.
    const edge = dir > 0 ? all[0] : all[all.length - 1];
    if ((edge - scrollY) * dir > 0 && (pending - edge) * dir >= 0) {
      event.preventDefault();
      arrive(edge);
    }
  };

  const onKey = (event: KeyboardEvent) => {
    const dir = (
      {
        ArrowDown: 1,
        PageDown: 1,
        " ": event.shiftKey ? -1 : 1,
        ArrowUp: -1,
        PageUp: -1,
      } as Record<string, number>
    )[event.key];

    const from = event.target instanceof Element ? event.target : null;
    if (
      !dir ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      from?.closest("input, textarea, select, video") ||
      (event.key === " " && from?.closest("button, a, summary"))
    ) {
      return;
    }
    const all = places();
    if (!all) {
      return;
    }
    if (!gliding && !leaving && scrollsItself(from, dir)) {
      return;
    }
    last = performance.now();
    direction = dir;
    if (leaving) {
      stop();
    }
    if (!gliding && !within(all)) {
      const edge = dir > 0 ? all[0] : all[all.length - 1],
        push = event.key.startsWith("Arrow") ? 40 : innerHeight * 0.9;

      if ((edge - scrollY) * dir > 0 && (scrollY + dir * push - edge) * dir >= 0) {
        event.preventDefault();
        arrive(edge);
      }
      return;
    }
    const to = next(all, dir);
    if (last >= readyAt && to < 0) {
      stop();
      return;
    }
    event.preventDefault();
    if (last >= readyAt) {
      walk(all, to);
    }
  };

  // A smooth scroll already under way may still run past the first stop.
  const onScroll = () => {
    const before = seen;
    seen = scrollY;
    if (gliding || leaving || performance.now() - last > 400) {
      return;
    }
    const all = places();
    if (!all) {
      return;
    }
    const edge = direction > 0 ? all[0] : all[all.length - 1];
    if ((edge - before) * direction > 2 && (scrollY - edge) * direction > 0) {
      arrive(edge);
    }
  };

  // Listen only nearby, so the rest of the page scrolls without waiting, but never let go mid-scroll.
  const listen = () => {
    if (!(near || leaving)) {
      listening?.abort();
      listening = null;
      return;
    }
    if (listening || signal.aborted) {
      return;
    }
    listening = new AbortController();
    addEventListener("wheel", onWheel, { passive: false, signal: listening.signal });
    addEventListener("keydown", onKey, { signal: listening.signal });
    addEventListener("scroll", onScroll, { passive: true, signal: listening.signal });
  };

  const watch = new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      seen = scrollY;
      listen();
    },
    { rootMargin: "100% 0px" },
  );

  watch.observe(section);
  addEventListener("pointerdown", stop, { signal });
  addEventListener("hashchange", stop, { signal });
  signal.addEventListener("abort", () => {
    stop();
    watch.disconnect();
    listening?.abort();
  });
}
