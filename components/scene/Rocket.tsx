"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type RocketProps = {
  /** 0 = parked/idle glow, 1 = full cosmic warp thrust */
  thrustRef: React.MutableRefObject<number>;
};

const HULL_WHITE = "#eceef5";
const HULL_SOFT = "#cfd5e4";
const NOSE_RED = "#cf2638";
const NOSE_RED_DARK = "#a61c2c";
const ENGINE_DARK = "#242838";
const ENGINE_RIM = "#5b647d";
const WINDOW_GLASS = "#7dd3fc";

/**
 * Smooth lofted retro-classic spacecraft fuselage pointing along +X
 * (tail/engine at x = -1.15, nose tip at x = +1.35) so the bear can ride on top (+Y).
 */
function createRocketBodyGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -1.05),
    new THREE.Vector2(0.28, -1.0),
    new THREE.Vector2(0.38, -0.75),
    new THREE.Vector2(0.46, -0.35),
    new THREE.Vector2(0.49, 0.05),
    new THREE.Vector2(0.45, 0.45),
    new THREE.Vector2(0.35, 0.78),
    new THREE.Vector2(0.22, 1.02),
    new THREE.Vector2(0.01, 1.32),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  // Rotate so nose points along +X and tail along -X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createNoseConeGeometry() {
  const pts = [
    new THREE.Vector2(0.355, 0.76),
    new THREE.Vector2(0.23, 1.02),
    new THREE.Vector2(0.09, 1.23),
    new THREE.Vector2(0.005, 1.35),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const EXHAUST_PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  offset: i / 14,
  spreadY: Math.sin(i * 2.3) * 0.16,
  spreadZ: Math.cos(i * 1.9) * 0.16,
  speed: 1.6 + (i % 4) * 0.32,
  size: 0.055 + (i % 3) * 0.022,
  color: i % 3 === 0 ? "#fff3c4" : i % 3 === 1 ? "#ffb347" : "#f97316",
}));

/**
 * Low-poly retro 3D Space Rocket with crimson nose cone & fins,
 * side portholes, metallic thruster bell, pulsing plasma flame, and exhaust sparks.
 */
