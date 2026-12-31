"use client";

import { useEffect, useRef, useState } from "react";

/** Shown while records open. Pass `leaving` once the app is ready: it fades away over the app without delaying it. */
export function LoadingScreen({ leaving = false }: { leaving?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  // Nothing to fade when the app opened without loading.
  const [hidden, setHidden] = useState(leaving);
  if (!leaving && hidden) {
    setHidden(false);
  }

  useEffect(() => {
    if (hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let stop: (() => void) | undefined,
      left = false;

    // The still logo is already on screen, so a slow download or missing WebGL costs nothing.
    void Promise.all([import("./loading-scene"), document.fonts.load('700 100px "Finance Studio"')])
      .then(([{ startLoadingScene }]) => {
        if (!left && canvas.current) {
          stop = startLoadingScene(canvas.current, () => setLive(true));
        }
      })
      .catch(() => {});
    return () => {
      left = true;
      stop?.();
      setLive(false);
    };
  }, [hidden]);

  useEffect(() => {
    if (!leaving || hidden) {
      return;
    }

    const timer = setTimeout(
      () => setHidden(true),
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480,
    );

    return () => clearTimeout(timer);
  }, [leaving, hidden]);

  if (hidden) {
    return null;
  }
  return (
    <div
      className="loading-screen"
      data-live={live || undefined}
      data-leaving={leaving || undefined}
      aria-hidden={leaving || undefined}
    >
      <div className="loading-object">
        <img src="/favicon.svg" alt="" width={132} height={132} />
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <p role="status">{leaving ? "" : "Opening your records…"}</p>
    </div>
  );
}
