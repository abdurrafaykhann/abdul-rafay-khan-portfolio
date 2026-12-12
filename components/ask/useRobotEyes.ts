"use client";

import { useEffect, type RefObject } from "react";

/**
 * The robot's eyes follow the pointer, and that is all the moving it does
 * (it sits in its corner). At most ten updates a second.
 */
export function useRobotEyes(
  ref: RefObject<HTMLButtonElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let last = 0;
    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - last < 100) return;
      last = now;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.5);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 280);
      el.style.setProperty(
        "--robot-eye-x",
        `${((dx / d) * 3.2 * k).toFixed(2)}px`,
      );
      el.style.setProperty(
        "--robot-eye-y",
        `${((dy / d) * 2.2 * k).toFixed(2)}px`,
      );
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      el.style.removeProperty("--robot-eye-x");
      el.style.removeProperty("--robot-eye-y");
    };
  }, [enabled, ref]);
}
