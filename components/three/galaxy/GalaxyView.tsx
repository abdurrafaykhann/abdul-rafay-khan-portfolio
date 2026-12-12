"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GalaxyLegendItem, GalaxyNode } from "@/lib/galaxy/nodes";
import { createGalaxy, type GalaxyHandle } from "./scene";

/**
 * The project galaxy: a spiral galaxy you can orbit, with every project as its
 * own planet or star (gas giants with rings, ocean, lava, ice and desert
 * worlds, and glowing stars). Hover for the headline result, click to fly in
 * and open the case study.
 */
export default function GalaxyView({
  nodes,
  legend,
}: {
  nodes: GalaxyNode[];
  legend: GalaxyLegendItem[];
}) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const galaxy = useRef<GalaxyHandle | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const go = useRef((href: string) => {
    void href;
  });
  useEffect(() => {
    go.current = (href: string) => router.push(href);
  }, [router]);

  // build the scene; rebuild only if the projects change
  useEffect(() => {
    const host = wrap.current;
    if (!host) return;
    const handle = createGalaxy(host, nodes, () => labels.current, {
      onHover: setHovered,
      onPick: (i) => handle.flyTo(i, () => go.current(nodes[i].href)),
    });
    galaxy.current = handle;
    return () => {
      handle.dispose();
      galaxy.current = null;
    };
  }, [nodes]);

  // stop drawing while scrolled out of view
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => galaxy.current?.setVisible(e.isIntersecting),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const node = hovered !== null ? nodes[hovered] : null;

  return (
    <div
      ref={wrap}
      className="relative h-[72svh] min-h-[440px] w-full overflow-hidden rounded-[28px] border-2 border-[#D7E2EA]/30 bg-[#05030A]"
      style={{ cursor: "grab", touchAction: "none" }}
      onPointerMove={(e) => {
        const box = wrap.current?.getBoundingClientRect();
        const t = tip.current;
        if (!box || !t) return;
        t.style.transform = `translate(${Math.min(e.clientX - box.left + 14, box.width - 230)}px, ${Math.max(e.clientY - box.top - 8, 8)}px)`;
      }}
    >
      {/* each project's name sits under its planet (placed every frame) */}
      {nodes.map((n, i) => (
        <span
          key={n.id}
          ref={(el) => {
            labels.current[i] = el;
          }}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 max-w-[40%] truncate text-[0.68rem] font-medium tracking-[0.16em] whitespace-nowrap text-[#D7E2EA] uppercase opacity-0 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]"
        >
          {n.title}
        </span>
      ))}

      <div
        ref={tip}
        role="status"
        className="pointer-events-none absolute top-0 left-0 max-w-[220px] rounded-2xl border border-[#D7E2EA]/40 bg-[#0C0C0C]/90 px-3.5 py-2.5 text-sm text-[#D7E2EA] backdrop-blur transition-opacity"
        style={{ opacity: node ? 1 : 0 }}
      >
        {node && (
          <>
            <p className="font-medium">{node.title}</p>
            {node.category && (
              <p className="text-xs opacity-60">{node.category}</p>
            )}
            {node.metric && <p className="mt-1 text-xs">{node.metric}</p>}
          </>
        )}
      </div>

      <ul className="pointer-events-none absolute bottom-3 left-3 flex max-w-[80%] flex-wrap gap-2 text-xs text-[#D7E2EA]">
        {legend.map((l) => (
          <li
            key={l.name}
            className="flex items-center gap-1.5 rounded-full bg-[#0C0C0C]/70 px-2.5 py-1"
          >
            <span
              className="size-2 rounded-full"
              style={{ background: l.color }}
              aria-hidden
            />
            {l.name}
          </li>
        ))}
      </ul>
      <p className="pointer-events-none absolute right-3 bottom-3 hidden text-xs text-[#D7E2EA]/60 sm:block">
        Drag to orbit · scroll to zoom · click a world
      </p>

      {/* the galaxy is visual; this list is how keyboards and screen readers reach each project */}
      <ul className="sr-only">
        {nodes.map((n) => (
          <li key={n.id}>
            <a href={n.href}>{n.title}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
