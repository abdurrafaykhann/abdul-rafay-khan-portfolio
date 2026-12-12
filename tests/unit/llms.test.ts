import { describe, expect, it } from "vitest";
import type { SiteContent } from "@/lib/data/types";
import { llmsText } from "@/lib/llms";

describe("llms.txt", () => {
  const content = {
    site: { socials: { github: "https://github.com/x" } },
    categories: [{ id: "c1", name: "Computer Vision", description: "" }],
    projects: [
      {
        slug: "safeguard",
        title: "SafeGuard",
        shortDesc: "Video surveillance.",
        tech: ["Python", "OpenCV"],
        primaryCategoryId: "c1",
      },
    ],
  } as unknown as SiteContent;

  it("names the person, the skills and every project with its link", () => {
    const text = llmsText(content);
    expect(text.startsWith("# Abdul Rafay Khan")).toBe(true);
    expect(text).toContain("/work/safeguard): Video surveillance.");
    expect(text).toContain("Built with: Python, OpenCV.");
    expect(text).toContain("- GitHub: https://github.com/x");
  });
});
