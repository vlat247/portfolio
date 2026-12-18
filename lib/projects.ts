export type ProjectLocationType = "lab" | "workshop" | "observatory" | "facility";

export type Project = {
  id: string;
  index: string;
  name: string;
  description: string;
  stack: string[];
  liveUrl?: string;
  githubUrl: string;
  color: string;
  locationLabel: string;
  locationType: ProjectLocationType;
  image?: string;
};

/**
 * Editable portfolio projects rendered as interactive 3D stars during rocket flight.
 * Add, remove, or reorder entries here — the stars and hover text update automatically.
 */
export const projects: Project[] = [
  {
    id: "soup-tz",
    index: "01",
    name: "Soup Monitor",
    locationLabel: "Telemetry Lab",
    locationType: "lab",
    description: "ML training monitor for million-point charts built with Next.js and ECharts.",
    stack: ["Next.js", "TypeScript", "ECharts"],
    liveUrl: "https://vlat247.github.io/soup-tz/",
    githubUrl: "https://github.com/vlat247/soup-tz",
    color: "#8be0ff",
  },
  {
    id: "soup-front",
    index: "02",
    name: "trysoup.dev",
    locationLabel: "Design Workshop",
    locationType: "workshop",
    description: "Landing page for Soup that loads all copy dynamically from a single JSON file.",
    stack: ["Next.js", "React", "Tailwind"],
    liveUrl: "https://vlat247.github.io/soup-front/",
    githubUrl: "https://github.com/vlat247/soup-front",
    color: "#b8c0ff",
  },
  {
    id: "alchemists-cauldron",
    index: "03",
    name: "Alchemist's Cauldron",
    locationLabel: "Alchemy Observatory",
    locationType: "observatory",
    description: "Potion-brewing puzzle game in pure TypeScript and Vite — no frameworks, no engines.",
    stack: ["TypeScript", "Vite"],
    liveUrl: "https://vlat247.github.io/minigame1-rs/",
    githubUrl: "https://github.com/vlat247/minigame1-rs",
    color: "#ffb3d9",
  },
  {
    id: "aegis",
    index: "04",
    name: "Aegis",
    locationLabel: "Security Facility",
    locationType: "facility",
    description: "TypeScript SDK that scans, scores, and sanitizes prompts before they hit an LLM.",
    stack: ["TypeScript", "SDK"],
    githubUrl: "https://github.com/vlat247/aegis",
    color: "#d4bfff",
  },
  {
    id: "minigames",
    index: "05",
    name: "MiniGames",
    locationLabel: "Arcade Observatory",
    locationType: "observatory",
    description: "Arcade web app in vanilla TypeScript and Sass with Firebase auth and custom routing.",
    stack: ["TypeScript", "Sass", "Firebase"],
    liveUrl: "https://vlat247.github.io/minigames/",
    githubUrl: "https://github.com/vlat247/minigames",
    color: "#ffe08a",
  },
  {
    id: "rsschool-cv",
    index: "06",
    name: "RS School CV",
    locationLabel: "Profile Workshop",
    locationType: "workshop",
    description: "My clean web CV built from scratch with HTML, CSS, and JavaScript.",
    stack: ["HTML", "CSS", "JavaScript"],
    liveUrl: "https://vlat247.github.io/rsschool-cv/",
    githubUrl: "https://github.com/vlat247/rsschool-cv",
    color: "#9ef5d4",
  },
];
