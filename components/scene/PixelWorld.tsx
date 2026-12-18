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

type LandmarkNode = {
  project: Project;
  index: number;
  side: -1 | 1; // -1 = left side of path, +1 = right side
  x: number;
  y: number;
  roadX: number;
  roadY: number;
  u: number;
};

const PIXEL_ENTER_START = 0.205;
const PIXEL_ENTER_END = 0.265;
const PIXEL_EXIT_START = 0.785;
const PIXEL_EXIT_END = 0.84;

/** Compute global scroll progress [0..1] corresponding to a given project index. */
export function getProjectScrollProgress(index: number, total: number): number {
  if (total <= 0) return 0.5;
  const uStart = 0.19;
  const uEnd = 0.8;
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

/** Gently ease road walking speed near each project stop so discovery feels deliberate. */
function easeRoadWithStops(rawU: number, stopUs: number[]): number {
  let u = clamp01(rawU);
  for (let i = 0; i < stopUs.length; i++) {
    const center = stopUs[i];
    const diff = u - center;
    const width = 0.068;
    if (Math.abs(diff) < width) {
      const n = diff / width;
      const slowed = n * 0.52 + n * n * n * 0.48;
      u = center + slowed * width;
    }
  }
  return clamp01(u);
}

/** Crisp integer pixel rect */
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

/** Crisp pixel-stepped ellipse */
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

/** Central meandering vertical lunar trail X offset */
function pathCenterX(y: number): number {
  return Math.sin(y * 0.013) * 18 + Math.cos(y * 0.0065) * 9;
}

/** Draw a chunky GBC-outlined lunar crater recessed into the deserted asteroid surface */
function drawCrater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  // Subtle sunlit upper rim
  pixelEllipse(ctx, bx, by - 1, rx + 2, ry + 1, "#858ec9");
  // Bold dark GBC rim edge
  pixelEllipse(ctx, bx, by, rx + 1, ry + 1, "#1b1d3d");
  // Outer bowl slope
  pixelEllipse(ctx, bx, by + 1, rx, ry, "#353b70");
  // Deep shadowed pit floor
  pixelEllipse(ctx, bx + 1, by + 2, Math.max(2, rx - 3), Math.max(1, ry - 2), "#21254d");
}

/** Draw a chunky GBC-outlined lunar boulder / jagged asteroid rock */
function drawLunarRock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const w = Math.round(10 * size);
  const h = Math.round(7 * size);

  // Drop shadow
  pixelEllipse(ctx, bx + 1, by + 2, Math.round(w * 0.55), Math.max(2, Math.round(h * 0.35)), "#0a0817");
  // Black GBC outline
  px(ctx, bx - w / 2 - 1, by - h, w + 2, h + 2, "#06040d");
  px(ctx, bx - w / 2 + 1, by - h - 2, Math.max(2, w - 2), 2, "#06040d");
  // Shaded lunar stone body
  px(ctx, bx - w / 2, by - h + 1, w, h, "#3a4075");
  px(ctx, bx - w / 2 + 1, by - h - 1, Math.max(2, w - 2), Math.max(2, h - 1), "#6b74b5");
  px(ctx, bx - w / 2 + 2, by - h - 1, Math.max(2, Math.round(w * 0.45)), 2, "#a9b2eb");
}

/** Draw a weathered GBC stone marker / signpost beside each Work junction */
function drawStoneMarker(ctx: CanvasRenderingContext2D, x: number, y: number, accent: string) {
  const bx = Math.round(x);
  const by = Math.round(y);
  pixelEllipse(ctx, bx, by + 1, 5, 2, "#0a0817");
  px(ctx, bx - 5, by - 11, 10, 12, "#06040d");
  px(ctx, bx - 4, by - 10, 8, 10, "#464c82");
  px(ctx, bx - 3, by - 9, 6, 7, "#767fba");
  px(ctx, bx - 2, by - 7, 4, 1, "#06040d");
  px(ctx, bx - 2, by - 5, 3, 1, "#06040d");
  px(ctx, bx + 1, by - 9, 2, 1, accent);
}

