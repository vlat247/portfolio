"use client";

import { useEffect, useRef } from "react";
import type { Project, ProjectLocationType } from "@/lib/projects";

export type PixelWorldProps = {
  progressRef: React.MutableRefObject<number>;
  projects: Project[];
  activeProjectId: string | null;
  dismissedProjectIdRef: React.MutableRefObject<string | null>;
  onDiscoverProject: (project: Project | null) => void;
  onSelectProject: (project: Project) => void;
};

type Vec2 = { x: number; y: number };

type IslandSpec = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  hasWater?: boolean;
  waterOffset?: Vec2;
  projectIndex?: number;
  isHome?: boolean;
  isStart?: boolean;
};

type LandmarkNode = {
  project: Project;
  x: number;
  y: number;
  roadX: number;
  roadY: number;
  u: number;
};

type StarSpec = {
  x: number;
  y: number;
  parallax: number;
  phase: number;
  size: number;
  color: string;
};

type FireflySpec = {
  x: number;
  y: number;
  phase: number;
  speed: number;
  color: string;
};

const PIXEL_ENTER_START = 0.19;
const PIXEL_ENTER_END = 0.25;
const PIXEL_EXIT_START = 0.79;
const PIXEL_EXIT_END = 0.855;

/** Compute global scroll progress [0..1] corresponding to a given project index. */
export function getProjectScrollProgress(index: number, total: number): number {
  if (total <= 0) return 0.5;
  const uStart = 0.18;
  const uEnd = 0.79;
  const u = total === 1 ? 0.5 : uStart + (index / (total - 1)) * (uEnd - uStart);
  return PIXEL_ENTER_END + u * (PIXEL_EXIT_START - PIXEL_ENTER_END);
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Nonlinear road progress curve that gently slows the bear down as it passes
 * each project landmark so discovery feels deliberate and unhurried.
 */
function easeRoadWithStops(rawU: number, stopUs: number[]): number {
  let u = clamp01(rawU);
  for (let i = 0; i < stopUs.length; i++) {
    const center = stopUs[i];
    const diff = u - center;
    const width = 0.065;
    if (Math.abs(diff) < width) {
      const n = diff / width; // -1..1
      // Gently compress slope near center (cubic plateau blend)
      const slowed = n * 0.55 + n * n * n * 0.45;
      u = center + slowed * width;
    }
  }
  return clamp01(u);
}

/** Draw a crisp integer pixel rectangle */
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draw a pixel-stepped ellipse (for islands, craters, ponds, soft glow pools) */
function pixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.fillStyle = color;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  const iry = Math.max(1, Math.round(ry));
  for (let dy = -iry; dy <= iry; dy++) {
    const t = dy / ry;
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)));
    if (span > 0) {
      ctx.fillRect(x0 - span, y0 + dy, span * 2, 1);
    }
  }
}

/** Draw a Pokémon-style cosmic pine / lunar tree */
function drawPixelTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  seed: number,
  variant: number,
) {
  const sway = Math.round(Math.sin(time * 1.8 + seed) * 0.7);
  const bx = Math.round(x);
  const by = Math.round(y);

  // Ground shadow
  pixelEllipse(ctx, bx, by + 1, 7, 3, "rgba(10, 6, 22, 0.5)");

  // Trunk
  px(ctx, bx - 2, by - 5, 4, 6, "#3a2847");
  px(ctx, bx - 1, by - 5, 2, 5, "#563b69");

  const dark = variant === 0 ? "#1f2a52" : "#2d1f54";
  const mid = variant === 0 ? "#31447a" : "#4b3482";
  const lit = variant === 0 ? "#4f6ca8" : "#7857b8";
  const glow = variant === 0 ? "#93c5fd" : "#d8b4fe";

  // Layered pixel canopy
  px(ctx, bx - 7 + sway, by - 10, 14, 5, dark);
  px(ctx, bx - 6 + sway, by - 11, 12, 4, mid);
  px(ctx, bx - 5 + sway, by - 15, 10, 5, mid);
  px(ctx, bx - 4 + sway, by - 16, 8, 3, lit);
  px(ctx, bx - 3 + sway, by - 19, 6, 4, lit);
  px(ctx, bx - 1 + sway, by - 21, 3, 2, glow);

  // Tiny twinkling stardust blossom on tree
  if (Math.sin(time * 2.5 + seed * 3) > 0.25) {
    px(ctx, bx + 2 + sway, by - 13, 1, 1, glow);
    px(ctx, bx - 3 + sway, by - 9, 1, 1, "#fde68a");
  }
}

/** Draw a glowing lunar crystal cluster */
function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  color: string,
  seed: number,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + seed);

  // Soft pixel glow pool
  ctx.save();
  ctx.globalAlpha = 0.16 + pulse * 0.12;
  pixelEllipse(ctx, bx, by - 3, 9, 5, color);
  ctx.restore();

  px(ctx, bx - 1, by - 8, 3, 8, color);
  px(ctx, bx, by - 10, 1, 2, "#ffffff");
  px(ctx, bx - 4, by - 5, 2, 5, color);
  px(ctx, bx + 3, by - 4, 2, 4, color);
  px(ctx, bx, by - 7, 1, 4, "#ffffff");
}

