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
import type { Project } from "@/lib/projects";
import { Bear } from "./Bear";
import { CozyHome } from "./CozyHome";

type SceneProps = {
  progressRef: React.MutableRefObject<number>;
  activeProjectRef: React.MutableRefObject<string | null>;
  onProjectHover: (project: Project | null) => void;
  onIntroProgress?: (percent: number) => void;
  onIntroComplete?: () => void;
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

// Camera keyframes reused every frame — allocation-free render loop.
// Home camera & look targets stay dynamically anchored bottom-left (preserved!).
const CAM_APPROACH = new THREE.Vector3(0.35, 2.35, 3.0);
const CAM_TOPDOWN = new THREE.Vector3(0.15, 3.15, 1.35);
const CAM_COZY_ARRIVE = new THREE.Vector3(-0.35, 2.15, 3.25);
const CAM_COZY_FINAL = new THREE.Vector3(-0.85, 1.35, 3.75);

const LOOK_APPROACH = new THREE.Vector3(0, 1.15, 0.05);
const LOOK_TOPDOWN = new THREE.Vector3(0, 0.95, 0.08);
const LOOK_COZY_ARRIVE = new THREE.Vector3(0.15, 0.35, 0.05);
const LOOK_COZY_FINAL = new THREE.Vector3(-0.82, 0.35, 0.0);

const COLOR_AMB_SPACE = new THREE.Color("#d6ccff");
const COLOR_AMB_WARM = new THREE.Color("#f6dec4");
const COLOR_KEY_SPACE = new THREE.Color("#fff2dc");
const COLOR_KEY_WARM = new THREE.Color("#ffe0b2");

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

// Clean, well-spaced organic craters sculpted directly into the moon's mesh
// (no attached torus rings or floating discs).
const MOON_CRATERS: CraterSpec[] = [
  // Visible upper-front lunar horizon around the bear (well-separated, non-overlapping)
  { dir: [0.46, 0.66, 0.59], radius: 0.17, depth: 0.095, rim: 0.024 },
  { dir: [-0.52, 0.68, 0.52], radius: 0.15, depth: 0.085, rim: 0.022 },
  { dir: [0.74, 0.62, 0.26], radius: 0.13, depth: 0.075, rim: 0.019 },
  { dir: [-0.72, 0.65, 0.24], radius: 0.12, depth: 0.07, rim: 0.018 },
  { dir: [0.16, 0.72, 0.67], radius: 0.105, depth: 0.06, rim: 0.015 },
  { dir: [-0.22, 0.75, 0.62], radius: 0.09, depth: 0.052, rim: 0.014 },
  { dir: [0.56, 0.80, 0.20], radius: 0.085, depth: 0.048, rim: 0.013 },

  // Lower-front, sides, and back craters visible during scroll descent & orbit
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

const BEAR_PIXEL_SIZE = 4.0;
const MOON_RADIUS = 1.56;
const MOON_CENTER_Y = -0.58;

function createMoonGeometry() {
  // Higher subdivision (detail 5) gives smooth, crisp concave crater bowls directly in the mesh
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
          // Smooth flat-bottomed lunar crater bowl
          const bowl = Math.pow(1 - u * u, 1.35);
          displacement -= crater.depth * bowl;
          color.lerp(craterFloor, Math.min(1, bowl * 0.88));
        }
        if (u > 0.78) {
          // Subtle natural raised crater rim
          const rimT = (u - 0.78) / (1.35 - 0.78);
          const rimProfile = Math.sin(rimT * Math.PI);
          const rimBump = rimProfile * rimProfile;
          displacement += crater.rim * rimBump;
          color.lerp(regolithHigh, rimBump * 0.52);
        }
      }
    }

    // Keep the immediate bear seating spot at the pole gently leveled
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

