"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HoloCard, type HoloFoil } from "@/components/work/HoloCard";
import { STATUS_LABELS } from "@/lib/data/select";
import type { ProjectStatus } from "@/lib/data/types";
import { ALL, workFilter } from "@/lib/work-filter";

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
 * All published projects in one row that scrolls sideways, with a category
 * filter above it and arrow buttons below. Swipe, trackpad, shift + wheel and
 * the keyboard work too.
 */
export function WorkGrid({
  projects,
  categories,
}: {
  projects: GridProject[];
  categories: GridCategory[];
}) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [filter, setFilter] = useState(() => workFilter.get());
  // which ends of the row have been reached (the arrows switch off there)
  const [edge, setEdge] = useState({ start: true, end: true });

  // a filter that no longer exists (e.g. category removed) falls back to All
  const active =
    filter === ALL || categories.some((c) => c.slug === filter) ? filter : ALL;

  const shown = new Set(
    projects
      .filter((p) => active === ALL || p.categorySlugs.includes(active))
      .map((p) => p.id),
  );

  // filter changes can also come from the "What I do" list
  useEffect(() => workFilter.subscribe(() => setFilter(workFilter.get())), []);

  const measure = () => {
    const el = rowRef.current;
    if (!el) return;
    const start = el.scrollLeft <= 2;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
  };

  // a new filter starts from the first card
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, projects.length]);

  const move = (direction: 1 | -1) => {
    const el = rowRef.current;
    el?.scrollBy({
      left: direction * Math.max(280, el.clientWidth * 0.8),
      behavior: document.documentElement.classList.contains("motion")
        ? "smooth"
        : "auto",
    });
  };

  const pill = (selected: boolean) =>
    `rounded-full border-2 px-5 py-2 text-xs font-medium tracking-widest uppercase transition-colors duration-200 sm:text-sm ${
      selected
        ? "border-[#D7E2EA] bg-[#D7E2EA] text-[#0C0C0C]"
        : "border-[#D7E2EA]/40 text-[#D7E2EA] hover:border-[#D7E2EA]"
    }`;
  const arrow =
    "text-mist grid size-12 place-items-center rounded-full border-2 border-[#D7E2EA]/40 text-xl transition-colors hover:border-[#D7E2EA] disabled:pointer-events-none disabled:opacity-25";

  return (
    <div>
      {categories.length > 0 && (
        <div
          role="group"
          aria-label="Filter projects by category"
          className="mb-6 flex flex-wrap justify-center gap-2 sm:mb-8 sm:gap-3"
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

      {/* padding above and below leaves room for the cards' tilt and shadow */}
      <ul
        ref={rowRef}
        data-project-row
        tabIndex={0}
        aria-label="Projects, scroll sideways for more"
        onScroll={measure}
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-5 overflow-x-auto overscroll-x-contain px-5 pt-8 pb-4 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:-mx-10 md:scroll-px-10 md:px-10 [&::-webkit-scrollbar]:hidden"
      >
        {projects.map((project, i) => (
          <li
            key={project.id}
            data-project-card={project.id}
            hidden={!shown.has(project.id)}
            className="shrink-0 snap-start"
          >
            <Card project={project} index={i} total={projects.length} />
          </li>
        ))}
      </ul>

      {!(edge.start && edge.end) && (
        <div className="mt-4 flex justify-center gap-4">
          <button
            type="button"
            aria-label="Previous projects"
            disabled={edge.start}
            onClick={() => move(-1)}
            className={arrow}
          >
            <span aria-hidden>&larr;</span>
          </button>
          <button
            type="button"
            aria-label="Next projects"
            disabled={edge.end}
            onClick={() => move(1)}
            className={arrow}
          >
            <span aria-hidden>&rarr;</span>
          </button>
        </div>
      )}
    </div>
  );
}
