"use client";

import { Flip } from "gsap/Flip";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HoloCard, type HoloFoil } from "@/components/work/HoloCard";
import { STATUS_LABELS } from "@/lib/data/select";
import { gsap } from "@/lib/gsap";
import { useMotionEnabled } from "@/lib/motion/use-motion";
import type { ProjectStatus } from "@/lib/data/types";
import { ALL, workFilter } from "@/lib/work-filter";

gsap.registerPlugin(Flip);

export const PAGE_SIZE = 12;

/** The slim, serialisable shape the grid needs for each project. */
export type GridProject = {
  id: string;
  title: string;
  shortDesc: string;
  image: string | null;
  typeLabel: string | null;
  status: ProjectStatus;
  showStatusBadge: boolean;
  /** the project's stack, printed small on the card */
  tech: string[];
  /** the headline result, e.g. "79% violence recall" */
  highlight: string | null;
  categorySlugs: string[];
  primaryCategory: { name: string; color: string } | null;
  /** where the card links (the case study from M5; the live site until then) */
  href: string | null;
};

export type GridCategory = { slug: string; name: string };

const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const FOILS: HoloFoil[] = ["prism", "galaxy", "etched"];

/** the cards' frame colours: the site's magenta, purple and orange, muted so the foil stays subtle */
const FRAMES = ["#7a2f76", "#53367f", "#85502a"];

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}\u2026`;

/** One grid card (also used by the admin's live preview). */
export function ProjectGridCard({ project }: { project: GridProject }) {
  return <Card project={project} index={0} total={1} />;
}

/** A project as a holographic trading card, with a link to its case study. */
function Card({
  project,
  index,
  total,
}: {
  project: GridProject;
  index: number;
  total: number;
}) {
  const number = String(index + 1).padStart(2, "0");
  const type = [project.primaryCategory?.name, project.typeLabel]
    .filter(Boolean)
    .join(" \u00b7 ");
  return (
    <div className="flex flex-col items-center gap-1">
      <HoloCard
        name={clip(project.title, 22)}
        number={`N\u00ba ${number}`}
        type={type || "Project"}
        lead={project.highlight}
        text={clip(project.shortDesc, project.highlight ? 96 : 130)}
        flavor={
          project.tech.length
            ? clip(project.tech.slice(0, 5).join(" \u00b7 "), 52)
            : null
        }
        footLeft={
          project.showStatusBadge ? STATUS_LABELS[project.status] : null
        }
        footRight={`${number}/${String(total).padStart(2, "0")} \u2726`}
        accent={FRAMES[index % FRAMES.length]}
        foil={FOILS[index % FOILS.length]}
        art={project.image}
        intensity={0.6}
      />
      {project.href && (
        <Link
          href={project.href}
          aria-label={`${project.title}: read the case study`}
          className="text-mist mb-3 inline-flex items-center gap-2 text-xs font-medium tracking-widest uppercase underline-offset-4 opacity-80 transition-opacity hover:underline hover:opacity-100 focus-visible:underline focus-visible:opacity-100"
        >
          Case study <span aria-hidden>&rarr;</span>
        </Link>
      )}
    </div>
  );
}

/**
 * All published projects: a category filter bar and a responsive grid that
 * re-flows with GSAP Flip when the filter changes. Shows 12, then "Load more".
 */
export function WorkGrid({
  projects,
  categories,
}: {
  projects: GridProject[];
  categories: GridCategory[];
}) {
  const gridRef = useRef<HTMLUListElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const motion = useMotionEnabled();
  const [filter, setFilter] = useState(() => workFilter.get());
  const [limit, setLimit] = useState(PAGE_SIZE);

  // a filter that no longer exists (e.g. category removed) falls back to All
  const active =
    filter === ALL || categories.some((c) => c.slug === filter) ? filter : ALL;

  const matching = projects.filter(
    (p) => active === ALL || p.categorySlugs.includes(active),
  );
  const shown = new Set(matching.slice(0, limit).map((p) => p.id));

  const capture = () => {
    if (!motion || !gridRef.current) return;
    flipState.current = Flip.getState(
      gridRef.current.querySelectorAll("[data-project-card]"),
    );
  };

  // filter changes can also come from the "What I do" list
  useEffect(
    () =>
      workFilter.subscribe(() => {
        capture();
        setFilter(workFilter.get());
        setLimit(PAGE_SIZE);
      }),
    // capture reads refs / current motion only
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [motion],
  );

  useIsoLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state || !motion) return;
    Flip.from(state, {
      duration: 0.5,
      ease: "power2.inOut",
      absolute: true,
      onEnter: (els) =>
        gsap.fromTo(
          els,
          { opacity: 0, scale: 0.92 },
          { opacity: 1, scale: 1, duration: 0.4 },
        ),
      onLeave: (els) =>
        gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.3 }),
    });
  }, [active, limit, motion]);

  const pill = (selected: boolean) =>
    `rounded-full border-2 px-5 py-2 text-xs font-medium tracking-widest uppercase transition-colors duration-200 sm:text-sm ${
      selected
        ? "border-[#D7E2EA] bg-[#D7E2EA] text-[#0C0C0C]"
        : "border-[#D7E2EA]/40 text-[#D7E2EA] hover:border-[#D7E2EA]"
    }`;

  return (
    <div>
      {categories.length > 0 && (
        <div
          role="group"
          aria-label="Filter projects by category"
          className="mb-10 flex flex-wrap justify-center gap-2 sm:mb-14 sm:gap-3"
        >
          {[{ slug: ALL, name: "All" }, ...categories].map((c) => (
            <button
              key={c.slug}
              type="button"
              aria-pressed={active === c.slug}
              onClick={() => workFilter.set(c.slug)}
              className={pill(active === c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      <ul
        ref={gridRef}
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {projects.map((project, i) => (
          <li
            key={project.id}
            data-project-card={project.id}
            data-flip-id={project.id}
            hidden={!shown.has(project.id)}
          >
            <Card project={project} index={i} total={projects.length} />
          </li>
        ))}
      </ul>

      {matching.length > limit && (
        <div className="mt-10 flex justify-center sm:mt-14">
          <button
            type="button"
            onClick={() => {
              capture();
              setLimit((n) => n + PAGE_SIZE);
            }}
            className={pill(false)}
          >
            Load more
          </button>
        </div>
      )}
    </div>
  );
}
