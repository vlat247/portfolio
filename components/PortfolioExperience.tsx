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

const STACK_PASS_POINTS = [0.51, 0.545, 0.58, 0.615, 0.65, 0.685];

function stackIndexFromProgress(p: number): number {
  if (p < 0.46 || p > 0.75) return -1;
  let closest = 0;
  let minDist = Infinity;
  for (let i = 0; i < STACK_PASS_POINTS.length; i++) {
    const d = Math.abs(p - STACK_PASS_POINTS[i]);
    if (d < minDist) {
      minDist = d;
      closest = i;
    }
  }
  return closest;
}

function stageFromProgress(p: number): JourneyStage {
  if (p < 0.035) return "home";
  if (p < 0.54) return "works";
  if (p < 0.72) return "stack";
  if (p < 0.87) return "experience";
  return "contact";
}

export function PortfolioExperience() {
  const progressRef = useRef(0);
  const stageRef = useRef<JourneyStage>("home");
  const stackIdxRef = useRef(-1);
  const loadPctTextRef = useRef<HTMLSpanElement>(null);
  const loadBarFillRef = useRef<HTMLSpanElement>(null);
  const lastDisplayedPctRef = useRef(0);

  const [stage, setStage] = useState<JourneyStage>("home");
  const [activeStackIdx, setActiveStackIdx] = useState(-1);
  const [introComplete, setIntroComplete] = useState(false);
  const [scrollUnlocked, setScrollUnlocked] = useState(false);

  // Unlock scrolling right once the Home hero text finishes appearing
  useEffect(() => {
    if (!introComplete) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reduced || window.scrollY > 40 ? 0 : 520;
    const timer = window.setTimeout(() => {
      setScrollUnlocked(true);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [introComplete]);

  // Lock page scrolling cleanly until the intro + hero text have appeared
  useEffect(() => {
    if (scrollUnlocked) {
      ScrollTrigger.refresh();
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    const blockWheelOrTouch = (e: Event) => {
      e.preventDefault();
    };
    const blockScrollKeys = (e: KeyboardEvent) => {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "PageDown" ||
        e.key === "PageUp" ||
        e.key === "Home" ||
        e.key === "End" ||
        e.key === " "
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", blockWheelOrTouch, { passive: false });
    window.addEventListener("touchmove", blockWheelOrTouch, { passive: false });
    window.addEventListener("keydown", blockScrollKeys);

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      window.removeEventListener("wheel", blockWheelOrTouch);
      window.removeEventListener("touchmove", blockWheelOrTouch);
      window.removeEventListener("keydown", blockScrollKeys);
    };
  }, [scrollUnlocked]);

  useEffect(() => {
    // One ScrollTrigger drives the entire continuous 3D cosmic rocket journey.
    const syncProgress = (p: number) => {
      progressRef.current = p;
      const nextStage = stageFromProgress(p);
      if (nextStage !== stageRef.current) {
        stageRef.current = nextStage;
        setStage(nextStage);
      }
      const nextStackIdx = stackIndexFromProgress(p);
      if (nextStackIdx !== stackIdxRef.current) {
        stackIdxRef.current = nextStackIdx;
        setActiveStackIdx(nextStackIdx);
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

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      if (!scrollUnlocked) return;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: Math.round(Math.min(1, Math.max(0, targetProgress)) * maxScroll),
        behavior: reduced ? "auto" : "smooth",
      });
    },
    [scrollUnlocked],
  );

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

      {/* Scroll-story pacing: Home Hero -> Empty Projects -> Stack Fly-Through -> Experience -> Contact */}
      <Overlay
        introComplete={introComplete}
        heroVisible={introComplete && stage === "home"}
        activeStackIdx={introComplete ? activeStackIdx : -1}
        onExploreWorks={() => scrollToProgress(0.44)}
        onReplayJourney={() => scrollToProgress(0)}
      />

      {/* Outer #281B3B rounded-rectangle matte framing all fixed & scrolled layers */}
      <div className="viewport-frame" aria-hidden />
    </div>
  );
}
