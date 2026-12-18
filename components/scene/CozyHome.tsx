"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Bear } from "./Bear";

type ProgressRef = React.MutableRefObject<number>;
type WalkingRef = React.MutableRefObject<boolean>;

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}
function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/**
 * Floating sanctuary asteroid for Scene 5 & 6 ("Reaching Home"):
 * a flattened lunar island with craters on its underside and a cozy terrace on top.
 */
function createSanctuaryIslandGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.75, 4);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);

  const baseColor = new THREE.Color("#9fa6b8");
  const terraceColor = new THREE.Color("#b9bfd0");
  const undersideColor = new THREE.Color("#6b7288");
  const craterColor = new THREE.Color("#5c6278");
  const col = new THREE.Color();
  const dir = new THREE.Vector3();

  const craters = [
    { v: new THREE.Vector3(0.65, -0.42, 0.62).normalize(), r: 0.34, d: 0.14 },
    { v: new THREE.Vector3(-0.7, -0.35, 0.55).normalize(), r: 0.3, d: 0.12 },
    { v: new THREE.Vector3(0.15, -0.68, 0.72).normalize(), r: 0.28, d: 0.11 },
    { v: new THREE.Vector3(-0.32, -0.78, -0.52).normalize(), r: 0.32, d: 0.13 },
    { v: new THREE.Vector3(0.75, -0.25, -0.58).normalize(), r: 0.26, d: 0.1 },
  ];

  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();

    const noise =
      Math.sin(dir.x * 7.2 + dir.z * 5.8) * 0.035 +
      Math.cos(dir.y * 8.4 - dir.x * 6.1) * 0.022;

    let r = 1.72 + noise;
    col.copy(baseColor);

    // Flatten the upper hemisphere into a welcoming floating island terrace
    if (dir.y > 0.15) {
      const topMix = smoothstep(0.15, 0.82, dir.y);
      col.lerp(terraceColor, topMix * 0.65);
    } else {
      col.lerp(undersideColor, smoothstep(0.15, -0.75, dir.y) * 0.6);
    }

    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const ang = Math.acos(Math.min(1, Math.max(-1, dir.dot(cr.v))));
      const u = ang / cr.r;
      if (u < 1.0) {
        const bowl = Math.pow(1 - u * u, 1.4);
        r -= cr.d * bowl;
        col.lerp(craterColor, bowl * 0.65);
      }
    }

    const x = dir.x * r * 1.12;
    let y = dir.y * r;
    const z = dir.z * r * 1.04;

    // Sculpt a gently domed flat terrace at y ≈ 0.32
    if (y > 0.24) {
      y = 0.24 + (y - 0.24) * 0.14;
    } else {
      y *= 0.78;
    }

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Scene 5 & 6: Cozy 3D floating asteroid home with glowing warm windows,
 * welcoming porch lantern, plush resting pillow, floating crystals, and the
 * polar bear sitting down and relaxing after the pixel-art journey.
 */