export function Rocket({ thrustRef }: RocketProps) {
  const bodyGeo = useMemo(() => createRocketBodyGeometry(), []);
  const noseGeo = useMemo(() => createNoseConeGeometry(), []);
  const outerFlameRef = useRef<THREE.Mesh>(null);
  const innerFlameRef = useRef<THREE.Mesh>(null);
  const engineLightRef = useRef<THREE.PointLight>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);

  useEffect(() => {
    if (engineLightRef.current) {
      engineLightRef.current.layers.enable(0);
      engineLightRef.current.layers.enable(1);
    }
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const thrust = Math.max(0.18, thrustRef.current);
    const flicker = 0.86 + Math.sin(t * 34) * 0.1 + Math.cos(t * 53) * 0.06;

    if (outerFlameRef.current) {
      const len = (0.55 + thrust * 1.15) * flicker;
      const rad = (0.8 + thrust * 0.25) * (0.94 + Math.sin(t * 27) * 0.06);
      outerFlameRef.current.scale.set(rad, len, rad);
      outerFlameRef.current.position.x = -1.24 - len * 0.42;
    }

    if (innerFlameRef.current) {
      const len = (0.38 + thrust * 0.82) * flicker;
      innerFlameRef.current.scale.set(0.85, len, 0.85);
      innerFlameRef.current.position.x = -1.2 - len * 0.34;
    }

    if (engineLightRef.current) {
      engineLightRef.current.intensity = (1.1 + thrust * 2.2) * flicker;
    }

    // Streaming exhaust sparks shooting behind the thruster (-X)
    for (let i = 0; i < EXHAUST_PARTICLES.length; i++) {
      const mesh = sparkRefs.current[i];
      if (!mesh) continue;
      const spec = EXHAUST_PARTICLES[i];
      const life = (t * spec.speed * (0.65 + thrust * 0.85) + spec.offset) % 1;
      const trailLen = 1.2 + thrust * 2.2;
      mesh.position.set(
        -1.26 - life * trailLen,
        spec.spreadY * (0.4 + life * 1.4),
        spec.spreadZ * (0.4 + life * 1.4),
      );
      const s = (1 - life) * (0.6 + thrust * 0.65);
      mesh.scale.setScalar(Math.max(0.001, s));
    }
  });

  return (
    <group>
      {/* Cream-white retro rocket fuselage */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshStandardMaterial color={HULL_WHITE} roughness={0.55} metalness={0.12} />
      </mesh>

      {/* Bold crimson-red nose cone matching the bear's New Year scarf */}
      <mesh geometry={noseGeo} castShadow receiveShadow>
        <meshStandardMaterial color={NOSE_RED} roughness={0.48} metalness={0.14} />
      </mesh>

      {/* Decorative red fuselage stripe ring */}
      <mesh position={[-0.64, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.415, 0.445, 0.14, 18]} />
        <meshStandardMaterial color={NOSE_RED} roughness={0.52} />
      </mesh>

      {/* Dark-metallic saddle pad on top (+Y) where our bear rides */}
      <mesh position={[0.04, 0.44, 0]} scale={[1.2, 0.35, 0.82]}>
        <sphereGeometry args={[0.26, 12, 8]} />
        <meshStandardMaterial color={ENGINE_DARK} roughness={0.7} />
      </mesh>

      {/* Front & back glowing porthole windows on both sides */}
      {([-1, 1] as const).map((side) => (
        <group key={`porthole-${side}`} position={[0.38, 0.04, side * 0.43]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.145, 0.145, 0.05, 16]} />
            <meshStandardMaterial color={ENGINE_RIM} roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0, side * 0.015]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.105, 0.105, 0.04, 14]} />
            <meshStandardMaterial
              color={WINDOW_GLASS}
              emissive="#38bdf8"
              emissiveIntensity={0.65}
              roughness={0.15}
            />
          </mesh>
        </group>
      ))}

      {/* 3 swept retro crimson tail fins (bottom + left/right angled, keeping top clear for bear!) */}
      {[Math.PI, Math.PI * 0.42, -Math.PI * 0.42].map((angle, idx) => (
        <group key={`fin-${idx}`} rotation={[angle, 0, 0]}>
          <mesh
            position={[-0.86, 0.48, 0]}
            rotation={[0, 0, 0.38]}
            castShadow
          >
            <boxGeometry args={[0.52, 0.44, 0.065]} />
            <meshStandardMaterial
              color={idx === 0 ? NOSE_RED_DARK : NOSE_RED}
              roughness={0.52}
            />
          </mesh>
        </group>
      ))}

      {/* Metallic rocket thruster bell at tail (-X) */}
      <mesh position={[-1.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.22, 0.34, 0.28, 16]} />
        <meshStandardMaterial color={ENGINE_DARK} roughness={0.4} metalness={0.65} />
      </mesh>
      <mesh position={[-1.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.32, 0.032, 8, 18]} />
        <meshStandardMaterial color={HULL_SOFT} roughness={0.35} metalness={0.7} />
      </mesh>

      {/* Animated plasma exhaust flames */}
      <mesh
        ref={outerFlameRef}
        position={[-1.65, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <coneGeometry args={[0.27, 0.95, 10]} />
        <meshBasicMaterial color="#ff7a29" transparent opacity={0.86} />
      </mesh>
      <mesh
        ref={innerFlameRef}
        position={[-1.48, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <coneGeometry args={[0.16, 0.65, 8]} />
        <meshBasicMaterial color="#fff1b8" />
      </mesh>

      <pointLight
        ref={engineLightRef}
        position={[-1.55, 0, 0]}
        color="#ff9d47"
        distance={5.5}
        intensity={2.2}
      />

      {/* Exhaust plasma sparks */}
      {EXHAUST_PARTICLES.map((spec, idx) => (
        <mesh
          key={`spark-${idx}`}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[spec.size, 0]} />
          <meshBasicMaterial color={spec.color} />
        </mesh>
      ))}
    </group>
  );
}
