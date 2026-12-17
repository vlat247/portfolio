"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Overlay } from "@/components/ui/overlay";
import type { Project } from "@/lib/projects";

gsap.registerPlugin(ScrollTrigger);

const PortfolioScene = dynamic(() => import("@/components/scene/PortfolioScene"), {
  ssr: false,
  loading: () => <div className="loading-screen">Loading the little world…</div>,
});

export function PortfolioExperience() {
  const progressRef = useRef(0);
  const activeProjectRef = useRef<string | null>(null);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [activeSection, setActiveSection] = useState<"home" | "works" | "about">("home");

  useEffect(() => {
    // One ScrollTrigger drives the entire 3D story. The scene reads progress
    // from a ref so scrolling never causes a React render.
    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progressRef.current = self.progress;
      },
      onRefresh: (self) => {
        progressRef.current = self.progress;
      },
    });

    return () => trigger.kill();
  }, []);

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-section]"),
    );
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const id = visible.target.getAttribute("data-section");
        if (id === "home" || id === "works" || id === "about") setActiveSection(id);
      },
      { threshold: [0.2, 0.45, 0.7] },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const handleProjectHover = (project: Project | null) => {
    activeProjectRef.current = project?.id ?? null;
    setActiveProject(project);
  };

  return (
    <div className="site-shell">
      <div className="scene-fixed" aria-hidden>
        <PortfolioScene
          progressRef={progressRef}
          activeProjectRef={activeProjectRef}
          onProjectHover={handleProjectHover}
        />
      </div>
      <Overlay activeSection={activeSection} activeProject={activeProject} />
    </div>
  );
}
