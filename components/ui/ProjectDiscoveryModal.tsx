"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight, Code2, X } from "lucide-react";
import type { Project } from "@/lib/projects";
import { drawPixelLandmark } from "@/components/scene/PixelWorld";

type ProjectDiscoveryPanelProps = {
  project: Project | null;
  projects: Project[];
  onClose: () => void;
  onJumpToProject: (index: number) => void;
};

/** Renders a live pixel-art landmark preview when no custom project screenshot is set. */
function PixelLandmarkCanvas({ project }: { project: Project }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 136;
    const h = 76;
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = false;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const t = reduced ? 0 : now * 0.001;

      // Starry purple backdrop
      ctx.fillStyle = "#0e0920";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#1a1238";
      ctx.fillRect(0, 22, w, 32);
      ctx.fillStyle = "#261b4d";
      ctx.fillRect(0, 44, w, 32);

      // Tiny twinkling stars
      const starCoords = [
        [14, 12],
        [34, 8],
        [58, 16],
        [88, 10],
        [114, 15],
        [124, 28],
        [20, 32],
        [104, 34],
      ];
      starCoords.forEach(([sx, sy], idx) => {
        ctx.fillStyle =
          Math.sin(t * 2.5 + idx) > 0 ? "#f8fafc" : "rgba(216, 180, 254, 0.5)";
        ctx.fillRect(sx, sy, 1, 1);
      });

      // Lunar terrain platform
      ctx.fillStyle = "#352e59";
      ctx.fillRect(10, 56, w - 20, 14);
      ctx.fillStyle = "#4c437a";
      ctx.fillRect(16, 54, w - 32, 8);
      ctx.fillStyle = "#9c96bd";
      ctx.fillRect(24, 60, w - 48, 5);

      drawPixelLandmark(ctx, project.locationType, w / 2, 57, project.color, t, true);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [project]);

  return (
    <canvas
      ref={ref}
      className="rpg-panel__preview-canvas"
      aria-label={`${project.locationLabel} pixel-art landmark`}
    />
  );
}

/**
 * Pokémon-RPG-inspired Project Discovery Panel shown when the astronaut bear
 * approaches or the visitor clicks a destination along the pixel-art road.
 */
export function ProjectDiscoveryPanel({
  project,
  projects,
  onClose,
  onJumpToProject,
}: ProjectDiscoveryPanelProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  // Place panel opposite the building's side on the asteroid (even index = left building -> right panel;
  // odd index = right building -> left panel) so the landmark stays unobstructed.
  const projectIndex = projects.findIndex((p) => p.id === project.id);
  const panelOnLeft = projectIndex % 2 === 1;

  return (
    <aside
      className={`rpg-panel ${panelOnLeft ? "rpg-panel--left" : "rpg-panel--right"}`}
      role="dialog"
      aria-modal="false"
      aria-labelledby="rpg-panel-title"
      style={{ "--accent": project.color } as React.CSSProperties}
    >
      <div className="rpg-panel__chrome">
        <div className="rpg-panel__header">
          <span className="rpg-panel__badge">
            <span className="rpg-panel__dot" aria-hidden />
            {project.index} · {project.locationLabel}
          </span>
          <button
            type="button"
            className="rpg-panel__close"
            onClick={onClose}
            aria-label="Close project panel and continue journey"
          >
            <X size={14} />
          </button>
        </div>

        <div className="rpg-panel__media">
          {project.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.image}
              alt={`${project.name} preview`}
              className="rpg-panel__image"
            />
          ) : (
            <PixelLandmarkCanvas project={project} />
          )}
        </div>

        <h3 id="rpg-panel-title" className="rpg-panel__title">
          {project.name}
        </h3>
        <p className="rpg-panel__desc">{project.description}</p>

        <ul className="rpg-panel__stack" aria-label="Technologies used">
          {project.stack.map((tech) => (
            <li key={tech} className="rpg-panel__tag">
              {tech}
            </li>
          ))}
        </ul>

        <div className="rpg-panel__actions">
          <a
            href={project.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rpg-btn rpg-btn--primary"
          >
            <span>View Live</span>
            <ArrowUpRight size={13} />
          </a>
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rpg-btn rpg-btn--ghost"
          >
            <Code2 size={13} />
            <span>Source Code</span>
          </a>
        </div>

        <div className="rpg-panel__footer">
          <div className="rpg-panel__waypoints" role="navigation" aria-label="Jump to project">
            {projects.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`rpg-waypoint ${p.id === project.id ? "is-active" : ""}`}
                onClick={() => onJumpToProject(idx)}
                title={`${p.index} ${p.name}`}
                aria-label={`Jump to ${p.name}`}
              >
                {p.index}
              </button>
            ))}
          </div>
          <button type="button" className="rpg-panel__continue" onClick={onClose}>
            Continue journey →
          </button>
        </div>
      </div>
    </aside>
  );
}
