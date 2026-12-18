export type ProjectLocationType = "lab" | "workshop" | "observatory" | "facility";

export type Project = {
  id: string;
  index: string;
  name: string;
  locationLabel: string;
  locationType: ProjectLocationType;
  description: string;
  stack: string[];
  liveUrl: string;
  githubUrl: string;
  color: string;
  /** Optional preview image path (falls back to matching pixel-art landmark scene). */
  image?: string;
};

/**
 * Editable portfolio destinations along the pixel-art RPG road.
 * Add, remove, or reorder entries here — the road waypoints and discovery
 * panels automatically adapt to the array length.
 */
export const projects: Project[] = [
  {
    id: "soup",
    index: "01",
    name: "Soup",
    locationLabel: "Futuristic Laboratory",
    locationType: "lab",
    description:
      "A tiny futuristic lab for cooking up ideas — playful UI experiments with a soft sci-fi edge.",
    stack: ["TypeScript", "React", "Next.js"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#7dd3fc",
  },
  {
    id: "weather",
    index: "02",
    name: "Weather App",
    locationLabel: "Creative Workshop",
    locationType: "workshop",
    description:
      "A calm weather station that turns forecasts into a clear, tactile little ritual.",
    stack: ["JavaScript", "API", "CSS"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#fcd34d",
  },
  {
    id: "minigames",
    index: "03",
    name: "MiniGames",
    locationLabel: "Starlight Observatory",
    locationType: "observatory",
    description:
      "A pocket arcade of small browser games — quick, colorful, and built for curiosity.",
    stack: ["JavaScript", "Canvas", "Game UI"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#f9a8d4",
  },
  {
    id: "research-archive",
    index: "04",
    name: "Project Placeholder",
    locationLabel: "Mysterious Research Facility",
    locationType: "facility",
    description:
      "Editable placeholder destination — replace this entry in lib/projects.ts with your next featured build, case study, or experiment.",
    stack: ["Three.js", "GLSL", "Next.js"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#c4b5fd",
  },
];
