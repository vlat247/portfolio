"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import nebulaVertex from "@/shaders/nebula.vert.glsl";
import nebulaFragment from "@/shaders/nebula.frag.glsl";
import pixelationVertex from "@/shaders/pixelation.vert.glsl";
import pixelationFragment from "@/shaders/pixelation.frag.glsl";
import starsVertex from "@/shaders/stars.vert.glsl";
import starsFragment from "@/shaders/stars.frag.glsl";
import { Bear } from "./Bear";
import { Rocket } from "./Rocket";
import { ProjectStars } from "./ProjectStars";
import { StackIcons } from "./StackIcons";

type SceneProps = {
  progressRef: React.MutableRefObject<number>;
  onIntroProgress?: (percent: number) => void;
  onIntroComplete?: () => void;
  selectedProjectId?: string | null;
  onSelectProject?: (id: string | null) => void;
};

type IntroState = {
  assetsReady: boolean;
  elapsed: number;
  settleStart: number | null;
  birth: number;
  orbitPhase: number;
  settle: number;
  moonReveal: number;
  bearReveal: number;
  bearPixelSize: number;
  navNotified: boolean;
  complete: boolean;
  orbitCenter: THREE.Vector3;
};

type ClickPixelBurst = {
  uv: THREE.Vector2;
  age: number;
  active: boolean;
};

const CLICK_BURST_DURATION = 1.15;
const BEAR_PIXEL_SIZE = 4.0;
const MOON_RADIUS = 1.56;
const MOON_CENTER_Y = -0.58;

const CAM_FLIGHT = new THREE.Vector3(0.0, 1.35, 5.45);
const LOOK_FLIGHT = new THREE.Vector3(0.0, 0.95, 0.0);
const CAM_FINAL = new THREE.Vector3(-0.35, 1.25, 5.15);
const LOOK_FINAL = new THREE.Vector3(-0.35, 0.9, 0.0);

