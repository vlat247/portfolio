export type Project = {
  id: string;
  index: string;
  name: string;
  description: string;
  stack: string[];
  liveUrl: string;
  githubUrl: string;
  color: string;
};

export const projects: Project[] = [
  {
    id: "soup",
    index: "01",
    name: "Soup",
    description:
      "A tiny futuristic lab for cooking up ideas — playful UI experiments with a soft sci-fi edge.",
    stack: ["TypeScript", "React", "Next.js"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#b9d7ff",
  },
  {
    id: "weather",
    index: "02",
    name: "Weather App",
    description:
      "A calm weather station that turns forecasts into a clear, tactile little ritual.",
    stack: ["JavaScript", "API", "CSS"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#ffe3a3",
  },
  {
    id: "minigames",
    index: "03",
    name: "MiniGames",
    description:
      "A pocket arcade of small browser games — quick, colorful, and built for curiosity.",
    stack: ["JavaScript", "Canvas", "Game UI"],
    liveUrl: "https://github.com/vlat247",
    githubUrl: "https://github.com/vlat247",
    color: "#ffb9d2",
  },
];
