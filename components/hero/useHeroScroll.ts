"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "@/lib/gsap-scroll";

/**
 * The master scroll timeline for the cinematic hero. One scrubbed GSAP
 * timeline across the pinned track:
 *   - rig.p 0 → 1 drives the room's camera (whole room → the desk)
 *   - the scroll hint fades out as the sequence starts
 * Scrubbing makes it reverse naturally; everything is reverted on cleanup.
 */
export function useHeroScroll(enabled: boolean, rig: RefObject<{ p: number }>) {
  useEffect(() => {
    if (!enabled) return;
    const track = document.querySelector<HTMLElement>("[data-hero-track]");
    if (!track) return;
    const state = rig.current;

    const ctx = gsap.context(() => {
      gsap.set("[data-hero-scrollhint]", { opacity: 0.7 });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          // the camera glides on its own (see RoomScene), so no extra scrub lag
          scrub: true,
        },
      });
      tl.fromTo(state, { p: 0 }, { p: 1, duration: 1 }, 0).to(
        "[data-hero-scrollhint]",
        { opacity: 0, duration: 0.06 },
        0.01,
      );
    }, track);

    return () => {
      ctx.revert();
      state.p = 0;
    };
  }, [enabled, rig]);
}
