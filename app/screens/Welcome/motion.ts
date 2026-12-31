import { type RefObject, useEffect } from "react";
import { climb } from "./climb";

/** Scroll and cursor effects for the landing page. The page is complete and readable without them. */
export function useLandingMotion(
  root: RefObject<HTMLDivElement | null>,
  onStep: (step: number) => void,
) {
  useEffect(() => {
    const page = root.current;
    if (!page) {
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const controller = new AbortController(),
      options = { signal: controller.signal, passive: true };

    const story = page.querySelector<HTMLElement>("[data-scene=story]")!,
      shots = page.querySelector<HTMLElement>(".landing-stage")!;

    const links = [...page.querySelectorAll<HTMLAnchorElement>(".landing-header nav a")],
      nav = page.querySelector<HTMLElement>(".landing-header nav")!;

    let request = 0,
      step = -1;

    const update = () => {
      request = 0;

      const rect = story.getBoundingClientRect(),
        progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - innerHeight)));

      const next = progress < 0.1 ? 0 : progress < 0.66 ? 1 : 2,
        from = [0, 0.1, 0.66][next],
        to = [0.1, 0.66, 1][next];

      page.style.setProperty("--step-progress", String((progress - from) / (to - from)));
      if (next !== step) {
        onStep((step = next));
      }
      const top = shots.getBoundingClientRect().top;
      page.style.setProperty(
        "--rise",
        String(
          still ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.96 - top) / (innerHeight * 0.72))),
        ),
      );

      // The coin in the menu rolls to the section being read.
      const places = links.map(link => {
        const target = page.querySelector(link.hash)!;
        return target.getBoundingClientRect().top - innerHeight * 0.45;
      });

      const current = places.findLastIndex(place => place <= 0),
        link = links[Math.max(0, current)];

      links.forEach((item, i) => item.toggleAttribute("data-current", i === current));
      if (nav.offsetWidth) {
        const between =
          current >= 0 && current < links.length - 1
            ? Math.min(1, -places[current] / (places[current + 1] - places[current]))
            : 0;

        const x = (item: HTMLElement) => item.offsetLeft + item.offsetWidth / 2,
          spot =
            current < 0
              ? x(links[0]) - links[0].offsetWidth / 2
              : x(link) + (between ? (x(links[current + 1]) - x(link)) * between : 0);

        nav.style.setProperty("--coin-x", spot + "px");
        nav.style.setProperty("--coin-turn", spot * 7 + "deg");
      }
    };

    const queue = () => {
      request ||= requestAnimationFrame(update);
    };

    addEventListener("scroll", queue, options);
    addEventListener("resize", queue, options);
    update();
    // Rest where the story does: the logo in place, every coin stacked, the finished overview. The pour gets the longest way.
    if (!still) {
      climb(
        story,
        [
          { at: 0, ms: 1150 },
          { at: 0.645, ms: 1900 },
          { at: 1, ms: 1250 },
        ],
        controller.signal,
      );
    }

    if (!still && matchMedia("(hover: hover)").matches) {
      let active: HTMLElement | null = null;

      const release = () => {
        active?.style.setProperty("--rx", "0deg");
        active?.style.setProperty("--ry", "0deg");
        active = null;
      };

      page.addEventListener(
        "pointermove",
        event => {
          const target = (event.target as Element).closest<HTMLElement>("[data-tilt]");
          if (target !== active) {
            release();
          }
          if (target) {
            active = target;

            const box = target.getBoundingClientRect(),
              x = (event.clientX - box.left) / box.width,
              y = (event.clientY - box.top) / box.height,
              amount = Number(target.dataset.tilt);

            target.style.setProperty("--rx", (0.5 - y) * amount + "deg");
            target.style.setProperty("--ry", (x - 0.5) * amount + "deg");
            target.style.setProperty("--mx", x * 100 + "%");
            target.style.setProperty("--my", y * 100 + "%");
          }
          // Currency chips swell around the cursor.
          for (const chip of page.querySelectorAll<HTMLElement>(".currency-cloud li")) {
            const box = chip.getBoundingClientRect(),
              distance = Math.hypot(
                event.clientX - box.left - box.width / 2,
                event.clientY - box.top - box.height / 2,
              );

            const near = target?.contains(chip) ? Math.max(0, 1 - distance / 95) : 0;
            chip.style.setProperty("--near", near.toFixed(3));
          }
        },
        options,
      );
      page.addEventListener("pointerleave", release, options);
    }
    return () => {
      controller.abort();
      cancelAnimationFrame(request);
    };
  }, [root, onStep]);
}
