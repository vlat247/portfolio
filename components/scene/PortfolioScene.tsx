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

type SceneProps = {
  progressRef: React.MutableRefObject<number>;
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
      uPixelSize: { value: BEAR_PIXEL_SIZE },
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

    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(size.width)),
      Math.max(1, Math.floor(size.height)),
    );
    mat.uniforms.uPointer.value.copy(smoothPointer.current);
    mat.uniforms.uPixelSize.value = BEAR_PIXEL_SIZE;
    mat.uniforms.uWarmth.value = smoothstep(0.84, 0.98, p) * 0.55;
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
 * High-speed 3D streaming warp stars flying rapidly backward (-X) past the rocket
 * during cosmic flight AND continuing to stream backward while the rocket hovers
 * calmly on the final Contact screen!
 */
function WarpStars({
  count = 150,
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
    return Array.from({ length: count }, () => ({
      initX: (rand() - 0.5) * 28,
      y: (rand() - 0.5) * 12 + 1.1,
      z: -1.5 - rand() * 11,
      speed: 0.75 + rand() * 1.15,
      thickness: 0.022 + rand() * 0.024,
      baseLen: 0.25 + rand() * 0.55,
      color: rand() > 0.72 ? "#c4b5fd" : rand() > 0.35 ? "#dbeafe" : "#fff7dc",
    }));
  }, [count]);

  const xPositionsRef = useRef<Float32Array>(new Float32Array(count));

  useEffect(() => {
    const mesh = meshRef.current;
    const xs = xPositionsRef.current;
    const col = new THREE.Color();
    stars.forEach((s, i) => {
      xs[i] = s.initX;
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

    // Appear once the rocket launches; stay streaming backward even on the final Contact screen!
    const visibility = smoothstep(0.09, 0.21, p);
    mesh.visible = visibility > 0.01;
    if (!mesh.visible) return;

    // Blazing warp during flight; steady endless streaming backward when stopped on the final screen
    const atFinalStop = smoothstep(0.84, 0.96, p);
    const baseSpeed = lerp(19.5, 11.5, atFinalStop) + scrollSpeedRef.current * 24.0;
    const stretchFactor = lerp(1.35, 0.72, atFinalStop) + scrollSpeedRef.current * 1.8;
    const xs = xPositionsRef.current;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      let nextX = xs[i] - dt * baseSpeed * s.speed;
      if (nextX < -14) {
        nextX += 28;
      }
      xs[i] = nextX;
      dummy.position.set(nextX, s.y, s.z);
      const len = Math.max(0.06, s.baseLen * stretchFactor * visibility);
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
      <meshBasicMaterial color="#ffffff" toneMapped={false} />
    </instancedMesh>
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
  const rocketGroup = useRef<THREE.Group>(null);
  const bearRoot = useRef<THREE.Group>(null);
  const walkingRef = useRef(false);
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
  const saddleOffset = useRef(new THREE.Vector3(0.06, 0.42, 0.0));
  const homeBearQuat = useRef(new THREE.Quaternion());
  const rideBearQuat = useRef(new THREE.Quaternion());
  const bearEuler = useRef(new THREE.Euler());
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

    // Phase blends along scroll [0..1]
    const rocketArrival = smoothstep(0.03, 0.12, p); // rocket swoops up beside the moon
    const bearJump = smoothstep(0.065, 0.155, p);    // bear jumps off moon onto rocket saddle
    const liftoff = smoothstep(0.12, 0.24, p);       // moon falls away; camera tracks flight
    const cruiseU = clamp01((p - 0.18) / 0.68);      // 0..1 across Projects, Stack, Experience
    const finalStop = smoothstep(0.84, 0.96, p);     // movement stops smoothly at final Contact screen

    // 1. Cratered Moon: stays anchored at Home, then falls away down-left once the rocket blasts off!
    if (moonGroup.current) {
      const moonDrop = smoothstep(0.12, 0.28, p);
      moonGroup.current.visible = moonDrop < 0.99;
      moonGroup.current.position.set(
        lerp(0, -5.2, moonDrop),
        lerp(-0.2, -4.6, moonDrop),
        lerp(0, -2.5, moonDrop),
      );
      moonGroup.current.rotation.set(
        0.14,
        0.36 + moonDrop * 0.5,
        0,
      );
      moonGroup.current.updateMatrixWorld(true);
    }

    // 2. Retro 3D Rocket: swoops in -> catches bear -> weaves gracefully across sky -> stops & hovers on right!
    if (rocketGroup.current) {
      rocketGroup.current.visible = rocketArrival > 0.01;

      // Launch pad beside the moon
      const launchX = 0.85;
      const launchY = 0.88;
      const launchZ = 0.08;

      // Sweeping flight path across Projects (right), Stack (left), Experience (right)
      const weaveX = isNarrow
        ? Math.sin(cruiseU * Math.PI * 2.0) * 0.35
        : Math.sin(cruiseU * Math.PI * 2.0 + 0.35) * 1.45;
      const weaveY = 0.92 + Math.sin(cruiseU * Math.PI * 3.0) * 0.42;
      const weaveZ = Math.cos(cruiseU * Math.PI * 2.0) * 0.35;

      // Final serene hovering position on the right (Contact info sits cleanly on the left)
      const finalX = isNarrow ? 0.0 : 1.35;
      const finalY = isNarrow ? 1.55 : 0.92;
      const finalZ = 0.25;

      // Combine arrival -> launch -> cruise weave -> final steady hover
      const preX = lerp(-4.2, launchX, rocketArrival);
      const preY = lerp(-2.6, launchY, rocketArrival);
      const preZ = lerp(-1.2, launchZ, rocketArrival);

      const flightX = lerp(weaveX, finalX, finalStop);
      const flightY = lerp(weaveY, finalY, finalStop);
      const flightZ = lerp(weaveZ, finalZ, finalStop);

      const hoverBob = Math.sin(t * 1.9) * lerp(0.08, 0.045, finalStop);
      const rx = lerp(preX, flightX, liftoff);
      const ry = lerp(preY, flightY, liftoff) + hoverBob * liftoff;
      const rz = lerp(preZ, flightZ, liftoff);

      rocketGroup.current.position.set(rx, ry, rz);

      // Dynamic banking pitch & roll while weaving; levels out smoothly when movement stops on final screen!
      const bankPitch =
        Math.cos(cruiseU * Math.PI * 3.0) * 0.16 * (1 - finalStop) +
        Math.sin(t * 1.9) * 0.03;
      const bankRoll =
        -Math.cos(cruiseU * Math.PI * 2.0 + 0.35) * 0.18 * (1 - finalStop);
      const yawAngle = lerp(0.28, lerp(-0.14, -0.32, finalStop), liftoff);

      rocketGroup.current.rotation.set(
        bankRoll * liftoff,
        yawAngle,
        lerp(0.32, bankPitch, liftoff),
      );
      rocketGroup.current.scale.setScalar(lerp(0.55, isNarrow ? 0.72 : 0.88, rocketArrival));
      rocketGroup.current.updateMatrixWorld(true);

      // Thruster intensity: flares brightly during liftoff & fast scroll, settles to calm glow at stop
      const cruiseThrust = lerp(0.9, 0.35, finalStop) + scrollSpeedRef.current * 0.65;
      thrustRef.current = lerp(0.25, cruiseThrust, liftoff);
    }

    // 3. Polar Bear (Single continuous 3D model on Layer 1):
    // Sits on Moon (Home) -> leaps in parabolic arc onto Rocket saddle -> rides across sky -> hovers at Contact!
    if (bearRoot.current && moonGroup.current && rocketGroup.current) {
      bearRoot.current.visible = intro.bearReveal > 0.004;

      // Exact preserved Home world position & orientation on top of the cratered moon
      homeBearWorld.current
        .set(0, 0.93 + Math.sin(t * 1.5) * 0.008, 0.05)
        .applyMatrix4(moonGroup.current.matrixWorld);
      bearEuler.current.set(0.14, 0.36, 0);
      homeBearQuat.current.setFromEuler(bearEuler.current);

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

    // 4. Camera framing: Preserved Home bottom-left -> cinematic flight tracking -> serene final Contact shot
    desiredCam.current.copy(camHome.current).lerp(CAM_FLIGHT, liftoff);
    desiredCam.current.lerp(CAM_FINAL, finalStop);

    desiredLook.current.copy(lookHome.current).lerp(LOOK_FLIGHT, liftoff);
    desiredLook.current.lerp(LOOK_FINAL, finalStop);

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

      {/* High-speed warp stars streaming backward during rocket flight & final Contact stop */}
      <WarpStars progressRef={progressRef} scrollSpeedRef={scrollSpeedRef} />

      {/* Preserved Home Cratered Moon (Layer 0) */}
      <group ref={moonGroup}>
        <Moon introRef={introRef} />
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
        <Bear progressRef={progressRef} walkingRef={walkingRef} mode="sit" />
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

    // PASS 1: Environment ONLY (Layer 0 — cosmic sky, stars, warp streaks, moon, rocket)
    camera.layers.set(0);
    gl.setRenderTarget(post.envTarget);
    gl.setClearColor(CLEAR_ENV_COLOR, 1);
    gl.clear();
    gl.render(scene, camera);

    // PASS 2: Bear ONLY (Layer 1 — isolated for intro reveal & click burst)
    const showBear = !bearIntroActive || intro.bearReveal > 0.004;
    if (showBear) {
      camera.layers.set(1);
      gl.setRenderTarget(post.bearTarget);
      gl.setClearColor(CLEAR_TRANSPARENT, 0);
      gl.clear();
      gl.render(scene, camera);
    }

    camera.layers.enable(0);
    camera.layers.enable(1);

    post.material.uniforms.uPixelSize.value = BEAR_PIXEL_SIZE;
    post.material.uniforms.uQuantize.value = 0.0;
    post.material.uniforms.uBlackout.value = 0.0;
    post.material.uniforms.uBearActive.value = showBear ? 1.0 : 0.0;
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
