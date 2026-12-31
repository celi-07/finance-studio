import type { PointerEvent } from "react";

/** Lean a card slightly toward the cursor. */
export const lean = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const card = event.currentTarget,
      box = card.getBoundingClientRect(),
      x = (event.clientX - box.left) / box.width,
      y = (event.clientY - box.top) / box.height;

    card.style.setProperty("--lean-x", (0.5 - y) * 2.4 + "deg");
    card.style.setProperty("--lean-y", (x - 0.5) * 2.4 + "deg");
    card.style.setProperty("--light-x", x * 100 + "%");
    card.style.setProperty("--light-y", y * 100 + "%");
  },

  onPointerLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.setProperty("--lean-x", "0deg");
    event.currentTarget.style.setProperty("--lean-y", "0deg");
  },
};