export function CozyHome({
  progressRef,
  walkingRef,
  onBearClick,
}: {
  progressRef: ProgressRef;
  walkingRef: WalkingRef;
  onBearClick?: (clientX: number, clientY: number) => void;
}) {
  const islandGeo = useMemo(() => createSanctuaryIslandGeometry(), []);
  const groupRef = useRef<THREE.Group>(null);
  const bearGroupRef = useRef<THREE.Group>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);
  const smokeGroupRef = useRef<THREE.Group>(null);
  const crystalRefs = useRef<(THREE.Mesh | null)[]>([]);

  useEffect(() => {
    return () => islandGeo.dispose();
  }, [islandGeo]);

  // Put CozyHome's bear on Layer 1 and lantern light on Layers 0 & 1 so bear-only click pixelation works here too
  useEffect(() => {
    if (bearGroupRef.current) {
      bearGroupRef.current.traverse((obj) => {
        obj.layers.set(1);
      });
    }
    if (lanternLightRef.current) {
      lanternLightRef.current.layers.enable(0);
      lanternLightRef.current.layers.enable(1);
    }
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    if (groupRef.current) {
      // Gentle dreamy floating hover in space
      groupRef.current.position.y = -0.35 + Math.sin(t * 0.75) * 0.04;
      groupRef.current.rotation.y = -0.38 + Math.sin(t * 0.22) * 0.04;
    }

    // Warm cozy lantern flicker
    if (lanternLightRef.current) {
      const warmIn = smoothstep(0.8, 0.92, p);
      lanternLightRef.current.intensity = warmIn * (2.2 + Math.sin(t * 4.3) * 0.15);
    }

    // Soft rising chimney puffs
    if (smokeGroupRef.current) {
      smokeGroupRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.32 + idx * 0.33) % 1;
        child.position.y = cycle * 0.85;
        child.position.x = Math.sin(cycle * 5 + idx) * 0.06;
        child.position.z = Math.cos(cycle * 4 + idx) * 0.04;
        const s = Math.sin(cycle * Math.PI) * 0.11 + 0.01;
        child.scale.setScalar(s);
      });
    }

    // Gently levitating lunar crystals around the sanctuary
    crystalRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.position.y = (idx % 2 === 0 ? 0.56 : 0.42) + Math.sin(t * 1.4 + idx * 1.7) * 0.05;
      mesh.rotation.y = t * 0.45 + idx;
    });
  });

  return (
    <group ref={groupRef} position={[0.45, -0.35, 0]} rotation={[0.04, -0.38, 0]}>
      {/* Floating cratered moon-island terrace */}
      <mesh geometry={islandGeo} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0.04} />
      </mesh>

      {/* Stepping stones leading from terrace edge to the cozy cabin */}
      {[
        [-0.78, 0.36, 0.72, 0.16],
        [-0.45, 0.37, 0.58, 0.14],
        [-0.14, 0.38, 0.48, 0.13],
      ].map(([x, y, z, r], i) => (
        <mesh key={`stone-${i}`} position={[x, y, z]} receiveShadow>
          <cylinderGeometry args={[r, r * 1.12, 0.045, 8]} />
          <meshStandardMaterial color="#838aa0" roughness={0.95} />
        </mesh>
      ))}

      {/* Cozy 3D Cottage / House */}
      <group position={[0.18, 0.36, -0.38]} rotation={[0, -0.25, 0]}>
        {/* Stone foundation */}
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.38, 0.18, 1.16]} />
          <meshStandardMaterial color="#6e7389" roughness={0.95} />
        </mesh>

        {/* Main cottage walls (warm lunar plaster) */}
        <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.24, 0.78, 1.02]} />
          <meshStandardMaterial color="#e8dfd3" roughness={0.88} />
        </mesh>

        {/* Corner timber beams */}
        {[
          [-0.62, 0.54, 0.51],
          [0.62, 0.54, 0.51],
          [-0.62, 0.54, -0.51],
          [0.62, 0.54, -0.51],
        ].map(([x, y, z], i) => (
          <mesh key={`beam-${i}`} position={[x, y, z]} castShadow>
            <boxGeometry args={[0.07, 0.8, 0.07]} />
            <meshStandardMaterial color="#5c463d" roughness={0.9} />
          </mesh>
        ))}

        {/* Pitched cozy roof (deep twilight slate-violet) */}
        <mesh position={[0, 1.18, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[1.08, 0.62, 4]} />
          <meshStandardMaterial color="#3c3457" roughness={0.85} />
        </mesh>

        {/* Stone chimney */}
        <mesh position={[0.38, 1.24, -0.22]} castShadow>
          <boxGeometry args={[0.2, 0.48, 0.2]} />
          <meshStandardMaterial color="#787d91" roughness={0.95} />
        </mesh>
        <mesh position={[0.38, 1.5, -0.22]} castShadow>
          <boxGeometry args={[0.26, 0.06, 0.26]} />
          <meshStandardMaterial color="#8f95ab" roughness={0.95} />
        </mesh>

        {/* Drifting chimney smoke puffs */}
        <group ref={smokeGroupRef} position={[0.38, 1.56, -0.22]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={`smoke-${idx}`}>
              <sphereGeometry args={[1, 8, 8]} />
              <meshStandardMaterial
                color="#d8d4ec"
                transparent
                opacity={0.42}
                roughness={1}
              />
            </mesh>
          ))}
        </group>

        {/* Welcoming wooden entrance door & tiny porch overhang */}
        <mesh position={[-0.22, 0.42, 0.525]} castShadow>
          <boxGeometry args={[0.32, 0.52, 0.05]} />
          <meshStandardMaterial color="#6e4d3b" roughness={0.82} />
        </mesh>
        {/* Warm doorknob */}
        <mesh position={[-0.1, 0.41, 0.56]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial color="#ffcf70" emissive="#ffa93d" emissiveIntensity={0.6} />
        </mesh>
        {/* Porch canopy */}
        <mesh position={[-0.22, 0.74, 0.66]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.52, 0.05, 0.34]} />
          <meshStandardMaterial color="#483e66" roughness={0.85} />
        </mesh>

        {/* Hanging glowing warm porch lantern */}
        <group position={[0.04, 0.66, 0.62]}>
          <mesh>
            <boxGeometry args={[0.09, 0.13, 0.09]} />
            <meshStandardMaterial
              color="#ffe5a3"
              emissive="#ffae42"
              emissiveIntensity={2.1}
              roughness={0.2}
            />
          </mesh>
          <pointLight
            ref={lanternLightRef}
            position={[0.05, -0.04, 0.18]}
            color="#ffba66"
            distance={4.8}
            intensity={2.2}
            decay={1.8}
          />
        </group>

        {/* Warm glowing front window with wooden frame */}
        <group position={[0.3, 0.55, 0.52]}>
          <mesh>
            <boxGeometry args={[0.32, 0.28, 0.03]} />
            <meshStandardMaterial
              color="#ffe6a8"
              emissive="#ffae42"
              emissiveIntensity={1.65}
              roughness={0.25}
            />
          </mesh>
          {/* Mullions */}
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.34, 0.03, 0.02]} />
            <meshStandardMaterial color="#5c463d" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.03, 0.3, 0.02]} />
            <meshStandardMaterial color="#5c463d" />
          </mesh>
        </group>

        {/* Warm glowing side window */}
        <group position={[-0.625, 0.55, 0.02]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[0.34, 0.26, 0.03]} />
            <meshStandardMaterial
              color="#ffe6a8"
              emissive="#ffae42"
              emissiveIntensity={1.55}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.36, 0.03, 0.02]} />
            <meshStandardMaterial color="#5c463d" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.03, 0.28, 0.02]} />
            <meshStandardMaterial color="#5c463d" />
          </mesh>
        </group>
      </group>

      {/* Plush Cozy Resting Pillow & Blanket Terrace (where the polar bear relaxes!) */}
      <group position={[-0.46, 0.37, 0.52]} rotation={[0, 0.42, 0]}>
        {/* Soft woven rug base */}
        <mesh position={[0, 0.015, 0]} receiveShadow>
          <cylinderGeometry args={[0.68, 0.7, 0.03, 20]} />
          <meshStandardMaterial color="#4b3f6b" roughness={0.95} />
        </mesh>
        {/* Main plush cushion */}
        <mesh position={[0, 0.12, 0]} scale={[1.15, 0.42, 1.02]} castShadow receiveShadow>
          <sphereGeometry args={[0.52, 18, 12]} />
          <meshStandardMaterial color="#f5ede3" roughness={0.92} />
        </mesh>
        {/* Backrest pillow */}
        <mesh
          position={[0, 0.28, -0.32]}
          rotation={[0.35, 0, 0]}
          scale={[1.05, 0.62, 0.46]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[0.36, 14, 10]} />
          <meshStandardMaterial color="#e7d9f2" roughness={0.92} />
        </mesh>

        {/* Polar bear sitting down and relaxing on the cozy pillow */}
        <group
          ref={bearGroupRef}
          position={[0, 0.2, 0.05]}
          scale={0.62}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "auto";
          }}
          onClick={(e) => {
            e.stopPropagation();
            onBearClick?.(e.clientX, e.clientY);
          }}
        >
          <Bear progressRef={progressRef} walkingRef={walkingRef} mode="relax" />
        </group>
      </group>

      {/* Small warm glowing starlight crystals around the island */}
      {[
        { pos: [-1.25, 0.56, -0.25] as const, color: "#c4b5fd", s: 0.11 },
        { pos: [1.18, 0.42, 0.35] as const, color: "#ffd89b", s: 0.09 },
        { pos: [0.95, 0.56, -0.95] as const, color: "#93c5fd", s: 0.1 },
      ].map((c, idx) => (
        <mesh
          key={`crystal-${idx}`}
          ref={(el) => {
            crystalRefs.current[idx] = el;
          }}
          position={[c.pos[0], c.pos[1], c.pos[2]]}
          castShadow
        >
          <octahedronGeometry args={[c.s, 0]} />
          <meshStandardMaterial
            color={c.color}
            emissive={c.color}
            emissiveIntensity={0.85}
            roughness={0.25}
          />
        </mesh>
      ))}

      {/* Tiny floating companion moonlet rocks */}
      <mesh position={[-1.75, 0.12, -0.9]} castShadow>
        <dodecahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial color="#8c93a8" roughness={0.96} />
      </mesh>
      <mesh position={[1.68, -0.28, 0.55]} castShadow>
        <dodecahedronGeometry args={[0.18, 1]} />
        <meshStandardMaterial color="#7e859c" roughness={0.96} />
      </mesh>
    </group>
  );
}
