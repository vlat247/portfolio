"use client";

import { AboutSanctuary } from "@/components/ui/AboutSanctuary";

type OverlayProps = {
  onReplayJourney: () => void;
};

/**
 * Scroll-story pacing track:
 * - Home (100svh): Preserved clean 3D Home section (moon + polar bear bottom-left)
 * - Descent (140svh): Scene 1 camera approach + bear standing + progressive pixelation
 * - Pixel Journey (520svh): Scenes 2-4 walking through the pixel-art RPG world & projects
 * - Return (110svh): Scene 5 cozy home approach + depixelation back to smooth 3D
 * - About & Contact (min-height 120svh): Scene 6 serene sanctuary UI over 3D cozy home
 */
export function Overlay({ onReplayJourney }: OverlayProps) {
  return (
    <main className="scroll-story">
      <section id="home" className="story-section story-section--home" data-section="home" />
      <section
        id="descent"
        className="story-section story-section--descent"
        data-section="descent"
        aria-hidden
      />
      <section
        id="projects"
        className="story-section story-section--pixel"
        data-section="pixel"
        aria-label="Interactive pixel-art project journey"
      />
      <section
        id="return"
        className="story-section story-section--return"
        data-section="return"
        aria-hidden
      />
      <section id="about" className="story-section story-section--about" data-section="about">
        <AboutSanctuary onReplayJourney={onReplayJourney} />
      </section>
    </main>
  );
}