/** Draw a glowing crystal shard jutting out of the asteroid rock */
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

  ctx.save();
  ctx.globalAlpha = 0.14 + pulse * 0.1;
  pixelEllipse(ctx, bx, by - 2, 8, 4, color);
  ctx.restore();

  px(ctx, bx - 2, by - 8, 5, 9, "#06040d");
  px(ctx, bx - 1, by - 7, 3, 7, color);
  px(ctx, bx, by - 9, 1, 3, "#ffffff");
}

/**
 * Draw a clean, deserted-asteroid Monolith / Beacon Waypoint for a Work destination
 * (no houses — sleek GBC-outlined lunar stone monolith with glowing project core & starlight beacon).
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
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.0);
  const floatY = Math.round(Math.sin(time * 2.4) * 1.6);

  // Recessed lunar discovery pad + soft glowing ring
  pixelEllipse(ctx, bx, by + 2, 22, 9, "#1c1f40");
  pixelEllipse(ctx, bx, by + 1, 19, 7, "#343a6e");
  ctx.save();
  ctx.globalAlpha = highlighted ? 0.34 + pulse * 0.16 : 0.15;
  pixelEllipse(ctx, bx, by + 1, 21, 8, accent);
  ctx.restore();

  // Stepped dark-outlined stone dais
  px(ctx, bx - 13, by - 3, 26, 6, "#06040d");
  px(ctx, bx - 12, by - 2, 24, 4, "#4b528c");
  px(ctx, bx - 11, by - 2, 22, 1, "#8c96d6");

  // Sleek GBC-outlined lunar monolith slab (subtle silhouette variation per locationType)
  if (type === "lab") {
    // Tall twin-fin tech monolith with glowing vertical conduit
    px(ctx, bx - 9, by - 26, 18, 24, "#06040d");
    px(ctx, bx - 8, by - 25, 16, 22, "#2e3463");
    px(ctx, bx - 7, by - 24, 14, 19, "#525a99");
    px(ctx, bx - 6, by - 24, 5, 18, "#7d86c7");
    px(ctx, bx - 2, by - 22, 4, 15, "#06040d");
    px(ctx, bx - 1, by - 21, 2, 13, accent);
    px(ctx, bx - 1, by - 18 - Math.floor((time * 6) % 3), 2, 2, "#ffffff");
  } else if (type === "workshop") {
    // Broad weathered rune stele with glowing dial/screen
    px(ctx, bx - 11, by - 23, 22, 21, "#06040d");
    px(ctx, bx - 10, by - 22, 20, 19, "#353a6b");
    px(ctx, bx - 9, by - 21, 18, 17, "#5c64a3");
    px(ctx, bx - 7, by - 18, 14, 9, "#06040d");
    px(ctx, bx - 6, by - 17, 12, 7, accent);
    px(ctx, bx - 5, by - 16, 4, 2, "#ffffff");
    px(ctx, bx - 5, by - 7, 10, 1, "#06040d");
  } else if (type === "observatory") {
    // Pointed celestial obelisk with glowing star eye
    px(ctx, bx - 8, by - 24, 16, 22, "#06040d");
    px(ctx, bx - 5, by - 29, 10, 6, "#06040d");
    px(ctx, bx - 7, by - 23, 14, 20, "#383d70");
    px(ctx, bx - 4, by - 28, 8, 6, "#6972b5");
    px(ctx, bx - 6, by - 22, 10, 18, "#6068ab");
    px(ctx, bx - 3, by - 19, 6, 6, "#06040d");
    px(ctx, bx - 2, by - 18, 4, 4, accent);
    px(ctx, bx - 1, by - 17, 2, 2, "#ffffff");
  } else {
    // Split twin monolith pillars cradling a levitating crystal core
    px(ctx, bx - 11, by - 24, 7, 22, "#06040d");
    px(ctx, bx - 10, by - 23, 5, 20, "#565e9e");
    px(ctx, bx + 4, by - 24, 7, 22, "#06040d");
    px(ctx, bx + 5, by - 23, 5, 20, "#565e9e");
    px(ctx, bx - 3, by - 19 + floatY, 6, 8, "#06040d");
    px(ctx, bx - 2, by - 18 + floatY, 4, 6, accent);
    px(ctx, bx - 1, by - 17 + floatY, 2, 3, "#ffffff");
  }

  // Hovering 4-point starlight beacon above the monolith
  const starY = by - 35 + floatY;
  px(ctx, bx - 1, starY - 4, 3, 9, "#06040d");
  px(ctx, bx - 4, starY - 1, 9, 3, "#06040d");
  px(ctx, bx, starY - 3, 1, 7, highlighted ? accent : "#93c5fd");
  px(ctx, bx - 3, starY, 7, 1, highlighted ? accent : "#93c5fd");
  px(ctx, bx, starY, 1, 1, "#ffffff");
}

/**
 * Draw our recognizable front-facing (walking DOWN) GBC-outlined Polar Bear
 * with black headphones, shades, crimson New Year scarf, and warm-cobalt traveler glow.
 */
