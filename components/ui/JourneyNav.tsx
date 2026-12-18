"use client";

import { useEffect, useState } from "react";
import { SquareArrowOutUpRight } from "lucide-react";

export type JourneyStage = "home" | "works" | "stack" | "experience" | "contact";

type JourneyNavProps = {
  stage: JourneyStage;
  visible: boolean;
  onJumpToProgress: (progress: number) => void;
};

function formatAstanaTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Almaty",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Staggered kinetic letter-roll label: on hover each character slides up and reappears from below. */
function RollText({ text }: { text: string }) {
  return (
    <span className="roll-text">
      <span className="sr-only">{text}</span>
      <span className="roll-text__chars" aria-hidden="true">
        {Array.from(text).map((char, idx) => (
          <span
            key={idx}
            className="roll-char"
            style={{ "--i": idx } as React.CSSProperties}
          >
            <span className="roll-char__inner">
              <span className="roll-char__top">{char === " " ? "\u00A0" : char}</span>
              <span className="roll-char__bot">{char === " " ? "\u00A0" : char}</span>
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Minimal borderless plain-text header with kinetic letter-roll hover animations,
 * live Astana time, availability indicator, and quick jump links.
 */
export function JourneyNav({ stage, visible, onJumpToProgress }: JourneyNavProps) {
  const [clockText, setClockText] = useState<string>("");

  useEffect(() => {
    const update = () => setClockText(formatAstanaTime(new Date()));
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, []);

  const isHomeActive = stage === "home";
  const isWorksActive = stage === "works" || stage === "stack" || stage === "experience";
  const isAboutActive = stage === "contact";

  return (
    <header
      className={`site-nav ${visible ? "is-revealed" : "is-hidden"}`}
      aria-hidden={!visible}
    >
      <div className="nav-pill nav-pill--main">
        <button
          type="button"
          className="monogram-btn roll-trigger"
          onClick={() => onJumpToProgress(0)}
          aria-label="Return to Home"
        >
          <RollText text="247" />
        </button>

        <nav aria-label="Portfolio sections">
          <ul className="nav-links">
            <li>
              <button
                type="button"
                className={`nav-item roll-trigger ${isHomeActive ? "is-active" : ""}`}
                onClick={() => onJumpToProgress(0)}
              >
                <span className="nav-item__num">1</span>
                <RollText text="Home" />
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`nav-item roll-trigger ${isWorksActive ? "is-active" : ""}`}
                onClick={() => onJumpToProgress(0.28)}
              >
                <span className="nav-item__num">2</span>
                <RollText text="Works" />
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`nav-item roll-trigger ${isAboutActive ? "is-active" : ""}`}
                onClick={() => onJumpToProgress(1)}
              >
                <span className="nav-item__num">3</span>
                <RollText text="About" />
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <div className="nav-cluster">
        {clockText && (
          <div className="nav-pill nav-pill--clock" aria-label="Current time in Astana, Kazakhstan">
            <span className="clock-city">Astana, Kazakhstan</span>
            <span className="clock-time">— {clockText} GMT+5</span>
          </div>
        )}

        <div className="nav-pill nav-pill--status">
          <span className="status-dot" aria-hidden />
          <span>Open to new roles</span>
        </div>

        <button
          type="button"
          className="nav-pill nav-pill--cta roll-trigger"
          onClick={() => onJumpToProgress(1)}
        >
          <RollText text="Contact Me" />
          <SquareArrowOutUpRight size={14} strokeWidth={1.8} aria-hidden />
        </button>
      </div>
    </header>
  );
}
