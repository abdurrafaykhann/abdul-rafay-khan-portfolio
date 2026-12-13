"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { generateArt, loadArt } from "@/lib/holo-card/art";
import { mountHoloCard, type HoloCardApi } from "@/lib/holo-card/engine";
import "./holo-card.css";

export type HoloFoil = "prism" | "galaxy" | "etched";

export type HoloCardProps = {
  /** the card's name (a project's title) */
  name: string;
  /** printed top right, e.g. "Nº 03" */
  number: string;
  /** the type line under the art */
  type: string;
  /** bold opening words of the text box */
  lead?: string | null;
  /** the text box */
  text?: string | null;
  /** the small print under a rule at the bottom of the text box */
  flavor?: string | null;
  footLeft?: string | null;
  footRight?: string | null;
  /** the frame metal, e.g. the project's category colour */
  accent?: string;
  foil?: HoloFoil;
  /** where the foil sits: on the art, on the frame (reverse) or everywhere */
  coverage?: "art" | "reverse" | "full";
  /** foil strength, 0 – 1.5 */
  intensity?: number;
  /** a picture for the art window; a generated one is used without it */
  art?: string | null;
};

/**
 * vividsites · holo-card: a trading card with a real holographic foil (a WebGL
 * shader under a crisp HTML face), spring tilt, glare and click-to-flip.
 * The class names and the shader are the component's own; see
 * lib/holo-card/engine.ts. Colours are set through the CSS variables.
 */
export function HoloCard({
  name,
  number,
  type,
  lead,
  text,
  flavor,
  footLeft,
  footRight,
  accent,
  foil = "prism",
  coverage = "art",
  intensity = 1,
  art = null,
}: HoloCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const api = useRef<HoloCardApi | null>(null);

  // a card gets its graphics context only when it is about to be seen: a dozen
  // of them starting together stalls the page as it opens
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      queueMicrotask(() => setNear(true));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        // a busy page delivers several reports at once: the first one ("not
        // yet") must not hide a later "in view"
        if (!entries.some((e) => e.isIntersecting)) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "500px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // mount the shader once; clean everything up on unmount
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("WebGLRenderingContext" in window) || !("ResizeObserver" in window)) {
      el.dataset.vsState = "nogl"; // a printed card with a CSS foil
      return;
    }
    if (!near) return;
    api.current = mountHoloCard(el);
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, [near]);

  // the picture for the art window
  useEffect(() => {
    if (!api.current) return; // no WebGL: the printed card needs no picture
    let cancelled = false;
    api.current.setArt(generateArt(name, accent ?? "#7621B0"));
    if (art) {
      loadArt(art).then((img) => {
        if (!cancelled && img) api.current?.setArt(img);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [art, name, accent, near]);

  const style = {
    "--vs-holo-card-width": "min(340px, 86vw)",
    "--vs-holo-card-intensity": intensity,
    ...(accent ? { "--vs-holo-card-accent": accent } : null),
    minHeight: "calc(var(--vs-holo-card-width) * 88 / 63 + 56px)",
  } as CSSProperties;

  return (
    <div
      ref={ref}
      className="vs-holo-card"
      // until its graphics context starts, a card is the printed version
      // (the script then switches it to "ready")
      data-vs-state="nogl"
      data-foil={foil}
      data-coverage={coverage}
      style={style}
    >
      <div className="vs-holo-card-shadow" aria-hidden="true"></div>
      <div
        className="vs-holo-card-tilt"
        tabIndex={0}
        role="button"
        aria-pressed="false"
        aria-roledescription="holo card"
      >
        <canvas className="vs-holo-card-gl" aria-hidden="true"></canvas>
        <div className="vs-holo-card-face">
          <header className="vs-holo-card-name">
            <b>{name}</b>
            <span>{number}</span>
          </header>
          <p className="vs-holo-card-type">{type}</p>
          <div className="vs-holo-card-text">
            {(lead || text) && (
              <p>
                {lead && <b>{lead} </b>}
                {text}
              </p>
            )}
            {flavor && <p className="vs-holo-card-flavor">{flavor}</p>}
          </div>
          <footer className="vs-holo-card-foot">
            <span>{footLeft}</span>
            <span>{footRight}</span>
          </footer>
        </div>
        <span className="sr-only">Press to flip.</span>
      </div>
    </div>
  );
}
