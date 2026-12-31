"use client";

import { type CSSProperties, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { shot } from "./Lit";

/** Drag, tap or use the arrow keys to compare both appearances. */
export function CompareAppearance() {
  const [split, setSplit] = useState(52);
  return (
    <div className="compare" style={{ "--split": split + "%" } as CSSProperties}>
      <img
        src="/landing/entries-dark-900.webp"
        srcSet={shot("entries", "dark")}
        sizes="(max-width: 900px) 92vw, 740px"
        width={1680}
        height={1050}
        loading="lazy"
        alt="The Entries screen in dark appearance"
      />
      <img
        className="compare-top"
        src="/landing/entries-light-900.webp"
        srcSet={shot("entries", "light")}
        sizes="(max-width: 900px) 92vw, 740px"
        width={1680}
        height={1050}
        loading="lazy"
        alt="The Entries screen in light appearance"
      />
      <input
        type="range"
        min={0}
        max={100}
        value={split}
        onChange={event => setSplit(Number(event.target.value))}
        aria-label="Compare light and dark appearance"
        aria-valuetext={`${split}% light`}
      />
      <span className="compare-handle" aria-hidden="true">
        <MoveHorizontal size={18} />
      </span>
    </div>
  );
}