const CLEAR_ENV_COLOR = new THREE.Color("#070411");
const CLEAR_TRANSPARENT = new THREE.Color(0x000000);

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}
function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Deterministic PRNG so procedural starfields stay pure across renders. */
function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useReducedMotion() {
  const reduced = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = mq.matches;
    const onChange = () => {
      reduced.current = mq.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

type CraterSpec = {
  dir: [number, number, number];
  radius: number;
  depth: number;
  rim: number;
};

// Clean, well-spaced organic craters sculpted directly into the moon's mesh.
const MOON_CRATERS: CraterSpec[] = [
  { dir: [0.46, 0.66, 0.59], radius: 0.17, depth: 0.095, rim: 0.024 },
  { dir: [-0.52, 0.68, 0.52], radius: 0.15, depth: 0.085, rim: 0.022 },
  { dir: [0.74, 0.62, 0.26], radius: 0.13, depth: 0.075, rim: 0.019 },
  { dir: [-0.72, 0.65, 0.24], radius: 0.12, depth: 0.07, rim: 0.018 },
  { dir: [0.16, 0.72, 0.67], radius: 0.105, depth: 0.06, rim: 0.015 },
  { dir: [-0.22, 0.75, 0.62], radius: 0.09, depth: 0.052, rim: 0.014 },
  { dir: [0.56, 0.80, 0.20], radius: 0.085, depth: 0.048, rim: 0.013 },
  { dir: [-0.14, 0.42, 0.90], radius: 0.22, depth: 0.11, rim: 0.026 },
  { dir: [0.58, 0.36, 0.73], radius: 0.19, depth: 0.095, rim: 0.024 },
  { dir: [-0.70, 0.38, 0.60], radius: 0.18, depth: 0.09, rim: 0.022 },
  { dir: [0.18, 0.12, 0.97], radius: 0.17, depth: 0.085, rim: 0.02 },
  { dir: [0.92, 0.28, -0.26], radius: 0.22, depth: 0.11, rim: 0.026 },
  { dir: [0.52, 0.64, -0.56], radius: 0.19, depth: 0.095, rim: 0.023 },
  { dir: [-0.28, 0.62, -0.73], radius: 0.21, depth: 0.105, rim: 0.025 },
  { dir: [-0.84, 0.38, -0.38], radius: 0.18, depth: 0.09, rim: 0.022 },
  { dir: [0.10, 0.22, -0.97], radius: 0.24, depth: 0.115, rim: 0.028 },
  { dir: [0.64, -0.36, -0.68], radius: 0.21, depth: 0.10, rim: 0.024 },
  { dir: [-0.58, -0.42, -0.70], radius: 0.19, depth: 0.095, rim: 0.022 },
];

/** Shared synchronized loop-de-loop phase so Rocket, WarpStars & Nebula move as one world. */
function getLoopState(p: number) {
  const pullBack = smoothstep(0.695, 0.73, p) * (1 - smoothstep(0.898, 0.932, p));
  const loopT = smoothstep(0.722, 0.905, p);
  const theta = loopT * Math.PI * 2;
  return { pullBack, loopT, theta };
}

function createMoonGeometry() {
  const geo = new THREE.IcosahedronGeometry(MOON_RADIUS, 5);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);

  const craterDirs = MOON_CRATERS.map((c) => ({
    ...c,
    vec: new THREE.Vector3(...c.dir).normalize(),
  }));

  const regolithBase = new THREE.Color("#b0b6c4");
  const regolithHigh = new THREE.Color("#ced4e2");
  const mariaDark = new THREE.Color("#888ea0");
  const craterFloor = new THREE.Color("#52586c");
  const color = new THREE.Color();
  const dir = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();

    const mariaWave =
      Math.sin(dir.x * 2.6 + dir.z * 1.8) * 0.5 +
      Math.cos(dir.y * 2.2 - dir.x * 2.1) * 0.5;
    const microRelief =
      Math.sin(dir.x * 9.3 + dir.y * 7.1) * Math.cos(dir.z * 8.4) * 0.014 +
      Math.sin(dir.y * 15.2 - dir.z * 13.7) * 0.006;

    let displacement = microRelief + mariaWave * 0.014;

    const mariaMix = smoothstep(-0.15, 0.65, mariaWave);
    color.copy(regolithBase).lerp(mariaDark, mariaMix * 0.45);

    for (let c = 0; c < craterDirs.length; c++) {
      const crater = craterDirs[c];
      const dot = Math.min(1, Math.max(-1, dir.dot(crater.vec)));
      const angle = Math.acos(dot);
      const u = angle / crater.radius;

      if (u < 1.35) {
        if (u < 1.0) {
          const bowl = Math.pow(1 - u * u, 1.35);
          displacement -= crater.depth * bowl;
          color.lerp(craterFloor, Math.min(1, bowl * 0.88));
        }
        if (u > 0.78) {
          const rimT = (u - 0.78) / (1.35 - 0.78);
          const rimProfile = Math.sin(rimT * Math.PI);
          const rimBump = rimProfile * rimProfile;
          displacement += crater.rim * rimBump;
          color.lerp(regolithHigh, rimBump * 0.52);
        }
      }
    }

    const topBlend = smoothstep(0.94, 0.995, dir.y);
    displacement = lerp(displacement, -0.02, topBlend);

    const r = MOON_RADIUS + displacement;
    pos.setXYZ(i, dir.x * r, dir.y * r, dir.z * r);

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Deterministic 3D value noise for 100% seamless spherical asteroid regolith textures. */
function hash3(x: number, y: number, z: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = lerp(n000, n100, ux);
  const x10 = lerp(n010, n110, ux);
  const x01 = lerp(n001, n101, ux);
  const x11 = lerp(n011, n111, ux);
  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}

function fbm3(x: number, y: number, z: number) {
  let v = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.08;
    amp *= 0.5;
  }
  return v;
}

/**
 * Generates seamless equirectangular albedo, bump, and roughness textures
 * evaluated directly on the 3D unit sphere (zero UV seams, crisp rocky grain & micro-pockmarks).
 */
function createMoonTextures() {
  const w = 384;
  const h = 192;
  const rand = seededRandom(4093);

  // Scatter 44 small rocky micro-pockmarks across the sphere
  const microCraters = Array.from({ length: 44 }, () => {
    const theta = rand() * Math.PI * 2;
    const z = rand() * 2 - 1;
    const rXY = Math.sqrt(Math.max(0, 1 - z * z));
    return {
      x: rXY * Math.cos(theta),
      y: z,
      z: rXY * Math.sin(theta),
      rad: 0.045 + rand() * 0.085,
      strength: 0.45 + rand() * 0.55,
    };
  });

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const colorCtx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext("2d");

  if (colorCtx && bumpCtx && roughCtx) {
    const colImg = colorCtx.createImageData(w, h);
    const bmpImg = bumpCtx.createImageData(w, h);
    const rghImg = roughCtx.createImageData(w, h);
    const colData = colImg.data;
    const bmpData = bmpImg.data;
    const rghData = rghImg.data;

    for (let py = 0; py < h; py++) {
      // Match Three.js IcosahedronGeometry spherical UV convention
      const v = 1 - (py + 0.5) / h;
      const phi = (1 - v) * Math.PI;
      const sinPhi = Math.sin(phi);
      const ny = Math.cos(phi);

      for (let px = 0; px < w; px++) {
        const u = (px + 0.5) / w;
        const theta = u * Math.PI * 2;
        const nx = sinPhi * Math.cos(theta);
        const nz = sinPhi * Math.sin(theta);

        // Multi-scale rocky regolith relief + fine stone speckle
        const broad = fbm3(nx * 3.4 + 4.2, ny * 3.4 - 1.7, nz * 3.4 + 2.5);
        const grit = noise3(nx * 24.0 + 9.1, ny * 24.0 + 3.7, nz * 24.0 - 6.4);
        const speckle = noise3(nx * 52.0 - 2.3, ny * 52.0 + 8.4, nz * 52.0 + 1.9);

        let height = broad * 0.58 + grit * 0.28 + speckle * 0.14;
        let shade = 0.84 + broad * 0.24 + (grit - 0.5) * 0.14 + (speckle - 0.5) * 0.08;

        // Subtle micro-pockmarks & rocky rims baked into bump + tone
        for (let c = 0; c < microCraters.length; c++) {
          const mc = microCraters[c];
          const dot = nx * mc.x + ny * mc.y + nz * mc.z;
          // Quick cosine rejection before acos
          if (dot > 0.96) {
            const ang = Math.acos(Math.min(1, dot));
            const k = ang / mc.rad;
            if (k < 1.32) {
              if (k < 1.0) {
                const pit = (1 - k * k) * mc.strength;
                height -= pit * 0.42;
                shade -= pit * 0.2;
              } else {
                const rimT = (k - 1.0) / 0.32;
                const rim = Math.sin(rimT * Math.PI) * mc.strength;
                height += rim * 0.16;
                shade += rim * 0.08;
              }
            }
          }
        }

        const idx = (py * w + px) * 4;

        // Slight cool-mineral tint variation so it blends naturally with existing lunar vertexColors
        const cVal = clamp01(shade);
        colData[idx] = Math.round(clamp01(cVal * 0.99) * 255);
        colData[idx + 1] = Math.round(clamp01(cVal * 0.995) * 255);
        colData[idx + 2] = Math.round(clamp01(cVal * 1.02) * 255);
        colData[idx + 3] = 255;

        const bByte = Math.round(clamp01(height) * 255);
        bmpData[idx] = bByte;
        bmpData[idx + 1] = bByte;
        bmpData[idx + 2] = bByte;
        bmpData[idx + 3] = 255;

        const rByte = Math.round(clamp01(0.86 + (1 - broad) * 0.14 - (speckle - 0.5) * 0.06) * 255);
        rghData[idx] = rByte;
        rghData[idx + 1] = rByte;
        rghData[idx + 2] = rByte;
        rghData[idx + 3] = 255;
      }
    }

    colorCtx.putImageData(colImg, 0, 0);
    bumpCtx.putImageData(bmpImg, 0, 0);
    roughCtx.putImageData(rghImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  return { map, bumpMap, roughnessMap };
}

function Moon({
  introRef,
  progressRef,
}: {
  introRef: React.MutableRefObject<IntroState>;
  progressRef: React.MutableRefObject<number>;
}) {
  const moonGeo = useMemo(() => createMoonGeometry(), []);
  const moonTex = useMemo(() => createMoonTextures(), []);
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    return () => {
      moonGeo.dispose();
      moonTex.map.dispose();
      moonTex.bumpMap.dispose();
      moonTex.roughnessMap.dispose();
    };
  }, [moonGeo, moonTex]);

  useFrame(() => {
    const p = clamp01(progressRef.current);
    // Disappear cleanly right as the bear lifts off the moon (p = 0.07 -> 0.12)
    const departFade = 1 - smoothstep(0.07, 0.12, p);
    const rev = introRef.current.moonReveal * departFade;

    if (meshRef.current) {
      meshRef.current.visible = rev > 0.004;
      const introScale = lerp(0.86, 1.0, introRef.current.moonReveal);
      const departScale = lerp(0.72, 1.0, departFade);
      meshRef.current.scale.setScalar(introScale * departScale);
    }
    if (matRef.current) {
      const transparent = rev < 0.995;
      if (matRef.current.transparent !== transparent) {
        matRef.current.transparent = transparent;
        matRef.current.needsUpdate = true;
      }
      matRef.current.opacity = rev;
    }
  });

  return (
    <group position={[0, MOON_CENTER_Y, 0]}>
      <mesh ref={meshRef} geometry={moonGeo} castShadow receiveShadow visible={false}>
        <meshStandardMaterial
          ref={matRef}
          vertexColors
          map={moonTex.map}
          bumpMap={moonTex.bumpMap}
          bumpScale={0.075}
          roughnessMap={moonTex.roughnessMap}
          roughness={0.98}
          metalness={0.04}
          transparent
          opacity={0}
        />
      </mesh>
    </group>
  );
}

const NEBULA_WAVE_COUNT = 4;
const NEBULA_WAVE_DURATION = 1.15;

type NebulaWaveSlot = {
  x: number;
  y: number;
  age: number;
  active: boolean;
};

function Nebula({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const { gl, size, pointer } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const smoothPointer = useRef(new THREE.Vector2(0.5, 0.5));
  const smoothVel = useRef(new THREE.Vector2(0, 0));
  const flightDrift = useRef(new THREE.Vector2(0, 0));
  const reducedMotion = useReducedMotion();
  const nextWaveSlot = useRef(0);
  const wavesRef = useRef<NebulaWaveSlot[]>(
    Array.from({ length: NEBULA_WAVE_COUNT }, () => ({
      x: 0.5,
      y: 0.5,
      age: NEBULA_WAVE_DURATION,
      active: false,
    })),
  );

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uPointerVel: { value: new THREE.Vector2(0, 0) },
      uPixelSize: { value: BEAR_PIXEL_SIZE },
      uScroll: { value: 0.0 },
      uFlightDrift: { value: new THREE.Vector2(0, 0) },
      uWaves: {
        value: Array.from(
          { length: NEBULA_WAVE_COUNT },
          () => new THREE.Vector4(0.5, 0.5, 1.0, 0.0),
        ),
      },
    }),
    [],
  );

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || reducedMotion.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, [role='button']")) return;

      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const u = (e.clientX - rect.left) / rect.width;
      const v = 1 - (e.clientY - rect.top) / rect.height;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;

      const slot = wavesRef.current[nextWaveSlot.current];
      slot.x = u;
      slot.y = v;
      slot.age = 0;
      slot.active = true;
      nextWaveSlot.current = (nextWaveSlot.current + 1) % NEBULA_WAVE_COUNT;
    };

    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [gl, reducedMotion]);

  useFrame((state, delta) => {
    const mat = material.current;
    if (!mat) return;

    const dt = Math.min(0.05, delta);
    const p = clamp01(progressRef.current);
    const targetX = clamp01(pointer.x * 0.5 + 0.5);
    const targetY = clamp01(pointer.y * 0.5 + 0.5);

    const dx = targetX - smoothPointer.current.x;
    const dy = targetY - smoothPointer.current.y;
    smoothPointer.current.x += dx * 0.14;
    smoothPointer.current.y += dy * 0.14;

    // Smooth directional velocity wake that decays cleanly to 0 when cursor rests
    smoothVel.current.x = lerp(smoothVel.current.x, dx * 6.5, 0.12);
    smoothVel.current.y = lerp(smoothVel.current.y, dy * 6.5, 0.12);

    // Continuous nebula drift along the rocket's exact 2D heading (including full 360 loop!)
    const inFlight = smoothstep(0.075, 0.155, p);
    const atContact = smoothstep(0.925, 0.975, p);
    const { pullBack: loopEnv, theta: loopTheta } = getLoopState(p);
    const driftSpeed =
      lerp(0.06, lerp(1.15, 0.45, atContact), inFlight) * (1 + loopEnv * 1.15);
    flightDrift.current.x += dt * driftSpeed * Math.cos(loopTheta);
    flightDrift.current.y += dt * driftSpeed * Math.sin(loopTheta);

    // Analytic scroll-locked 2D loop offset so scrubbing through the loop visibly sweeps the whole nebula
    const loopSkyRadius = 2.9 * loopEnv;
    const loopPanX = Math.sin(loopTheta) * loopSkyRadius;
    const loopPanY = (1 - Math.cos(loopTheta)) * loopSkyRadius;

    // Advance active click dither waves
    const waveUniforms = mat.uniforms.uWaves.value as THREE.Vector4[];
    for (let i = 0; i < NEBULA_WAVE_COUNT; i++) {
      const slot = wavesRef.current[i];
      if (slot.active) {
        slot.age += dt;
        if (slot.age >= NEBULA_WAVE_DURATION) {
          slot.active = false;
          waveUniforms[i].set(slot.x, slot.y, 1.0, 0.0);
        } else {
          waveUniforms[i].set(slot.x, slot.y, slot.age / NEBULA_WAVE_DURATION, 1.0);
        }
      } else {
        waveUniforms[i].w = 0.0;
      }
    }

    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(size.width)),
      Math.max(1, Math.floor(size.height)),
    );
    mat.uniforms.uPointer.value.copy(smoothPointer.current);
    mat.uniforms.uPointerVel.value.copy(smoothVel.current);
    mat.uniforms.uPixelSize.value = BEAR_PIXEL_SIZE;
    mat.uniforms.uScroll.value = p;
    mat.uniforms.uFlightDrift.value.set(
      flightDrift.current.x + loopPanX,
      flightDrift.current.y + loopPanY,
    );
  });

  return (
    <mesh scale={22}>
      <sphereGeometry args={[1, 32, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={nebulaVertex}
        fragmentShader={nebulaFragment}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function Stars({
  count = 520,
  introRef,
  progressRef,
}: {
  count?: number;
  introRef: React.MutableRefObject<IntroState>;
  progressRef: React.MutableRefObject<number>;
}) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const ref = useRef<THREE.Points>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBirth: { value: 0 },
      uOrbitPhase: { value: 0 },
      uSettle: { value: 0 },
      uOrbitCenter: { value: new THREE.Vector3(1.75, 1.76, 0) },
    }),
    [],
  );

  const attributes = useMemo(() => {
    const rand = seededRandom(2472026);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const brights = new Float32Array(count);
    const orbits = new Float32Array(count * 3);
    const birthDelays = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 14 + rand() * 10;
      const theta = rand() * Math.PI * 2;
      const u = rand() * 2 - 1;
      const s = Math.sqrt(1 - u * u);

      positions[i * 3] = r * s * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * s * Math.sin(theta);

      const hero = rand() > 0.92;
      sizes[i] = hero ? 2 : 1;
      brights[i] = hero ? 0.88 + rand() * 0.12 : 0.22 + rand() * 0.5;
      phases[i] = rand() * Math.PI * 2;

      const orbitRadius = 0.55 + Math.pow(rand(), 0.72) * 6.8;
      const orbitDir = rand() > 0.12 ? 1 : -1;
      const orbitSpeed = orbitDir * (1.75 / (0.55 + orbitRadius * 0.3)) * (0.75 + rand() * 0.5);
      const orbitTilt = (rand() - 0.5) * 0.65;

      orbits[i * 3] = orbitRadius;
      orbits[i * 3 + 1] = orbitSpeed;
      orbits[i * 3 + 2] = orbitTilt;
      birthDelays[i] = rand();
    }

    return { positions, sizes, phases, brights, orbits, birthDelays };
  }, [count]);

  useFrame((state, delta) => {
    const mat = material.current;
    const intro = introRef.current;
    const p = clamp01(progressRef.current);
    const flight = smoothstep(0.1, 0.22, p);

    if (mat) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      mat.uniforms.uBirth.value = intro.birth;
      mat.uniforms.uOrbitPhase.value = intro.orbitPhase;
      mat.uniforms.uSettle.value = intro.settle;
      mat.uniforms.uOrbitCenter.value.copy(intro.orbitCenter);
    }
    // Background star dome rotates briskly backward during flight & keeps drifting on the final screen
    if (ref.current) {
      const rotSpeed = lerp(0.006, 0.085, flight);
      ref.current.rotation.y += Math.min(0.05, delta) * rotSpeed * intro.settle;
    }
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[attributes.positions, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[attributes.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[attributes.phases, 1]} />
        <bufferAttribute attach="attributes-aBright" args={[attributes.brights, 1]} />
        <bufferAttribute attach="attributes-aOrbit" args={[attributes.orbits, 3]} />
        <bufferAttribute attach="attributes-aBirthDelay" args={[attributes.birthDelays, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        vertexShader={starsVertex}
        fragmentShader={starsFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

/**
 * 3-layer parallax 3D warp starfield (far, mid, near) flying backward (-X) past the rocket
 * during cosmic flight AND continuing gently backward while hovering on the final Contact screen.
 */
function WarpStars({
  count = 135,
  progressRef,
  scrollSpeedRef,
}: {
  count?: number;
  progressRef: React.MutableRefObject<number>;
  scrollSpeedRef: React.MutableRefObject<number>;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const stars = useMemo(() => {
    const rand = seededRandom(772479);
    return Array.from({ length: count }, (_, i) => {
      // 3 distinct parallax depth layers: 55% far, 32% mid, 13% near
      const ratio = i / count;
      const layer = ratio < 0.55 ? 0 : ratio < 0.87 ? 1 : 2;

      if (layer === 0) {
        // Far deep-space layer: slow, short, subtle muted indigo-lavender
        return {
          initX: (rand() - 0.5) * 32,
          y: (rand() - 0.5) * 14 + 1.1,
          z: -10.5 - rand() * 5.0,
          speed: 0.34 + rand() * 0.16,
          thickness: 0.018 + rand() * 0.01,
          baseLen: 0.16 + rand() * 0.16,
          color: rand() > 0.5 ? "#5a6394" : "#6b6296",
        };
      }
      if (layer === 1) {
        // Mid cosmic layer: medium speed & length, soft cool periwinkle
        return {
          initX: (rand() - 0.5) * 30,
          y: (rand() - 0.5) * 12.5 + 1.1,
          z: -5.5 - rand() * 5.0,
          speed: 0.72 + rand() * 0.28,
          thickness: 0.02 + rand() * 0.012,
          baseLen: 0.28 + rand() * 0.26,
          color: rand() > 0.6 ? "#918bc2" : rand() > 0.3 ? "#8b9ec9" : "#b2b8d6",
        };
      }
      // Near foreground layer: sparse, fast streaks for exhilarating parallax depth
      return {
        initX: (rand() - 0.5) * 28,
        y: (rand() - 0.5) * 10.5 + 1.1,
        z: -1.8 - rand() * 3.5,
        speed: 1.35 + rand() * 0.45,
        thickness: 0.022 + rand() * 0.012,
        baseLen: 0.48 + rand() * 0.4,
        color: rand() > 0.65 ? "#cec3eb" : rand() > 0.3 ? "#c2d2f0" : "#e3dcc8",
      };
    });
  }, [count]);

  const xPositionsRef = useRef<Float32Array>(new Float32Array(count));
  const yPositionsRef = useRef<Float32Array>(new Float32Array(count));

  useEffect(() => {
    const mesh = meshRef.current;
    const xs = xPositionsRef.current;
    const ys = yPositionsRef.current;
    const col = new THREE.Color();
    stars.forEach((s, i) => {
      xs[i] = s.initX;
      ys[i] = s.y;
      if (mesh) {
        col.set(s.color);
        mesh.setColorAt(i, col);
      }
    });
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [stars]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dt = Math.min(0.05, delta);
    const p = clamp01(progressRef.current);

    // Appear smoothly once the rocket launches; stay streaming backward on the final Contact screen
    const visibility = smoothstep(0.085, 0.165, p);
    mesh.visible = visibility > 0.01;
    if (!mesh.visible) return;

    const atFinalStop = smoothstep(0.925, 0.975, p);
    const { pullBack: loopEnv, theta: loopTheta } = getLoopState(p);
    const loopBoost = 1 + loopEnv * 0.55;
    const baseSpeed =
      (lerp(17.5, 9.5, atFinalStop) + scrollSpeedRef.current * 24.0) * loopBoost;
    const stretchFactor =
      (lerp(1.18, 0.64, atFinalStop) + scrollSpeedRef.current * 1.45) * (1 + loopEnv * 0.35);

    // Stream stars opposite the rocket's exact heading vector (rotates full 360 during loop-de-loop!)
    const dirX = Math.cos(loopTheta);
    const dirY = Math.sin(loopTheta);
    const xs = xPositionsRef.current;
    const ys = yPositionsRef.current;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const step = dt * baseSpeed * s.speed;
      let nextX = xs[i] - dirX * step;
      let nextY = ys[i] - dirY * step;

      if (nextX < -16) nextX += 32;
      else if (nextX > 16) nextX -= 32;

      if (nextY < -7.0) nextY += 16.5;
      else if (nextY > 9.5) nextY -= 16.5;

      xs[i] = nextX;
      ys[i] = nextY;
      dummy.position.set(nextX, nextY, s.z);
      dummy.rotation.set(0, 0, loopTheta);
      const len = Math.max(0.05, s.baseLen * stretchFactor * visibility);
      const th = s.thickness * visibility;
      dummy.scale.set(len, th, th);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  );
}

const SHOOTING_STAR_COUNT = 2;

const SHOOTING_STAR_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOOTING_STAR_FRAG = `
  precision highp float;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    // vUv.x: 0.0 = tail tip, 1.0 = leading meteor head
    float along = clamp(vUv.x, 0.0, 1.0);
    float across = abs(vUv.y - 0.5) * 2.0;

    // Taper width smoothly from bright head down to needle-thin tail
    float width = mix(0.14, 0.92, pow(along, 0.75));
    float core = smoothstep(width, 0.0, across);

    // Luminous head flare + graceful exponential tail decay
    float tail = pow(along, 2.35) * smoothstep(1.0, 0.9, along);
    float head = exp(-pow((1.0 - along) * 11.0, 2.0)) * smoothstep(0.95, 0.0, across);

    float alpha = (tail * core * 0.85 + head * 1.15) * uOpacity;
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), clamp(head * 0.85 + pow(along, 4.0) * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

type ShootingStarSlot = {
  active: boolean;
  cooldown: number;
  age: number;
  duration: number;
  startX: number;
  startY: number;
  z: number;
  dx: number;
  dy: number;
  length: number;
  thickness: number;
  color: THREE.Color;
};

/** Occasional dreamy falling stars streaking diagonally across the deep cosmic background. */
function ShootingStars({
  introRef,
}: {
  introRef: React.MutableRefObject<IntroState>;
}) {
  const { camera } = useThree();
  const reduced = useReducedMotion();
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rngRef = useRef(seededRandom(9137));

  const slotsRef = useRef<ShootingStarSlot[]>([
    {
      active: false,
      cooldown: 2.4,
      age: 0,
      duration: 0.9,
      startX: 0,
      startY: 0,
      z: -11,
      dx: -7,
      dy: -3.5,
      length: 2.2,
      thickness: 0.11,
      color: new THREE.Color("#e8ddff"),
    },
    {
      active: false,
      cooldown: 7.2,
      age: 0,
      duration: 0.85,
      startX: 0,
      startY: 0,
      z: -12.5,
      dx: -6.5,
      dy: -3.2,
      length: 1.9,
      thickness: 0.095,
      color: new THREE.Color("#d5e3ff"),
    },
  ]);

  const assets = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mats = Array.from({ length: SHOOTING_STAR_COUNT }, () => {
      return new THREE.ShaderMaterial({
        vertexShader: SHOOTING_STAR_VERT,
        fragmentShader: SHOOTING_STAR_FRAG,
        uniforms: {
          uOpacity: { value: 0 },
          uColor: { value: new THREE.Color("#e8ddff") },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    });
    return { geo, mats };
  }, []);

  useEffect(() => {
    return () => {
      assets.geo.dispose();
      for (const m of assets.mats) m.dispose();
    };
  }, [assets]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const ready = introRef.current.settle > 0.92 && !reduced.current;
    const slots = slotsRef.current;
    const rand = rngRef.current;

    for (let i = 0; i < SHOOTING_STAR_COUNT; i++) {
      const slot = slots[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;

      if (!ready) {
        mesh.visible = false;
        continue;
      }

      if (!slot.active) {
        mesh.visible = false;
        slot.cooldown -= dt;
        if (slot.cooldown <= 0) {
          // Spawn a graceful diagonal shooting star across the upper/mid sky
          const angle = -(0.36 + rand() * 0.28); // -21 deg to -37 deg (down-left)
          const travel = 5.8 + rand() * 4.4;
          slot.active = true;
          slot.age = 0;
          slot.duration = 0.68 + rand() * 0.48;
          slot.z = -10.5 - rand() * 3.6;
          slot.startX = camera.position.x + lerp(-1.2, 6.8, rand());
          slot.startY = camera.position.y + lerp(1.4, 4.9, rand());
          slot.dx = -Math.cos(angle) * travel;
          slot.dy = Math.sin(angle) * travel;
          slot.length = 1.65 + rand() * 1.45;
          slot.thickness = 0.085 + rand() * 0.04;

          const tintPick = rand();
          slot.color.set(
            tintPick > 0.66 ? "#e9dcff" : tintPick > 0.33 ? "#d4e6ff" : "#fff1d8",
          );
          const mat = mesh.material as THREE.ShaderMaterial;
          mat.uniforms.uColor.value.copy(slot.color);
        }
        continue;
      }

      slot.age += dt;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.active = false;
        // Sporadic natural pause before next falling star (4.5s - 11.5s)
        slot.cooldown = 4.5 + rand() * 7.0;
        mesh.visible = false;
        continue;
      }

      // Smooth ease-out glide across sky
      const ease = 1 - Math.pow(1 - t, 1.85);
      const px = slot.startX + slot.dx * ease;
      const py = slot.startY + slot.dy * ease;

      // Crisp ignite and gentle fade-out as the meteor burns away
      const fadeIn = smoothstep(0.0, 0.14, t);
      const fadeOut = 1 - smoothstep(0.55, 1.0, t);
      const alpha = fadeIn * fadeOut * 0.74;

      const curLen = slot.length * (0.45 + 0.55 * Math.sin(t * Math.PI));
      const rotZ = Math.atan2(slot.dy, slot.dx);

      mesh.visible = alpha > 0.01;
      mesh.position.set(px, py, slot.z);
      mesh.rotation.set(0, 0, rotZ);
      mesh.scale.set(curLen, slot.thickness, 1);

      const mat = mesh.material as THREE.ShaderMaterial;
      mat.uniforms.uOpacity.value = alpha;
    }
  });

  return (
    <group name="shooting-stars">
      {assets.mats.map((mat, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={assets.geo}
          material={mat}
          visible={false}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

function SceneRig({
  progressRef,
  introRef,
  clickBurstRef,
  onIntroProgress,
  onIntroComplete,
  selectedProjectId = null,
  onSelectProject,
}: SceneProps & {
  introRef: React.MutableRefObject<IntroState>;
  clickBurstRef: React.MutableRefObject<ClickPixelBurst>;
}) {
  const { gl, scene, camera, pointer, raycaster, size } = useThree();
  const lightsGroup = useRef<THREE.Group>(null);
  const moonGroup = useRef<THREE.Group>(null);
  const rocketGroup = useRef<THREE.Group>(null);
  const bearRoot = useRef<THREE.Group>(null);
  const walkingRef = useRef(false);
  const bearLoadedRef = useRef(false);
  const thrustRef = useRef(0.2);
  const scrollSpeedRef = useRef(0);
  const prevProgressRef = useRef(0);
  const reduced = useReducedMotion();

  const camHome = useRef(new THREE.Vector3(1.85, 2.22, 5.65));
  const lookHome = useRef(new THREE.Vector3(1.75, 1.76, 0));
  const look = useRef(new THREE.Vector3(1.75, 1.76, 0));
  const desiredCam = useRef(new THREE.Vector3());
  const desiredLook = useRef(new THREE.Vector3());

  // Scratch vectors to avoid per-frame allocations
  const homeBearWorld = useRef(new THREE.Vector3());
  const saddleWorld = useRef(new THREE.Vector3());
  const saddleOffset = useRef(new THREE.Vector3(0.02, 0.46, 0.0));
  const homeBearQuat = useRef(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0.36, 0)));
  const homeMoonMatrix = useRef(
    new THREE.Matrix4().compose(
      new THREE.Vector3(0, -0.2, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0.36, 0)),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  const rideBearQuat = useRef(new THREE.Quaternion());
  const rideYawQuat = useRef(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)));

  // Put ALL lights on Layers 0 & 1, and put Bear on Layer 1 for isolated intro & click pixelation.
  useEffect(() => {
    if (lightsGroup.current) {
      lightsGroup.current.traverse((obj) => {
        obj.layers.enable(0);
        obj.layers.enable(1);
      });
    }
    if (bearRoot.current) {
      bearRoot.current.traverse((obj) => {
        obj.layers.set(1);
      });
    }
    camera.layers.enable(0);
    camera.layers.enable(1);
    raycaster.layers.enable(0);
    raycaster.layers.enable(1);
  }, [camera, raycaster]);

  const triggerBearPixelBurst = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();
    const uvX = clamp01((clientX - rect.left) / Math.max(1, rect.width));
    const uvY = clamp01(1 - (clientY - rect.top) / Math.max(1, rect.height));
    clickBurstRef.current.uv.set(uvX, uvY);
    clickBurstRef.current.age = 0;
    clickBurstRef.current.active = true;
  };

  // Real asset readiness synchronization
  useEffect(() => {
    let cancelled = false;
    const fontsPromise =
      typeof document !== "undefined" && "fonts" in document
        ? document.fonts.ready
        : Promise.resolve();

    const alreadyScrolled = typeof window !== "undefined" && window.scrollY > 40;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    fontsPromise.then(() => {
      if (cancelled) return;
      camera.layers.enable(0);
      camera.layers.enable(1);
      gl.compile(scene, camera);

      requestAnimationFrame(() => {
        if (cancelled) return;
        requestAnimationFrame(() => {
          if (cancelled) return;
          const intro = introRef.current;
          intro.assetsReady = true;

          if (prefersReduced || alreadyScrolled) {
            intro.birth = 1;
            intro.settle = 1;
            intro.moonReveal = 1;
            intro.bearReveal = 1;
            intro.bearPixelSize = BEAR_PIXEL_SIZE;
            intro.complete = true;
            onIntroProgress?.(100);
            if (!intro.navNotified) {
              intro.navNotified = true;
              onIntroComplete?.();
            }
          }
        });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, introRef, onIntroProgress, onIntroComplete]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const p = clamp01(progressRef.current);
    const t = state.clock.elapsedTime;
    const intro = introRef.current;

    // Track scroll velocity for thruster flare & star warp acceleration
    const rawVel = Math.abs(p - prevProgressRef.current) / Math.max(0.004, dt);
    prevProgressRef.current = p;
    scrollSpeedRef.current = lerp(scrollSpeedRef.current, Math.min(1.4, rawVel * 2.2), 0.14);

    if (!intro.complete && p > 0.03) {
      intro.birth = 1;
      intro.settle = 1;
      intro.moonReveal = 1;
      intro.bearReveal = 1;
      intro.bearPixelSize = BEAR_PIXEL_SIZE;
      intro.complete = true;
      onIntroProgress?.(100);
      if (!intro.navNotified) {
        intro.navNotified = true;
        onIntroComplete?.();
      }
    }

    // Drive universe-formation intro synchronized with real asset readiness
    if (!intro.complete) {
      intro.elapsed += dt;
      intro.birth = smoothstep(0.0, 0.95, intro.elapsed);

      if (intro.assetsReady && intro.settleStart === null && intro.elapsed >= 1.15) {
        intro.settleStart = intro.elapsed;
      }

      if (intro.settleStart !== null) {
        const sinceReady = intro.elapsed - intro.settleStart;
        intro.settle = clamp01(sinceReady / 1.5);
        const orbitBrake = 1 - smoothstep(0.0, 0.78, intro.settle);
        intro.orbitPhase += dt * 0.95 * orbitBrake;

        intro.moonReveal = smoothstep(0.8, 1.55, sinceReady);
        intro.bearReveal = smoothstep(1.4, 2.95, sinceReady);
        intro.bearPixelSize =
          BEAR_PIXEL_SIZE + (52.0 - BEAR_PIXEL_SIZE) * Math.pow(1.0 - intro.bearReveal, 2.35);

        const settlePct = 55 + clamp01(sinceReady / 2.75) * 45;
        onIntroProgress?.(settlePct);

        if (sinceReady >= 2.75 && !intro.navNotified) {
          intro.navNotified = true;
          onIntroProgress?.(100);
          onIntroComplete?.();
        }
        if (sinceReady >= 3.05) {
          intro.settle = 1;
          intro.moonReveal = 1;
          intro.bearReveal = 1;
          intro.bearPixelSize = BEAR_PIXEL_SIZE;
          intro.complete = true;
        }
      } else {
        intro.orbitPhase += dt * 0.95;
        const waitCap = intro.assetsReady ? 55 : 46;
        const bootPct = 12 + smoothstep(0, 1.15, intro.elapsed) * (waitCap - 12);
        onIntroProgress?.(bootPct);
      }
    }

    // ====== CONTINUOUS ROCKET FLIGHT CHOREOGRAPHY ======
    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.9;

    const homeDistZ = isNarrow ? 6.5 : 5.65;
    const homeOffsetX = isNarrow
      ? THREE.MathUtils.clamp(aspect * 0.55, 0.18, 0.5)
      : THREE.MathUtils.clamp(aspect * 1.15, 0.95, 2.25);
    camHome.current.set(homeOffsetX, 2.22, homeDistZ);
    lookHome.current.set(homeOffsetX * 0.95, 1.76, 0);
    intro.orbitCenter.copy(lookHome.current);

    // Phase blends along scroll [0..1] across the 1600svh journey:
    // Home -> Launch -> Open Sky -> Constellation Stars -> Open Sky -> Stack Tools -> Slow 360 Loop -> Experience -> Contact
    const rocketArrival = smoothstep(0.018, 0.09, p);  // rocket swoops down smoothly above moon
    const bearJump = smoothstep(0.066, 0.145, p);      // graceful parabolic leap onto rocket saddle
    const liftoff = smoothstep(0.112, 0.182, p);       // camera tracks full-speed flight
    const cruiseU = clamp01((p - 0.14) / 0.785);       // 0..1 across Constellation, Tools, Loop, Experience
    const finalStop = smoothstep(0.925, 0.975, p);     // movement stops smoothly at final Contact screen

    // Slow, unhurried pull-back 360 loop-de-loop right after Stack Tools (p = 0.695 -> 0.908)
    // Background warp stars & dithered cosmic nebula rotate and stream opposite the rocket's exact heading!
    const { pullBack: loopPullBack, loopT, theta: loopTheta } = getLoopState(p);
    const loopRadius = isNarrow ? 0.76 : 1.04;

    // 1. Cratered Moon: stays anchored at Home, then drops away & vanishes right as the bear jumps!
    if (moonGroup.current) {
      const moonDrop = smoothstep(0.07, 0.12, p);
      moonGroup.current.visible = moonDrop < 0.99;
      moonGroup.current.position.set(
        lerp(0, -4.6, moonDrop),
        lerp(-0.2, -4.4, moonDrop),
        lerp(0, -2.2, moonDrop),
      );
      moonGroup.current.rotation.set(
        0.14,
        0.36 + moonDrop * 0.45,
        0,
      );
      moonGroup.current.updateMatrixWorld(true);
    }

    // 2. Retro 3D Rocket: swoops in HIGH ABOVE the moon (zero clipping!) -> hovers beside moon ->
    // catches bear -> weaves across sky -> stops & hovers calmly on right!
    if (rocketGroup.current) {
      rocketGroup.current.visible = rocketArrival > 0.01;

      // Safe hover pickup point well above & to the right of the moon (clearance > 0.73 units!)
      const launchX = isNarrow ? 0.45 : 1.55;
      const launchY = 1.52;
      const launchZ = 0.45;

      // Sweeping flight path across Projects (right), Stack (left), Experience (right)
      const weaveX = isNarrow
        ? Math.sin(cruiseU * Math.PI * 2.0) * 0.35
        : Math.sin(cruiseU * Math.PI * 2.0 + 0.35) * 1.45;
      const weaveY = 0.96 + Math.sin(cruiseU * Math.PI * 3.0) * 0.4;
      const weaveZ = Math.cos(cruiseU * Math.PI * 2.0) * 0.35;

      // Final serene hovering position on the right (Contact info sits cleanly on the left)
      const finalX = isNarrow ? 0.0 : 1.35;
      const finalY = isNarrow ? 1.55 : 0.92;
      const finalZ = 0.25;

      // High-altitude swoop-in from upper-left sky so rocket ALWAYS stays far above the moon!
      const highArcLift = Math.sin(rocketArrival * Math.PI) * 0.95;
      const preX = lerp(-4.8, launchX, rocketArrival);
      const preY = lerp(3.4, launchY, rocketArrival) + highArcLift;
      const preZ = lerp(0.95, launchZ, rocketArrival);

      const baseFlightX = lerp(weaveX, finalX, finalStop);
      const baseFlightY = lerp(weaveY, finalY, finalStop);
      const baseFlightZ = lerp(weaveZ, finalZ, finalStop);

      // Pull slightly back in Z, center X, dip slightly, and trace a smooth unhurried 360 circle
      // while the stars and cosmic nebula sweep 360 degrees opposite our flight vector!
      const loopBaseX = 0.0;
      const loopBaseY = isNarrow ? 0.45 : 0.28;
      const loopBaseZ = -1.45;
      const flightX =
        lerp(baseFlightX, loopBaseX, loopPullBack) +
        Math.sin(loopTheta) * loopRadius * loopPullBack;
      const flightY =
        lerp(baseFlightY, loopBaseY, loopPullBack) +
        (1 - Math.cos(loopTheta)) * loopRadius * loopPullBack;
      const flightZ = lerp(baseFlightZ, loopBaseZ, loopPullBack);

      const hoverBob = Math.sin(t * 1.9) * lerp(0.08, 0.045, finalStop) * (1 - loopPullBack);
      const rx = lerp(preX, flightX, liftoff);
      const ry = lerp(preY, flightY, liftoff) + hoverBob * liftoff;
      const rz = lerp(preZ, flightZ, liftoff);

      rocketGroup.current.position.set(rx, ry, rz);

      // Gentle swoop-down nose angle on arrival, dynamic banking in flight, pure vertical 360 loop, level at stop
      const arrivalPitch = lerp(-0.24, 0.06, rocketArrival);
      const bankPitch =
        Math.cos(cruiseU * Math.PI * 3.0) * 0.16 * (1 - finalStop) +
        Math.sin(t * 1.9) * 0.03;
      const flightPitch = bankPitch * (1 - loopPullBack) + loopTheta;
      const bankRoll =
        -Math.cos(cruiseU * Math.PI * 2.0 + 0.35) * 0.18 * (1 - finalStop) * (1 - loopPullBack) +
        Math.sin(loopTheta) * 0.1 * loopPullBack;
      const yawAngle = lerp(
        0.18,
        lerp(-0.14, -0.32, finalStop) * (1 - loopPullBack) -
          Math.sin(loopT * Math.PI) * 0.12 * loopPullBack,
        liftoff,
      );

      rocketGroup.current.rotation.set(
        bankRoll * liftoff,
        yawAngle,
        lerp(arrivalPitch, flightPitch, liftoff),
      );
      rocketGroup.current.scale.setScalar(lerp(0.65, isNarrow ? 0.72 : 0.88, rocketArrival));
      rocketGroup.current.updateMatrixWorld(true);

      // Thruster intensity: roars brightly across the slow 360 loop, settles to calm glow at stop
      const loopFlare = Math.sin(loopT * Math.PI) * 0.85 * loopPullBack;
      const cruiseThrust =
        lerp(0.9, 0.35, finalStop) + scrollSpeedRef.current * 0.65 + loopFlare;
      thrustRef.current = lerp(0.32, cruiseThrust, liftoff);
    }

    // 3. Polar Bear (Single continuous 3D model on Layer 1):
    // Sits on Moon (Home) -> leaps cleanly from fixed takeoff spot onto Rocket saddle -> rides across sky!
    if (bearRoot.current && rocketGroup.current) {
      bearRoot.current.visible = intro.bearReveal > 0.004;
      bearLoadedRef.current = intro.complete;

      // Fixed Home takeoff coordinate so the departing moon never drags the jumping bear down
      homeBearWorld.current
        .set(0, 0.93 + Math.sin(t * 1.5) * 0.008, 0.05)
        .applyMatrix4(homeMoonMatrix.current);

      // Exact world position & orientation riding on top of the rocket's saddle
      saddleWorld.current.copy(saddleOffset.current).applyMatrix4(rocketGroup.current.matrixWorld);
      rideBearQuat.current.copy(rocketGroup.current.quaternion).multiply(rideYawQuat.current);

      // Parabolic jump arc between Moon and Rocket saddle
      const jumpArc = Math.sin(bearJump * Math.PI) * 1.15;
      bearRoot.current.position.lerpVectors(homeBearWorld.current, saddleWorld.current, bearJump);
      bearRoot.current.position.y += jumpArc;
      bearRoot.current.quaternion.slerpQuaternions(
        homeBearQuat.current,
        rideBearQuat.current,
        bearJump,
      );

      // Smoothly scale from Home moon scale (1.15) to snug rocket-rider scale (0.76)
      const riderScale = isNarrow ? 0.62 : 0.76;
      bearRoot.current.scale.setScalar(lerp(1.15, riderScale, bearJump));
    }

    // 4. Camera framing: Preserved Home bottom-left -> cinematic flight tracking -> gentle 360 loop follow -> serene final Contact shot
    desiredCam.current.copy(camHome.current).lerp(CAM_FLIGHT, liftoff);
    desiredCam.current.lerp(CAM_FINAL, finalStop);

    desiredLook.current.copy(lookHome.current).lerp(LOOK_FLIGHT, liftoff);
    desiredLook.current.lerp(LOOK_FINAL, finalStop);

    // Subtle smooth camera breathing & tracking follow across the 360 loop-de-loop
    if (loopPullBack > 0.001) {
      const camFollowX = Math.sin(loopTheta) * 0.24 * loopPullBack;
      const camFollowY = (1 - Math.cos(loopTheta)) * 0.16 * loopPullBack;
      const camBreathZ = Math.sin(loopT * Math.PI) * 0.36 * loopPullBack;
      desiredCam.current.x += camFollowX;
      desiredCam.current.y += camFollowY;
      desiredCam.current.z += camBreathZ;
      desiredLook.current.x += camFollowX * 0.65;
      desiredLook.current.y += camFollowY * 0.75;
    }

    if (isNarrow && liftoff > 0.1) {
      desiredCam.current.x = lerp(desiredCam.current.x, 0, liftoff);
      desiredCam.current.z = lerp(desiredCam.current.z, 6.2, liftoff);
      desiredLook.current.x = lerp(desiredLook.current.x, 0, liftoff);
    }

    const parallaxScale = lerp(0.28, 0.2, liftoff) * intro.settle;
    desiredCam.current.x += pointer.x * parallaxScale;
    desiredCam.current.y += pointer.y * parallaxScale * 0.35;

    const damp = reduced.current || !intro.complete ? 1 : 0.08;
    camera.position.lerp(desiredCam.current, damp);
    look.current.lerp(desiredLook.current, damp);
    camera.lookAt(look.current);
  });

  return (
    <>
      <fog attach="fog" args={["#070411", 8, 22]} />
      <Nebula progressRef={progressRef} />

      <group ref={lightsGroup}>
        <ambientLight intensity={0.62} color="#d6ccff" />
        <directionalLight
          position={[4.2, 6.2, 4.2]}
          intensity={1.45}
          color="#fff2dc"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-3.4, 3.6, -2.6]} intensity={1.2} color="#9eb4ff" />
        <pointLight position={[0, -2.2, 2.8]} intensity={0.3} color="#c5b4ff" />
      </group>

      {/* Preserved orbiting -> dotted Home starfield */}
      <Stars introRef={introRef} progressRef={progressRef} />

      {/* Occasional falling stars streaking diagonally across the cosmic background */}
      <ShootingStars introRef={introRef} />

      {/* High-speed warp stars streaming opposite rocket heading (rotates 360 during loop!) */}
      <WarpStars progressRef={progressRef} scrollSpeedRef={scrollSpeedRef} />

      {/* 3D Interactive Project Stars — hover/tap any star to reveal what Vlad built */}
      <ProjectStars
        progressRef={progressRef}
        rocketGroupRef={rocketGroup}
        selectedProjectId={selectedProjectId}
        onSelectProject={(id) => onSelectProject?.(id)}
      />

      {/* 3D Stack Icons (Next.js, Notion, Canva, Figma, ChatGPT, Claude) — Bear flies right through them! */}
      <StackIcons progressRef={progressRef} rocketGroupRef={rocketGroup} />

      {/* Preserved Home Cratered Moon (Layer 0) */}
      <group ref={moonGroup}>
        <Moon introRef={introRef} progressRef={progressRef} />
      </group>

      {/* Retro 3D Space Rocket (Layer 0) */}
      <group ref={rocketGroup} visible={false}>
        <Rocket thrustRef={thrustRef} />
      </group>

      {/* Single continuous Polar Bear (Layer 1 — isolated intro & click pixelation everywhere!) */}
      <group
        ref={bearRoot}
        visible={false}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          e.stopPropagation();
          triggerBearPixelBurst(e.clientX, e.clientY);
        }}
      >
        <Bear
          progressRef={progressRef}
          walkingRef={walkingRef}
          mode="sit"
          particlesReadyRef={bearLoadedRef}
        />
      </group>
    </>
  );
}

/**
 * Permanent 4px retro 3D pixelation pass with Layer 1 Bear isolation:
 * - Intro reveal: Bear materializes 52px -> 4px strictly on Layer 1
 * - Throughout the entire site: crisp permanent 4px retro 3D pixelation
 * - Bear click burst: localized 40px -> 4px clipped strictly inside the Bear's silhouette
 */
function ProgressivePixelationEffect({
  progressRef,
  introRef,
  clickBurstRef,
}: {
  progressRef: React.MutableRefObject<number>;
  introRef: React.MutableRefObject<IntroState>;
  clickBurstRef: React.MutableRefObject<ClickPixelBurst>;
}) {
  const { gl, scene, camera, size } = useThree();

  const postRef = useRef<{
    envTarget: THREE.WebGLRenderTarget;
    bearTarget: THREE.WebGLRenderTarget;
    material: THREE.ShaderMaterial;
    quadScene: THREE.Scene;
    quadCamera: THREE.OrthographicCamera;
  } | null>(null);

  useEffect(() => {
    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    };

    const envTarget = new THREE.WebGLRenderTarget(1, 1, rtOpts);
    envTarget.texture.generateMipmaps = false;

    const bearTarget = new THREE.WebGLRenderTarget(1, 1, rtOpts);
    bearTarget.texture.generateMipmaps = false;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: envTarget.texture },
        tBear: { value: bearTarget.texture },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uPixelSize: { value: BEAR_PIXEL_SIZE },
        uQuantize: { value: 0.0 },
        uBearActive: { value: 1.0 },
        uBearPixelSize: { value: 52.0 },
        uBearOpacity: { value: 0.0 },
        uClickUv: { value: new THREE.Vector2(0.5, 0.5) },
        uClickStrength: { value: 0.0 },
        uClickRadius: { value: 0.0 },
        uBlackout: { value: 0.0 },
      },
      vertexShader: pixelationVertex,
      fragmentShader: pixelationFragment,
      depthTest: false,
      depthWrite: false,
    });

    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    postScene.add(quad);

    postRef.current = {
      envTarget,
      bearTarget,
      material: mat,
      quadScene: postScene,
      quadCamera: postCamera,
    };

    return () => {
      postRef.current = null;
      envTarget.dispose();
      bearTarget.dispose();
      mat.dispose();
      quad.geometry.dispose();
    };
  }, []);

  useEffect(() => {
    const post = postRef.current;
    if (!post) return;
    const w = Math.max(1, Math.floor(size.width));
    const h = Math.max(1, Math.floor(size.height));
    post.envTarget.setSize(w, h);
    post.bearTarget.setSize(w, h);
    post.material.uniforms.uResolution.value.set(w, h);
  }, [size.width, size.height]);

  useFrame((_, delta) => {
    const post = postRef.current;
    if (!post) return;

    const p = clamp01(progressRef.current);
    const intro = introRef.current;
    const burst = clickBurstRef.current;

    if (burst.active) {
      burst.age += Math.min(0.05, delta);
      if (burst.age >= CLICK_BURST_DURATION) {
        burst.active = false;
        post.material.uniforms.uClickStrength.value = 0.0;
        post.material.uniforms.uClickRadius.value = 0.0;
      } else {
        const t = burst.age / CLICK_BURST_DURATION;
        const strength = 1.0 - smoothstep(0.08, 1.0, t);
        const expand = smoothstep(0.0, 0.14, t);
        const shrink = 1.0 - smoothstep(0.65, 1.0, t);
        post.material.uniforms.uClickUv.value.copy(burst.uv);
        post.material.uniforms.uClickStrength.value = strength;
        post.material.uniforms.uClickRadius.value = 0.125 * expand * (0.45 + 0.55 * shrink);
      }
    } else {
      post.material.uniforms.uClickStrength.value = 0.0;
      post.material.uniforms.uClickRadius.value = 0.0;
    }

    const bearIntroActive = !intro.complete && p < 0.05;
    const isolateBearPass = bearIntroActive || burst.active || p < 0.08;

    if (isolateBearPass) {
      // PASS 1: Environment ONLY (Layer 0 — cosmic sky, stars, warp streaks, moon, rocket)
      camera.layers.set(0);
      gl.setRenderTarget(post.envTarget);
      gl.setClearColor(CLEAR_ENV_COLOR, 1);
      gl.clear();
      gl.render(scene, camera);

      // PASS 2: Bear ONLY (Layer 1 — isolated for intro reveal, Home & click burst)
      const showBear = !bearIntroActive || intro.bearReveal > 0.004;
      if (showBear) {
        camera.layers.set(1);
        gl.setRenderTarget(post.bearTarget);
        gl.setClearColor(CLEAR_TRANSPARENT, 0);
        gl.clear();
        gl.render(scene, camera);
      }

      post.material.uniforms.uBearActive.value = showBear ? 1.0 : 0.0;
    } else {
      // Unified depth-tested pass in flight so foreground Stack icons pass IN FRONT of
      // the bear & rocket while background icons pass BEHIND (true 3D fly-through!).
      camera.layers.enable(0);
      camera.layers.enable(1);
      gl.setRenderTarget(post.envTarget);
      gl.setClearColor(CLEAR_ENV_COLOR, 1);
      gl.clear();
      gl.render(scene, camera);

      post.material.uniforms.uBearActive.value = 0.0;
    }

    camera.layers.enable(0);
    camera.layers.enable(1);

    post.material.uniforms.uPixelSize.value = BEAR_PIXEL_SIZE;
    post.material.uniforms.uQuantize.value = 0.0;
    post.material.uniforms.uBlackout.value = 0.0;
    post.material.uniforms.uBearPixelSize.value = bearIntroActive
      ? intro.bearPixelSize
      : BEAR_PIXEL_SIZE;
    post.material.uniforms.uBearOpacity.value = bearIntroActive
      ? smoothstep(0.0, 0.2, intro.bearReveal)
      : 1.0;

    gl.setRenderTarget(null);
    gl.clear();
    gl.render(post.quadScene, post.quadCamera);
  }, 1);

  return null;
}

export default function PortfolioScene({
  progressRef,
  onIntroProgress,
  onIntroComplete,
  selectedProjectId = null,
  onSelectProject,
}: SceneProps) {
  const introRef = useRef<IntroState>({
    assetsReady: false,
    elapsed: 0,
    settleStart: null,
    birth: 0,
    orbitPhase: 0,
    settle: 0,
    moonReveal: 0,
    bearReveal: 0,
    bearPixelSize: 52,
    navNotified: false,
    complete: false,
    orbitCenter: new THREE.Vector3(1.75, 1.76, 0),
  });

  const clickBurstRef = useRef<ClickPixelBurst>({
    uv: new THREE.Vector2(0.5, 0.5),
    age: CLICK_BURST_DURATION,
    active: false,
  });

  return (
    <Canvas
      shadows
      dpr={1}
      camera={{ position: [1.85, 2.22, 5.65], fov: 42, near: 0.1, far: 40 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <SceneRig
          progressRef={progressRef}
          onIntroProgress={onIntroProgress}
          onIntroComplete={onIntroComplete}
          selectedProjectId={selectedProjectId}
          onSelectProject={onSelectProject}
          introRef={introRef}
          clickBurstRef={clickBurstRef}
        />
        <ProgressivePixelationEffect
          progressRef={progressRef}
          introRef={introRef}
          clickBurstRef={clickBurstRef}
        />
      </Suspense>
    </Canvas>
  );
}