function drawPixelBearSouth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  walkPhase: number,
  isMoving: boolean,
  time: number,
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  const step = isMoving ? Math.floor(walkPhase * 4) % 4 : 0;
  const bob = isMoving && (step === 1 || step === 3) ? -1 : 0;
  const leftFootDy = step === 1 ? -2 : step === 3 ? 1 : 0;
  const rightFootDy = step === 3 ? -2 : step === 1 ? 1 : 0;

  // Radiant cobalt-blue & warm-cream ground aura around our bear
  const glowPulse = 0.9 + 0.1 * Math.sin(time * 3.0);
  ctx.save();
  ctx.globalAlpha = 0.22 * glowPulse;
  pixelEllipse(ctx, bx, by + 1, 20, 10, "#2563eb");
  ctx.globalAlpha = 0.32 * glowPulse;
  pixelEllipse(ctx, bx, by + 1, 13, 6, "#93c5fd");
  ctx.globalAlpha = 0.42 * glowPulse;
  pixelEllipse(ctx, bx, by + 1, 8, 4, "#fef3c7");
  ctx.restore();

  // Crisp GBC ground shadow
  pixelEllipse(ctx, bx, by + 1, 6, 2, "#06040d");

  // Thick GBC pitch-black sprite outline
  px(ctx, bx - 7, by - 15 + bob, 14, 12, "#06040d");
  px(ctx, bx - 6, by - 22 + bob, 12, 9, "#06040d");

  // Walking legs + tiny black claws
  px(ctx, bx - 5, by - 5 + leftFootDy, 4, 5, "#06040d");
  px(ctx, bx + 1, by - 5 + rightFootDy, 4, 5, "#06040d");
  px(ctx, bx - 4, by - 4 + leftFootDy, 3, 3, "#e2e8f0");
  px(ctx, bx + 1, by - 4 + rightFootDy, 3, 3, "#e2e8f0");
  px(ctx, bx - 4, by - 1 + leftFootDy, 1, 1, "#06040d");
  px(ctx, bx + 3, by - 1 + rightFootDy, 1, 1, "#06040d");

  // Chunky white polar-bear torso & belly
  px(ctx, bx - 5, by - 13 + bob, 10, 9, "#e5eaf5");
  px(ctx, bx - 4, by - 12 + bob, 8, 7, "#ffffff");

  // Swinging arms
  const armSwing = isMoving ? (step === 1 ? -1 : step === 3 ? 1 : 0) : 0;
  px(ctx, bx - 6, by - 12 + bob + armSwing, 2, 6, "#e5eaf5");
  px(ctx, bx + 4, by - 12 + bob - armSwing, 2, 6, "#e5eaf5");

  // Festive crimson, cream & gold New Year scarf around neck + front draped tail
  px(ctx, bx - 5, by - 14 + bob, 10, 2, "#d62839");
  px(ctx, bx - 2, by - 14 + bob, 2, 2, "#f7f3ea");
  px(ctx, bx + 2, by - 14 + bob, 1, 2, "#f3c64f");
  px(ctx, bx + 2, by - 12 + bob, 2, 4, "#c92032");
  px(ctx, bx + 2, by - 9 + bob, 2, 1, "#f7f3ea");

  // Compact white polar-bear head + small white ears
  px(ctx, bx - 4, by - 21 + bob, 8, 7, "#ffffff");
  px(ctx, bx - 5, by - 21 + bob, 2, 2, "#e5eaf5");
  px(ctx, bx + 3, by - 21 + bob, 2, 2, "#e5eaf5");

  // Black arched over-ear headphones
  px(ctx, bx - 4, by - 23 + bob, 8, 1, "#06040d");
  px(ctx, bx - 3, by - 24 + bob, 6, 1, "#4b5575");
  px(ctx, bx - 6, by - 21 + bob, 2, 4, "#06040d");
  px(ctx, bx + 4, by - 21 + bob, 2, 4, "#06040d");
  px(ctx, bx - 6, by - 20 + bob, 1, 2, "#4b5575");
  px(ctx, bx + 5, by - 20 + bob, 1, 2, "#4b5575");

  // Front-facing cool black sunglasses + crisp black nose
  px(ctx, bx - 4, by - 19 + bob, 8, 2, "#06040d");
  px(ctx, bx - 3, by - 19 + bob, 1, 1, "#7c8eb2");
  px(ctx, bx + 1, by - 19 + bob, 1, 1, "#7c8eb2");
  px(ctx, bx - 1, by - 16 + bob, 2, 1, "#06040d");
}

