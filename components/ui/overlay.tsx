"use client";

import { ArrowDown, ArrowUp, ArrowUpRight, Download, Mail } from "lucide-react";
import { profile } from "@/lib/profile";

type OverlayProps = {
  introComplete: boolean;
  heroVisible: boolean;
  onExploreWorks: () => void;
  onReplayJourney: () => void;
};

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
  onExploreWorks,
  onReplayJourney,
}: OverlayProps) {
  const heroStateClass = !introComplete
    ? "is-pending"
    : heroVisible
      ? "is-revealed"
      : "is-exiting";

  return (
    <main className="scroll-story">
      {/* Pinned Home Hero Copy — disappears letter-by-letter in place on scroll */}
      <div className={`home-hero-stage ${heroStateClass}`} aria-hidden={!heroVisible}>
        <div className="home-hero">
          <h1 className="home-hero__title">
            <span className="sr-only">Hi, I&apos;m Vlad!</span>
            <RevealLetters
              text="Hi, I'm "
              baseDelayMs={60}
              stepMs={32}
              outBaseMs={0}
              outStepMs={12}
            />
            <span className="home-hero__name roll-trigger">
              <RevealLetters
                text="Vlad"
                baseDelayMs={316}
                stepMs={32}
                outBaseMs={96}
                outStepMs={12}
                rollOnHover
              />
            </span>
            <RevealLetters
              text="!"
              baseDelayMs={444}
              stepMs={32}
              outBaseMs={144}
              outStepMs={12}
            />
          </h1>
          <p className="home-hero__subtitle">
            <span className="sr-only">
              I&apos;m a Frontend Engineer | Designer based in Astana, KZ
            </span>
            <span className="home-hero__line" aria-hidden="true">
              <RevealLetters
                text="I'm a "
                baseDelayMs={470}
                stepMs={18}
                outBaseMs={80}
                outStepMs={7}
              />
              <RevealLetters
                text="Frontend Engineer"
                baseDelayMs={580}
                stepMs={18}
                outBaseMs={120}
                outStepMs={7}
                className="home-hero__role"
              />
              <span className="hero-char home-hero__sep">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "900ms",
                      "--out-delay": "240ms",
                    } as React.CSSProperties
                  }
                >
                  |
                </span>
              </span>
              <RevealLetters
                text="Designer"
                baseDelayMs={940}
                stepMs={18}
                outBaseMs={260}
                outStepMs={7}
                className="home-hero__role"
              />
            </span>
            <span className="home-hero__line" aria-hidden="true">
              <RevealLetters
                text="based in Astana, KZ"
                baseDelayMs={1120}
                stepMs={18}
                outBaseMs={160}
                outStepMs={7}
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
                baseDelayMs={1480}
                stepMs={18}
                outBaseMs={210}
                outStepMs={7}
                rollOnHover
              />
              <span className="hero-char home-hero__cv-icon" aria-hidden="true">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "1760ms",
                      "--out-delay": "315ms",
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
                baseDelayMs={1760}
                stepMs={18}
                outBaseMs={260}
                outStepMs={7}
                rollOnHover
              />
              <span className="hero-char home-hero__cv-icon home-hero__works-icon" aria-hidden="true">
                <span
                  className="hero-char__inner"
                  style={
                    {
                      "--in-delay": "1910ms",
                      "--out-delay": "330ms",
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

      {/* Launch + Empty Chapter 01: Projects */}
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

      {/* Empty Chapter 02: Stack */}
      <section
        id="stack"
        className="story-section story-section--chapter"
        data-section="stack"
        aria-labelledby="chapter-stack"
      >
        <div className="flight-chapter flight-chapter--right">
          <span className="flight-chapter__index">02</span>
          <h2 id="chapter-stack" className="flight-chapter__title">
            Stack
          </h2>
        </div>
      </section>

      {/* Empty Chapter 03: Work Experience */}
      <section
        id="experience"
        className="story-section story-section--chapter"
        data-section="experience"
        aria-labelledby="chapter-experience"
      >
        <div className="flight-chapter flight-chapter--left">
          <span className="flight-chapter__index">03</span>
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
            <span className="flight-chapter__index">04 · Contact</span>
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
