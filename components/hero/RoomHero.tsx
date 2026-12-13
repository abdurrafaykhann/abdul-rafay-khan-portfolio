"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { RoomRig } from "@/components/three/room/RoomScene";
import { bootStore } from "@/lib/hero/boot-store";
import { cinematicStore } from "@/lib/hero/cinematic-store";
import { tierForWidth } from "@/lib/hero/config";
import { canRun3D, detectDevice, isTouchOnly } from "@/lib/hero/intro";
import { useMotionEnabled } from "@/lib/motion/use-motion";
import { useHeroScroll } from "./useHeroScroll";

// three.js and the room are downloaded only after the page has loaded and is idle
const RoomScene = dynamic(
  () => import("@/components/three/room/RoomScene").then((m) => m.RoomScene),
  { ssr: false },
);

/**
 * The hero picture. A still of the room's opening shot paints first (it is the
 * page's main content, no JavaScript needed). After the page is idle the live
 * 3D room loads on top of it and fades in; scrolling then zooms the camera
 * from the whole room to the desk. Plain mode, reduced motion, phones that
 * have motion off, weak devices and failed loads simply keep the still.
 */
export function RoomHero({ tagline }: { tagline: string }) {
  const motion = useMotionEnabled();
  const rig = useRef<RoomRig>({ p: 0 });
  const [run, setRun] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [touch, setTouch] = useState(false);
  const [ready, setReady] = useState(false);
  // once the live room has faded in, the still is removed: a full-size image
  // under the canvas only costs the browser extra compositing while scrolling
  const [stillGone, setStillGone] = useState(false);

  useEffect(() => {
    if (!motion) return;
    let cancelled = false;
    let idleId: number | undefined;
    const start = () => {
      if (cancelled || !canRun3D(detectDevice())) return;
      // pin the hero for the zoom even if the page was already scrolled when
      // it loaded (browser scroll anchoring keeps the content below steady)
      cinematicStore.set(tierForWidth(window.innerWidth));
      setPinned(true);
      setTouch(isTouchOnly());
      setRun(true);
    };
    const whenIdle = () => {
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(start, { timeout: 2000 });
      } else {
        idleId = globalThis.setTimeout(start, 300) as unknown as number;
      }
    };
    // under the loading screen the room starts at once; otherwise it waits
    // until the page has loaded and is idle
    const behindLoader = bootStore.covering();
    const timer = window.setTimeout(
      () => {
        if (behindLoader) start();
        else if (document.readyState === "complete") whenIdle();
        else window.addEventListener("load", whenIdle, { once: true });
      },
      behindLoader ? 0 : 600,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("load", whenIdle);
      if (idleId !== undefined) {
        if ("cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
        window.clearTimeout(idleId);
      }
      cinematicStore.set(null);
      setRun(false);
      setPinned(false);
      setReady(false);
    };
  }, [motion]);

  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setStillGone(true), 700);
    return () => {
      window.clearTimeout(id);
      setStillGone(false); // the live room went away again: bring the still back
    };
  }, [ready]);

  useHeroScroll(pinned && ready, rig);

  return (
    <div
      className="absolute inset-0 z-0"
      data-hero-room={ready ? "live" : "still"}
    >
      {!stillGone && (
        <picture>
          <source
            media="(max-width: 767px)"
            srcSet="/room/poster-mobile.webp"
          />
          {/* Plain <img>: the largest element on first paint (LCP). */}
          <img
            data-hero-poster
            src="/room/poster-desktop.webp"
            alt=""
            aria-hidden
            fetchPriority="high"
            decoding="async"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 select-none"
            style={{ opacity: ready ? 0 : 1 }}
          />
        </picture>
      )}
      {run && (
        <div
          aria-hidden
          className="absolute inset-0 transition-opacity duration-500"
          style={{ opacity: ready ? 1 : 0 }}
        >
          <RoomScene
            rig={rig}
            tagline={tagline}
            drift={!touch}
            onProgress={(p) => bootStore.progress(p)}
            onReady={() => {
              bootStore.heroReady();
              setReady(true);
            }}
            onError={() => {
              bootStore.heroReady();
              cinematicStore.set(null);
              setRun(false);
              setPinned(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
