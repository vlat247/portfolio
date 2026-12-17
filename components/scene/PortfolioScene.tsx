"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import nebulaVertex from "@/shaders/nebula.vert.glsl";
import nebulaFragment from "@/shaders/nebula.frag.glsl";
import { projects, type Project } from "@/lib/projects";

type SceneProps = {
  progressRef: React.MutableRefObject<number>;
  activeProjectRef: React.MutableRefObject<string | null>;
  onProjectHover: (project: Project | null) => void;
};

const SPACE_BG = new THREE.Color("#090713");
const SAND = "#d8c39a";
const SAND_DARK = "#a68d6a";
const ROCK = "#8a7660";

// Reused every frame — keeps the render loop allocation-free.
const CAM_HOME = new THREE.Vector3(0.35, 0.55, 6.4);
const CAM_CLOSE = new THREE.Vector3(0, 1.6, 2.4);
const CAM_ISO = new THREE.Vector3(2.8, 2.8, 2.8);
const CAM_ABOUT = new THREE.Vector3(1.8, 1.55, 1.8);
const LOOK_HOME = new THREE.Vector3(0, 0.25, 0);
const LOOK_SURFACE = new THREE.Vector3(0, 0.8, 0);
const LOOK_WORKS = new THREE.Vector3(0, 0.7, 0);
// Look slightly left of the bear so it rests on the right side of the frame.
const LOOK_ABOUT = new THREE.Vector3(0.25, 0.95, -0.4);
const PILLOW_REST = new THREE.Vector3(0.72, 1.08, -0.52);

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

