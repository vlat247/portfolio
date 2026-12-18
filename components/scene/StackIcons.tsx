"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

type StackId = "nextjs" | "notion" | "canva" | "figma" | "chatgpt" | "claude";

type StackIconSpec = {
  id: StackId;
  label: string;
  bodyColor: string;
  rimColor: string;
  /** Scroll progress p where this icon crosses right alongside the bear & rocket */
  passP: number;
  /** Vertical offset from the rocket's flight altitude */
  offsetY: number;
  /** Depth offset from rocket: positive = passes in FRONT of bear, negative = passes BEHIND */
  offsetZ: number;
  /** Gentle resting tilt so each 3D tile catches specular highlights */
  baseTiltX: number;
  baseTiltY: number;
  baseTiltZ: number;
  bobPhase: number;
  scale: number;
};

// Staggered 3D corridor across the Stack fly-through (p ~ 0.52 -> 0.69)
// Exact order: Next.js, Notion, Canva, Figma, ChatGPT, Claude
// Alternating foreground (+Z) and background (-Z) so the bear & rocket fly RIGHT THROUGH them.
const STACK_ICONS: StackIconSpec[] = [
  {
    id: "nextjs",
    label: "Next.js",
    bodyColor: "#14141d",
    rimColor: "#d8dee9",
    passP: 0.562,
    offsetY: 0.58,
    offsetZ: 1.18,
    baseTiltX: 0.14,
    baseTiltY: -0.26,
    baseTiltZ: 0.08,
    bobPhase: 0.0,
    scale: 0.96,
  },
  {
    id: "notion",
    label: "Notion",
    bodyColor: "#dcd8cf",
    rimColor: "#f7f5f0",
    passP: 0.576,
    offsetY: -0.44,
    offsetZ: -1.12,
    baseTiltX: -0.1,
    baseTiltY: 0.24,
    baseTiltZ: -0.07,
    bobPhase: 1.1,
    scale: 1.04,
  },
  {
    id: "canva",
    label: "Canva",
    bodyColor: "#2974d8",
    rimColor: "#46d8e8",
    passP: 0.59,
    offsetY: -0.5,
    offsetZ: 1.1,
    baseTiltX: -0.12,
    baseTiltY: -0.22,
    baseTiltZ: 0.06,
    bobPhase: 2.2,
    scale: 0.95,
  },
  {
    id: "figma",
    label: "Figma",
    bodyColor: "#23232f",
    rimColor: "#a259ff",
    passP: 0.604,
    offsetY: 0.62,
    offsetZ: -1.18,
    baseTiltX: 0.12,
    baseTiltY: 0.22,
    baseTiltZ: -0.08,
    bobPhase: 3.3,
    scale: 1.06,
  },
  {
    id: "chatgpt",
    label: "ChatGPT",
    bodyColor: "#0c8a6b",
    rimColor: "#24d3a5",
    passP: 0.618,
    offsetY: 0.42,
    offsetZ: 1.24,
    baseTiltX: 0.1,
    baseTiltY: -0.24,
    baseTiltZ: -0.06,
    bobPhase: 4.4,
    scale: 0.96,
  },
  {
    id: "claude",
    label: "Claude",
    bodyColor: "#c56445",
    rimColor: "#f29b7c",
    passP: 0.632,
    offsetY: -0.46,
    offsetZ: -1.06,
    baseTiltX: -0.11,
    baseTiltY: 0.26,
    baseTiltZ: 0.07,
    bobPhase: 5.5,
    scale: 1.04,
  },
];

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Creates a centered rounded-square THREE.Shape for chunky 3D app-icon tiles. */
function createRoundedSquareShape(size: number, radius: number) {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

/** Normalizes ShapeGeometry UVs cleanly to [0, 1] across the icon face. */
function createFaceGeometry(size: number, radius: number) {
  const shape = createRoundedSquareShape(size, radius);
  const geo = new THREE.ShapeGeometry(shape, 16);
  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = x / size + 0.5;
    uvs[i * 2 + 1] = y / size + 0.5;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/** Draws a rounded rectangle helper path on a 2D canvas. */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/** Renders crisp, iconic brand artwork onto a 512x512 CanvasTexture. */
function createBrandTexture(id: StackId): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    if (id === "nextjs") {
      // Deep obsidian base with subtle cool radial sheen
      const bg = ctx.createRadialGradient(180, 140, 30, 256, 256, 360);
      bg.addColorStop(0, "#1d1e2b");
      bg.addColorStop(1, "#07070b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Subtle inner rim
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 10;
      drawRoundedRect(ctx, 22, 22, size - 44, size - 44, 92);
      ctx.stroke();

      // Next.js circular emblem
      ctx.save();
      ctx.beginPath();
      ctx.arc(256, 256, 152, 0, Math.PI * 2);
      ctx.fillStyle = "#000000";
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.clip();

      // Left vertical stem of N
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(184, 178, 28, 156);

      // Right vertical stem with signature downward fade
      const rightGrad = ctx.createLinearGradient(0, 178, 0, 312);
      rightGrad.addColorStop(0, "#ffffff");
      rightGrad.addColorStop(0.7, "rgba(255,255,255,0.85)");
      rightGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = rightGrad;
      ctx.fillRect(300, 178, 28, 128);

      // Iconic diagonal slash extending toward bottom-right edge
      const diagGrad = ctx.createLinearGradient(204, 196, 372, 396);
      diagGrad.addColorStop(0, "#ffffff");
      diagGrad.addColorStop(0.75, "rgba(255,255,255,0.92)");
      diagGrad.addColorStop(1, "rgba(255,255,255,0.18)");
      ctx.strokeStyle = diagGrad;
      ctx.lineWidth = 28;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(198, 182);
      ctx.lineTo(366, 394);
      ctx.stroke();
      ctx.restore();
    } else if (id === "notion") {
      // Crisp warm paper tile
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, "#fcfbf8");
      bg.addColorStop(1, "#eae6dc");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Iconic Notion 3D isometric page/cube emblem
      ctx.save();
      ctx.translate(256, 258);

      // Top slanted face
      ctx.beginPath();
      ctx.moveTo(-124, -104);
      ctx.lineTo(80, -124);
      ctx.lineTo(136, -82);
      ctx.lineTo(-76, -64);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#16161a";
      ctx.stroke();

      // Left spine face
      ctx.beginPath();
      ctx.moveTo(-124, -104);
      ctx.lineTo(-76, -64);
      ctx.lineTo(-76, 134);
      ctx.lineTo(-124, 86);
      ctx.closePath();
      ctx.fillStyle = "#e6e2d8";
      ctx.fill();
      ctx.stroke();

      // Front square face
      ctx.beginPath();
      ctx.moveTo(-76, -64);
      ctx.lineTo(136, -82);
      ctx.lineTo(136, 114);
      ctx.lineTo(-76, 134);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();

      // Bold classic serif N on front face
      ctx.fillStyle = "#121216";
      ctx.font = "700 162px Georgia, 'Times New Roman', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", 31, 32);
      ctx.restore();
    } else if (id === "canva") {
      // Iconic Canva turquoise -> azure -> violet gradient
      const grad = ctx.createLinearGradient(40, size - 40, size - 40, 40);
      grad.addColorStop(0, "#00c4cc");
      grad.addColorStop(0.52, "#2f86eb");
      grad.addColorStop(1, "#7d2ae8");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft inner glow circle
      const glow = ctx.createRadialGradient(170, 145, 20, 256, 256, 260);
      glow.addColorStop(0, "rgba(255,255,255,0.22)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // Calligraphic bold Canva 'C' mark
      ctx.save();
      ctx.translate(256, 256);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 46;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(86, -86);
      ctx.bezierCurveTo(68, -142, -26, -152, -78, -88);
      ctx.bezierCurveTo(-136, -18, -130, 88, -66, 128);
      ctx.bezierCurveTo(-4, 166, 86, 132, 116, 62);
      ctx.stroke();

      // Playful cursive top curl accent
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(88, -82);
      ctx.bezierCurveTo(106, -42, 74, -18, 52, -34);
      ctx.stroke();
      ctx.restore();
    } else if (id === "figma") {
      // Sleek charcoal tile
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, "#24242f");
      bg.addColorStop(1, "#14141b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Authentic 5-piece Figma mark
      const u = 104; // diameter of each module
      const r = u / 2;
      const cx = 256;
      const topY = 256 - u * 1.5;

      // 1. Top-left pill (#f24e1e)
      ctx.fillStyle = "#f24e1e";
      ctx.beginPath();
      ctx.moveTo(cx - u + r, topY);
      ctx.lineTo(cx, topY);
      ctx.lineTo(cx, topY + u);
      ctx.lineTo(cx - u + r, topY + u);
      ctx.arc(cx - u + r, topY + r, r, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();

      // 2. Top-right pill (#ff7262)
      ctx.fillStyle = "#ff7262";
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + r, topY);
      ctx.arc(cx + r, topY + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(cx, topY + u);
      ctx.closePath();
      ctx.fill();

      // 3. Mid-left pill (#a259ff)
      ctx.fillStyle = "#a259ff";
      ctx.beginPath();
      ctx.moveTo(cx - u + r, topY + u);
      ctx.lineTo(cx, topY + u);
      ctx.lineTo(cx, topY + u * 2);
      ctx.lineTo(cx - u + r, topY + u * 2);
      ctx.arc(cx - u + r, topY + u + r, r, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();

      // 4. Mid-right circle (#1abcfe)
      ctx.fillStyle = "#1abcfe";
      ctx.beginPath();
      ctx.arc(cx + r, topY + u + r, r, 0, Math.PI * 2);
      ctx.fill();

      // 5. Bottom-left teardrop (#0acf83)
      ctx.fillStyle = "#0acf83";
      ctx.beginPath();
      ctx.moveTo(cx - u + r, topY + u * 2);
      ctx.lineTo(cx, topY + u * 2);
      ctx.lineTo(cx, topY + u * 2 + r);
      ctx.arc(cx - u + r, topY + u * 2 + r, r, 0, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();
    } else if (id === "chatgpt") {
      // Iconic OpenAI emerald gradient
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, "#15b88f");
      bg.addColorStop(1, "#0b8768");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Exact 6-fold OpenAI blossom geometry:
      // Central regular hexagon (circumradius s) with 6 tangent circular lobes (radius R)
      // terminating cleanly at exact symmetric outer cusps.
      const s = 44;
      const h = (s * Math.sqrt(3)) / 2;
      const R = 64;
      const cx = 36;
      const cy = -(h + R);

      const a60 = Math.PI / 3;
      const c1x = -cx * Math.cos(a60) - cy * Math.sin(a60);
      const c1y = -cx * Math.sin(a60) + cy * Math.cos(a60);
      const d = Math.hypot(c1x + cx, c1y - cy);
      const angToNext = Math.atan2(c1y - cy, c1x + cx);
      const alpha = Math.acos(Math.min(1, d / (2 * R)));

      const aStart = Math.PI / 2;
      let aEnd = angToNext - alpha;
      while (aEnd <= aStart) aEnd += Math.PI * 2;

      // Orient top lobe dead-center at 12 o'clock just like the official mark
      const rotAlign = -Math.PI / 2 - Math.atan2(cy, -cx);

      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate(rotAlign);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 26;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * a60);
        ctx.beginPath();
        // Straight inner segment forming one edge of the central hexagon + tangent extension
        ctx.moveTo(s / 2, -h);
        ctx.lineTo(-cx, -h);
        // Plump circular outer lobe sweeping clockwise to exact cusp with the next lobe
        ctx.arc(-cx, cy, R, aStart, aEnd, false);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else if (id === "claude") {
      // Iconic warm terracotta Claude tile
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, "#e58464");
      bg.addColorStop(1, "#c86545");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Iconic Claude radial sunburst (12 expressive rays with subtle organic lengths)
      ctx.save();
      ctx.translate(256, 256);
      ctx.fillStyle = "#fff8f2";

      const rayAngles = [
        -1.56, -1.04, -0.56, -0.08, 0.42, 0.94,
        1.48, 2.02, 2.54, 3.04, 3.58, 4.12,
      ];
      const rayLengths = [
        154, 134, 148, 126, 152, 132,
        150, 128, 146, 136, 150, 126,
      ];
      const rayWidths = [
        17, 14, 16, 13, 16, 14,
        17, 13, 16, 14, 16, 13,
      ];

      for (let i = 0; i < rayAngles.length; i++) {
        ctx.save();
        ctx.rotate(rayAngles[i]);
        const len = rayLengths[i];
        const w = rayWidths[i];
        ctx.beginPath();
        ctx.moveTo(0, -w * 0.42);
        ctx.lineTo(len - w * 0.6, -w * 0.52);
        ctx.arc(len - w * 0.6, 0, w * 0.52, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(0, w * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Warm seamless center hub
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function StackIcons({
  progressRef,
  rocketGroupRef,
}: {
  progressRef: React.MutableRefObject<number>;
  rocketGroupRef: React.MutableRefObject<THREE.Group | null>;
}) {
  const { size, camera } = useThree();
  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const bodyMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const frontMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const backMeshRefs = useRef<(THREE.Mesh | null)[]>([]);

  const tileAssets = useMemo(() => {
    const tileSize = 0.78;
    const cornerR = 0.175;
    const extrudeDepth = 0.085;
    const bevelT = 0.032;

    const bodyShape = createRoundedSquareShape(tileSize, cornerR);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: 0.028,
      bevelSegments: 3,
      curveSegments: 14,
    });
    bodyGeo.center();

    // Slightly inset front & back faces sitting cleanly on top of the beveled tile
    const faceGeo = createFaceGeometry(tileSize * 0.96, cornerR * 0.94);
    const faceZ = extrudeDepth / 2 + bevelT + 0.0025;

    const items = STACK_ICONS.map((spec) => {
      const texture = createBrandTexture(spec.id);
      const faceMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.34,
        metalness: 0.06,
        emissive: new THREE.Color(spec.rimColor),
        emissiveMap: texture,
        emissiveIntensity: 0.24,
      });
      const bodyMat = new THREE.MeshStandardMaterial({
        color: spec.bodyColor,
        roughness: 0.4,
        metalness: 0.28,
        emissive: new THREE.Color(spec.rimColor),
        emissiveIntensity: 0.14,
      });
      return { spec, texture, faceMat, bodyMat };
    });

    return { bodyGeo, faceGeo, faceZ, items };
  }, []);

  useEffect(() => {
    return () => {
      tileAssets.bodyGeo.dispose();
      tileAssets.faceGeo.dispose();
      for (const item of tileAssets.items) {
        item.texture.dispose();
        item.faceMat.dispose();
        item.bodyMat.dispose();
      }
    };
  }, [tileAssets]);

  useFrame((state) => {
    const p = clamp01(progressRef.current);
    const t = state.clock.elapsedTime;
    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.9;
    const tanHalfFov = Math.tan((42 * Math.PI) / 360);

    // Wide cull window — individual icons enter/exit smoothly from well outside the screen edges
    const sectionActive = p > 0.43 && p < 0.76;
    const rocketPos = rocketGroupRef.current?.position;
    const rx = rocketPos ? rocketPos.x : 0;
    const ry = rocketPos ? rocketPos.y : 0.96;
    const rz = rocketPos ? rocketPos.z : 0;
    const camX = camera.position.x;
    const camZ = camera.position.z;

    for (let i = 0; i < STACK_ICONS.length; i++) {
      const grp = groupRefs.current[i];
      if (!grp) continue;

      if (!sectionActive) {
        grp.visible = false;
        continue;
      }

      const spec = STACK_ICONS[i];
      // rel > 0: icon approaches from right (+X); rel == 0: passing right beside bear; rel < 0: behind left (-X)
      const rel = spec.passP - p;

      // Foreground icons (+Z) stream faster than background icons (-Z) for authentic 3D parallax
      const zOffset = spec.offsetZ * (isNarrow ? 0.88 : 1.0);
      const parallaxSpeed = 80.0 * (1.0 + zOffset * 0.14);
      const x = rx + rel * parallaxSpeed;
      const baseZ = rz + zOffset;

      // Depth-accurate visible viewport half-width at this icon's exact Z distance
      const distToCam = Math.max(1.5, camZ - baseZ);
      const visibleHalfW = distToCam * tanHalfFov * aspect;
      const edgePad = 1.15;
      const relCamX = x - camX;

      // Cull strictly outside the camera frustum so icons NEVER pop in mid-screen
      if (Math.abs(relCamX) > visibleHalfW + edgePad) {
        grp.visible = false;
        continue;
      }

      // Smooth fade & gentle glide-in from outside the right edge, smooth fade-out past the left edge
      const enterFade = smoothstep(visibleHalfW + edgePad, visibleHalfW - 0.85, relCamX);
      const exitFade = smoothstep(-(visibleHalfW + edgePad), -(visibleHalfW - 0.85), relCamX);
      const presence = enterFade * exitFade;

      if (presence < 0.005) {
        grp.visible = false;
        continue;
      }

      grp.visible = true;

      // Rocket slipstream impulse right as the bear & rocket blast past the icon!
      const distX = x - rx;
      const wakeHit = Math.exp(-(distX * distX) / 1.35);
      // After passing behind the rocket (distX < 0), icon carries a gentle playful jetwash spin
      const passedWake = smoothstep(0.45, -1.6, distX);
      const pushDirY = spec.offsetY >= 0 ? 1 : -1;

      const bobY = Math.sin(t * 2.1 + spec.bobPhase) * 0.075;
      const y =
        ry +
        spec.offsetY * (isNarrow ? 0.78 : 1.0) +
        bobY +
        pushDirY * wakeHit * 0.14;
      const z = baseZ + (zOffset >= 0 ? 1 : -1) * wakeHit * 0.1;

      grp.position.set(x, y, z);

      // Dynamic 3D tumble + aerodynamic banking as the bear rockets past
      const idleSpinY = Math.sin(t * 1.15 + spec.bobPhase) * 0.18;
      const idleRollZ = Math.cos(t * 1.35 + spec.bobPhase) * 0.08;
      grp.rotation.set(
        spec.baseTiltX + wakeHit * pushDirY * 0.24,
        spec.baseTiltY + idleSpinY - wakeHit * 0.35 - passedWake * 0.45,
        spec.baseTiltZ + idleRollZ + pushDirY * (wakeHit * 0.18 + passedWake * 0.16),
      );

      // Gentle scale ease-in paired with smooth opacity fade so entry feels silky, never sudden
      const baseScale = spec.scale * (isNarrow ? 0.78 : 1.0);
      const flyByPop = 1.0 + wakeHit * 0.12;
      const scaleEase = 0.72 + 0.28 * presence;
      grp.scale.setScalar(baseScale * scaleEase * flyByPop);

      const useFade = presence < 0.99;
      const bodyMesh = bodyMeshRefs.current[i];
      const frontMesh = frontMeshRefs.current[i];
      const backMesh = backMeshRefs.current[i];
      if (bodyMesh) {
        const m = bodyMesh.material as THREE.MeshStandardMaterial;
        if (m.transparent !== useFade) {
          m.transparent = useFade;
          m.needsUpdate = true;
        }
        m.opacity = presence;
      }
      if (frontMesh) {
        const m = frontMesh.material as THREE.MeshStandardMaterial;
        if (m.transparent !== useFade) {
          m.transparent = useFade;
          m.needsUpdate = true;
        }
        m.opacity = presence;
      }
      if (backMesh) {
        const m = backMesh.material as THREE.MeshStandardMaterial;
        if (m.transparent !== useFade) {
          m.transparent = useFade;
          m.needsUpdate = true;
        }
        m.opacity = presence;
      }
    }
  });

  return (
    <group name="stack-icons">
      {tileAssets.items.map(({ spec, faceMat, bodyMat }, idx) => (
        <group
          key={spec.id}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Chunky beveled 3D app-icon body */}
          <mesh
            ref={(el) => {
              bodyMeshRefs.current[idx] = el;
            }}
            geometry={tileAssets.bodyGeo}
            material={bodyMat}
            castShadow
            receiveShadow
          />
          {/* Crisp brand emblem on front face */}
          <mesh
            ref={(el) => {
              frontMeshRefs.current[idx] = el;
            }}
            geometry={tileAssets.faceGeo}
            material={faceMat}
            position={[0, 0, tileAssets.faceZ]}
          />
          {/* Matching brand emblem on back face so it looks clean from any spin angle */}
          <mesh
            ref={(el) => {
              backMeshRefs.current[idx] = el;
            }}
            geometry={tileAssets.faceGeo}
            material={faceMat}
            position={[0, 0, -tileAssets.faceZ]}
            rotation={[0, Math.PI, 0]}
          />
        </group>
      ))}
    </group>
  );
}