function Moon({ introRef }: { introRef: React.MutableRefObject<IntroState> }) {
  const moonGeo = useMemo(() => createMoonGeometry(), []);
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    return () => moonGeo.dispose();
  }, [moonGeo]);

  useFrame(() => {
    const rev = introRef.current.moonReveal;
    if (meshRef.current) {
      meshRef.current.visible = rev > 0.004;
      const s = lerp(0.86, 1.0, rev);
      meshRef.current.scale.setScalar(s);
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
          roughness={0.96}
          metalness={0.04}
          transparent
          opacity={0}
        />
      </mesh>
    </group>
  );
}

function Nebula({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const { size, pointer } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const smoothPointer = useRef(new THREE.Vector2(0.62, 0.62));
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uPointer: { value: new THREE.Vector2(0.62, 0.62) },
      uPixelSize: { value: 4.0 },
      uWarmth: { value: 0.0 },
    }),
    [],
  );

  useFrame((state) => {
    const mat = material.current;
    if (!mat) return;

    const p = clamp01(progressRef.current);
    const targetX = clamp01(pointer.x * 0.5 + 0.5);
    const targetY = clamp01(pointer.y * 0.5 + 0.5);
    smoothPointer.current.x = lerp(smoothPointer.current.x, targetX, 0.06);
    smoothPointer.current.y = lerp(smoothPointer.current.y, targetY, 0.06);

    const descentPix = smoothstep(0.08, 0.22, p);
    const depix = smoothstep(0.81, 0.92, p);
    const pixelSize =
      p < 0.5
        ? lerp(BEAR_PIXEL_SIZE, 9.5, descentPix)
        : lerp(9.5, BEAR_PIXEL_SIZE, depix);

    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(size.width)),
      Math.max(1, Math.floor(size.height)),
    );
    mat.uniforms.uPointer.value.copy(smoothPointer.current);
    mat.uniforms.uPixelSize.value = pixelSize;
    mat.uniforms.uWarmth.value = smoothstep(0.8, 0.94, p);
  });

  return (
    <mesh scale={18}>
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
}: {
  count?: number;
  introRef: React.MutableRefObject<IntroState>;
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
      // Exact final Home spherical starfield position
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

      // Orbital loading parameters: varied distances & Keplerian angular speeds around center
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

  useFrame((state) => {
    const mat = material.current;
    const intro = introRef.current;
    if (mat) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      mat.uniforms.uBirth.value = intro.birth;
      mat.uniforms.uOrbitPhase.value = intro.orbitPhase;
      mat.uniforms.uSettle.value = intro.settle;
      mat.uniforms.uOrbitCenter.value.copy(intro.orbitCenter);
    }
    // Gentle celestial drift begins once the starfield has assembled
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.006 * intro.settle;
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

function SceneRig({
  progressRef,
  introRef,
  clickBurstRef,
  onIntroProgress,
  onIntroComplete,
}: SceneProps & {
  introRef: React.MutableRefObject<IntroState>;
  clickBurstRef: React.MutableRefObject<ClickPixelBurst>;
}) {
  const { gl, scene, camera, pointer, raycaster, size } = useThree();
  const lightsGroup = useRef<THREE.Group>(null);
  const moonGroup = useRef<THREE.Group>(null);
  const cozyGroup = useRef<THREE.Group>(null);
  const bearOnMoon = useRef<THREE.Group>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const walkingRef = useRef(false);
  const reduced = useReducedMotion();

  const camHome = useRef(new THREE.Vector3(1.85, 2.22, 5.65));
  const lookHome = useRef(new THREE.Vector3(1.75, 1.76, 0));
  const look = useRef(new THREE.Vector3(1.75, 1.76, 0));
  const desiredCam = useRef(new THREE.Vector3());
  const desiredLook = useRef(new THREE.Vector3());
  const prevInCozyRef = useRef(false);

  // Put ALL lights on both Layer 0 (Moon/Environment) and Layer 1 (Isolated Bear),
  // and assign the Bear hierarchy to Layer 1 so intro pixelation affects ONLY the bear.
  useEffect(() => {
    if (lightsGroup.current) {
      lightsGroup.current.traverse((obj) => {
        obj.layers.enable(0);
        obj.layers.enable(1);
      });
    }
    if (bearOnMoon.current) {
      bearOnMoon.current.traverse((obj) => {
        obj.layers.set(1);
      });
    }
    camera.layers.enable(0);
    camera.layers.enable(1);
    // Enable Layer 1 on the raycaster so pointer hover & clicks hit the bear reliably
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

  // Real asset readiness synchronization:
  // waits for fonts + WebGL shader pre-compilation + mounted 3D geometries + warm GPU frames.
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
      // Compile shaders for both layers so the reveal runs with zero first-frame hitch
      camera.layers.enable(0);
      camera.layers.enable(1);
      gl.compile(scene, camera);

      requestAnimationFrame(() => {
        if (cancelled) return;
        requestAnimationFrame(() => {
          if (cancelled) return;
          const intro = introRef.current;
          intro.assetsReady = true;

          // Skip intro immediately if reduced-motion is enabled or user reloaded mid-page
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

    // If user starts scrolling during intro, fast-forward cleanly to complete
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

    // Drive universe-formation intro physics synchronized with real asset readiness
    if (!intro.complete) {
      intro.elapsed += dt;

      // Phase 1: Stars gradually appear & orbit around center
      intro.birth = smoothstep(0.0, 0.95, intro.elapsed);

      // Once real assets + fonts are ready (and initial star birth is visible), begin settling
      if (intro.assetsReady && intro.settleStart === null && intro.elapsed >= 1.15) {
        intro.settleStart = intro.elapsed;
      }

      if (intro.settleStart !== null) {
        const sinceReady = intro.elapsed - intro.settleStart;

        // Phase 2: Stars decelerate smoothly and travel into their exact Home coordinates
        intro.settle = clamp01(sinceReady / 1.5);
        const orbitBrake = 1 - smoothstep(0.0, 0.78, intro.settle);
        intro.orbitPhase += dt * 0.95 * orbitBrake;

        // Moon emerges gently as the starfield settles
        intro.moonReveal = smoothstep(0.8, 1.55, sinceReady);

        // Phase 3: Bear materializes from huge square pixels (52px) down to permanent 4px retro 3D
        intro.bearReveal = smoothstep(1.4, 2.95, sinceReady);
        intro.bearPixelSize =
          BEAR_PIXEL_SIZE + (52.0 - BEAR_PIXEL_SIZE) * Math.pow(1.0 - intro.bearReveal, 2.35);

        // Smooth 55% -> 100% progress as stars settle and bear materializes
        const settlePct = 55 + clamp01(sinceReady / 2.75) * 45;
        onIntroProgress?.(settlePct);

        // Phase 4: Reveal navigation as the bear settles into crisp retro 3D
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
        // Keep orbiting smoothly while waiting for real asset readiness (15% -> 55%)
        intro.orbitPhase += dt * 0.95;
        const waitCap = intro.assetsReady ? 55 : 46;
        const bootPct = 12 + smoothstep(0, 1.15, intro.elapsed) * (waitCap - 12);
        onIntroProgress?.(bootPct);
      }
    }

    const inCozyScene = p >= 0.55;
    if (moonGroup.current) moonGroup.current.visible = !inCozyScene;
    if (cozyGroup.current) cozyGroup.current.visible = inCozyScene;

    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.9;

    if (!inCozyScene) {
      // PRESERVED HOME FRAMING + SCENE 1 DESCENT (0.00 -> 0.24)
      const homeDistZ = isNarrow ? 6.5 : 5.65;
      const homeOffsetX = isNarrow
        ? THREE.MathUtils.clamp(aspect * 0.55, 0.18, 0.5)
        : THREE.MathUtils.clamp(aspect * 1.15, 0.95, 2.25);
      camHome.current.set(homeOffsetX, 2.22, homeDistZ);
      lookHome.current.set(homeOffsetX * 0.95, 1.76, 0);
      intro.orbitCenter.copy(lookHome.current);

      const approach = smoothstep(0.04, 0.15, p);
      const topDown = smoothstep(0.12, 0.23, p);

      desiredCam.current.copy(camHome.current).lerp(CAM_APPROACH, approach);
      desiredCam.current.lerp(CAM_TOPDOWN, topDown);

      desiredLook.current.copy(lookHome.current).lerp(LOOK_APPROACH, approach);
      desiredLook.current.lerp(LOOK_TOPDOWN, topDown);

      // Gentle cursor parallax once the Home scene has settled
      const parallaxAmount = (1 - approach) * 0.28 * intro.settle;
      desiredCam.current.x += pointer.x * parallaxAmount;
      desiredCam.current.y += pointer.y * parallaxAmount * 0.35;

      if (moonGroup.current) {
        const homeYaw = 0.36;
        moonGroup.current.rotation.y = lerp(homeYaw, homeYaw + 0.45, approach);
        moonGroup.current.rotation.x = lerp(0.14, 0.04, topDown);
        moonGroup.current.position.y = lerp(-0.2, -0.32, approach);
        moonGroup.current.scale.setScalar(lerp(1.0, 1.18, topDown));
      }

      if (bearOnMoon.current) {
        // Hide bear completely until stars settle and its pixel-to-3D reveal begins
        bearOnMoon.current.visible = intro.bearReveal > 0.004;
        bearOnMoon.current.position.y = 0.93 + Math.sin(t * 1.5) * 0.008;
      }
    } else {
      const settle = smoothstep(0.8, 0.94, p);
      desiredCam.current.copy(CAM_COZY_ARRIVE).lerp(CAM_COZY_FINAL, settle);
      desiredLook.current.copy(LOOK_COZY_ARRIVE).lerp(LOOK_COZY_FINAL, settle);

      if (isNarrow) {
        desiredCam.current.x = lerp(0, 0.2, settle);
        desiredCam.current.z = 4.65;
        desiredCam.current.y = 1.65;
        desiredLook.current.x = 0.25;
        desiredLook.current.y = 0.2;
      } else {
        desiredCam.current.x += pointer.x * 0.16;
        desiredCam.current.y += pointer.y * 0.1;
      }
    }

    const swapped = prevInCozyRef.current !== inCozyScene;
    prevInCozyRef.current = inCozyScene;
    const damp = reduced.current || swapped || !intro.complete ? 1 : 0.08;

    camera.position.lerp(desiredCam.current, damp);
    look.current.lerp(desiredLook.current, damp);
    camera.lookAt(look.current);

    const warmMix = smoothstep(0.8, 0.93, p);
    if (ambientRef.current) {
      ambientRef.current.color.copy(COLOR_AMB_SPACE).lerp(COLOR_AMB_WARM, warmMix);
      ambientRef.current.intensity = lerp(0.58, 0.72, warmMix);
    }
    if (dirLightRef.current) {
      dirLightRef.current.color.copy(COLOR_KEY_SPACE).lerp(COLOR_KEY_WARM, warmMix);
      dirLightRef.current.intensity = lerp(1.45, 1.3, warmMix);
    }
  });

  return (
    <>
      <fog attach="fog" args={["#070411", 6.5, 17]} />
      <Nebula progressRef={progressRef} />

      <group ref={lightsGroup}>
        <ambientLight ref={ambientRef} intensity={0.58} color="#d6ccff" />
        <directionalLight
          ref={dirLightRef}
          position={[4.2, 6.2, 4.2]}
          intensity={1.45}
          color="#fff2dc"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-3.4, 3.6, -2.6]} intensity={1.2} color="#9eb4ff" />
        <pointLight position={[0, -2.2, 2.8]} intensity={0.28} color="#c5b4ff" />
      </group>

      <Stars introRef={introRef} />

      {/* Home & Scene 1: Preserved Moon (Layer 0) + Polar Bear (Layer 1) */}
      <group ref={moonGroup}>
        <Moon introRef={introRef} />
        <group
          ref={bearOnMoon}
          position={[0, 0.93, 0.05]}
          scale={1.15}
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
          <Bear progressRef={progressRef} walkingRef={walkingRef} mode="sit" />
        </group>
      </group>

      {/* Scene 5 & 6: Cozy 3D Floating Home Sanctuary + Relaxing Bear */}
      <group ref={cozyGroup} visible={false}>
        <CozyHome
          progressRef={progressRef}
          walkingRef={walkingRef}
          onBearClick={triggerBearPixelBurst}
        />
      </group>
    </>
  );
}

/**
 * Dual-pass compositing pipeline:
 * - During intro reveal: renders Layer 0 (background, stars, moon) completely unpixelated,
 *   renders Layer 1 (ONLY the Bear) into an isolated transparent buffer, and applies
 *   progressive large-square-pixel -> smooth 3D pixelation strictly to the Bear!
 * - Once settled on Home: renders crisp full-res 3D (smooth bear, cratered moon, stars, dithered nebula).
 * - During Scene 1 & Scene 5 scroll transitions: smoothly pixelates/depixelates into & out of the Pixel RPG World.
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
    const envOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    };

    const bearOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    };

    const envTarget = new THREE.WebGLRenderTarget(1, 1, envOpts);
    envTarget.texture.generateMipmaps = false;

    const bearTarget = new THREE.WebGLRenderTarget(1, 1, bearOpts);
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

    // Advance localized bear-click pixelation ripple
    if (burst.active) {
      burst.age += Math.min(0.05, delta);
      if (burst.age >= CLICK_BURST_DURATION) {
        burst.active = false;
        post.material.uniforms.uClickStrength.value = 0.0;
        post.material.uniforms.uClickRadius.value = 0.0;
      } else {
        const t = burst.age / CLICK_BURST_DURATION;
        // Fast pop into chunky load-phase pixels, then smooth resolve back to 4px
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

    // Pause WebGL rendering while behind the opaque Pixel-Art RPG World
    if (p > 0.27 && p < 0.76) {
      return;
    }

    const bearIntroActive = !intro.complete && p < 0.05;

    // Permanent 4px retro pixelation across the whole 3D screen (moon, bg, stars, bear);
    // ramps up to 9.5px during Scene 1/5 scroll bridge into the Pixel-Art RPG World.
    let envPixelSize = BEAR_PIXEL_SIZE;
    let quantize = 0.0;

    if (!bearIntroActive) {
      if (p < 0.5) {
        const descentPix = smoothstep(0.08, 0.22, p);
        envPixelSize = lerp(BEAR_PIXEL_SIZE, 9.5, descentPix);
        quantize = descentPix;
      } else {
        const depix = smoothstep(0.81, 0.92, p);
        envPixelSize = lerp(9.5, BEAR_PIXEL_SIZE, depix);
        quantize = 1.0 - depix;
      }
    }

    // ALWAYS isolate Layer 0 (unpixelated bg, stars, moon, house) from Layer 1 (permanently pixelated Bear!)
    // PASS 1: Environment ONLY (Layer 0)
    camera.layers.set(0);
    gl.setRenderTarget(post.envTarget);
    gl.setClearColor(CLEAR_ENV_COLOR, 1);
    gl.clear();
    gl.render(scene, camera);

    // PASS 2: Bear ONLY (Layer 1) onto transparent alpha buffer
    const showBear = !bearIntroActive || intro.bearReveal > 0.004;
    if (showBear) {
      camera.layers.set(1);
      gl.setRenderTarget(post.bearTarget);
      gl.setClearColor(CLEAR_TRANSPARENT, 0);
      gl.clear();
      gl.render(scene, camera);
    }

    // Restore both layers
    camera.layers.enable(0);
    camera.layers.enable(1);

    const bearBasePixel = bearIntroActive
      ? intro.bearPixelSize
      : Math.max(BEAR_PIXEL_SIZE, envPixelSize);

    post.material.uniforms.uPixelSize.value = envPixelSize;
    post.material.uniforms.uQuantize.value = quantize;
    post.material.uniforms.uBearActive.value = showBear ? 1.0 : 0.0;
    post.material.uniforms.uBearPixelSize.value = bearBasePixel;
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
  activeProjectRef,
  onProjectHover,
  onIntroProgress,
  onIntroComplete,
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
          activeProjectRef={activeProjectRef}
          onProjectHover={onProjectHover}
          onIntroProgress={onIntroProgress}
          onIntroComplete={onIntroComplete}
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
