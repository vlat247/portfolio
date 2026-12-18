"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Overlay } from "@/components/ui/overlay";
import { JourneyNav, type JourneyStage } from "@/components/ui/JourneyNav";
import { ProjectDiscoveryPanel } from "@/components/ui/ProjectDiscoveryModal";
import { PixelWorld, getProjectScrollProgress } from "@/components/scene/PixelWorld";
import { projects, type Project } from "@/lib/projects";

gsap.registerPlugin(ScrollTrigger);

const PortfolioScene = dynamic(() => import("@/components/scene/PortfolioScene"), {
  ssr: false,
  loading: () => <div className="loading-screen" aria-hidden />,
});

function stageFromProgress(p: number): JourneyStage {
  if (p < 0.05) return "home";
  if (p < 0.23) return "descent";
  if (p < 0.8) return "pixel";
  if (p < 0.9) return "return";
  return "about";
}

export function PortfolioExperience() {
  const progressRef = useRef(0);
  const activeProjectRef = useRef<string | null>(null);
  const dismissedProjectIdRef = useRef<string | null>(null);
  const stageRef = useRef<JourneyStage>("home");
  const loadPctTextRef = useRef<HTMLSpanElement>(null);
  const loadBarFillRef = useRef<HTMLSpanElement>(null);
  const lastDisplayedPctRef = useRef(0);

  const [stage, setStage] = useState<JourneyStage>("home");
  const [discoveredProject, setDiscoveredProject] = useState<Project | null>(null);
  const [introComplete, setIntroComplete] = useState(false);

  useEffect(() => {
    // One ScrollTrigger drives the entire 3D -> Pixel RPG -> 3D journey.
    // Continuous progress lives in a ref (zero per-frame React renders);
    // React state only updates on discrete stage transitions.
    const syncProgress = (p: number) => {
      progressRef.current = p;
      const nextStage = stageFromProgress(p);
      if (nextStage !== stageRef.current) {
        stageRef.current = nextStage;
        setStage(nextStage);
      }
    };

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => syncProgress(self.progress),
      onRefresh: (self) => syncProgress(self.progress),
    });

    return () => trigger.kill();
  }, []);

  const handleDiscoverProject = useCallback((project: Project | null) => {
    activeProjectRef.current = project?.id ?? null;
    setDiscoveredProject(project);
  }, []);

  const handleSelectProject = useCallback((project: Project) => {
    activeProjectRef.current = project.id;
    setDiscoveredProject(project);
  }, []);

  const handleCloseProject = useCallback(() => {
    if (activeProjectRef.current) {
      dismissedProjectIdRef.current = activeProjectRef.current;
    }
    activeProjectRef.current = null;
    setDiscoveredProject(null);
  }, []);

  const scrollToProgress = useCallback((targetProgress: number) => {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: Math.round(Math.min(1, Math.max(0, targetProgress)) * maxScroll),
      behavior: reduced ? "auto" : "smooth",
    });
  }, []);

  const handleJumpToProject = useCallback(
    (index: number) => {
      const proj = projects[index];
      if (!proj) return;
      dismissedProjectIdRef.current = null;
      scrollToProgress(getProjectScrollProgress(index, projects.length));
      activeProjectRef.current = proj.id;
      setDiscoveredProject(proj);
    },
    [scrollToProgress],
  );

  const handleProjectHover = useCallback((project: Project | null) => {
    activeProjectRef.current = project?.id ?? null;
  }, []);

  const handleIntroProgress = useCallback((percent: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(percent)));
    if (clamped < lastDisplayedPctRef.current) return;
    lastDisplayedPctRef.current = clamped;
    if (loadPctTextRef.current) {
      loadPctTextRef.current.textContent = `${String(clamped).padStart(2, "0")}%`;
    }
    if (loadBarFillRef.current) {
      loadBarFillRef.current.style.transform = `scaleX(${clamped / 100})`;
    }
  }, []);

  const handleIntroComplete = useCallback(() => {
    handleIntroProgress(100);
    setIntroComplete(true);
  }, [handleIntroProgress]);

  return (
    <div className="site-shell">
      {/* Persistent 3D WebGL stage (Universe Intro + Home Moon + Scene 1 Descent + Scene 5/6 Cozy 3D Home) */}
      <div className="scene-fixed" aria-hidden>
        <PortfolioScene
          progressRef={progressRef}
          activeProjectRef={activeProjectRef}
          onProjectHover={handleProjectHover}
          onIntroProgress={handleIntroProgress}
          onIntroComplete={handleIntroComplete}
        />
      </div>

      {/* Synchronized universe-formation loading percentage centered inside the orbiting stars */}
      <div
        className={`intro-loader ${introComplete ? "is-done" : ""}`}
        aria-live="polite"
        aria-hidden={introComplete}
      >
        <span ref={loadPctTextRef} className="intro-loader__pct">
          00%
        </span>
        <span className="intro-loader__track" aria-hidden>
          <span ref={loadBarFillRef} className="intro-loader__fill" />
        </span>
      </div>

      {/* Seamless Pixel-Art RPG Overworld Layer (Scenes 2–4) */}
      <PixelWorld
        progressRef={progressRef}
        projects={projects}
        activeProjectId={discoveredProject?.id ?? null}
        dismissedProjectIdRef={dismissedProjectIdRef}
        onDiscoverProject={handleDiscoverProject}
        onSelectProject={handleSelectProject}
      />

      {/* Glassmorphic navigation reveals smoothly once the universe & bear settle */}
      <JourneyNav
        stage={stage}
        visible={introComplete}
        onJumpToProgress={scrollToProgress}
        onJumpToProject={handleJumpToProject}
      />

      {/* RPG-styled Project Discovery Modal */}
      <ProjectDiscoveryPanel
        project={discoveredProject}
        projects={projects}
        onClose={handleCloseProject}
        onJumpToProject={handleJumpToProject}
      />

      {/* Scroll-story pacing track + Final About & Contact Sanctuary */}
      <Overlay onReplayJourney={() => scrollToProgress(0)} />

      {/* Outer white-canvas rounded-rectangle matte framing all fixed & scrolled layers */}
      <div className="viewport-frame" aria-hidden />
    </div>
  );
}
