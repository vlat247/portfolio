"use client";

import { useEffect, useState } from "react";
import { SquareArrowOutUpRight } from "lucide-react";

export type JourneyStage = "home" | "descent" | "pixel" | "return" | "about";

type JourneyNavProps = {
  stage: JourneyStage;
  visible: boolean;
  onJumpToProgress: (progress: number) => void;
  onJumpToProject: (index: number) => void;
};

function formatClock(date: Date): string {
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const day = date.toLocaleDateString("en-GB", { day: "numeric" });
  const month = date.toLocaleDateString("en-GB", { month: "short" });
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${weekday} ${day} ${month}, ${hours}:${minutes}`;
}

/**
 * Floating modular pill header inspired by the attached reference:
 * - Left white pill: selection-framed monogram + numbered navigation links
 * - Right cluster: live date/time pill, pulsing availability pill, and dark Contact CTA
 */
export function JourneyNav({
  stage,
  visible,
  onJumpToProgress,
  onJumpToProject,
}: JourneyNavProps) {
  const [clockText, setClockText] = useState<string>("");

  useEffect(() => {
    const update = () => setClockText(formatClock(new Date()));
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, []);

  const isHomeActive = stage === "home" || stage === "descent";
  const isWorksActive = stage === "pixel";
  const isAboutActive = stage === "return" || stage === "about";

  return (
    <header
      className={`site-nav ${visible ? "is-revealed" : "is-hidden"}`}
      aria-hidden={!visible}
    >
      {/* Left modular white pill: 247 mark + numbered nav */}
      <div className="nav-pill nav-pill--main">
        <button
          type="button"
          className="monogram-btn"
          onClick={() => onJumpToProgress(0)}
          aria-label="Return to Home"
        >
          247
        </button>

        <nav aria-label="Portfolio sections">
          <ul className="nav-links">
            <li>
              <button
                type="button"
                className={`nav-item ${isHomeActive ? "is-active" : ""}`}
                onClick={() => onJumpToProgress(0)}
              >
                <span className="nav-item__num">1</span>
                <span>Home</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`nav-item ${isWorksActive ? "is-active" : ""}`}
                onClick={() => onJumpToProject(0)}
              >
                <span className="nav-item__num">2</span>
                <span>Works</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`nav-item ${isAboutActive ? "is-active" : ""}`}
                onClick={() => onJumpToProgress(0.95)}
              >
                <span className="nav-item__num">3</span>
                <span>About</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>

      {/* Right modular pill cluster: live clock, availability status, and dark Contact CTA */}
      <div className="nav-cluster">
        {clockText && (
          <div className="nav-pill nav-pill--clock" aria-label="Current local time">
            <span>{clockText}</span>
          </div>
        )}

        <div className="nav-pill nav-pill--status">
          <span className="status-dot" aria-hidden />
          <span>Open to new roles</span>
        </div>

        <button
          type="button"
          className="nav-pill nav-pill--cta"
          onClick={() => onJumpToProgress(1)}
        >
          <span>Contact Me</span>
          <SquareArrowOutUpRight size={14} strokeWidth={1.8} aria-hidden />
        </button>
      </div>
    </header>
  );
}