/** Draw a warm cosmic streetlamp along the road */
function drawLamp(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, seed: number) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const flicker = 0.85 + Math.sin(time * 5 + seed) * 0.12;

  // Glow halo
  ctx.save();
  ctx.globalAlpha = 0.14 * flicker;
  pixelEllipse(ctx, bx, by - 13, 12, 9, "#fcd34d");
  ctx.globalAlpha = 0.24 * flicker;
  pixelEllipse(ctx, bx, by - 13, 6, 5, "#fef08a");
  ctx.restore();

  // Ground shadow + post
  px(ctx, bx - 2, by, 4, 2, "rgba(10,6,22,0.45)");
  px(ctx, bx - 1, by - 12, 2, 12, "#464266");
  px(ctx, bx - 2, by - 13, 4, 1, "#6b6594");
  // Lantern glass
  px(ctx, bx - 1, by - 15, 2, 2, "#fef08a");
  px(ctx, bx - 2, by - 16, 4, 1, "#383454");
}

/**
 * Draw one of the 4 distinct pixel-art RPG project landmarks (or reusable type):
 * lab | workshop | observatory | facility
 */
export function drawPixelLandmark(
  ctx: CanvasRenderingContext2D,
  type: ProjectLocationType,
  x: number,
  y: number,
  accent: string,
  time: number,
  highlighted: boolean,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);

  // Soft accent ground aura when approached / hovered
  ctx.save();
  ctx.globalAlpha = highlighted ? 0.28 + pulse * 0.12 : 0.12;
  pixelEllipse(ctx, bx, by + 2, 26, 10, accent);
  ctx.restore();

  // Base building shadow
  pixelEllipse(ctx, bx, by + 2, 22, 7, "rgba(9, 6, 20, 0.55)");

  if (type === "lab") {
    // FUTURISTIC LABORATORY: sleek sci-fi dome, plasma tube, blinking dish
    px(ctx, bx - 20, by - 4, 40, 6, "#3b4266");
    px(ctx, bx - 18, by - 18, 36, 15, "#cbd5e1");
    px(ctx, bx - 18, by - 18, 36, 3, "#f1f5f9");
    px(ctx, bx - 18, by - 6, 36, 3, "#94a3b8");

    // Cyan laboratory glass dome on roof
    pixelEllipse(ctx, bx, by - 19, 13, 9, "#0284c7");
    pixelEllipse(ctx, bx, by - 20, 11, 7, "#38bdf8");
    px(ctx, bx - 6, by - 24, 5, 2, "#e0f2fe");

    // Glowing lab windows + plasma containment cylinder
    px(ctx, bx - 14, by - 13, 8, 5, "#0ea5e9");
    px(ctx, bx - 13, by - 12, 6, 3, "#bae6fd");
    px(ctx, bx + 6, by - 13, 8, 5, "#0ea5e9");
    px(ctx, bx + 7, by - 12, 6, 3, "#bae6fd");

    // Animated bubbling core in front door
    px(ctx, bx - 3, by - 12, 6, 10, "#1e293b");
    px(ctx, bx - 2, by - 11, 4, 8, pulse > 0.5 ? "#38bdf8" : "#7dd3fc");
    const bubbleY = by - 5 - Math.floor((time * 8) % 6);
    px(ctx, bx - 1, bubbleY, 2, 1, "#ffffff");

    // Blinking radar antenna
    px(ctx, bx + 13, by - 27, 2, 9, "#64748b");
    px(ctx, bx + 12, by - 29, 4, 2, pulse > 0.4 ? "#7dd3fc" : "#0369a1");
  } else if (type === "workshop") {
    // CREATIVE WORKSHOP: warm studio cottage, skylight, spinning weather vane
    px(ctx, bx - 19, by - 16, 38, 17, "#d6c8ba");
    px(ctx, bx - 19, by - 5, 38, 6, "#8c7f7a");
    // Timber frame posts
    px(ctx, bx - 19, by - 16, 3, 17, "#593e34");
    px(ctx, bx + 16, by - 16, 3, 17, "#593e34");
    px(ctx, bx - 19, by - 16, 38, 2, "#593e34");

    // Pitched indigo-terracotta studio roof
    for (let row = 0; row < 11; row++) {
      const w = 44 - row * 3;
      px(ctx, bx - w / 2, by - 17 - row, w, 1, row % 2 === 0 ? "#4a386b" : "#5d4685");
    }
    // Glowing amber skylight on roof
    px(ctx, bx - 5, by - 23, 10, 4, "#fbbf24");
    px(ctx, bx - 4, by - 22, 8, 2, "#fef3c7");

    // Warm blueprint windows & wooden door
    px(ctx, bx - 13, by - 12, 8, 6, "#fbbf24");
    px(ctx, bx - 12, by - 11, 6, 4, "#fef3c7");
    px(ctx, bx - 9, by - 12, 1, 6, "#593e34");
    px(ctx, bx + 6, by - 12, 8, 6, "#fbbf24");
    px(ctx, bx + 7, by - 11, 6, 4, "#fef3c7");
    px(ctx, bx - 3, by - 11, 6, 12, "#6b4433");
    px(ctx, bx + 1, by - 6, 1, 1, "#fde68a");

    // Spinning rooftop anemometer / weather vane
    px(ctx, bx + 12, by - 30, 2, 10, "#94a3b8");
    const spin = Math.round(Math.sin(time * 4.5) * 4);
    px(ctx, bx + 13 - Math.abs(spin), by - 31, Math.max(2, Math.abs(spin) * 2), 2, "#fcd34d");
  } else if (type === "observatory") {
    // STARLIGHT OBSERVATORY: cosmic dome, rotating telescope, neon star banner
    px(ctx, bx - 17, by - 14, 34, 15, "#3b3561");
    px(ctx, bx - 15, by - 14, 30, 12, "#524a82");
    px(ctx, bx - 18, by - 3, 36, 4, "#292347");

    // Large observatory dome
    pixelEllipse(ctx, bx, by - 15, 16, 13, "#6d5ca6");
    pixelEllipse(ctx, bx - 2, by - 17, 13, 10, "#8b78cc");
    // Dome slit
    px(ctx, bx + 2, by - 27, 4, 14, "#1a1433");

    // Telescope barrel poking out & gently nodding
    const nod = Math.round(Math.sin(time * 1.4) * 1.5);
    px(ctx, bx + 4, by - 26 + nod, 11, 3, "#e2e8f0");
    px(ctx, bx + 14, by - 27 + nod, 3, 5, "#f9a8d4");

    // Glowing arched entrance & neon star sign
    px(ctx, bx - 4, by - 10, 8, 11, "#1e1638");
    px(ctx, bx - 3, by - 9, 6, 9, "#f472b6");
    px(ctx, bx - 2, by - 8, 4, 7, "#fbcfe8");
    px(ctx, bx - 12, by - 10, 4, 4, pulse > 0.5 ? "#fde047" : "#f9a8d4");
    px(ctx, bx + 9, by - 10, 4, 4, pulse > 0.5 ? "#f9a8d4" : "#fde047");
  } else {
    // MYSTERIOUS RESEARCH FACILITY: runic monolith pillars + levitating crystal core
    px(ctx, bx - 20, by - 3, 40, 5, "#2b2447");
    px(ctx, bx - 16, by - 6, 32, 4, "#403769");

    // Flanking stone monoliths
    px(ctx, bx - 16, by - 24, 7, 20, "#4c4378");
    px(ctx, bx - 15, by - 24, 5, 18, "#635899");
    px(ctx, bx + 9, by - 24, 7, 20, "#4c4378");
    px(ctx, bx + 10, by - 24, 5, 18, "#635899");

    // Glowing runes on monoliths
    const runeColor = pulse > 0.45 ? "#ddd6fe" : "#a78bfa";
    px(ctx, bx - 13, by - 20, 2, 2, runeColor);
    px(ctx, bx - 13, by - 15, 2, 3, runeColor);
    px(ctx, bx + 11, by - 20, 2, 2, runeColor);
    px(ctx, bx + 11, by - 15, 2, 3, runeColor);

    // Levitating pulsing amethyst core in the center
    const floatY = Math.round(Math.sin(time * 2.8) * 2.2);
    ctx.save();
    ctx.globalAlpha = 0.25 + pulse * 0.15;
    pixelEllipse(ctx, bx, by - 16 + floatY, 9, 9, "#c4b5fd");
    ctx.restore();
    px(ctx, bx - 4, by - 19 + floatY, 8, 7, "#8b5cf6");
    px(ctx, bx - 2, by - 22 + floatY, 4, 13, "#c4b5fd");
    px(ctx, bx - 1, by - 20 + floatY, 2, 7, "#ffffff");
  }

  // Bouncing RPG discovery indicator above landmark
  const bob = Math.round(Math.sin(time * 4.2) * 2);
  const badgeY = by - 36 + bob;
  px(ctx, bx - 4, badgeY - 5, 8, 9, "#120d24");
  px(ctx, bx - 3, badgeY - 4, 6, 7, highlighted ? accent : "#3b3161");
  px(ctx, bx - 1, badgeY - 3, 2, 3, highlighted ? "#0b0816" : "#f8fafc");
  px(ctx, bx - 1, badgeY + 1, 2, 1, highlighted ? "#0b0816" : "#f8fafc");
}

