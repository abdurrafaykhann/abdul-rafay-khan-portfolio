import { primaryCategory } from "@/lib/data/select";
import type { SiteContent } from "@/lib/data/types";
import { site } from "@/lib/site";
import { siteUrl } from "@/lib/site-url";

/** The text of /llms.txt (https://llmstxt.org). Published content only. */
export function llmsText(content: SiteContent): string {
  const base = siteUrl();
  const { socials, aboutText, heroTagline } = content.site;
  const skills = [...new Set(content.projects.flatMap((p) => p.tech))];
  const lines = [
    `# ${site.name}`,
    "",
    `> ${heroTagline ?? site.defaultTagline}`,
    "",
    ...(aboutText ? [aboutText, ""] : []),
    "## Areas of work",
    "",
    ...content.categories.map((c) =>
      c.description ? `- ${c.name}: ${c.description}` : `- ${c.name}`,
    ),
    "",
    ...(skills.length
      ? ["## Skills and technologies", "", skills.join(", "), ""]
      : []),
    "## Projects and case studies",
    "",
    ...content.projects.map((p) => {
      const category = primaryCategory(p, content.categories)?.name;
      return [
        `- [${p.title}](${base}/work/${p.slug}): ${p.shortDesc}`,
        category ? `  Area: ${category}.` : "",
        p.tech.length ? `  Built with: ${p.tech.join(", ")}.` : "",
      ]
        .filter(Boolean)
        .join("\n");
    }),
    "",
    "## Contact",
    "",
    `- Website: ${base}`,
    ...(socials.linkedin ? [`- LinkedIn: ${socials.linkedin}`] : []),
    ...(socials.github ? [`- GitHub: ${socials.github}`] : []),
    "",
  ];
  return lines.join("\n");
}
