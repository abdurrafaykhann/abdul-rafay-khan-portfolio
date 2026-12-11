/** Static site identity. Editable content (tagline, bio, …) lives in the database. */
export const site = {
  name: "Abdul Rafay Khan",
  shortName: "Rafay",
  title: "Abdul Rafay Khan — AI Engineer",
  /** Hero tagline until the admin (M6) overrides it. */
  defaultTagline:
    "AI Engineer specializing in Machine Learning, Deep Learning, Computer Vision & full-stack developer",
  description:
    "AI Engineer and Full Stack Developer building automations, AI products and websites that work.",
} as const;