/** Draw the Cozy Home Cottage at the end of the pixel road (mirrors the 3D CozyHome!) */
function drawCozyPixelHome(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const flicker = 0.85 + Math.sin(time * 4.5) * 0.12;

  // Warm golden aura around the home sanctuary
  ctx.save();
  ctx.globalAlpha = 0.2 * flicker;
  pixelEllipse(ctx, bx, by - 6, 36, 20, "#ffb86c");
  ctx.restore();

  pixelEllipse(ctx, bx, by + 3, 26, 8, "rgba(10, 6, 22, 0.55)");

  // Stone base + warm cream walls
  px(ctx, bx - 21, by - 4, 42, 6, "#6e7389");
  px(ctx, bx - 19, by - 19, 38, 16, "#e8dfd3");
  px(ctx, bx - 19, by - 19, 3, 16, "#5c463d");
  px(ctx, bx + 16, by - 19, 3, 16, "#5c463d");

  // Chimney + rising cozy pixel smoke puffs
  px(ctx, bx + 9, by - 32, 5, 11, "#787d91");
  px(ctx, bx + 8, by - 33, 7, 2, "#9ca3b8");
  for (let i = 0; i < 3; i++) {
    const cycle = (time * 0.45 + i * 0.33) % 1;
    const sx = bx + 11 + Math.round(Math.sin(cycle * 5 + i) * 3);
    const sy = by - 35 - Math.round(cycle * 14);
    ctx.save();
    ctx.globalAlpha = (1 - cycle) * 0.55;
    px(ctx, sx, sy, 3, 3, "#e2dff2");
    ctx.restore();
  }

  // Pitched twilight-violet roof
  for (let row = 0; row < 12; row++) {
    const w = 46 - row * 3;
    px(ctx, bx - w / 2, by - 20 - row, w, 1, row % 2 === 0 ? "#3c3457" : "#4c426e");
  }

  // Welcoming wooden door + glowing porch lantern
  px(ctx, bx - 9, by - 13, 7, 13, "#6e4d3b");
  px(ctx, bx - 4, by - 7, 1, 1, "#ffd166");
  px(ctx, bx - 1, by - 13, 3, 4, "#ffe6a8");

  // Warm glowing windows with cross mullions
  px(ctx, bx + 4, by - 14, 9, 7, "#ffbe55");
  px(ctx, bx + 5, by - 13, 7, 5, "#fff1c2");
  px(ctx, bx + 8, by - 14, 1, 7, "#5c463d");
  px(ctx, bx + 4, by - 11, 9, 1, "#5c463d");

  // Cozy pillow terrace right outside the door!
  pixelEllipse(ctx, bx - 18, by + 4, 8, 4, "#4b3f6b");
  pixelEllipse(ctx, bx - 18, by + 2, 6, 3, "#f5ede3");
  px(ctx, bx - 21, by - 1, 6, 2, "#e7d9f2");
}

