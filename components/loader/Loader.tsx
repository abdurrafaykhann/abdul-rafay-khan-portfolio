"use client";

import { useEffect, useRef, useState } from "react";
import { bootStore } from "@/lib/hero/boot-store";
import { canRun3D, detectDevice } from "@/lib/hero/intro";
import { readMotionEnabled } from "@/lib/motion/prefs";
import { site } from "@/lib/site";
import "./loader.css";

/** nobody is ever kept waiting longer than this */
const MAX_WAIT_MS = 20_000;
const SKIP_AFTER_MS = 8_000;

/**
 * The loading screen: a counter that stays until the page has loaded, the fonts
 * are in, the hero (the live 3D room, or its still picture) is ready and the
 * browser is drawing smoothly again. Then it fades away.
 */
export function Loader() {
  const [gone, setGone] = useState(() => bootStore.isDone());
  const [percent, setPercent] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const skip = useRef(false);

  useEffect(() => {
    if (gone) return;
    bootStore.cover();
    const started = performance.now();
    const will3D = readMotionEnabled() && canRun3D(detectDevice());
    let fonts = !document.fonts;
    document.fonts?.ready.then(() => {
      fonts = true;
    });

    let shown = 0;
    let smooth = 0; // frames in a row that were quick
    let readySince = 0;
    let last = started;
    let raf = 0;
    let timer = 0;

    const leave = () => {
      cancelAnimationFrame(raf);
      setPercent(100);
      setLeaving(true);
      bootStore.finish();
      timer = window.setTimeout(() => {
        document.documentElement.classList.remove("boot-js");
        setGone(true);
      }, 600);
    };

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const poster =
        document.querySelector<HTMLImageElement>("[data-hero-poster]");
      const posterReady = !poster || poster.complete;
      const loaded = document.readyState === "complete";
      const hero = bootStore.get();
      const heroReady = will3D ? hero.ready : posterReady;
      const ready = loaded && fonts && heroReady;

      if (ready && !readySince) readySince = now;
      smooth = ready && dt < 50 ? smooth + 1 : 0;
      // smooth again (or as smooth as this device gets)
      const settled = ready && (smooth >= 20 || now - readySince > 2500);

      const real =
        (loaded ? 20 : 5) +
        (fonts ? 10 : 0) +
        (will3D ? hero.hero * 60 : posterReady ? 60 : 20);
      // the number keeps creeping so it never looks frozen
      const goal = settled
        ? 100
        : Math.max(Math.min(real, 95), Math.min(shown + dt * 0.002, 95));
      shown += (goal - shown) * Math.min(1, dt / (settled ? 90 : 220));
      setPercent(Math.floor(shown));

      const waited = now - started;
      if (waited > SKIP_AFTER_MS) setCanSkip(true);
      if (shown >= 99 || skip.current || waited > MAX_WAIT_MS) leave();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [gone]);

  if (gone) return null;
  return (
    <div className="boot" data-boot data-leaving={leaving}>
      <p className="boot-name">{site.name}</p>
      <p className="boot-label">Portfolio loading</p>
      <p className="boot-number" aria-hidden>
        {percent}%
      </p>
      <div
        className="boot-bar"
        role="progressbar"
        aria-label="Loading the portfolio"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
      {canSkip && !leaving && (
        <button
          type="button"
          className="boot-skip"
          onClick={() => {
            skip.current = true;
          }}
        >
          Skip
        </button>
      )}
    </div>
  );
}
