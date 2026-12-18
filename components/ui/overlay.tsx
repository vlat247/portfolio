"use client";

import { ArrowDown, ArrowUp, ArrowUpRight, Mail } from "lucide-react";
import { profile } from "@/lib/profile";
import { projects } from "@/lib/projects";

type OverlayProps = {
  introComplete: boolean;
  heroVisible: boolean;
  worksStarsActive: boolean;
  selectedProjectId: string | null;
  activeStackIdx: number;
  experienceActive: boolean;
  contactReady: boolean;
  worksTextRef: React.RefObject<HTMLDivElement | null>;
  stackTextRef: React.RefObject<HTMLDivElement | null>;
  expTextRef: React.RefObject<HTMLDivElement | null>;
  onExploreWorks: () => void;
  onReplayJourney: () => void;
};

const STACK_TOOLS = ["Next.js", "Notion", "Canva", "Figma", "ChatGPT", "Claude"] as const;

/**
 * Splits a plain subtitle line into words whose brightness illuminates progressively
 * left-to-right from the parent container's `--fill` CSS custom property (0 -> 1).
 */
function ScrollHighlightText({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <span
      className="scroll-hl"
      style={{ "--total": words.length } as React.CSSProperties}
    >
      {words.map((word, idx) => (
        <span key={idx}>
          <span
            className="scroll-hl__word"
            style={{ "--idx": idx } as React.CSSProperties}
          >
            {word}
          </span>
          {idx < words.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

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
  worksStarsActive,
  selectedProjectId,
  activeStackIdx,
  experienceActive,
  contactReady,
  worksTextRef,
  stackTextRef,
  expTextRef,
  onExploreWorks,
  onReplayJourney,
}: OverlayProps) {
  const heroStateClass = !introComplete
    ? "is-pending"
    : heroVisible
      ? "is-revealed"
      : "is-exiting";
  const stackDialogueOpen = activeStackIdx >= 0;
  const activeProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;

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

      {/* Silent runway for 3D Project Stars fly-through (hover any star for plain-text description) */}
      <section
        id="works"
        className="story-section story-section--works-stars"
        data-section="works"
        aria-label="Projects"
      />

      {/* Plain-text bottom readout while flying through the 3D Project Stars */}
      <div
        ref={worksTextRef}
        className={`game-dialogue game-dialogue--project ${worksStarsActive ? "is-visible" : ""}`}
        aria-hidden={!worksStarsActive}
        aria-live="polite"
      >
        {activeProject ? (
          <div className="game-dialogue__project">
            <p className="game-dialogue__text">
              <span className="game-dialogue__project-name">{activeProject.name}</span>
              <span className="game-dialogue__sep"> — </span>
              <span className="game-dialogue__lead">{activeProject.description}</span>
            </p>
            <div className="game-dialogue__links">
              {activeProject.liveUrl ? (
                <a
                  href={activeProject.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="game-dialogue__link"
                  tabIndex={worksStarsActive ? 0 : -1}
                >
                  <span>live</span>
                  <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden />
                </a>
              ) : null}
              <a
                href={activeProject.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="game-dialogue__link"
                tabIndex={worksStarsActive ? 0 : -1}
              >
                <span>github</span>
                <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden />
              </a>
            </div>
          </div>
        ) : (
          <p className="game-dialogue__text">
            <ScrollHighlightText text="Here's a collection of my projects so far — hover any star." />
          </p>
        )}
      </div>

      {/* Open-space breathing gap between the constellation stars and the stack tools */}
      <section
        className="story-section story-section--gap"
        aria-hidden
      />

      {/* Silent runway for 3D Stack Icons fly-through (driven by bottom game dialogue) */}
      <section
        id="stack"
        className="story-section story-section--stack"
        data-section="stack"
        aria-label="Tools and stack"
      />

      {/* Plain game-subtitle line revealed at the bottom during the 3D Stack icon fly-through */}
      <div
        ref={stackTextRef}
        className={`game-dialogue ${stackDialogueOpen ? "is-visible" : ""}`}
        aria-hidden={!stackDialogueOpen}
        aria-live="polite"
      >
        <p
          className="game-dialogue__text scroll-hl"
          style={{ "--total": STACK_TOOLS.length + 3 } as React.CSSProperties}
        >
          <span className="scroll-hl__word" style={{ "--idx": 0 } as React.CSSProperties}>
            I
          </span>{" "}
          <span className="scroll-hl__word" style={{ "--idx": 1 } as React.CSSProperties}>
            use
          </span>{" "}
          {STACK_TOOLS.map((tool, idx) => {
            const isActive = idx === activeStackIdx;
            const isLast = idx === STACK_TOOLS.length - 1;
            const isSecondLast = idx === STACK_TOOLS.length - 2;
            const wordIdx = isLast ? idx + 3 : idx + 2;
            return (
              <span key={tool}>
                <span
                  className={`scroll-hl__word game-dialogue__tool ${isActive ? "is-active" : ""}`}
                  style={{ "--idx": wordIdx } as React.CSSProperties}
                >
                  {tool}
                  {isLast ? "." : ","}
                </span>
                {isLast ? "" : isSecondLast ? (
                  <>
                    {" "}
                    <span
                      className="scroll-hl__word"
                      style={{ "--idx": wordIdx + 1 } as React.CSSProperties}
                    >
                      and
                    </span>{" "}
                  </>
                ) : (
                  " "
                )}
              </span>
            );
          })}
        </p>
      </div>

      {/* Silent runway for the bear's pull-back 360 loop-de-loop stunt right after tools */}
      <section
        id="loop"
        className="story-section story-section--loop"
        data-section="loop"
        aria-hidden
      />

      {/* Silent runway for Work Experience cosmic subtitle */}
      <section
        id="experience"
        className="story-section story-section--chapter"
        data-section="experience"
        aria-label="Work experience"
      />

      {/* Plain game-subtitle line revealed at the bottom during the experience stretch */}
      <div
        ref={expTextRef}
        className={`game-dialogue ${experienceActive ? "is-visible" : ""}`}
        aria-hidden={!experienceActive}
        aria-live="polite"
      >
        <p className="game-dialogue__text">
          <ScrollHighlightText text="I've been working since summer '25 — building independent projects, interfaces, and web experiments." />
        </p>
      </div>

      {/* Final Screen scroll anchor */}
      <section
        id="contact"
        className="story-section story-section--contact"
        data-section="contact"
        aria-labelledby="contact-title"
      />

      {/* Pinned Contact Stage — animates in smoothly once the bear settles into its final hover */}
      <div
        className={`final-contact-stage ${contactReady ? "is-revealed" : ""}`}
        aria-hidden={!contactReady}
      >
        <div className="final-contact">
          <div className="final-contact__panel">
            <span
              className="flight-chapter__index contact-reveal"
              style={{ "--reveal-delay": "0ms" } as React.CSSProperties}
            >
              Contact
            </span>
            <h2
              id="contact-title"
              className="final-contact__title contact-reveal"
              style={{ "--reveal-delay": "70ms" } as React.CSSProperties}
            >
              Let&apos;s build something memorable.
            </h2>
            <p
              className="final-contact__sub contact-reveal"
              style={{ "--reveal-delay": "150ms" } as React.CSSProperties}
            >
              I value the creative freedom this field offers, and I believe you should love what
              you do and pursue it with passion. We are the blacksmiths of our own fate.
            </p>

            <div
              className="final-contact__primary contact-reveal"
              style={{ "--reveal-delay": "230ms" } as React.CSSProperties}
            >
              <a
                href={`mailto:${profile.contact.email}`}
                className="final-contact__email"
                tabIndex={contactReady ? 0 : -1}
              >
                <Mail size={18} strokeWidth={1.8} />
                <span>{profile.contact.email}</span>
                <ArrowUpRight size={17} strokeWidth={1.8} />
              </a>
            </div>
          </div>

          {/* Open right side keeps the hovering rocket & streaming stars unobstructed */}
          <div className="final-contact__spacer" aria-hidden />
        </div>

        {/* Copyright & Back to orbit pinned cleanly in the bottom-left corner */}
        <footer
          className="final-contact__footer contact-reveal"
          style={{ "--reveal-delay": "300ms" } as React.CSSProperties}
        >
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <button
            type="button"
            className="replay-btn"
            onClick={onReplayJourney}
            tabIndex={contactReady ? 0 : -1}
          >
            <ArrowUp size={13} />
            <span>Back to orbit</span>
          </button>
        </footer>

        {/* Social links tucked cleanly into the bottom-right corner beneath the hovering rocket */}
        <div
          className="final-contact__socials contact-reveal"
          style={{ "--reveal-delay": "340ms" } as React.CSSProperties}
        >
          {profile.contact.socials.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target={link.external ? "_blank" : undefined}
              rel={link.external ? "noopener noreferrer" : undefined}
              className="final-contact__social"
              tabIndex={contactReady ? 0 : -1}
            >
              <span>{link.label}</span>
              <ArrowUpRight size={13} aria-hidden />
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