/**
 * Draw our recognizable pixel-art Astronaut Polar Bear with black shades & headphones!
 */
function drawPixelBear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  walkPhase: number,
  facing: number, // -1 left, +1 right
  isMoving: boolean,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const step = isMoving ? Math.floor(walkPhase * 4) % 4 : 0;
  const bob = isMoving && (step === 1 || step === 3) ? -1 : 0;
  const leftFootDy = step === 1 ? -2 : step === 3 ? 1 : 0;
  const rightFootDy = step === 3 ? -2 : step === 1 ? 1 : 0;

  // Ground shadow
  pixelEllipse(ctx, bx, by + 1, 6, 2, "rgba(8, 5, 18, 0.55)");

  // Subtle dark outline halo for classic Pokémon overworld contrast
  px(ctx, bx - 6, by - 14 + bob, 12, 11, "#120e24");
  px(ctx, bx - 5, by - 21 + bob, 10, 9, "#120e24");

  // Legs + tiny black claws
  px(ctx, bx - 4, by - 4 + leftFootDy, 3, 4, "#e2e8f0");
  px(ctx, bx + 1, by - 4 + rightFootDy, 3, 4, "#e2e8f0");
  px(ctx, bx - 4, by - 1 + leftFootDy, 1, 1, "#090a0e");
  px(ctx, bx + 3, by - 1 + rightFootDy, 1, 1, "#090a0e");

  // Chunky white polar-bear torso & belly
  px(ctx, bx - 5, by - 13 + bob, 10, 9, "#edf2f7");
  px(ctx, bx - 4, by - 12 + bob, 8, 7, "#ffffff");

  // Arms swinging gently
  const armSwing = isMoving ? (step === 1 ? -1 : step === 3 ? 1 : 0) : 0;
  px(ctx, bx - 6, by - 12 + bob + armSwing, 2, 6, "#e2e8f0");
  px(ctx, bx + 4, by - 12 + bob - armSwing, 2, 6, "#e2e8f0");

  // Compact white polar-bear head + small white ears
  px(ctx, bx - 4, by - 20 + bob, 8, 7, "#ffffff");
  px(ctx, bx - 5, by - 20 + bob, 2, 2, "#edf2f7");
  px(ctx, bx + 3, by - 20 + bob, 2, 2, "#edf2f7");

  // Arched black over-ear headphones hovering cleanly over crown
  px(ctx, bx - 4, by - 22 + bob, 8, 1, "#141822");
  px(ctx, bx - 3, by - 23 + bob, 6, 1, "#434c64");
  px(ctx, bx - 6, by - 20 + bob, 2, 4, "#141822");
  px(ctx, bx + 4, by - 20 + bob, 2, 4, "#141822");
  px(ctx, bx - 6, by - 19 + bob, 1, 2, "#434c64");
  px(ctx, bx + 5, by - 19 + bob, 1, 2, "#434c64");

  // Cool black Wayfarer sunglasses + triangular nose (shifted slightly toward facing dir)
  const shift = facing >= 0 ? 1 : -1;
  px(ctx, bx - 3 + shift, by - 18 + bob, 7, 2, "#07080d");
  px(ctx, bx - 2 + shift, by - 18 + bob, 1, 1, "#7c8eb2"); // lens glint
  px(ctx, bx + shift, by - 15 + bob, 2, 1, "#07080d"); // nose
}

/**
 * Full-viewport interactive Pokémon-inspired cosmic Pixel-Art RPG World.
 * Runs only while visible (progress 0.18..0.86) for optimal GPU/CPU performance.
 */
