"use client";

import type { Project } from "@/lib/projects";

type OverlayProps = {
  activeSection: "home" | "works" | "about";
  activeProject: Project | null;
};

export function Overlay({ activeSection: _activeSection, activeProject: _activeProject }: OverlayProps) {
  return (
    <main className="scroll-story" aria-hidden>
      <section id="home" className="story-section story-section--home" data-section="home" />
      <section id="works" className="story-section story-section--works" data-section="works" />
      <section id="about" className="story-section story-section--about" data-section="about" />
    </main>
  );
}
