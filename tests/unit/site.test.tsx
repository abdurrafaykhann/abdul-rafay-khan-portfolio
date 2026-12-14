import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Hero } from "@/components/sections/Hero";
import { site } from "@/lib/site";

const links = [
  { label: "About", href: "#about" },
  { label: "Work", href: "#work" },
  { label: "Ask AI", href: "#ask-ai" },
  { label: "Contact", href: "#contact" },
];

describe("site identity", () => {
  it("uses the agreed page title and default tagline", () => {
    expect(site.title).toBe("Abdul Rafay Khan — AI Engineer");
    expect(site.defaultTagline).toBe(
      "AI Engineer specializing in Machine Learning, Deep Learning, Computer Vision & full-stack developer",
    );
  });
});

describe("Hero", () => {
  it("renders heading, nav, tagline and contact button", () => {
    render(<Hero links={links} tagline="my tagline" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Hi, i’m Rafay" }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toBeInTheDocument();
    for (const { label, href } of links) {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
    }
    expect(screen.getByText("my tagline")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact Me" })).toHaveAttribute(
      "href",
      "#contact",
    );
  });

  it("offers the CV as a download at the top, only once one is uploaded", () => {
    const { rerender } = render(<Hero links={links} tagline="t" />);
    expect(screen.queryByRole("link", { name: "Download CV" })).toBeNull();

    rerender(
      <Hero
        links={links}
        tagline="t"
        resumeUrl="https://x.supabase.co/storage/v1/object/public/media/cv.pdf"
      />,
    );
    expect(
      screen.getByRole("link", { name: "Download CV" }).getAttribute("href"),
    ).toContain("download=Abdul_Rafay_Khan_CV.pdf");
  });

  it("shows the still picture of the room first (no 3D until idle)", () => {
    const { container } = render(<Hero links={links} tagline="t" />);
    const room = container.querySelector("[data-hero-room]");
    expect(room).toHaveAttribute("data-hero-room", "still");
    const img = room!.querySelector("img");
    expect(img).toHaveAttribute("src", "/room/poster-desktop.webp");
    expect(img).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("canvas")).toBeNull();
  });
});