export function PixelWorld({
  progressRef,
  projects,
  activeProjectId,
  dismissedProjectIdRef,
  onDiscoverProject,
  onSelectProject,
}: PixelWorldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeIdRef = useRef<string | null>(activeProjectId);
  const hoveredIdRef = useRef<string | null>(null);
  const screenLandmarksRef = useRef<
    { project: Project; sx: number; sy: number; r: number }[]
  >([]);

  useEffect(() => {
    activeIdRef.current = activeProjectId;
  }, [activeProjectId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Build reusable island chain dynamically from the projects array
    const islandSpacing = 275;
    const islands: IslandSpec[] = [];
    const roadWaypoints: Vec2[] = [];

    // Start arrival island
    islands.push({ cx: 95, cy: 138, rx: 82, ry: 40, isStart: true });
    roadWaypoints.push({ x: 55, y: 140 });
    roadWaypoints.push({ x: 145, y: 136 });

    // One floating island per project along a gently meandering cosmic trail
    projects.forEach((_, idx) => {
      const cx = 365 + idx * islandSpacing;
      const cy = idx % 2 === 0 ? 116 : 152;
      islands.push({
        cx,
        cy,
        rx: 96,
        ry: 46,
        projectIndex: idx,
        hasWater: idx % 2 === 1,
        waterOffset: { x: 46, y: 16 },
      });
      roadWaypoints.push({ x: cx - 72, y: cy + 8 });
      roadWaypoints.push({ x: cx, y: cy + 12 });
      roadWaypoints.push({ x: cx + 72, y: cy + 6 });
    });

    // Final Cozy Home Sanctuary island
    const homeCx = 365 + projects.length * islandSpacing + 30;
    const homeCy = 128;
    islands.push({ cx: homeCx, cy: homeCy, rx: 94, ry: 46, isHome: true });
    roadWaypoints.push({ x: homeCx - 70, y: homeCy + 10 });
    roadWaypoints.push({ x: homeCx - 16, y: homeCy + 10 });

    // Pre-sample dense polyline along the winding road for O(1) smooth walking lookup
    const roadSamples: Vec2[] = [];
    for (let i = 0; i < roadWaypoints.length - 1; i++) {
      const p0 = roadWaypoints[Math.max(0, i - 1)];
      const p1 = roadWaypoints[i];
      const p2 = roadWaypoints[i + 1];
      const p3 = roadWaypoints[Math.min(roadWaypoints.length - 1, i + 2)];
      const steps = 22;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        // Catmull-Rom interpolation
        const x =
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y =
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        roadSamples.push({ x, y });
      }
    }
    roadSamples.push(roadWaypoints[roadWaypoints.length - 1]);

    // Precompute cumulative arc lengths so bear walks at uniform speed
    const cumLen: number[] = [0];
    for (let i = 1; i < roadSamples.length; i++) {
      const dx = roadSamples[i].x - roadSamples[i - 1].x;
      const dy = roadSamples[i].y - roadSamples[i - 1].y;
      cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
    }
    const totalLen = cumLen[cumLen.length - 1] || 1;

    function sampleRoad(u: number): { x: number; y: number; dx: number; dy: number } {
      const target = clamp01(u) * totalLen;
      let lo = 0;
      let hi = cumLen.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (cumLen[mid] <= target) lo = mid;
        else hi = mid;
      }
      const seg = Math.max(0.0001, cumLen[hi] - cumLen[lo]);
      const f = (target - cumLen[lo]) / seg;
      const a = roadSamples[lo];
      const b = roadSamples[hi];
      return {
        x: lerp(a.x, b.x, f),
        y: lerp(a.y, b.y, f),
        dx: b.x - a.x,
        dy: b.y - a.y,
      };
    }

    // Map each project to its exact landmark coordinates & road progress u
    const landmarks: LandmarkNode[] = projects.map((project, idx) => {
      const isl = islands[idx + 1];
      const lx = isl.cx;
      const ly = isl.cy - 10;
      // Find closest sample u on road
      let bestU = (idx + 1) / (projects.length + 1);
      let bestDist = Infinity;
      for (let i = 0; i < roadSamples.length; i++) {
        const d = Math.hypot(roadSamples[i].x - lx, roadSamples[i].y - (ly + 22));
        if (d < bestDist) {
          bestDist = d;
          bestU = cumLen[i] / totalLen;
        }
      }
      return {
        project,
        x: lx,
        y: ly,
        roadX: lx,
        roadY: ly + 22,
        u: bestU,
      };
    });
    const stopUs = landmarks.map((l) => l.u);

    // Deterministic procedural stars, fireflies, trees, crystals, & mini asteroids
    const rand = seededRandom(9087247);
    const stars: StarSpec[] = Array.from({ length: 85 }, () => ({
      x: rand() * 900,
      y: rand() * 260,
      parallax: 0.08 + rand() * 0.25,
      phase: rand() * Math.PI * 2,
      size: rand() > 0.88 ? 2 : 1,
      color: rand() > 0.7 ? "#d8b4fe" : rand() > 0.4 ? "#e0e7ff" : "#fef08a",
    }));

    const worldWidth = homeCx + 220;
    const fireflies: FireflySpec[] = Array.from({ length: 55 }, () => ({
      x: rand() * worldWidth,
      y: 45 + rand() * 175,
      phase: rand() * Math.PI * 2,
      speed: 0.6 + rand() * 1.1,
      color: rand() > 0.5 ? "#fde68a" : "#c4b5fd",
    }));

    const miniRocks = Array.from({ length: 24 }, () => ({
      x: rand() * worldWidth,
      y: 25 + rand() * 205,
      rx: 5 + Math.floor(rand() * 10),
      ry: 3 + Math.floor(rand() * 5),
      phase: rand() * Math.PI * 2,
    }));

    // Handle crisp low-res virtual canvas sizing
    let vw = 384;
    let vh = 216;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      const aspect = rect.width / Math.max(1, rect.height);
      if (rect.width < 640) {
        vw = 240;
        vh = Math.max(200, Math.round(vw / Math.max(0.45, aspect)));
      } else {
        vw = 384;
        vh = Math.max(170, Math.round(vw / Math.max(0.9, aspect)));
      }
      canvas.width = vw;
      canvas.height = vh;
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener("resize", resize);

    // Interactive pointer hover & click on pixel-art project landmarks
    const hitTest = (clientX: number, clientY: number): Project | null => {
      const rect = canvas.getBoundingClientRect();
      const nx = (clientX - rect.left) / Math.max(1, rect.width);
      const ny = (clientY - rect.top) / Math.max(1, rect.height);
      const mx = nx * vw;
      const my = ny * vh;
      for (const item of screenLandmarksRef.current) {
        if (Math.hypot(mx - item.sx, my - item.sy) <= item.r) {
          return item.project;
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = hitTest(e.clientX, e.clientY);
      hoveredIdRef.current = hit?.id ?? null;
      canvas.style.cursor = hit ? "pointer" : "default";
    };

    const onClick = (e: MouseEvent) => {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) {
        dismissedProjectIdRef.current = null;
        onSelectProject(hit);
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("click", onClick);

    // Smoothly damped camera & bear state
    let camX = 95;
    let camY = 132;
    let camZoom = 1;
    let smoothU = 0;
    let walkAccumulator = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let prevInsideId: string | null = null;

    const dustPuffs: { x: number; y: number; life: number }[] = [];

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const time = reducedMotion ? 0 : now * 0.001;

      const p = clamp01(progressRef.current);

      // Compute opacity for seamless fade-in (Scene 1 -> 2) and fade-out (Scene 4 -> 5)
      const fadeIn = smoothstep(PIXEL_ENTER_START, PIXEL_ENTER_END, p);
      const fadeOut = 1 - smoothstep(PIXEL_EXIT_START, PIXEL_EXIT_END, p);
      const opacity = fadeIn * fadeOut;

      container.style.opacity = opacity.toFixed(4);
      container.style.pointerEvents = opacity > 0.5 ? "auto" : "none";

      // Skip all 2D canvas drawing while hidden (Home & About sections)
      if (opacity <= 0.004) {
        if (prevInsideId !== null) {
          prevInsideId = null;
          onDiscoverProject(null);
        }
        return;
      }

      // Map global scroll progress onto road traversal [0..1]
      const rawRoadU = clamp01((p - PIXEL_ENTER_END) / (PIXEL_EXIT_START - PIXEL_ENTER_END));
      const targetU = easeRoadWithStops(rawRoadU, stopUs);
      const prevU = smoothU;
      smoothU = reducedMotion ? targetU : lerp(smoothU, targetU, 0.14);

      const speedU = Math.abs(smoothU - prevU) / Math.max(0.001, dt);
      const isMoving = speedU > 0.004;
      if (isMoving && !reducedMotion) {
        walkAccumulator += dt * (2.6 + Math.min(3.5, speedU * 14));
        if (Math.random() < dt * 8) {
          const cur = sampleRoad(smoothU);
          dustPuffs.push({ x: cur.x, y: cur.y + 1, life: 1 });
        }
      }

      const bearPos = sampleRoad(smoothU);
      const facing = bearPos.dx >= -0.01 ? 1 : -1;

      // Detect nearest project landmark for auto-discovery + gentle camera focus
      let nearestLandmark: LandmarkNode | null = null;
      let nearestDistU = Infinity;
      for (const lm of landmarks) {
        const d = Math.abs(smoothU - lm.u);
        if (d < nearestDistU) {
          nearestDistU = d;
          nearestLandmark = lm;
        }
      }

      const inDiscoveryZone = nearestLandmark !== null && nearestDistU < 0.056 && opacity > 0.7;
      const insideId = inDiscoveryZone && nearestLandmark ? nearestLandmark.project.id : null;

      if (insideId !== prevInsideId) {
        prevInsideId = insideId;
        if (insideId && nearestLandmark) {
          if (dismissedProjectIdRef.current !== insideId) {
            onDiscoverProject(nearestLandmark.project);
          }
        } else {
          // Clear dismissed memory once bear leaves the landmark zone
          dismissedProjectIdRef.current = null;
          onDiscoverProject(null);
        }
      }

      // Compute smooth camera focus (centers on bear, gently leans & zooms toward discovered landmark or Cozy Home)
      let desiredCamX = bearPos.x + 14;
      let desiredCamY = bearPos.y - 8;
      let desiredZoom = 1.0;

      if (inDiscoveryZone && nearestLandmark) {
        desiredCamX = lerp(bearPos.x, nearestLandmark.x + 28, 0.48);
        desiredCamY = lerp(bearPos.y, nearestLandmark.y - 4, 0.45);
        desiredZoom = 1.13;
      } else if (rawRoadU > 0.88) {
        const homeZoom = smoothstep(0.88, 1.0, rawRoadU);
        desiredCamX = lerp(bearPos.x, homeCx, homeZoom * 0.65);
        desiredCamY = lerp(bearPos.y, homeCy - 6, homeZoom * 0.65);
        desiredZoom = lerp(1.0, 1.24, homeZoom);
      }

      // Entry scale settle
      const entryZoom = lerp(1.14, 1.0, fadeIn);
      desiredZoom *= entryZoom;

      const camDamp = reducedMotion ? 1 : 0.09;
      camX = lerp(camX, desiredCamX, camDamp);
      camY = lerp(camY, desiredCamY, camDamp);
      camZoom = lerp(camZoom, desiredZoom, camDamp);

      // ====== BEGIN CRISP PIXEL-ART RENDER ======
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. Deep purple/indigo cosmic sky gradient bands (matches 3D nebula palette!)
      const bandColors = ["#070511", "#0c081c", "#120c29", "#191138", "#211647"];
      const bandH = Math.ceil(vh / bandColors.length);
      for (let b = 0; b < bandColors.length; b++) {
        px(ctx, 0, b * bandH, vw, bandH + 1, bandColors[b]);
      }

      // Subtle dithered nebula cloud ribbons
      for (let nx = 0; nx < vw; nx += 6) {
        const wave = Math.sin(nx * 0.03 + camX * 0.004 + time * 0.25) * 14;
        const ny = Math.round(vh * 0.34 + wave);
        ctx.fillStyle = "rgba(139, 92, 246, 0.08)";
        ctx.fillRect(nx, ny, 6, 18);
        ctx.fillStyle = "rgba(99, 102, 241, 0.06)";
        ctx.fillRect(nx, ny + 18, 6, 14);
      }

      // 2. Parallax pixel stars + distant ringed planet & crescent moon
      for (const s of stars) {
        const sx = (((s.x - camX * s.parallax) % vw) + vw) % vw;
        const sy = s.y % vh;
        const twinkle = 0.45 + 0.55 * Math.sin(time * 2.4 + s.phase);
        ctx.globalAlpha = twinkle;
        px(ctx, sx, sy, s.size, s.size, s.color);
      }
      ctx.globalAlpha = 1;

      // Distant ringed pixel planet (parallax background)
      const planetX = Math.round((((310 - camX * 0.14) % (vw + 120)) + (vw + 120)) % (vw + 120) - 50);
      const planetY = Math.round(vh * 0.22);
      pixelEllipse(ctx, planetX, planetY, 22, 5, "rgba(196, 181, 253, 0.35)");
      pixelEllipse(ctx, planetX, planetY, 12, 12, "#4c3b7a");
      pixelEllipse(ctx, planetX - 2, planetY - 2, 10, 10, "#6d57a8");
      px(ctx, planetX - 8, planetY - 4, 15, 2, "#8b74c9");
      px(ctx, planetX - 18, planetY + 1, 36, 2, "rgba(233, 213, 255, 0.55)");

      // Apply camera transform (centered zoom)
      ctx.translate(Math.round(vw / 2), Math.round(vh / 2));
      ctx.scale(camZoom, camZoom);
      ctx.translate(Math.round(-camX), Math.round(-camY));

      // 3. Distant drifting mini asteroid rocks in the cosmic void
      for (const rock of miniRocks) {
        const bob = Math.round(Math.sin(time * 1.1 + rock.phase) * 2.5);
        pixelEllipse(ctx, rock.x, rock.y + bob + 2, rock.rx, rock.ry, "#272142");
        pixelEllipse(ctx, rock.x, rock.y + bob, rock.rx, rock.ry - 1, "#3f3766");
      }

      // 4. Space bridges connecting adjacent islands along the road
      for (let i = 0; i < islands.length - 1; i++) {
        const a = islands[i];
        const b = islands[i + 1];
        const x1 = a.cx + a.rx - 14;
        const y1 = a.cy + 6;
        const x2 = b.cx - b.rx + 14;
        const y2 = b.cy + 8;
        const planks = 14;
        for (let k = 0; k <= planks; k++) {
          const f = k / planks;
          const bx = lerp(x1, x2, f);
          const by = lerp(y1, y2, f) + Math.sin(f * Math.PI) * 3;
          // Energy rail glow
          ctx.fillStyle = "rgba(167, 139, 250, 0.25)";
          ctx.fillRect(Math.round(bx - 3), Math.round(by - 8), 6, 16);
          // Wooden/moonstone plank
          px(ctx, bx - 3, by - 5, 5, 11, k % 2 === 0 ? "#635287" : "#75629c");
          px(ctx, bx - 3, by - 6, 5, 1, "#a78bfa");
          px(ctx, bx - 3, by + 6, 5, 1, "#3b2f59");
        }
      }

      // 5. Floating Lunar-RPG Islands (cratered cliffs + glowing indigo/lavender moon turf)
      for (let i = 0; i < islands.length; i++) {
        const isl = islands[i];
        // Deep cliff underside
        pixelEllipse(ctx, isl.cx, isl.cy + 14, isl.rx - 4, isl.ry - 3, "#1a1530");
        pixelEllipse(ctx, isl.cx, isl.cy + 9, isl.rx, isl.ry - 2, "#322b52");
        // Moonstone rim
        pixelEllipse(ctx, isl.cx, isl.cy + 2, isl.rx, isl.ry, "#534b78");
        // Lush cosmic-lunar top plateau
        pixelEllipse(ctx, isl.cx, isl.cy, isl.rx - 4, isl.ry - 3, "#3c3663");
        pixelEllipse(ctx, isl.cx, isl.cy - 2, isl.rx - 10, isl.ry - 7, "#484275");

        // Decorative pixel moon craters on each island
        pixelEllipse(ctx, isl.cx - isl.rx * 0.52, isl.cy + 16, 11, 5, "#2f2952");
        pixelEllipse(ctx, isl.cx - isl.rx * 0.52, isl.cy + 15, 9, 4, "#241e40");
        pixelEllipse(ctx, isl.cx + isl.rx * 0.48, isl.cy - 18, 8, 4, "#302a54");

        // Animated shimmering cosmic water pond on alternating islands
        if (isl.hasWater && isl.waterOffset) {
          const wx = isl.cx + isl.waterOffset.x;
          const wy = isl.cy + isl.waterOffset.y;
          pixelEllipse(ctx, wx, wy, 20, 9, "#1d4ed8");
          pixelEllipse(ctx, wx, wy - 1, 18, 7, "#2563eb");
          pixelEllipse(ctx, wx, wy - 1, 14, 5, "#3b82f6");
          // Animated scrolling pixel water sparkles
          const shimmer = Math.round(Math.sin(time * 3.5 + i) * 4);
          px(ctx, wx - 8 + shimmer, wy - 2, 5, 1, "#bae6fd");
          px(ctx, wx + 2 - shimmer, wy + 1, 6, 1, "#93c5fd");
          px(ctx, wx - 2 + shimmer, wy + 3, 3, 1, "#e0f2fe");
        }
      }

      // 6. Winding golden-moonstone cobbled RPG road across all islands
      for (let i = 0; i < roadSamples.length; i++) {
        const pt = roadSamples[i];
        pixelEllipse(ctx, pt.x, pt.y + 1, 8, 5, "#2d264a");
        pixelEllipse(ctx, pt.x, pt.y, 7, 4, i % 4 === 0 ? "#b8b2d4" : "#9c96bd");
        if (i % 6 === 0) {
          px(ctx, pt.x - 2, pt.y - 1, 3, 1, "#dfd9f5");
        }
      }

      // 7. Environmental storytelling props (trees, glowing crystals, warm lamps)
      islands.forEach((isl, idx) => {
        drawPixelTree(ctx, isl.cx - isl.rx + 26, isl.cy - 12, time, idx * 3 + 1, idx % 2);
        drawPixelTree(ctx, isl.cx + isl.rx - 24, isl.cy - 14, time, idx * 3 + 2, (idx + 1) % 2);
        if (!isl.hasWater) {
          drawPixelTree(ctx, isl.cx + isl.rx - 32, isl.cy + 24, time, idx * 3 + 5, idx % 2);
        }
        drawCrystal(
          ctx,
          isl.cx - isl.rx + 28,
          isl.cy + 24,
          time,
          idx % 2 === 0 ? "#7dd3fc" : "#d8b4fe",
          idx * 2,
        );
        drawLamp(ctx, isl.cx - 42, isl.cy + 4, time, idx * 4);
        drawLamp(ctx, isl.cx + 42, isl.cy + 2, time, idx * 4 + 1.5);
      });

      // 8. Project Discovery Landmarks & Cozy Home (plus update hitboxes for clicking)
      const screenLandmarks: { project: Project; sx: number; sy: number; r: number }[] = [];

      for (const lm of landmarks) {
        const isHighlighted =
          hoveredIdRef.current === lm.project.id ||
          activeIdRef.current === lm.project.id ||
          insideId === lm.project.id;

        drawPixelLandmark(ctx, lm.project.locationType, lm.x, lm.y, lm.project.color, time, isHighlighted);

        // Compute virtual screen position for hover/click hit-testing
        const sx = (lm.x - camX) * camZoom + vw / 2;
        const sy = (lm.y - 14 - camY) * camZoom + vh / 2;
        screenLandmarks.push({ project: lm.project, sx, sy, r: 28 * camZoom });
      }
      screenLandmarksRef.current = screenLandmarks;

      // Final Cozy Home pixel cottage at end of road
      drawCozyPixelHome(ctx, homeCx, homeCy - 6, time);

      // 9. Footstep dust puffs behind walking bear
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const d = dustPuffs[i];
        d.life -= dt * 2.2;
        if (d.life <= 0) {
          dustPuffs.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = d.life * 0.55;
        px(ctx, d.x - 1, d.y - (1 - d.life) * 4, 2, 2, "#e2e8f0");
        ctx.restore();
      }

      // 10. Pixel-art Astronaut Polar Bear walking along the road!
      drawPixelBear(ctx, bearPos.x, bearPos.y, walkAccumulator, facing, isMoving);

      // 11. Drifting glowing fireflies / stardust particles
      for (const f of fireflies) {
        const fx = f.x + Math.sin(time * f.speed + f.phase) * 10;
        const fy = f.y + Math.cos(time * f.speed * 0.8 + f.phase) * 6;
        const alpha = 0.35 + 0.55 * Math.sin(time * 2.5 + f.phase);
        ctx.globalAlpha = alpha;
        px(ctx, fx, fy, 1, 1, f.color);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("click", onClick);
    };
  }, [projects, progressRef, dismissedProjectIdRef, onDiscoverProject, onSelectProject]);

  return (
    <div
      ref={containerRef}
      className="pixel-world-layer"
      style={{ opacity: 0, pointerEvents: "none" }}
      aria-label="Interactive pixel-art RPG world with project landmarks"
    >
      <canvas ref={canvasRef} className="pixel-world-canvas" />
    </div>
  );
}
