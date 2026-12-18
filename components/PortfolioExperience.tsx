"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Overlay } from "@/components/ui/overlay";
import { JourneyNav, type JourneyStage } from "@/components/ui/JourneyNav";

gsap.registerPlugin(ScrollTrigger);

const PortfolioScene = dynamic(() => import("@/components/scene/PortfolioScene"), {
  ssr: false,
  loading: () => <div className="loading-screen" aria-hidden />,
});

function stageFromProgress(p: number): JourneyStage {
  if (p < 0.035) return "home";
  if (p < 0.44) return "works";
  if (p < 0.65) return "stack";
  if (p < 0.85) return "experience";
  return "contact";
}

export function PortfolioExperience() {
  const progressRef = useRef(0);
  const stageRef = useRef<JourneyStage>("home");
  const loadPctTextRef = useRef<HTMLSpanElement>(null);
  const loadBarFillRef = useRef<HTMLSpanElement>(null);
  const lastDisplayedPctRef = useRef(0);

  const [stage, setStage] = useState<JourneyStage>("home");
  const [introComplete, setIntroComplete] = useState(false);

  useEffect(() => {
    // One ScrollTrigger drives the entire continuous 3D cosmic rocket journey.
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
      {/* Persistent 3D WebGL stage: Home Moon -> Bear jumps on Rocket -> Warp Flight -> Final Hover */}
      <div className="scene-fixed" aria-hidden>
        <PortfolioScene
          progressRef={progressRef}
          onIntroProgress={handleIntroProgress}
          onIntroComplete={handleIntroComplete}
        />
      </div>

      {/* Synchronized universe-formation loading percentage tucked in bottom-right corner */}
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

      {/* Minimal borderless navigation with letter-roll hover */}
      <JourneyNav
        stage={stage}
        visible={introComplete}
        onJumpToProgress={scrollToProgress}
      />

      {/* Scroll-story pacing: Home Hero -> Empty Projects / Stack / Experience -> Final Contact */}
      <Overlay
        introComplete={introComplete}
        heroVisible={introComplete && stage === "home"}
        onExploreWorks={() => scrollToProgress(0.28)}
        onReplayJourney={() => scrollToProgress(0)}
      />

      {/* Outer #281B3B rounded-rectangle matte framing all fixed & scrolled layers */}
      <div className="viewport-frame" aria-hidden />
    </div>
  );
}
