"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type RocketProps = {
  /** 0 = calm hovering glow, 1 = full cosmic warp thrust */
  thrustRef: React.MutableRefObject<number>;
};

const NOSE_BLUE = "#3f86db";
const TAIL_BLUE = "#3472c8";
const HULL_SILVER = "#cdd3df";
const HULL_SEAM = "#262c3d";
const PORTHOLE_RED = "#e22626";
const PORTHOLE_GLASS = "#05060b";
const ENGINE_DARK = "#262c3d";
const ENGINE_RIB = "#4e5873";
const HANDLE_RED = "#d92626";

/**
 * 3-section chunky retro teardrop hull aligned along +X (tail at -1.06, nose tip at +1.28):
 * 1. Metallic blue rounded bullet nose cone
 * 2. Plump brushed-silver metallic midsection (with rivets & oversized red-bezel portholes)
 * 3. Tapered metallic cobalt-blue rear section leading into ribbed gunmetal nozzle
 */
function createNoseGeometry() {
  const pts = [
    new THREE.Vector2(0.455, 0.62),
    new THREE.Vector2(0.39, 0.82),
    new THREE.Vector2(0.285, 1.02),
    new THREE.Vector2(0.15, 1.18),
    new THREE.Vector2(0.005, 1.28),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createSilverMidGeometry() {
  const pts = [
    new THREE.Vector2(0.515, -0.22),
    new THREE.Vector2(0.555, 0.04),
    new THREE.Vector2(0.545, 0.28),
    new THREE.Vector2(0.505, 0.48),
    new THREE.Vector2(0.455, 0.62),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBlueTailGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -1.04),
    new THREE.Vector2(0.24, -1.0),
    new THREE.Vector2(0.35, -0.82),
    new THREE.Vector2(0.44, -0.56),
    new THREE.Vector2(0.515, -0.22),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swept-back curved retro rocket fin with notched trailing edge and beveled sides,
 * vertex-colored from deep crimson at the hull root to fiery orange-red at the sweeping tip!
 */
function createSweptFinGeometry() {
  const shape = new THREE.Shape();
  // Local X = along rocket axis, Local Y = radial outward from rocket centerline
  shape.moveTo(-0.24, 0.42);
  shape.quadraticCurveTo(-0.48, 0.86, -0.92, 0.94);
  shape.quadraticCurveTo(-1.26, 0.98, -1.46, 0.72);
  // Swept trailing edge curving inward with classic retro cutout near thruster
  shape.quadraticCurveTo(-1.14, 0.62, -1.06, 0.42);
  shape.lineTo(-0.88, 0.24);
  shape.lineTo(-0.24, 0.42);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.026);
  geo.computeVertexNormals();

  // Apply reference crimson-red -> fiery warm-orange gradient toward outer sweeping tip
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const rootColor = new THREE.Color("#b8181f");
  const midColor = new THREE.Color("#eb2d24");
  const tipColor = new THREE.Color("#ff8c24");
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Gradient runs from front-root (-0.24, 0.4) -> sweeping rear tip (-1.45, 0.85)
    const t = Math.min(1, Math.max(0, ((-x - 0.24) / 1.2) * 0.72 + ((y - 0.35) / 0.65) * 0.38));
    if (t < 0.52) {
      col.copy(rootColor).lerp(midColor, t / 0.52);
    } else {
      col.copy(midColor).lerp(tipColor, (t - 0.52) / 0.48);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

const RIVET_ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);

const EXHAUST_DROPLETS = Array.from({ length: 14 }, (_, i) => ({
  offset: i / 14,
  spreadY: Math.sin(i * 2.4) * 0.24,
  spreadZ: Math.cos(i * 1.9) * 0.24,
  speed: 1.55 + (i % 4) * 0.34,
  size: 0.048 + (i % 3) * 0.024,
  color: i % 3 === 0 ? "#fff59d" : i % 3 === 1 ? "#facc15" : "#fb923c",
}));

/**
 * Chunky retro 3D Space Rocket matching the attached reference:
 * - Glossy metallic sky-blue nose cone, brushed silver midsection with rivets, cobalt-blue tail
 * - Oversized glossy black portholes with thick crimson-red bezels on both sides
 * - Swept curved beveled red-to-orange gradient fins
 * - Ribbed dark gunmetal nozzle + multi-lobed golden-yellow-to-orange fiery flame plume & ember droplets
 * - Saddle seat, backrest, foot-pegs, and handlebars aligned exactly to our riding bear's paws
 */
export function Rocket({ thrustRef }: RocketProps) {
  const noseGeo = useMemo(() => createNoseGeometry(), []);
  const silverGeo = useMemo(() => createSilverMidGeometry(), []);
  const tailGeo = useMemo(() => createBlueTailGeometry(), []);
  const finGeo = useMemo(() => createSweptFinGeometry(), []);

  const flameGroupRef = useRef<THREE.Group>(null);
  const outerPlumeRef = useRef<THREE.Mesh>(null);
  const midPlumeRef = useRef<THREE.Mesh>(null);
  const corePlumeRef = useRef<THREE.Mesh>(null);
  const engineLightRef = useRef<THREE.PointLight>(null);
  const dropletRefs = useRef<(THREE.Mesh | null)[]>([]);

  useEffect(() => {
    if (engineLightRef.current) {
      engineLightRef.current.layers.enable(0);
      engineLightRef.current.layers.enable(1);
    }
    return () => {
      noseGeo.dispose();
      silverGeo.dispose();
      tailGeo.dispose();
      finGeo.dispose();
    };
  }, [noseGeo, silverGeo, tailGeo, finGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const thrust = Math.max(0.22, thrustRef.current);
    const flicker = 0.88 + Math.sin(t * 32) * 0.08 + Math.cos(t * 51) * 0.05;

    if (flameGroupRef.current) {
      const len = (0.7 + thrust * 0.95) * flicker;
      const width = (0.88 + thrust * 0.22) * (0.94 + Math.sin(t * 25) * 0.06);
      flameGroupRef.current.scale.set(len, width, width);
    }

    if (outerPlumeRef.current) {
      outerPlumeRef.current.rotation.x = t * 4.5;
    }
    if (midPlumeRef.current) {
      midPlumeRef.current.rotation.x = -t * 6.0;
    }
    if (corePlumeRef.current) {
      corePlumeRef.current.scale.setScalar(0.92 + Math.sin(t * 42) * 0.1);
    }

    if (engineLightRef.current) {
      engineLightRef.current.intensity = (1.3 + thrust * 2.4) * flicker;
    }

    // Fiery flame droplets & sparks shooting off the plume (-X)
    for (let i = 0; i < EXHAUST_DROPLETS.length; i++) {
      const mesh = dropletRefs.current[i];
      if (!mesh) continue;
      const spec = EXHAUST_DROPLETS[i];
      const life = (t * spec.speed * (0.68 + thrust * 0.78) + spec.offset) % 1;
      const trailLen = 1.15 + thrust * 1.95;
      mesh.position.set(
        -1.28 - life * trailLen,
        spec.spreadY * (0.45 + life * 1.35),
        spec.spreadZ * (0.45 + life * 1.35),
      );
      const s = (1 - life) * (0.68 + thrust * 0.55);
      mesh.scale.setScalar(Math.max(0.001, s));
    }
  });

  return (
    <group>
      {/* 1. Glossy metallic sky-blue rounded bullet nose cone */}
      <mesh geometry={noseGeo} castShadow receiveShadow>
        <meshStandardMaterial color={NOSE_BLUE} roughness={0.28} metalness={0.42} />
      </mesh>

      {/* 2. Brushed silver-metallic plump midsection */}
      <mesh geometry={silverGeo} castShadow receiveShadow>
        <meshStandardMaterial color={HULL_SILVER} roughness={0.3} metalness={0.55} />
      </mesh>

      {/* 3. Tapered metallic cobalt-blue rear fuselage */}
      <mesh geometry={tailGeo} castShadow receiveShadow>
        <meshStandardMaterial color={TAIL_BLUE} roughness={0.3} metalness={0.44} />
      </mesh>

      {/* Crisp dark seam rings dividing nose / silver body / blue tail */}
      <mesh position={[0.62, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.454, 0.014, 8, 24]} />
        <meshStandardMaterial color={HULL_SEAM} roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[-0.22, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.514, 0.015, 8, 24]} />
        <meshStandardMaterial color={HULL_SEAM} roughness={0.5} metalness={0.5} />
      </mesh>

      {/* Metallic rivets lining both seams of the silver midsection (matching reference!) */}
      {RIVET_ANGLES.map((angle, idx) => (
        <group key={`rivet-${idx}`}>
          <mesh
            position={[
              0.55,
              Math.cos(angle) * 0.478,
              Math.sin(angle) * 0.478,
            ]}
          >
            <sphereGeometry args={[0.02, 6, 5]} />
            <meshStandardMaterial color="#8f98ad" roughness={0.32} metalness={0.7} />
          </mesh>
          <mesh
            position={[
              -0.14,
              Math.cos(angle) * 0.526,
              Math.sin(angle) * 0.526,
            ]}
          >
            <sphereGeometry args={[0.02, 6, 5]} />
            <meshStandardMaterial color="#8f98ad" roughness={0.32} metalness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Oversized glossy black portholes with thick chunky red bezels on BOTH sides */}
      {([-1, 1] as const).map((side) => (
        <group key={`porthole-${side}`} position={[0.21, 0.04, side * 0.51]}>
          {/* Thick chunky glossy red bezel ring */}
          <mesh castShadow>
            <torusGeometry args={[0.205, 0.052, 12, 24]} />
            <meshStandardMaterial color={PORTHOLE_RED} roughness={0.26} metalness={0.18} />
          </mesh>
          {/* Deep glossy pitch-black curved glass dome */}
          <mesh position={[0, 0, side * -0.015]} scale={[1, 1, 0.42]}>
            <sphereGeometry args={[0.19, 16, 12]} />
            <meshStandardMaterial color={PORTHOLE_GLASS} roughness={0.08} metalness={0.65} />
          </mesh>
          {/* Subtle glass reflection crescent */}
          <mesh position={[0.06, 0.065, side * 0.055]} rotation={[0, 0, -0.5]}>
            <sphereGeometry args={[0.036, 8, 6]} />
            <meshBasicMaterial color="#9db4d4" transparent opacity={0.45} />
          </mesh>
        </group>
      ))}

      {/* 3 sweeping curved beveled red-to-orange retro fins (bottom + sides, leaving top clear for bear!) */}
      {[Math.PI, Math.PI * 0.42, -Math.PI * 0.42].map((angle, idx) => (
        <group key={`fin-${idx}`} rotation={[angle, 0, 0]}>
          <mesh geometry={finGeo} castShadow receiveShadow>
            <meshStandardMaterial vertexColors roughness={0.38} metalness={0.12} />
          </mesh>
        </group>
      ))}

      {/* Ribbed dark gunmetal thruster nozzle */}
      <group position={[-1.08, 0, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.21, 0.27, 0.28, 12]} />
          <meshStandardMaterial color={ENGINE_DARK} roughness={0.42} metalness={0.68} />
        </mesh>
        {/* 6 vertical metallic nozzle ribs */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh
              key={`rib-${i}`}
              position={[-0.02, Math.cos(a) * 0.24, Math.sin(a) * 0.24]}
              rotation={[a, 0, 0]}
            >
              <boxGeometry args={[0.24, 0.05, 0.05]} />
              <meshStandardMaterial color={ENGINE_RIB} roughness={0.38} metalness={0.7} />
            </mesh>
          );
        })}
      </group>

      {/* Multi-lobed bubbling fiery golden-yellow -> fiery orange exhaust plume (matching reference!) */}
      <group ref={flameGroupRef} position={[-1.22, 0, 0]}>
        {/* Outer fiery orange flame envelope */}
        <mesh ref={outerPlumeRef} position={[-0.56, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.3, 1.15, 10]} />
          <meshBasicMaterial color="#f97316" transparent opacity={0.86} />
        </mesh>
        {/* Plump bubbling golden-yellow mid flame */}
        <mesh ref={midPlumeRef} position={[-0.36, 0, 0]} scale={[1.35, 0.88, 0.88]}>
          <dodecahedronGeometry args={[0.29, 1]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.92} />
        </mesh>
        {/* White-hot inner flame core */}
        <mesh ref={corePlumeRef} position={[-0.2, 0, 0]} scale={[1.2, 0.85, 0.85]}>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshBasicMaterial color="#fff9c4" />
        </mesh>
      </group>

      <pointLight
        ref={engineLightRef}
        position={[-1.55, 0, 0]}
        color="#ffaa44"
        distance={6}
        intensity={2.4}
      />

      {/* Glowing flame droplets popping off the exhaust */}
      {EXHAUST_DROPLETS.map((spec, idx) => (
        <mesh
          key={`droplet-${idx}`}
          ref={(el) => {
            dropletRefs.current[idx] = el;
          }}
        >
          <sphereGeometry args={[spec.size, 6, 5]} />
          <meshBasicMaterial color={spec.color} />
        </mesh>
      ))}

      {/* Sculpted saddle seat + backrest ridge on top (+Y) where our bear rides */}
      <mesh position={[0.02, 0.51, 0]} scale={[1.22, 0.34, 0.84]}>
        <sphereGeometry args={[0.25, 12, 8]} />
        <meshStandardMaterial color={ENGINE_DARK} roughness={0.72} />
      </mesh>
      <mesh position={[-0.24, 0.62, 0]} rotation={[0, 0, 0.28]} castShadow>
        <boxGeometry args={[0.12, 0.24, 0.34]} />
        <meshStandardMaterial color={HANDLE_RED} roughness={0.5} />
      </mesh>

      {/* Space-bike steering stem, red mini cowl, and handlebars aligned right to the bear's paws! */}
      <group position={[0.645, 0.72, 0]}>
        <mesh position={[-0.02, -0.15, 0]} rotation={[0, 0, -0.14]} castShadow>
          <cylinderGeometry args={[0.04, 0.056, 0.34, 10]} />
          <meshStandardMaterial color={ENGINE_RIB} roughness={0.35} metalness={0.68} />
        </mesh>
        <mesh position={[0.045, 0.03, 0]} rotation={[0, 0, -0.45]} castShadow>
          <boxGeometry args={[0.07, 0.14, 0.18]} />
          <meshStandardMaterial color={HANDLE_RED} roughness={0.38} />
        </mesh>
        <mesh position={[0.02, 0.04, 0]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.025, 0.075, 0.12]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.68, 10]} />
          <meshStandardMaterial color={HULL_SILVER} roughness={0.28} metalness={0.75} />
        </mesh>
        {([-1, 1] as const).map((side) => (
          <group key={`grip-${side}`} position={[0, 0, side * 0.26]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.17, 10]} />
              <meshStandardMaterial color={ENGINE_DARK} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0, side * 0.09]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 0.022, 10]} />
              <meshStandardMaterial color={HANDLE_RED} roughness={0.4} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Side foot-pegs for the bear's hind paws */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`peg-${side}`}
          position={[0.24, 0.22, side * 0.56]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.032, 0.032, 0.16, 8]} />
          <meshStandardMaterial color={ENGINE_RIB} roughness={0.4} metalness={0.65} />
        </mesh>
      ))}
    </group>
  );
}
