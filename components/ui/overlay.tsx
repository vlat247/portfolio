"use client";

import { ArrowDown, ArrowUp, ArrowUpRight, Download, Mail } from "lucide-react";
import { profile } from "@/lib/profile";

type OverlayProps = {
  introComplete: boolean;
  heroVisible: boolean;
  activeStackIdx: number;
  onExploreWorks: () => void;
  onReplayJourney: () => void;
};

const STACK_TOOLS = ["Next.js", "Notion", "Canva", "Figma", "ChatGPT", "Claude"] as const;

/**
 * Splits text into word-safe inline letter spans with separate enter & exit
 * delays, plus optional staggered hover letter-roll.
 */
function RevealLetters({
  text,
  baseDelayMs = 0,
  stepMs = 24,
  outBaseMs = 0,
  outStepMs = 9,
  rollOnHover = false,
  className,
}: {
  text: string;
  baseDelayMs?: number;
  stepMs?: number;
  outBaseMs?: number;
  outStepMs?: number;
  rollOnHover?: boolean;
  className?: string;
}) {
  const words = text.split(" ");
  const wordOffsets = words.reduce<number[]>((acc, _, idx) => {
    acc.push(idx === 0 ? 0 : acc[idx - 1] + words[idx - 1].length + 1);
    return acc;
  }, []);

  return (
    <span className={className} aria-hidden="true">
      {words.map((word, wIdx) => {
        const startOffset = wordOffsets[wIdx];
        const hasTrailingSpace = wIdx < words.length - 1;

        return (
          <span key={wIdx} className="hero-word">
            {Array.from(word).map((char, cIdx) => {
              const charIdx = startOffset + cIdx;
              const inDelay = baseDelayMs + charIdx * stepMs;
              const outDelay = outBaseMs + charIdx * outStepMs;
              return (
                <span key={cIdx} className="hero-char">
                  <span
                    className="hero-char__inner"
                    style={
                      {
                        "--in-delay": `${inDelay}ms`,
                        "--out-delay": `${outDelay}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {rollOnHover ? (
                      <span
                        className="roll-char"
                        style={{ "--i": charIdx } as React.CSSProperties}
                      >
                        <span className="roll-char__inner">
                          <span className="roll-char__top">{char}</span>
                          <span className="roll-char__bot">{char}</span>
                        </span>
                      </span>
                    ) : (
                      char
                    )}
                  </span>
                </span>
              );
            })}
            {hasTrailingSpace ? "\u00A0" : null}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Scroll-story pacing across the cosmic rocket flight:
 * - Home: Pinned letter-by-letter hero over moon + vibin' bear
 * - Launch + Projects (empty placeholder)
 * - Stack (empty placeholder)
 * - Work Experience (empty placeholder)
 * - Contact (final screen — rocket hovers steadily on the right while stars keep flying backward)
 */
export function Overlay({
  introComplete,
  heroVisible,
  activeStackIdx,
  onExploreWorks,
  onReplayJourney,
}: OverlayProps) {
  const heroStateClass = !introComplete
    ? "is-pending"
    : heroVisible
      ? "is-revealed"
      : "is-exiting";
  const stackDialogueOpen = activeStackIdx >= 0;

  return (
    <main className="scroll-story">
      {/* Pinned Home Hero Copy — disappears letter-by-letter in place on scroll */}
      <div className={`home-hero-stage ${heroStateClass}`} aria-hidden={!heroVisible}>
        <div className="home-hero">
          <h1 className="home-hero__title">
            <span className="sr-only">Hi, I&apos;m Vlad!</span>
            <RevealLetters
              text="Hi, I'm "
              baseDelayMs={0}
              stepMs={14}
              outBaseMs={0}
              outStepMs={8}
            />
            <span className="home-hero__name roll-trigger">
              <RevealLetters
                text="Vlad"
                baseDelayMs={110}
                stepMs={14}
                outBaseMs={60}
                outStepMs={8}
                rollOnHover
              />
            </span>
            <RevealLetters
              text="!"
              baseDelayMs={166}
              stepMs={14}
              outBaseMs={90}
              outStepMs={8}
            />
          </h1>
          <p className="home-hero__subtitle">
            <span className="sr-only">
              I&apos;m a Frontend Engineer | Designer based in Astana, KZ
            </span>
            <span className="home-hero__line" aria-hidden="true">
              <RevealLetters
                text="I'm a "
                baseDelayMs={110}
                stepMs={7}
                outBaseMs={45}
                outStepMs={5}
              />
              <RevealLetters
                text="Frontend Engineer"
                baseDelayMs={150}
                stepMs={7}
                outBaseMs={75}
                outStepMs={5}
                className="home-hero__role"
              />
              <span className="hero-char home-hero__sep">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "275ms",
                      "--out-delay": "155ms",
                    } as React.CSSProperties
                  }
                >
                  |
                </span>
              </span>
              <RevealLetters
                text="Designer"
                baseDelayMs={290}
                stepMs={7}
                outBaseMs={165}
                outStepMs={5}
                className="home-hero__role"
              />
            </span>
            <span className="home-hero__line" aria-hidden="true">
              <RevealLetters
                text="based in Astana, KZ"
                baseDelayMs={235}
                stepMs={7}
                outBaseMs={100}
                outStepMs={5}
                className="home-hero__location"
              />
            </span>
          </p>

          <div className="home-hero__cv-wrap">
            <a
              href={profile.contact.resumeUrl}
              target={profile.contact.resumeUrl.startsWith("http") ? "_blank" : undefined}
              rel={
                profile.contact.resumeUrl.startsWith("http")
                  ? "noopener noreferrer"
                  : undefined
              }
              className="home-hero__cv roll-trigger"
              tabIndex={heroVisible ? 0 : -1}
            >
              <span className="sr-only">Check out my CV</span>
              <RevealLetters
                text="Check out my CV"
                baseDelayMs={310}
                stepMs={7}
                outBaseMs={130}
                outStepMs={5}
                rollOnHover
              />
              <span className="hero-char home-hero__cv-icon" aria-hidden="true">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "420ms",
                      "--out-delay": "205ms",
                    } as React.CSSProperties
                  }
                >
                  <ArrowUpRight size={17} strokeWidth={1.9} />
                </span>
              </span>
            </a>

            <button
              type="button"
              onClick={onExploreWorks}
              className="home-hero__cv home-hero__works roll-trigger"
              tabIndex={heroVisible ? 0 : -1}
            >
              <span className="sr-only">My Works</span>
              <RevealLetters
                text="My Works"
                baseDelayMs={370}
                stepMs={7}
                outBaseMs={160}
                outStepMs={5}
                rollOnHover
              />
              <span className="hero-char home-hero__cv-icon home-hero__works-icon" aria-hidden="true">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "440ms",
                      "--out-delay": "215ms",
                    } as React.CSSProperties
                  }
                >
                  <ArrowDown size={16} strokeWidth={1.9} />
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Home scroll anchor */}
      <section id="home" className="story-section story-section--home" data-section="home" />

      {/* Dedicated silent launch runway so the bear finishes jumping & blasting off before Projects appears */}
      <section
        id="launch"
        className="story-section story-section--launch"
        data-section="launch"
        aria-hidden
      />

      {/* Empty Chapter 01: Projects */}
      <section
        id="works"
        className="story-section story-section--chapter"
        data-section="works"
        aria-labelledby="chapter-projects"
      >
        <div className="flight-chapter flight-chapter--left">
          <span className="flight-chapter__index">01</span>
          <h2 id="chapter-projects" className="flight-chapter__title">
            Projects
          </h2>
        </div>
      </section>

      {/* Silent runway for 3D Stack Icons fly-through (driven by bottom game dialogue) */}
      <section
        id="stack"
        className="story-section story-section--chapter"
        data-section="stack"
        aria-label="Tools and stack"
      />

      {/* Plain game-subtitle line revealed at the bottom during the 3D Stack icon fly-through */}
      <div
        className={`game-dialogue ${stackDialogueOpen ? "is-visible" : ""}`}
        aria-hidden={!stackDialogueOpen}
        aria-live="polite"
      >
        <p className="game-dialogue__text">
          <span className="game-dialogue__lead">I use </span>
          {STACK_TOOLS.map((tool, idx) => {
            const isActive = idx === activeStackIdx;
            const isLast = idx === STACK_TOOLS.length - 1;
            const isSecondLast = idx === STACK_TOOLS.length - 2;
            return (
              <span key={tool}>
                <span className={`game-dialogue__tool ${isActive ? "is-active" : ""}`}>
                  {tool}
                </span>
                {isLast ? "." : isSecondLast ? ", and " : ", "}
              </span>
            );
          })}
        </p>
      </div>

      {/* Empty Chapter 02: Work Experience */}
      <section
        id="experience"
        className="story-section story-section--chapter"
        data-section="experience"
        aria-labelledby="chapter-experience"
      >
        <div className="flight-chapter flight-chapter--left">
          <span className="flight-chapter__index">02</span>
          <h2 id="chapter-experience" className="flight-chapter__title">
            Work Experience
          </h2>
        </div>
      </section>

      {/* Final Screen: Rocket hovers calmly on the right while stars stream back — Contact Info on left */}
      <section
        id="contact"
        className="story-section story-section--contact"
        data-section="contact"
        aria-labelledby="contact-title"
      >
        <div className="final-contact">
          <div className="final-contact__panel">
            <span className="flight-chapter__index">03 · Contact</span>
            <h2 id="contact-title" className="final-contact__title">
              Let&apos;s build something memorable.
            </h2>
            <p className="final-contact__sub">
              Frontend Engineer &amp; Designer based in Astana, Kazakhstan. Open to new roles,
              freelance collaborations, and creative experiments.
            </p>

            <div className="final-contact__primary">
              <a
                href={`mailto:${profile.contact.email}`}
                className="final-contact__email"
              >
                <Mail size={18} strokeWidth={1.8} />
                <span>{profile.contact.email}</span>
                <ArrowUpRight size={17} strokeWidth={1.8} />
              </a>

              <a
                href={profile.contact.resumeUrl}
                download
                className="final-contact__cv"
              >
                <Download size={15} strokeWidth={1.8} />
                <span>{profile.contact.resumeLabel}</span>
              </a>
            </div>

            <div className="final-contact__socials">
              {profile.contact.socials.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  className="final-contact__social"
                >
                  <span>{link.label}</span>
                  <ArrowUpRight size={13} aria-hidden />
                </a>
              ))}
            </div>

            <footer className="final-contact__footer">
              <span>© {new Date().getFullYear()} {profile.name}</span>
              <button
                type="button"
                className="replay-btn"
                onClick={onReplayJourney}
              >
                <ArrowUp size={13} />
                <span>Back to orbit</span>
              </button>
            </footer>
          </div>

          {/* Open right side keeps the hovering rocket & streaming stars unobstructed */}
          <div className="final-contact__spacer" aria-hidden />
        </div>
      </section>
    </main>
  );
}
