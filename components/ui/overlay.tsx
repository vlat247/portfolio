"use client";

import { useEffect, useState } from "react";
import { projects, type Project } from "@/lib/projects";

type OverlayProps = {
  activeSection: "home" | "works" | "about";
  activeProject: Project | null;
};

const navItems = [
  { id: "home", label: "Home" },
  { id: "works", label: "Works" },
  { id: "about", label: "About" },
] as const;

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Clock() {
  const [time, setTime] = useState("");

  useEffect(() => {
    const format = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
      );
    };
    format();
    const id = window.setInterval(format, 1000 * 20);
    return () => window.clearInterval(id);
  }, []);

  return <span className="clock" aria-label="Local time">{time || "--:--"}</span>;
}

export function Overlay({ activeSection, activeProject }: OverlayProps) {
  return (
    <>
      <header className="site-nav">
        <div className="brand-mark">
          <span className="brand-mark__name">vlat247</span>
          <span className="brand-mark__role">developer / mathematician</span>
        </div>

        <nav aria-label="Primary">
          <ul className="nav-links">
            {navItems.map((item) => (
              <li key={item.id}>
                <button
                  className={`nav-link ${activeSection === item.id ? "is-active" : ""}`}
                  onClick={() => scrollToId(item.id)}
                  aria-current={activeSection === item.id ? "true" : undefined}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="nav-meta">
          <Clock />
          <a className="contact-pill" href="mailto:hello@vlat.dev">
            Say hello
          </a>
        </div>
      </header>

      <main className="scroll-story">
        <section id="home" className="story-section story-section--home" data-section="home">
          <div className="section-inner section-inner--home">
            <p className="eyebrow">A small story in orbit</p>
            <h1 className="home-title">Drifting, building, listening.</h1>
            <p className="home-copy">
              I&rsquo;m Vladislav — a developer and mathematics student who likes making
              things that feel a little alive. Scroll to follow the bear.
            </p>
            <div className="scroll-hint" aria-hidden>
              <span className="scroll-hint__line" />
              <span>Scroll</span>
            </div>
          </div>
        </section>

        <section id="works" className="story-section story-section--works" data-section="works">
          <div className="works-overlay">
            <div className="works-heading">
              <p className="eyebrow">Selected works</p>
              <h2>Little worlds along the road.</h2>
              <p>
                Each stop is a project. Hover a place on the asteroid to take a closer look.
              </p>
            </div>

            <div className="project-card" aria-live="polite">
              {activeProject ? (
                <>
                  <p className="project-card__index">{activeProject.index} / 03</p>
                  <h3 className="project-card__name">{activeProject.name}</h3>
                  <p className="project-card__desc">{activeProject.description}</p>
                  <ul className="project-card__stack">
                    {activeProject.stack.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <div className="project-card__links">
                    <a className="project-card__link" href={activeProject.liveUrl} target="_blank" rel="noreferrer">
                      Live demo
                    </a>
                    <a className="project-card__link" href={activeProject.githubUrl} target="_blank" rel="noreferrer">
                      GitHub
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <p className="project-card__index">The road</p>
                  <h3 className="project-card__name">Three stops</h3>
                  <p className="project-card__hint">
                    {projects.map((p) => p.name).join(" · ")}
                    <br />
                    Hover a building on the map to see the details.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        <section id="about" className="story-section story-section--about" data-section="about">
          <div className="about-layout">
            <div className="about-copy">
              <p className="eyebrow">About</p>
              <h2>Resting, but curious.</h2>
              <p className="about-lead">
                I&rsquo;m Vladislav Solomonov, a developer and mathematics student at
                Nazarbayev University. I like building interfaces that feel thoughtful,
                a bit playful, and technically honest.
              </p>
              <div className="about-cols">
                <div>
                  <span className="about-label">Education</span>
                  <ul className="about-list">
                    <li>Nazarbayev University</li>
                    <li>Mathematics</li>
                  </ul>
                </div>
                <div>
                  <span className="about-label">Skills</span>
                  <ul className="about-list">
                    <li>TypeScript / React / Next.js</li>
                    <li>Three.js / WebGL / GLSL</li>
                    <li>GSAP / motion</li>
                    <li>Creative development</li>
                  </ul>
                </div>
                <div>
                  <span className="about-label">Interests</span>
                  <ul className="about-list">
                    <li>Math &amp; visual systems</li>
                    <li>Music &amp; sound</li>
                    <li>Indie game aesthetics</li>
                  </ul>
                </div>
                <div>
                  <span className="about-label">Currently</span>
                  <ul className="about-list">
                    <li>Building playful web experiences</li>
                    <li>Open to interesting projects</li>
                  </ul>
                </div>
              </div>

              <div className="about-links">
                <a className="about-link" href="https://github.com/vlat247" target="_blank" rel="noreferrer">GitHub</a>
                <a className="about-link" href="https://t.me/vlat247" target="_blank" rel="noreferrer">Telegram</a>
                <a className="about-link" href="mailto:hello@vlat.dev">Email</a>
              </div>
            </div>
            <div className="about-spacer" aria-hidden />
          </div>
        </section>
      </main>

      <footer className="footer-note">
        <span>© {new Date().getFullYear()} Vladislav Solomonov</span>
        <span>Made with Next.js, Three.js &amp; GSAP</span>
      </footer>
    </>
  );
}
