/** Static site identity. Editable content (tagline, bio, …) lives in the database. */
export const site = {
  name: "Abdul Rafay Khan",
  shortName: "Rafay",
  title: "Abdul Rafay Khan — AI Engineer",
  /** Hero tagline until the admin (M6) overrides it. */
  defaultTagline:
    "AI Engineer specializing in Machine Learning, Deep Learning, Computer Vision & full-stack developer",
  description:
    "Abdul Rafay Khan is an AI engineer and full-stack developer: machine learning, computer vision, AI agents, RAG chatbots, automation and websites. Case studies and live demos.",
} as const;