/**
 * Full-screen deserted GBC-styled lunar asteroid RPG world:
 * - Fills 100% of the viewport edge-to-edge (no trees, no houses, no empty space below/around)
 * - Bear walks DOWNWARD from the top along a dusty cobbled lunar trail leaving footprints
 * - Works sit on alternating left and right sides as glowing lunar monolith beacons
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

    const mosaicCanvas = document.createElement("canvas");
    const mosaicCtx = mosaicCanvas.getContext("2d");

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Vertical lunar trail spanning the entire deserted asteroid expanse
    const startY = 40;
    const projectSpacingY = 175;
    const firstProjectY = 195;
    const endY = firstProjectY + Math.max(1, projects.length) * projectSpacingY + 60;
    const worldSpanY = endY + 260;

    // Sample vertical meandering trail
    const roadSamples: Vec2[] = [];
    const sampleCount = 260;
    for (let i = 0; i <= sampleCount; i++) {
      const f = i / sampleCount;
      const y = lerp(startY, endY, f);
      roadSamples.push({ x: pathCenterX(y), y });
    }

    const cumLen: number[] = [0];
    for (let i = 1; i < roadSamples.length; i++) {
      const dx = roadSamples[i].x - roadSamples[i - 1].x;
      const dy = roadSamples[i].y - roadSamples[i - 1].y;
      cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
    }
    const totalLen = cumLen[cumLen.length - 1] || 1;

    function sampleRoad(u: number): { x: number; y: number } {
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
      return {
        x: lerp(roadSamples[lo].x, roadSamples[hi].x, f),
        y: lerp(roadSamples[lo].y, roadSamples[hi].y, f),
      };
    }

    // Place Works on alternating LEFT (-1) and RIGHT (+1) sides of the deserted asteroid trail
    const landmarks: LandmarkNode[] = projects.map((project, idx) => {
      const side: -1 | 1 = idx % 2 === 0 ? -1 : 1;
      const ly = firstProjectY + idx * projectSpacingY;
      const rx = pathCenterX(ly);
      const lx = rx + side * 78;
      const u = clamp01((ly - startY) / (endY - startY));
      return {
        project,
        index: idx,
        side,
        x: lx,
        y: ly,
        roadX: rx,
        roadY: ly + 6,
        u,
      };
    });
    const stopUs = landmarks.map((l) => l.u);

    // Deterministic deserted-asteroid craters, boulders, crystals, and drifting stardust motes
    // covering a wide horizontal expanse (-260..+260) and full vertical span so every screen edge is asteroid!
    const rand = seededRandom(2475511);

    const craters: { x: number; y: number; rx: number; ry: number }[] = [];
    for (let cy = -140; cy <= worldSpanY; cy += 38) {
      for (let k = 0; k < 3; k++) {
        const cx = (rand() - 0.5) * 440;
        const rPath = Math.abs(cx - pathCenterX(cy));
        const nearLandmark = landmarks.some((lm) => Math.hypot(cx - lm.x, cy - lm.y) < 38);
        if (rPath > 26 && !nearLandmark) {
          craters.push({
            x: cx,
            y: cy + (rand() - 0.5) * 20,
            rx: 7 + Math.floor(rand() * 14),
            ry: 4 + Math.floor(rand() * 7),
          });
        }
      }
    }

    const boulders: { x: number; y: number; size: number }[] = [];
    for (let by = -120; by <= worldSpanY; by += 46) {
      for (let k = 0; k < 2; k++) {
        const bx = (rand() - 0.5) * 430;
        const rPath = Math.abs(bx - pathCenterX(by));
        const nearLandmark = landmarks.some((lm) => Math.hypot(bx - lm.x, by - lm.y) < 42);
        if (rPath > 32 && !nearLandmark) {
          boulders.push({
            x: bx,
            y: by + (rand() - 0.5) * 22,
            size: 0.75 + rand() * 0.75,
          });
        }
      }
    }

    const dustMotes = Array.from({ length: 42 }, () => ({
      x: (rand() - 0.5) * 380,
      y: -80 + rand() * (worldSpanY + 80),
      phase: rand() * Math.PI * 2,
      speed: 0.65 + rand() * 1.1,
      color: rand() > 0.5 ? "#dbeafe" : "#c4b5fd",
    }));

    // Crisp low-res virtual canvas dimensions
    let vw = 344;
    let vh = 212;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      const aspect = rect.width / Math.max(1, rect.height);
      if (rect.width < 640) {
        vw = 228;
        vh = Math.max(210, Math.round(vw / Math.max(0.45, aspect)));
      } else {
        vw = 344;
        vh = Math.max(185, Math.round(vw / Math.max(0.9, aspect)));
      }
      canvas.width = vw;
      canvas.height = vh;
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener("resize", resize);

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

    let camX = 0;
    let camY = startY + 26;
    let camZoom = 1;
    let smoothU = 0;
    let walkAccumulator = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let prevInsideId: string | null = null;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const time = reducedMotion ? 0 : now * 0.001;

      const p = clamp01(progressRef.current);

      const enterProgress = smoothstep(PIXEL_ENTER_START, PIXEL_ENTER_END, p);
      const exitProgress = smoothstep(PIXEL_EXIT_START, PIXEL_EXIT_END, p);
      const isVisible = p >= PIXEL_ENTER_START - 0.005 && p <= PIXEL_EXIT_END + 0.005;

      const layerOpacity =
        p < PIXEL_ENTER_START
          ? 0
          : p > PIXEL_EXIT_END
            ? 0
            : Math.min(1, smoothstep(PIXEL_ENTER_START, PIXEL_ENTER_START + 0.015, p)) *
              (1 - smoothstep(PIXEL_EXIT_END - 0.015, PIXEL_EXIT_END, p));

      container.style.opacity = layerOpacity.toFixed(4);
      container.style.pointerEvents = layerOpacity > 0.65 && enterProgress > 0.4 ? "auto" : "none";

      if (!isVisible || layerOpacity <= 0.004) {
        if (prevInsideId !== null) {
          prevInsideId = null;
          onDiscoverProject(null);
        }
        return;
      }

      const rawRoadU = clamp01((p - PIXEL_ENTER_END) / (PIXEL_EXIT_START - PIXEL_ENTER_END));
      const targetU = easeRoadWithStops(rawRoadU, stopUs);
      const prevU = smoothU;
      smoothU = reducedMotion ? targetU : lerp(smoothU, targetU, 0.14);

      const speedU = Math.abs(smoothU - prevU) / Math.max(0.001, dt);
      const isMoving = speedU > 0.004;
      if (isMoving && !reducedMotion) {
        walkAccumulator += dt * (2.6 + Math.min(3.6, speedU * 15));
      }

      const bearPos = sampleRoad(smoothU);

      // Nearest Work monolith beacon
      let nearestLandmark: LandmarkNode | null = null;
      let nearestDistU = Infinity;
      for (const lm of landmarks) {
        const d = Math.abs(smoothU - lm.u);
        if (d < nearestDistU) {
          nearestDistU = d;
          nearestLandmark = lm;
        }
      }

      const inDiscoveryZone =
        nearestLandmark !== null &&
        nearestDistU < 0.062 &&
        enterProgress > 0.7 &&
        exitProgress < 0.25;
      const insideId = inDiscoveryZone && nearestLandmark ? nearestLandmark.project.id : null;

      if (insideId !== prevInsideId) {
        prevInsideId = insideId;
        if (insideId && nearestLandmark) {
          if (dismissedProjectIdRef.current !== insideId) {
            onDiscoverProject(nearestLandmark.project);
          }
        } else {
          dismissedProjectIdRef.current = null;
          onDiscoverProject(null);
        }
      }

      // Smoothly follow bear downward across the full-screen deserted asteroid
      let desiredCamX = bearPos.x * 0.42;
      let desiredCamY = bearPos.y + 18;
      let desiredZoom = 1.0;

      if (inDiscoveryZone && nearestLandmark) {
        desiredCamX = lerp(bearPos.x * 0.4, nearestLandmark.x * 0.35, 0.5);
        desiredCamY = lerp(bearPos.y + 14, nearestLandmark.y + 4, 0.48);
        desiredZoom = 1.08;
      }

      const camDamp = reducedMotion ? 1 : 0.1;
      camX = lerp(camX, desiredCamX, camDamp);
      camY = lerp(camY, desiredCamY, camDamp);
      camZoom = lerp(camZoom, desiredZoom, camDamp);

      // ====== RENDER FULL-SCREEN DESERTED GBC LUNAR ASTEROID ======
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. Edge-to-edge deserted lunar regolith base filling 100% of the screen (NO space void!)
      px(ctx, 0, 0, vw, vh, "#4a5290");

      // Apply camera transform
      ctx.translate(Math.round(vw / 2), Math.round(vh / 2));
      ctx.scale(camZoom, camZoom);
      ctx.translate(Math.round(-camX), Math.round(-camY));

      const viewLeft = Math.floor(camX - vw / 2 / camZoom - 24);
      const viewRight = Math.ceil(camX + vw / 2 / camZoom + 24);
      const viewTop = Math.floor(camY - vh / 2 / camZoom - 24);
      const viewBot = Math.ceil(camY + vh / 2 / camZoom + 24);

      // 2. Authentic GBC dithered lunar terrain strata & dusty lavender-blue surface patches
      const stepY = 4;
      const startRow = Math.floor(viewTop / stepY) * stepY;
      for (let y = startRow; y <= viewBot; y += stepY) {
        const wave = Math.sin(y * 0.025) * 42;
        // Subtle darker maria shadow bands + lighter periwinkle lunar dust sweeps
        px(ctx, viewLeft, y, viewRight - viewLeft, stepY, "#4e5696");
        const dustCenter = wave + Math.cos(y * 0.011) * 35;
        px(ctx, dustCenter - 95, y, 190, stepY, "#5e67ab");

        // Crisp 2x2 GBC checkered pixel dither texture across the entire lunar ground
        const startCol = Math.floor(viewLeft / 8) * 8;
        for (let x = startCol; x <= viewRight; x += 8) {
          const h = ((x * 73856093) ^ (y * 19349663)) & 31;
          if (h < 5) {
            px(ctx, x + (y % 8 === 0 ? 0 : 4), y, 2, 2, "#394078");
          } else if (h === 9 || h === 10) {
            px(ctx, x, y, 4, 2, "#8790cf");
          } else if (h === 15) {
            px(ctx, x + 2, y + 2, 2, 2, "#2a3061");
          }
        }
      }

      // 3. Recessed craters scattered across the deserted asteroid surface
      for (const c of craters) {
        if (c.y < viewTop - 20 || c.y > viewBot + 20) continue;
        drawCrater(ctx, c.x, c.y, c.rx, c.ry);
      }

      // 4. Branching cobblestone paths to each Work monolith on the left & right
      for (const lm of landmarks) {
        if (lm.y < viewTop - 32 || lm.y > viewBot + 32) continue;
        const steps = 11;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps;
          const bx = lerp(lm.roadX, lm.x, f);
          const by = lerp(lm.roadY, lm.y + 4, f);
          pixelEllipse(ctx, bx, by + 1, 7, 4, "#282d5c");
          pixelEllipse(ctx, bx, by, 6, 3, k % 2 === 0 ? "#9ea7e3" : "#8892d4");
        }
      }

      // 5. Central winding GBC lunar stone trail running continuously top -> bottom
      for (let i = 0; i < roadSamples.length; i++) {
        const pt = roadSamples[i];
        if (pt.y < viewTop - 14 || pt.y > viewBot + 14) continue;
        pixelEllipse(ctx, pt.x, pt.y + 1, 10, 5, "#262b59");
        pixelEllipse(ctx, pt.x, pt.y, 9, 4, i % 4 === 0 ? "#b2baf0" : "#929bd9");
        if (i % 5 === 0) {
          px(ctx, pt.x - 3, pt.y - 1, 4, 1, "#d9defc");
        }
      }
      // Continue trail seamlessly past the northern & southern screen edges so there is zero dead-end void
      for (let y = startY - 8; y >= viewTop - 16; y -= 5) {
        const tx = pathCenterX(y);
        pixelEllipse(ctx, tx, y + 1, 10, 5, "#262b59");
        pixelEllipse(ctx, tx, y, 9, 4, "#929bd9");
      }
      for (let y = endY + 6; y <= viewBot + 16; y += 5) {
        const tx = pathCenterX(y);
        pixelEllipse(ctx, tx, y + 1, 10, 5, "#262b59");
        pixelEllipse(ctx, tx, y, 9, 4, "#929bd9");
      }

      // 6. Trailing footprints in the lunar dust behind our bear
      const bearSampleIdx = Math.floor(smoothU * sampleCount);
      for (let i = Math.max(0, bearSampleIdx - 28); i < bearSampleIdx - 1; i += 3) {
        const fp = roadSamples[i];
        const ageFade = (i - (bearSampleIdx - 28)) / 28;
        const footSide = i % 6 === 0 ? -2 : 2;
        ctx.save();
        ctx.globalAlpha = clamp01(ageFade) * 0.65;
        px(ctx, fp.x + footSide - 1, fp.y, 3, 2, "#232a5c");
        px(ctx, fp.x + footSide, fp.y - 1, 2, 1, "#c7d2fe");
        ctx.restore();
      }

      // 7. Depth-sorted draw pass: lunar boulders, stone markers, crystals, Work monoliths & Bear!
      type Drawable = { sortY: number; draw: () => void };
      const drawList: Drawable[] = [];
      const screenLandmarks: { project: Project; sx: number; sy: number; r: number }[] = [];

      for (const b of boulders) {
        if (b.y < viewTop - 20 || b.y > viewBot + 20) continue;
        drawList.push({
          sortY: b.y,
          draw: () => drawLunarRock(ctx, b.x, b.y, b.size),
        });
      }

      for (let idx = 0; idx < landmarks.length; idx++) {
        const lm = landmarks[idx];
        const isHighlighted =
          hoveredIdRef.current === lm.project.id ||
          activeIdRef.current === lm.project.id ||
          insideId === lm.project.id;

        const markerX = lm.roadX + lm.side * 19;
        const markerY = lm.roadY + 2;
        drawList.push({
          sortY: markerY,
          draw: () => drawStoneMarker(ctx, markerX, markerY, lm.project.color),
        });
        drawList.push({
          sortY: lm.y + 15,
          draw: () =>
            drawCrystal(ctx, lm.x + lm.side * 22, lm.y + 14, time, lm.project.color, idx * 2),
        });
        drawList.push({
          sortY: lm.y,
          draw: () =>
            drawPixelLandmark(
              ctx,
              lm.project.locationType,
              lm.x,
              lm.y,
              lm.project.color,
              time,
              isHighlighted,
            ),
        });

        const sx = (lm.x - camX) * camZoom + vw / 2;
        const sy = (lm.y - 12 - camY) * camZoom + vh / 2;
        screenLandmarks.push({ project: lm.project, sx, sy, r: 28 * camZoom });
      }
      screenLandmarksRef.current = screenLandmarks;

      // Our Astronaut Polar Bear walking downward!
      drawList.push({
        sortY: bearPos.y,
        draw: () => drawPixelBearSouth(ctx, bearPos.x, bearPos.y, walkAccumulator, isMoving, time),
      });

      drawList.sort((a, b) => a.sortY - b.sortY);
      for (const item of drawList) item.draw();

      // 8. Subtle drifting lunar stardust motes
      for (const m of dustMotes) {
        if (m.y < viewTop - 16 || m.y > viewBot + 16) continue;
        const mx = m.x + Math.sin(time * m.speed + m.phase) * 8;
        const my = m.y + Math.cos(time * m.speed * 0.8 + m.phase) * 5;
        ctx.globalAlpha = 0.28 + 0.45 * Math.sin(time * 2.2 + m.phase);
        px(ctx, mx, my, 1, 1, m.color);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // 9. Dramatic Pixel-Mosaic Dissolve-In FROM BLACK (and back to black on exit)
      const transitionT = Math.min(enterProgress, 1 - exitProgress);
      if (transitionT < 0.995 && mosaicCtx) {
        const block = Math.max(1, Math.round(lerp(14, 1, Math.pow(transitionT, 0.7))));
        if (block > 1) {
          const mw = Math.max(4, Math.floor(vw / block));
          const mh = Math.max(4, Math.floor(vh / block));
          mosaicCanvas.width = mw;
          mosaicCanvas.height = mh;
          mosaicCtx.imageSmoothingEnabled = false;
          mosaicCtx.clearRect(0, 0, mw, mh);
          mosaicCtx.drawImage(canvas, 0, 0, mw, mh);
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, vw, vh);
          ctx.drawImage(mosaicCanvas, 0, 0, mw, mh, 0, 0, vw, vh);
        }

        const blackVeil = 1 - smoothstep(0.0, 0.55, transitionT);
        if (blackVeil > 0.005) {
          ctx.fillStyle = `rgba(5, 4, 12, ${blackVeil.toFixed(3)})`;
          ctx.fillRect(0, 0, vw, vh);
        }
      }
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
      aria-label="Interactive deserted pixel-art asteroid world with project waypoints"
    >
      <canvas ref={canvasRef} className="pixel-world-canvas" />
    </div>
  );
}
