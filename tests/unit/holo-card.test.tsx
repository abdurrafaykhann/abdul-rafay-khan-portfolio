import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HoloCard } from "@/components/work/HoloCard";
import { ProjectGridCard, type GridProject } from "@/components/work/WorkGrid";

const project: GridProject = {
  id: "p1",
  title: "SafeGuard",
  shortDesc: "AI-assisted video surveillance console with explainable alerts.",
  image: null,
  typeLabel: "Final-year project",
  status: "completed",
  showStatusBadge: true,
  tech: ["Python", "Flask", "OpenCV", "YOLO"],
  highlight: "79% violence recall",
  categorySlugs: ["cv"],
  primaryCategory: { name: "Computer Vision", color: "#2F80ED" },
  href: "/work/safeguard",
};

describe("HoloCard", () => {
  it("keeps the component's class names and prints the card's text", () => {
    const { container } = render(
      <HoloCard
        name="SafeGuard"
        number="Nº 01"
        type="Computer Vision · Final-year project"
        lead="79% recall"
        text="A console."
        flavor="Python · Flask"
        footLeft="Completed"
        footRight="01/03 ✦"
      />,
    );
    for (const cls of [
      "vs-holo-card",
      "vs-holo-card-shadow",
      "vs-holo-card-tilt",
      "vs-holo-card-gl",
      "vs-holo-card-face",
      "vs-holo-card-name",
      "vs-holo-card-type",
      "vs-holo-card-text",
      "vs-holo-card-flavor",
      "vs-holo-card-foot",
    ]) {
      expect(container.querySelector(`.${cls}`)).not.toBeNull();
    }
    expect(screen.getByText("SafeGuard")).toBeInTheDocument();
    expect(screen.getByText("Nº 01")).toBeInTheDocument();
    expect(screen.getByText("79% recall")).toBeInTheDocument();
    expect(screen.getByText("Python · Flask")).toBeInTheDocument();
  });

  it("is a keyboard-reachable flip button", () => {
    render(<HoloCard name="SafeGuard" number="Nº 01" type="Project" />);
    const card = screen.getByRole("button", {
      name: /safeguard.*press to flip/i,
    });
    expect(card).toHaveAttribute("tabindex", "0");
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card).toHaveAttribute("aria-roledescription", "holo card");
  });

  it("sets the frame colour and foil through the component's variables", () => {
    const { container } = render(
      <HoloCard
        name="A"
        number="Nº 01"
        type="Project"
        accent="#2F80ED"
        foil="galaxy"
        intensity={1.2}
      />,
    );
    const root = container.querySelector<HTMLElement>(".vs-holo-card")!;
    expect(root.style.getPropertyValue("--vs-holo-card-accent")).toBe(
      "#2F80ED",
    );
    expect(root.style.getPropertyValue("--vs-holo-card-intensity")).toBe("1.2");
    expect(root).toHaveAttribute("data-foil", "galaxy");
  });

  it("falls back to a printed card where there is no WebGL", () => {
    const { container } = render(
      <HoloCard name="A" number="Nº 01" type="Project" />,
    );
    expect(container.querySelector(".vs-holo-card")).toHaveAttribute(
      "data-vs-state",
      "nogl",
    );
  });
});

describe("a project as a holo card", () => {
  it("shows the project's details and links to its case study", () => {
    render(<ProjectGridCard project={project} />);
    expect(screen.getByText("SafeGuard")).toBeInTheDocument();
    expect(
      screen.getByText("Computer Vision · Final-year project"),
    ).toBeInTheDocument();
    expect(screen.getByText("79% violence recall")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(
      screen.getByText(/Python · Flask · OpenCV · YOLO/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /safeguard: read the case study/i }),
    ).toHaveAttribute("href", "/work/safeguard");
  });

  it("leaves out the status and the link when there is none", () => {
    render(
      <ProjectGridCard
        project={{
          ...project,
          showStatusBadge: false,
          href: null,
          highlight: null,
        }}
      />,
    );
    expect(screen.queryByText("Completed")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