/** A simple low-poly bear built from primitives. */
function Bear({
  progressRef,
  walkingRef,
}: {
  progressRef: React.MutableRefObject<number>;
  walkingRef: React.MutableRefObject<boolean>;
}) {
  const group = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Mesh>(null);
  const rightArm = useRef<THREE.Mesh>(null);
  const leftLeg = useRef<THREE.Mesh>(null);
  const rightLeg = useRef<THREE.Mesh>(null);
  const music = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current;
    const walkPhase = smoothstep(0.42, 0.78, p);
    const isWalking = walkPhase > 0.01 && walkPhase < 0.99;
    walkingRef.current = isWalking;
    const rest = smoothstep(0.86, 0.96, p);

    if (group.current) {
      // Idle bob
      const bob = Math.sin(t * 1.8) * 0.015;
      const walkBob = isWalking ? Math.abs(Math.sin(t * 6)) * 0.03 : 0;
      group.current.position.y = bob + walkBob;

      // Lying down on pillow at the end
      group.current.rotation.x = lerp(0, -Math.PI / 2.35, rest);
      group.current.position.z = lerp(0, 0.18, rest);
      group.current.position.y += lerp(0, -0.12, rest);
    }

    if (head.current) {
      const idleNod = Math.sin(t * 1.4) * 0.08;
      const idleTurn = Math.sin(t * 0.7) * 0.12;
      const lookAround = isWalking && Math.sin(t * 0.9) > 0.75 ? Math.sin(t * 1.6) * 0.35 : 0;
      head.current.rotation.y = idleTurn + lookAround;
      head.current.rotation.x = idleNod * 0.4 - lerp(0, 0.15, rest);
      head.current.rotation.z = Math.sin(t * 1.2) * 0.04;
    }

    const swing = isWalking ? Math.sin(t * 6) * 0.55 : Math.sin(t * 1.2) * 0.06;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.7 + lerp(0, -0.4, rest);
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.7 + lerp(0, -0.4, rest);

    if (music.current) {
      music.current.rotation.y = t * 0.4;
      music.current.position.y = 0.92 + Math.sin(t * 1.5) * 0.03;
      music.current.visible = p < 0.96;
    }
  });

  const white = "#f4f1ec";
  const dark = "#1a1820";

  return (
    <group ref={group}>
      {/* Body */}
      <mesh castShadow receiveShadow position={[0, 0.42, 0]}>
        <boxGeometry args={[0.42, 0.45, 0.34]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      {/* Belly */}
      <mesh position={[0, 0.4, 0.16]}>
        <boxGeometry args={[0.26, 0.28, 0.06]} />
        <meshStandardMaterial color="#ece6dc" roughness={0.9} flatShading />
      </mesh>

      {/* Head */}
      <group ref={head} position={[0, 0.82, 0.02]}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.34, 0.34]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        {/* Snout */}
        <mesh position={[0, -0.06, 0.18]}>
          <boxGeometry args={[0.18, 0.14, 0.08]} />
          <meshStandardMaterial color="#efe9df" roughness={0.9} flatShading />
        </mesh>
        {/* Nose */}
        <mesh position={[0, -0.02, 0.23]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          <meshStandardMaterial color={dark} roughness={0.6} />
        </mesh>
        {/* Eyes */}
        <mesh position={[-0.08, 0.04, 0.175]}>
          <boxGeometry args={[0.035, 0.035, 0.01]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[0.08, 0.04, 0.175]}>
          <boxGeometry args={[0.035, 0.035, 0.01]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        {/* Ears */}
        <mesh position={[-0.16, 0.2, 0]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.08]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.16, 0.2, 0]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.08]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[-0.16, 0.2, 0.03]}>
          <boxGeometry args={[0.05, 0.05, 0.03]} />
          <meshStandardMaterial color="#e8d6d8" roughness={0.9} />
        </mesh>
        <mesh position={[0.16, 0.2, 0.03]}>
          <boxGeometry args={[0.05, 0.05, 0.03]} />
          <meshStandardMaterial color="#e8d6d8" roughness={0.9} />
        </mesh>

        {/* Headphones */}
        <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.23, 0.028, 8, 24, Math.PI]} />
          <meshStandardMaterial color={dark} roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[-0.24, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
          <meshStandardMaterial color={dark} roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0.24, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
          <meshStandardMaterial color={dark} roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[-0.285, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.075, 0.03, 12]} />
          <meshStandardMaterial color="#2a2830" roughness={0.5} metalness={0.15} />
        </mesh>
        <mesh position={[0.285, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.075, 0.03, 12]} />
          <meshStandardMaterial color="#2a2830" roughness={0.5} metalness={0.15} />
        </mesh>
      </group>

      {/* Arms */}
      <mesh ref={leftArm} position={[-0.28, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.34, 0.14]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <mesh ref={rightArm} position={[0.28, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.34, 0.14]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>

      {/* Legs */}
      <mesh ref={leftLeg} position={[-0.1, 0.1, 0]} castShadow>
        <boxGeometry args={[0.14, 0.24, 0.16]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <mesh ref={rightLeg} position={[0.1, 0.1, 0]} castShadow>
        <boxGeometry args={[0.14, 0.24, 0.16]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      {/* Feet */}
      <mesh position={[-0.1, -0.02, 0.04]} castShadow>
        <boxGeometry args={[0.15, 0.07, 0.22]} />
        <meshStandardMaterial color="#ece6dc" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.1, -0.02, 0.04]} castShadow>
        <boxGeometry args={[0.15, 0.07, 0.22]} />
        <meshStandardMaterial color="#ece6dc" roughness={0.9} flatShading />
      </mesh>

      {/* Tiny floating music notes */}
      <group ref={music} position={[0.45, 0.92, 0]}>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshBasicMaterial color="#d9d2ff" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0.12, 0.12, -0.05]}>
          <sphereGeometry args={[0.018, 6, 6]} />
          <meshBasicMaterial color="#d9d2ff" transparent opacity={0.55} />
        </mesh>
        <mesh position={[-0.05, 0.2, 0.04]}>
          <sphereGeometry args={[0.014, 6, 6]} />
          <meshBasicMaterial color="#d9d2ff" transparent opacity={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function Asteroid() {
  return (
    <group>
      {/* Main rock */}
      <mesh castShadow receiveShadow>
        <icosahedronGeometry args={[1.45, 1]} />
        <meshStandardMaterial color="#7a6a5a" roughness={1} flatShading />
      </mesh>
      {/* Top sand cap */}
      <mesh position={[0, 0.62, 0]} receiveShadow>
        <cylinderGeometry args={[1.18, 1.38, 0.45, 8]} />
        <meshStandardMaterial color={SAND} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 0.86, 0]} receiveShadow>
        <cylinderGeometry args={[0.92, 1.2, 0.18, 8]} />
        <meshStandardMaterial color="#e2d0ae" roughness={1} flatShading />
      </mesh>
      {/* Small rocks */}
      {[
        [0.7, 0.92, 0.35, 0.16],
        [-0.65, 0.9, -0.45, 0.13],
        [0.2, 0.9, -0.75, 0.11],
        [-0.25, 0.88, 0.75, 0.1],
      ].map(([x, y, z, s], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[s, 0]} />
          <meshStandardMaterial color={ROCK} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Road() {
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.75, 0.97, 0.55),
      new THREE.Vector3(-0.35, 0.97, 0.35),
      new THREE.Vector3(0.1, 0.97, 0.55),
      new THREE.Vector3(0.45, 0.97, 0.15),
      new THREE.Vector3(0.1, 0.97, -0.2),
      new THREE.Vector3(-0.35, 0.97, -0.35),
      new THREE.Vector3(0.15, 0.97, -0.7),
      new THREE.Vector3(0.65, 0.97, -0.45),
    ]);
  }, []);

  const dots = useMemo(() => curve.getSpacedPoints(60), [curve]);

  return (
    <group>
      {dots.map((p, i) => (
        <mesh key={i} position={[p.x, 0.955, p.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.055 - (i % 3) * 0.005, 6]} />
          <meshStandardMaterial color={SAND_DARK} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function ProjectBuilding({
  project,
  position,
  active,
  onHover,
}: {
  project: Project;
  position: [number, number, number];
  active: boolean;
  onHover: (p: Project | null) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.y = position[1] + (active ? Math.sin(t * 3) * 0.02 + 0.04 : 0);
    const s = active ? 1.08 : 1;
    ref.current.scale.setScalar(THREE.MathUtils.lerp(ref.current.scale.x, s, 0.1));
  });

  const base = project.id === "soup" ? "#9ec7ff" : project.id === "weather" ? "#ffe7a1" : "#f2b7cf";
  const roof = project.id === "soup" ? "#d7ebff" : project.id === "weather" ? "#fff3c9" : "#ffd9e8";

  return (
    <group
      ref={ref}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(project);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Base */}
      <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
        <boxGeometry args={[0.34, 0.24, 0.3]} />
        <meshStandardMaterial color={base} roughness={0.7} flatShading />
      </mesh>
      {/* Roof */}
      <mesh castShadow position={[0, 0.3, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.28, 0.2, 4]} />
        <meshStandardMaterial color={roof} roughness={0.75} flatShading />
      </mesh>
      {/* Door */}
      <mesh position={[0, 0.07, 0.155]}>
        <boxGeometry args={[0.08, 0.12, 0.02]} />
        <meshStandardMaterial color="#5b4e63" />
      </mesh>
      {/* Glow/sign */}
      <mesh position={[0, 0.42, 0]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshBasicMaterial color={active ? project.color : "#fff6d6"} />
      </mesh>
      {active && (
        <pointLight position={[0, 0.4, 0]} distance={1.2} intensity={1.5} color={project.color} />
      )}
    </group>
  );
}

function Nebula() {
  const material = useRef<THREE.ShaderMaterial>(null);

  useFrame((state) => {
    if (material.current) {
      material.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh scale={18}>
      <sphereGeometry args={[1, 32, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={nebulaVertex}
        fragmentShader={nebulaFragment}
        uniforms={{ uTime: { value: 0 } }}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function SpaceParticles({ count = 240 }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 6 + Math.random() * 10;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8;
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.01;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#f4f1eb" size={0.025} sizeAttenuation transparent opacity={0.85} />
    </points>
  );
}

function FloatingSymbols() {
  const group = useRef<THREE.Group>(null);
  const symbols = useMemo(
    () =>
      ["+", "×", "÷", "∑", "π", "∞", "△", "○", "∿", "{ }", "ƒ"].map((s, i) => ({
        s,
        pos: [
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 6,
          -2 - Math.random() * 6,
        ] as [number, number, number],
        rot: Math.random() * Math.PI,
        speed: 0.15 + Math.random() * 0.2,
      })),
    [],
  );

  useFrame((state) => {
    if (!group.current) return;
    group.current.children.forEach((child, i) => {
      child.position.y += Math.sin(state.clock.elapsedTime * symbols[i].speed + i) * 0.0008;
      child.rotation.z += 0.001;
    });
  });

  // simple symbols using tiny meshes (rings/boxes) to avoid font dependencies
  return (
    <group ref={group}>
      {symbols.map((item, i) => (
        <group key={i} position={item.pos} rotation={[0, 0, item.rot]}>
          {i % 3 === 0 ? (
            <mesh>
              <torusGeometry args={[0.12, 0.012, 8, 20]} />
              <meshBasicMaterial color="#e8e1f5" transparent opacity={0.22} />
            </mesh>
          ) : i % 3 === 1 ? (
            <mesh>
              <boxGeometry args={[0.22, 0.015, 0.015]} />
              <meshBasicMaterial color="#e8e1f5" transparent opacity={0.2} />
            </mesh>
          ) : (
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.18, 0.015, 0.015]} />
              <meshBasicMaterial color="#e8e1f5" transparent opacity={0.18} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

function Pillow() {
  return (
    <group position={[0.72, 0.98, -0.52]} rotation={[0, -0.45, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.12, 0.36]} />
        <meshStandardMaterial color="#f2eee8" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0, 0.05, 0]} castShadow>
        <boxGeometry args={[0.44, 0.08, 0.28]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}

function SceneRig({
  progressRef,
  activeProjectRef,
  onProjectHover,
}: SceneProps) {
  const { camera, pointer } = useThree();
  const world = useRef<THREE.Group>(null);
  const asteroidGroup = useRef<THREE.Group>(null);
  const bearOnAsteroid = useRef<THREE.Group>(null);
  const walkingBear = useRef<THREE.Group>(null);
  const walkingRef = useRef(false);
  const reduced = useReducedMotion();
  const look = useRef(new THREE.Vector3(0, 0.6, 0));
  const desiredCam = useRef(new THREE.Vector3());
  const roadPoint = useRef(new THREE.Vector3());
  const roadTangent = useRef(new THREE.Vector3());

  const roadCurve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.75, 0.97, 0.55),
      new THREE.Vector3(-0.35, 0.97, 0.35),
      new THREE.Vector3(0.1, 0.97, 0.55),
      new THREE.Vector3(0.45, 0.97, 0.15),
      new THREE.Vector3(0.1, 0.97, -0.2),
      new THREE.Vector3(-0.35, 0.97, -0.35),
      new THREE.Vector3(0.15, 0.97, -0.7),
      new THREE.Vector3(0.65, 0.97, -0.45),
    ]);
  }, []);

  useFrame((state) => {
    const raw = progressRef.current;
    const p = clamp01(raw);
    const t = state.clock.elapsedTime;

    // Segment blends
    const approach = smoothstep(0.05, 0.32, p); // camera moves toward asteroid
    const tilt = smoothstep(0.28, 0.52, p); // reveal top surface
    const works = smoothstep(0.40, 0.56, p); // isometric works view
    const toAbout = smoothstep(0.82, 0.96, p); // move to pillow / about
    const walkPhase = smoothstep(0.44, 0.82, p);

    // Camera targets
    desiredCam.current.copy(CAM_HOME).lerp(CAM_CLOSE, approach);
    desiredCam.current.lerp(CAM_ISO, works);
    desiredCam.current.lerp(CAM_ABOUT, toAbout);

    // Mouse parallax mostly in home
    const parallaxAmount = (1 - works) * 0.35;
    desiredCam.current.x += pointer.x * parallaxAmount;
    desiredCam.current.y += pointer.y * parallaxAmount * 0.4;

    const damp = reduced.current ? 1 : 0.06;
    camera.position.lerp(desiredCam.current, damp);

    // Look target
    look.current.copy(LOOK_HOME).lerp(LOOK_SURFACE, approach);
    look.current.lerp(LOOK_WORKS, works);
    look.current.lerp(LOOK_ABOUT, toAbout);
    camera.lookAt(look.current);

    // Asteroid rotation / reveal
    if (asteroidGroup.current) {
      const spin = reduced.current ? 0 : t * 0.08;
      asteroidGroup.current.rotation.y = spin + approach * 1.2;
      asteroidGroup.current.rotation.x = lerp(0.2, -0.45, tilt) + lerp(0, 0.2, works);
      asteroidGroup.current.rotation.z = lerp(0, 0.08, tilt);
      asteroidGroup.current.position.y = lerp(-0.2, -0.45, tilt);
    }

    // Bear sitting on top (home) fades out as walking bear appears
    if (bearOnAsteroid.current) {
      const sitScale = 1 - smoothstep(0.34, 0.46, p);
      bearOnAsteroid.current.visible = sitScale > 0.02;
      bearOnAsteroid.current.scale.setScalar(0.55 * Math.max(0.001, sitScale));
      bearOnAsteroid.current.position.y = 1.0 + Math.sin(t * 1.8) * 0.01;
    }

    // Walking bear on the road
    if (walkingBear.current) {
      const visible = walkPhase > 0.001 && toAbout < 0.99;
      walkingBear.current.visible = visible;
      const u = Math.min(0.999, Math.max(0.001, walkPhase));
      roadCurve.getPointAt(u, roadPoint.current);
      roadCurve.getTangentAt(u, roadTangent.current);
      const pt = roadPoint.current;
      const tangent = roadTangent.current;
      walkingBear.current.position.copy(pt);
      walkingBear.current.position.y = 0.96;

      const angle = Math.atan2(tangent.x, tangent.z);
      walkingBear.current.rotation.y = angle;

      // Jump onto pillow near end
      const jump = smoothstep(0.78, 0.88, p);
      const settle = smoothstep(0.88, 0.96, p);
      if (jump > 0 && settle < 1) {
        const jumpArc = Math.sin(clamp01((p - 0.78) / 0.1) * Math.PI) * 0.28;
        walkingBear.current.position.lerp(PILLOW_REST, settle);
        walkingBear.current.position.y += jumpArc * (1 - settle);
        walkingBear.current.rotation.y = lerp(angle, -0.45, settle);
      }
      // After settling, hide the walker (resting bear is separate)
      if (toAbout > 0.98) walkingBear.current.visible = false;

      const scale = 0.32;
      walkingBear.current.scale.setScalar(scale);
    }
  });

  const projectPositions: [number, number, number][] = [
    [-0.15, 0.95, 0.62], // soup
    [-0.52, 0.95, -0.28], // weather
    [0.35, 0.95, -0.72], // minigames
  ];

  return (
    <>
      <color attach="background" args={["#090713"]} />
      <fog attach="fog" args={["#090713", 6, 16]} />
      <Nebula />

      <ambientLight intensity={0.55} color="#cdbfff" />
      <directionalLight
        position={[4, 6, 3]}
        intensity={1.35}
        color="#ffe9c9"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-4, 2, -3]} intensity={0.7} color="#8a7dff" />
      <pointLight position={[0, -2, 2]} intensity={0.25} color="#ffb4e1" />

      <SpaceParticles />
      <FloatingSymbols />

      <group ref={world}>
        <group ref={asteroidGroup}>
          <Asteroid />
          <Road />

          {/* Bear sitting on the asteroid (home scene) */}
          <group ref={bearOnAsteroid} position={[0, 1.0, 0]} scale={0.55}>
            <Bear progressRef={progressRef} walkingRef={walkingRef} />
          </group>

          {/* Walking bear (works scene) */}
          <group ref={walkingBear} position={[-0.75, 0.96, 0.55]} scale={0.32} visible={false}>
            <Bear progressRef={progressRef} walkingRef={walkingRef} />
          </group>

          {/* Resting bear on pillow (about scene) */}
          <RestingBear progressRef={progressRef} />

          <Pillow />

          {projects.map((project, i) => (
            <ProjectBuilding
              key={project.id}
              project={project}
              position={projectPositions[i]}
              active={activeProjectRef.current === project.id}
              onHover={onProjectHover}
            />
          ))}
        </group>
      </group>
    </>
  );
}

function RestingBear({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  useFrame((state) => {
    const p = progressRef.current;
    const show = smoothstep(0.86, 0.95, p);
    if (!ref.current) return;
    ref.current.visible = show > 0.01;
    ref.current.scale.setScalar(0.32 * show);
    if (head.current) {
      const t = state.clock.elapsedTime;
      head.current.rotation.z = Math.sin(t * 0.9) * 0.05;
      head.current.rotation.x = Math.sin(t * 0.6) * 0.04;
    }
  });

  const white = "#f4f1ec";
  const dark = "#1a1820";
  return (
    <group ref={ref} position={[0.72, 1.08, -0.52]} rotation={[-Math.PI / 2.35, 0, -0.45]} scale={0.0001}>
      <mesh castShadow position={[0, 0.42, 0]}>
        <boxGeometry args={[0.42, 0.45, 0.34]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <group ref={head} position={[0, 0.82, 0.02]}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.34, 0.34]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.06, 0.18]}>
          <boxGeometry args={[0.18, 0.14, 0.08]} />
          <meshStandardMaterial color="#efe9df" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, -0.02, 0.23]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[-0.08, 0.04, 0.175]}>
          <boxGeometry args={[0.035, 0.035, 0.01]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[0.08, 0.04, 0.175]}>
          <boxGeometry args={[0.035, 0.035, 0.01]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[-0.16, 0.2, 0]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.08]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.16, 0.2, 0]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.08]} />
          <meshStandardMaterial color={white} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.23, 0.028, 8, 24, Math.PI]} />
          <meshStandardMaterial color={dark} roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[-0.24, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
          <meshStandardMaterial color={dark} roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0.24, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.08, 12]} />
          <meshStandardMaterial color={dark} roughness={0.35} metalness={0.2} />
        </mesh>
      </group>
      <mesh position={[-0.28, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.34, 0.14]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0.28, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.34, 0.14]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[-0.1, 0.1, 0]} castShadow>
        <boxGeometry args={[0.14, 0.24, 0.16]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0.1, 0.1, 0]} castShadow>
        <boxGeometry args={[0.14, 0.24, 0.16]} />
        <meshStandardMaterial color={white} roughness={0.85} flatShading />
      </mesh>
    </group>
  );
}

export default function PortfolioScene({ progressRef, activeProjectRef, onProjectHover }: SceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [0.35, 0.55, 6.4], fov: 42, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <SceneRig
          progressRef={progressRef}
          activeProjectRef={activeProjectRef}
          onProjectHover={onProjectHover}
        />
      </Suspense>
    </Canvas>
  );
}
