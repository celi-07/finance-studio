"use client";

import type { CSSProperties } from "react";

export const shot = (name: string, scheme: "light" | "dark") =>
  `/landing/${name}-${scheme}-900.webp 900w, /landing/${name}-${scheme}-1680.webp 1680w`;

/** Each word brightens in turn as its heading scrolls into view. */
export function Lit({ children }: { children: string }) {
  return children.split(" ").map((word, index) => (
    <span className="lit" style={{ "--word": index } as CSSProperties} key={index}>
      {word}{" "}
    </span>
  ));
}
