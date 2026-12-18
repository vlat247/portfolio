"use client";

import { useMemo, useRef, type Ref } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type ProgressRef = React.MutableRefObject<number>;
type WalkingRef = React.MutableRefObject<boolean>;

type BearMode = "sit" | "walk" | "rest" | "relax" | "ride";

type BearRefs = {
  group?: Ref<THREE.Group>;
  torso?: Ref<THREE.Group>;
  head?: Ref<THREE.Group>;
  leftArm?: Ref<THREE.Group>;
  rightArm?: Ref<THREE.Group>;
  leftLegYaw?: Ref<THREE.Group>;
  rightLegYaw?: Ref<THREE.Group>;
  leftLeg?: Ref<THREE.Group>;
  rightLeg?: Ref<THREE.Group>;
  mode?: BearMode;
  particlesReadyRef?: React.MutableRefObject<boolean>;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Asymmetric music-beat pulse (snappy head-nod on the kick, smooth chill bounce back). */
function beatHit(t: number, bpm = 94): number {
  const phase = ((t * bpm) / 60) % 1;
  const attack = smoothstep(0, 0.14, phase);
  const decay = Math.exp(-phase * 4.4);
  return attack * decay * 1.45;
}

const PARTICLE_FILL = "#0b0914";
const PARTICLE_BORDER = "#f6f8fc";
const SCARF_RED = "#c92032";
const SCARF_RED_BRIGHT = "#de2b3e";
const SCARF_CREAM = "#f7f3ea";
const SCARF_GOLD = "#f3c64f";

type HeadphoneParticleSpec = {
  side: -1 | 1;
  offset: number;
  speed: number;
  driftY: number;
  driftX: number;
  driftZ: number;
  isNote: boolean;
};

const HEADPHONE_PARTICLES: HeadphoneParticleSpec[] = [
  // Left ear cup (-1)
  { side: -1, offset: 0.0, speed: 0.42, driftX: 0.44, driftY: 0.42, driftZ: 0.05, isNote: true },
  { side: -1, offset: 0.52, speed: 0.46, driftX: 0.36, driftY: 0.34, driftZ: -0.04, isNote: false },
  // Right ear cup (+1)
  { side: 1, offset: 0.25, speed: 0.43, driftX: 0.44, driftY: 0.44, driftZ: 0.05, isNote: true },
  { side: 1, offset: 0.76, speed: 0.45, driftX: 0.38, driftY: 0.34, driftZ: -0.04, isNote: false },
];

/**
 * Cozy festive New Year scarf wrapped snugly around the bear's neck,
 * featuring crimson-red & winter-white/gold knit stripes, a front knot,
 * and two gently bouncing/fluttering fringed tails.
 */
function NewYearScarf({
  bpm = 94,
  flying = false,
}: {
  bpm?: number;
  flying?: boolean;
}) {
  const longTailRef = useRef<THREE.Group>(null);
  const shortTailRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const hit = beatHit(t, bpm);
    const breeze = Math.sin(t * (flying ? 11.5 : 2.1)) * (flying ? 0.14 : 0.035);

    if (longTailRef.current) {
      // When riding the rocket, scarf tails stream dramatically backward in the cosmic wind!
      longTailRef.current.rotation.x = flying
        ? 0.85 + Math.sin(t * 14) * 0.14
        : -0.36 - hit * 0.065;
      longTailRef.current.rotation.z = flying ? -0.45 + breeze : -0.14 + breeze;
    }
    if (shortTailRef.current) {
      shortTailRef.current.rotation.x = flying
        ? 0.72 + Math.cos(t * 13) * 0.12
        : -0.28 - hit * 0.05;
      shortTailRef.current.rotation.z = flying ? -0.62 - breeze : -0.38 - breeze * 1.1;
    }
  });

  return (
    <group position={[0, 0.84, 0.015]}>
      {/* Main chunky wrapped scarf collar */}
      <mesh
        castShadow
        receiveShadow
        rotation={[Math.PI / 2 + 0.08, 0, 0]}
        scale={[1.02, 1.1, 1.0]}
      >
        <torusGeometry args={[0.215, 0.06, 10, 28]} />
        <meshStandardMaterial color={SCARF_RED} roughness={0.92} />
      </mesh>

      {/* Upper cozy folded wrap */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.044, 0.008]}
        rotation={[Math.PI / 2 - 0.06, 0, 0.05]}
        scale={[1.0, 1.08, 1.0]}
      >
        <torusGeometry args={[0.2, 0.048, 10, 28]} />
        <meshStandardMaterial color={SCARF_RED_BRIGHT} roughness={0.92} />
      </mesh>

      {/* Winter-white & gold New Year stripe bands wrapped around the collar */}
      {[0.35, 1.35, 2.35, 3.7, 5.15].map((angle, idx) => (
        <mesh
          key={`collar-stripe-${idx}`}
          position={[
            Math.cos(angle) * 0.214,
            0.018,
            Math.sin(angle) * 0.23,
          ]}
          rotation={[0, -angle, 0.15]}
          castShadow
        >
          <boxGeometry args={[0.04, 0.125, 0.032]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? SCARF_CREAM : SCARF_GOLD}
            roughness={0.88}
          />
        </mesh>
      ))}

      {/* Cozy front scarf knot */}
      <mesh
        castShadow
        position={[0.095, -0.008, 0.225]}
        scale={[1.12, 0.92, 0.88]}
      >
        <sphereGeometry args={[0.068, 10, 8]} />
        <meshStandardMaterial color={SCARF_RED_BRIGHT} roughness={0.92} />
      </mesh>

      {/* Long front draped scarf tail with winter-white & gold holiday stripes + fringe */}
      <group
        ref={longTailRef}
        position={[0.105, -0.02, 0.24]}
        rotation={[-0.36, 0.12, -0.14]}
      >
        {/* Main red fabric tail */}
        <mesh castShadow position={[0, -0.155, 0]}>
          <boxGeometry args={[0.118, 0.31, 0.036]} />
          <meshStandardMaterial color={SCARF_RED} roughness={0.92} />
        </mesh>
        {/* Festive cream & gold horizontal knit stripes */}
        <mesh position={[0, -0.095, 0.002]}>
          <boxGeometry args={[0.122, 0.032, 0.038]} />
          <meshStandardMaterial color={SCARF_CREAM} roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.195, 0.002]}>
          <boxGeometry args={[0.122, 0.024, 0.038]} />
          <meshStandardMaterial color={SCARF_GOLD} roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.255, 0.002]}>
          <boxGeometry args={[0.122, 0.034, 0.038]} />
          <meshStandardMaterial color={SCARF_CREAM} roughness={0.88} />
        </mesh>
        {/* Fringe tassels at hem */}
        {[-0.04, 0, 0.04].map((fx, idx) => (
          <mesh key={`long-fringe-${idx}`} position={[fx, -0.338, 0]}>
            <boxGeometry args={[0.018, 0.062, 0.02]} />
            <meshStandardMaterial
              color={idx === 1 ? SCARF_GOLD : SCARF_CREAM}
              roughness={0.9}
            />
          </mesh>
        ))}
      </group>

      {/* Shorter secondary scarf tail angled casually to the side */}
      <group
        ref={shortTailRef}
        position={[0.155, -0.025, 0.195]}
        rotation={[-0.28, 0.35, -0.38]}
      >
        <mesh castShadow position={[0, -0.115, 0]}>
          <boxGeometry args={[0.098, 0.22, 0.032]} />
          <meshStandardMaterial color={SCARF_RED_BRIGHT} roughness={0.92} />
        </mesh>
        <mesh position={[0, -0.145, 0.002]}>
          <boxGeometry args={[0.102, 0.028, 0.034]} />
          <meshStandardMaterial color={SCARF_CREAM} roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.19, 0.002]}>
          <boxGeometry args={[0.102, 0.02, 0.034]} />
          <meshStandardMaterial color={SCARF_GOLD} roughness={0.85} />
        </mesh>
        {[-0.028, 0.028].map((fx, idx) => (
          <mesh key={`short-fringe-${idx}`} position={[fx, -0.248, 0]}>
            <boxGeometry args={[0.018, 0.052, 0.018]} />
            <meshStandardMaterial color={SCARF_CREAM} roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Pooled glowing musical notes & stardust sparks floating out of both headphone ear cups
 * in sync with the bear's music groove.
 */
function HeadphoneParticles({
  enabled = true,
  bpm = 94,
  readyRef,
}: {
  enabled?: boolean;
  bpm?: number;
  readyRef?: React.MutableRefObject<boolean>;
}) {
  const itemRefs = useRef<(THREE.Group | null)[]>([]);
  const pulseRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const activeTimeRef = useRef(0);

  useFrame((state, delta) => {
    const isActive = enabled && (!readyRef || readyRef.current);
    const t = state.clock.elapsedTime;
    const hit = beatHit(t, bpm);

    if (isActive) {
      activeTimeRef.current += Math.min(0.05, delta);
    } else {
      activeTimeRef.current = 0;
    }

    const activeTime = activeTimeRef.current;
    const ringIntro = smoothstep(0, 0.35, activeTime);

    // Subtle pulsing bass rings right outside each headphone ear cup
    pulseRingRefs.current.forEach((ring, idx) => {
      if (!ring) return;
      ring.visible = isActive && ringIntro > 0.01;
      if (!ring.visible) return;
      const side = idx === 0 ? -1 : 1;
      const expand = (0.85 + hit * 0.55) * ringIntro;
      ring.scale.set(expand, expand, 1);
      ring.position.x = side * (0.28 + hit * 0.03);
    });

    // Floating music notes & glowing sparks emerging fresh from the ear cups once fully loaded
    for (let i = 0; i < HEADPHONE_PARTICLES.length; i++) {
      const grp = itemRefs.current[i];
      if (!grp) continue;
      if (!isActive) {
        grp.visible = false;
        continue;
      }

      const spec = HEADPHONE_PARTICLES[i];
      // Stagger each particle's first launch cleanly from the ear cup (life starts at 0, never mid-air)
      const raw = activeTime * spec.speed - spec.offset;
      if (raw <= 0) {
        grp.visible = false;
        continue;
      }

      grp.visible = true;
      const life = raw % 1;

      // Smooth arc outward from ear cup -> gently rising into space with wavy beat sway
      const easeOut = 1 - Math.pow(1 - life, 1.8);
      const x = spec.side * (0.285 + easeOut * spec.driftX);
      const y = -0.02 + life * spec.driftY + Math.sin(life * Math.PI * 2 + spec.offset * 6) * 0.04;
      const z = spec.driftZ * easeOut + Math.cos(life * Math.PI * 2 + i) * 0.025;

      grp.position.set(x, y, z);

      // Pop in smoothly, pulse slightly on the beat, then shrink away cleanly at end of life
      const fadeIn = smoothstep(0.0, 0.16, life);
      const fadeOut = 1 - smoothstep(0.65, 1.0, life);
      const scale = fadeIn * fadeOut * (0.85 + hit * 0.28);
      grp.scale.setScalar(Math.max(0.001, scale));
      grp.rotation.z = Math.sin(t * 2.5 + i) * 0.22;
      grp.rotation.y = spec.isNote ? Math.sin(t * 1.4 + i) * 0.35 : t * 2.2 + i;
    }
  });

  return (
    <group>
      {/* Subtle beat-reactive monochrome sound rings hugging each ear cup */}
      {([-1, 1] as const).map((side, idx) => (
        <mesh
          key={`cup-ring-${side}`}
          ref={(el) => {
            pulseRingRefs.current[idx] = el;
          }}
          visible={false}
          position={[side * 0.28, -0.038, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <ringGeometry args={[0.056, 0.07, 16]} />
          <meshBasicMaterial
            color={PARTICLE_BORDER}
            transparent
            opacity={0.32}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Dark-filled 3D music notes & diamond sparks with crisp white BackSide borders */}
      {HEADPHONE_PARTICLES.map((spec, idx) => (
        <group
          key={`hp-p-${idx}`}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          visible={false}
        >
          {spec.isNote ? (
            <group scale={0.9}>
              {/* Note head: dark core + crisp white outline shell */}
              <mesh position={[0, 0, 0]} scale={[1.25, 0.92, 0.92]}>
                <sphereGeometry args={[0.03, 8, 6]} />
                <meshBasicMaterial color={PARTICLE_FILL} />
              </mesh>
              <mesh position={[0, 0, 0]} scale={[1.68, 1.32, 1.32]}>
                <sphereGeometry args={[0.03, 8, 6]} />
                <meshBasicMaterial color={PARTICLE_BORDER} side={THREE.BackSide} />
              </mesh>

              {/* Note stem: dark core + white border */}
              <mesh position={[0.025, 0.06, 0]}>
                <boxGeometry args={[0.016, 0.12, 0.016]} />
                <meshBasicMaterial color={PARTICLE_FILL} />
              </mesh>
              <mesh position={[0.025, 0.06, 0]}>
                <boxGeometry args={[0.034, 0.138, 0.034]} />
                <meshBasicMaterial color={PARTICLE_BORDER} side={THREE.BackSide} />
              </mesh>

              {/* Note flag: dark core + white border */}
              <mesh position={[0.052, 0.102, 0]} rotation={[0, 0, -0.45]}>
                <boxGeometry args={[0.054, 0.022, 0.016]} />
                <meshBasicMaterial color={PARTICLE_FILL} />
              </mesh>
              <mesh position={[0.052, 0.102, 0]} rotation={[0, 0, -0.45]}>
                <boxGeometry args={[0.072, 0.04, 0.034]} />
                <meshBasicMaterial color={PARTICLE_BORDER} side={THREE.BackSide} />
              </mesh>
            </group>
          ) : (
            <group>
              {/* Diamond spark: dark core + crisp white outline shell */}
              <mesh>
                <octahedronGeometry args={[0.03, 0]} />
                <meshBasicMaterial color={PARTICLE_FILL} />
              </mesh>
              <mesh scale={1.48}>
                <octahedronGeometry args={[0.03, 0]} />
                <meshBasicMaterial color={PARTICLE_BORDER} side={THREE.BackSide} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

// Clean polar-bear white palette with high-contrast dark accessories
// so the silhouette, shades, headphones, nose, and claws stay crisp
// through the 4px pixelation pass.
const FUR = "#f1f4f8";
const FUR_BRIGHT = "#f8fafd";
const FUR_SOFT = "#e3e8f0";
const CLAW_BLACK = "#090a0e";
const FRAME_BLACK = "#11141c";
const LENS_BLACK = "#05060a";
const BAND_DARK = "#141822";
const BAND_RIM = "#434c64";
const CUP_OUTER = "#1a1f2c";

/**
 * Builds a single continuous, seamlessly tapered smooth-shaded tube mesh along a 3D spline
 * with hemispherical rounded end-caps — zero elbow creases or primitive seams.
 */
function createSmoothLimbGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusAt: (t: number) => number,
  tubularSegments = 24,
  radialSegments = 14,
) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  const ringStride = radialSegments + 1;
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();

  // Add subtle rounded dome cap at the paw end (t = 1) by extending 3 short rings along the end tangent
  const capSteps = 4;
  const totalRings = tubularSegments + capSteps;
  const endPoint = curve.getPointAt(1);
  const endTangent = frames.tangents[tubularSegments];
  const endNormal = frames.normals[tubularSegments];
  const endBinormal = frames.binormals[tubularSegments];
  const endRadius = radiusAt(1);

  for (let i = 0; i <= totalRings; i++) {
    let normal: THREE.Vector3;
    let binormal: THREE.Vector3;
    let r: number;

    if (i <= tubularSegments) {
      const t = i / tubularSegments;
      curve.getPointAt(t, p);
      normal = frames.normals[i];
      binormal = frames.binormals[i];
      r = radiusAt(t);
    } else {
      const capT = (i - tubularSegments) / capSteps;
      const phi = capT * (Math.PI / 2);
      // Slightly elongated rounded paw tip along the end tangent
      p.copy(endPoint).addScaledVector(endTangent, Math.sin(phi) * endRadius * 1.15);
      normal = endNormal;
      binormal = endBinormal;
      r = Math.max(0.002, Math.cos(phi) * endRadius);
    }

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      v.copy(p)
        .addScaledVector(normal, cos * r)
        .addScaledVector(binormal, sin * r);
      positions.push(v.x, v.y, v.z);
    }
  }

  for (let i = 0; i < totalRings; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSeatedArmGeometry(side: -1 | 1) {
  // Smooth continuous sweep from inside the sloped shoulder, around the torso,
  // and gently forward-inward onto the lap — matching the reference polar bear.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * -0.04, 0.03, -0.02),
    new THREE.Vector3(side * 0.08, -0.09, 0.04),
    new THREE.Vector3(side * 0.115, -0.26, 0.16),
    new THREE.Vector3(side * 0.045, -0.38, 0.32),
    new THREE.Vector3(side * -0.035, -0.42, 0.43),
  ]);
  return createSmoothLimbGeometry(curve, (t) => {
    // Wide seamless shoulder root -> smooth gentle taper -> soft plump paw swell
    const shoulderBlend = 0.118 * (1 - smoothstep(0, 0.35, t)) + 0.092 * smoothstep(0, 0.35, t);
    const pawSwell = 0.015 * smoothstep(0.75, 1.0, t);
    return shoulderBlend + pawSwell;
  });
}

function createWalkingArmGeometry(side: -1 | 1) {
  // Gently curved hanging foreleg for the walking bear
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * -0.03, 0.03, 0),
    new THREE.Vector3(side * 0.05, -0.14, 0.02),
    new THREE.Vector3(side * 0.06, -0.34, 0.05),
    new THREE.Vector3(side * 0.04, -0.5, 0.09),
  ]);
  return createSmoothLimbGeometry(curve, (t) => {
    const base = lerp(0.11, 0.088, t);
    const pawSwell = 0.014 * smoothstep(0.78, 1.0, t);
    return base + pawSwell;
  });
}

/**
 * Continuous polar-bear torso-to-neck lathe profile:
 * wide seated rump -> plump belly -> sloped shoulders -> tapered polar-bear neck.
 */
function createTorsoGeometry() {
  const points = [
    new THREE.Vector2(0.01, 0.02),
    new THREE.Vector2(0.32, 0.09),
    new THREE.Vector2(0.39, 0.22),
    new THREE.Vector2(0.38, 0.37),
    new THREE.Vector2(0.34, 0.53),
    new THREE.Vector2(0.27, 0.68),
    new THREE.Vector2(0.205, 0.81),
    new THREE.Vector2(0.172, 0.94),
    new THREE.Vector2(0.14, 1.04),
    new THREE.Vector2(0.01, 1.06),
  ];
  const geo = new THREE.LatheGeometry(points, 16);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Low-poly retro polar bear matching the reference silhouette:
 * - Compact sleek polar-bear head with tapered snout and black triangular nose
 * - Small pure-white polar-bear ears (no pink inner ears)
 * - Sleek rectangular dark sunglasses with straight top brow bar
 * - Hovering dark arched over-ear headphones with subtle gunmetal rim for space readability
 * - Pear-shaped slouched torso & protruding belly
 * - Front forelegs tucking onto the lap with visible black claws
 * - Wide splayed chunky hind legs with oversized white paws & 3 bold black claws each
 */
function BearModel({
  group,
  torso,
  head,
  leftArm,
  rightArm,
  leftLegYaw,
  rightLegYaw,
  leftLeg,
  rightLeg,
  mode = "sit",
  particlesReadyRef,
}: BearRefs) {
  const torsoGeo = useMemo(() => createTorsoGeometry(), []);
  const leftSeatedArmGeo = useMemo(() => createSeatedArmGeometry(-1), []);
  const rightSeatedArmGeo = useMemo(() => createSeatedArmGeometry(1), []);
  const leftWalkArmGeo = useMemo(() => createWalkingArmGeometry(-1), []);
  const rightWalkArmGeo = useMemo(() => createWalkingArmGeometry(1), []);

  const isWalking = mode === "walk";
  const hipYaw = isWalking ? 0 : 0.56;
  const legPitch = isWalking ? 0 : -1.42;

  return (
    <group ref={group}>
      {/* Wide seated pelvis / rump grounding the bear onto the asteroid */}
      <mesh castShadow receiveShadow position={[0, 0.2, -0.05]} scale={[1.14, 0.72, 1.02]}>
        <sphereGeometry args={[0.35, 14, 11]} />
        <meshStandardMaterial color={FUR_SOFT} roughness={0.9} />
      </mesh>

      {/* Left & right haunch cushions smoothly bridging torso to splayed thighs */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`haunch-${side}`}
          castShadow
          receiveShadow
          position={[side * 0.24, 0.22, 0.02]}
          scale={[0.92, 0.85, 1.06]}
        >
          <sphereGeometry args={[0.235, 12, 10]} />
          <meshStandardMaterial color={FUR} roughness={0.9} />
        </mesh>
      ))}

      {/* Stubby polar bear tail */}
      <mesh castShadow position={[0, 0.14, -0.38]} scale={[0.92, 0.85, 1.0]}>
        <sphereGeometry args={[0.085, 8, 7]} />
        <meshStandardMaterial color={FUR_SOFT} roughness={0.9} />
      </mesh>

      {/* Upper torso, belly, sloped shoulders, neck, head, and front forelegs */}
      <group ref={torso} rotation={[isWalking ? 0.04 : -0.06, 0, 0]}>
        {/* Seamless lofted torso -> sloped shoulders -> tapered polar-bear neck */}
        <mesh
          geometry={torsoGeo}
          castShadow
          receiveShadow
          position={[0, 0.02, -0.01]}
          scale={[0.96, 1.0, 1.05]}
        >
          <meshStandardMaterial color={FUR} roughness={0.88} />
        </mesh>

        {/* Plump protruding seated belly */}
        <mesh castShadow receiveShadow position={[0, 0.33, 0.11]} scale={[0.96, 0.88, 0.86]}>
          <sphereGeometry args={[0.33, 14, 11]} />
          <meshStandardMaterial color={FUR_BRIGHT} roughness={0.88} />
        </mesh>

        {/* Upper back / shoulder hump for authentic polar bear posture */}
        <mesh castShadow position={[0, 0.65, -0.09]} scale={[1.04, 0.92, 0.82]}>
          <sphereGeometry args={[0.225, 12, 10]} />
          <meshStandardMaterial color={FUR} roughness={0.9} />
        </mesh>

        {/* Festive crimson, cream & gold New Year scarf wrapped around the neck */}
        <NewYearScarf bpm={mode === "relax" ? 78 : 94} flying={mode === "ride"} />

        {/* Compact, sleek polar-bear head */}
        <group ref={head} position={[0, 1.03, 0.07]} rotation={[0.04, 0, -0.03]}>
          {/* Slightly elongated cranium */}
          <mesh castShadow position={[0, 0.04, -0.02]} scale={[1.0, 0.94, 1.15]}>
            <sphereGeometry args={[0.195, 14, 11]} />
            <meshStandardMaterial color={FUR_BRIGHT} roughness={0.86} />
          </mesh>

          {/* Upper cheek / brow transition into snout */}
          <mesh castShadow position={[0, -0.01, 0.11]} scale={[0.95, 0.84, 1.05]}>
            <sphereGeometry args={[0.15, 12, 10]} />
            <meshStandardMaterial color={FUR_BRIGHT} roughness={0.86} />
          </mesh>

          {/* Tapered polar-bear snout */}
          <mesh
            castShadow
            position={[0, -0.035, 0.19]}
            rotation={[Math.PI / 2 + 0.08, 0, 0]}
          >
            <cylinderGeometry args={[0.072, 0.132, 0.21, 12]} />
            <meshStandardMaterial color={FUR_BRIGHT} roughness={0.86} />
          </mesh>
          <mesh castShadow position={[0, -0.048, 0.288]} scale={[1.05, 0.86, 0.85]}>
            <sphereGeometry args={[0.074, 10, 8]} />
            <meshStandardMaterial color={FUR_BRIGHT} roughness={0.86} />
          </mesh>
          {/* Subtle lower jaw */}
          <mesh position={[0, -0.095, 0.19]} scale={[0.9, 0.64, 1.12]}>
            <sphereGeometry args={[0.074, 10, 8]} />
            <meshStandardMaterial color={FUR} roughness={0.88} />
          </mesh>

          {/* Bold black inverted-triangle polar-bear nose */}
          <mesh
            castShadow
            position={[0, -0.022, 0.348]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.18, 0.95, 1.0]}
          >
            <cylinderGeometry args={[0.062, 0.048, 0.042, 3]} />
            <meshStandardMaterial color={CLAW_BLACK} roughness={0.35} metalness={0.1} />
          </mesh>

          {/* Small rounded pure-white polar-bear ears tucked by the headband */}
          {([-1, 1] as const).map((side) => (
            <mesh
              key={`ear-${side}`}
              castShadow
              position={[side * 0.17, 0.148, -0.04]}
              scale={[0.88, 0.96, 0.56]}
            >
              <sphereGeometry args={[0.058, 10, 8]} />
              <meshStandardMaterial color={FUR} roughness={0.9} />
            </mesh>
          ))}

          {/* Cool rectangular dark Wayfarer-style sunglasses */}
          <group position={[0, 0.048, 0.245]}>
            {/* Crisp straight top brow bar */}
            <mesh castShadow position={[0, 0.036, 0.005]}>
              <boxGeometry args={[0.38, 0.026, 0.032]} />
              <meshStandardMaterial color={FRAME_BLACK} roughness={0.28} metalness={0.3} />
            </mesh>
            {/* Nose bridge */}
            <mesh position={[0, 0.018, 0.006]}>
              <boxGeometry args={[0.068, 0.026, 0.03]} />
              <meshStandardMaterial color={FRAME_BLACK} roughness={0.28} metalness={0.3} />
            </mesh>

            {/* Left & right dark lenses + subtle glint + temple arms */}
            {([-1, 1] as const).map((side) => (
              <group key={`shade-${side}`}>
                <group
                  position={[side * 0.104, 0.0, 0.0]}
                  rotation={[0.05, side * -0.14, side * -0.03]}
                >
                  {/* Main dark frame & lens */}
                  <mesh castShadow>
                    <boxGeometry args={[0.156, 0.088, 0.028]} />
                    <meshStandardMaterial color={FRAME_BLACK} roughness={0.25} metalness={0.3} />
                  </mesh>
                  {/* Slightly narrower lower lens profile for classic Wayfarer cool */}
                  <mesh position={[0, -0.012, 0.006]}>
                    <boxGeometry args={[0.136, 0.072, 0.024]} />
                    <meshStandardMaterial color={LENS_BLACK} roughness={0.1} metalness={0.55} />
                  </mesh>
                  {/* Subtle glossy reflection streak */}
                  <mesh position={[-0.028, 0.016, 0.02]} rotation={[0, 0, -0.45]}>
                    <boxGeometry args={[0.052, 0.01, 0.004]} />
                    <meshBasicMaterial color="#7384a6" transparent opacity={0.42} />
                  </mesh>
                </group>

                {/* Temple arms connecting frames back to headphone cups */}
                <mesh
                  position={[side * 0.194, 0.02, -0.11]}
                  rotation={[0, side * 0.08, 0]}
                >
                  <boxGeometry args={[0.024, 0.026, 0.24]} />
                  <meshStandardMaterial color={FRAME_BLACK} roughness={0.32} metalness={0.25} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Sleek arched over-ear headphones hovering cleanly over the crown */}
          <group position={[0, 0.085, -0.025]}>
            {/* Main matte-satin black headband arch */}
            <mesh castShadow>
              <torusGeometry args={[0.236, 0.024, 10, 32, Math.PI]} />
              <meshStandardMaterial color={BAND_DARK} roughness={0.28} metalness={0.45} />
            </mesh>
            {/* Subtle gunmetal outer rim highlight so the arch reads crisply against space */}
            <mesh>
              <torusGeometry args={[0.25, 0.011, 8, 32, Math.PI]} />
              <meshStandardMaterial color={BAND_RIM} roughness={0.22} metalness={0.72} />
            </mesh>

            {/* Left & right ear cups + stems */}
            {([-1, 1] as const).map((side) => (
              <group key={`cup-${side}`}>
                {/* Headband yoke stem */}
                <mesh position={[side * 0.236, -0.014, 0]}>
                  <boxGeometry args={[0.024, 0.064, 0.032]} />
                  <meshStandardMaterial color={BAND_RIM} roughness={0.28} metalness={0.65} />
                </mesh>
                {/* Soft inner ear cushion */}
                <mesh
                  position={[side * 0.21, -0.038, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                >
                  <cylinderGeometry args={[0.086, 0.086, 0.044, 14]} />
                  <meshStandardMaterial color={CLAW_BLACK} roughness={0.6} />
                </mesh>
                {/* Outer black cup housing */}
                <mesh
                  castShadow
                  position={[side * 0.242, -0.038, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                >
                  <cylinderGeometry args={[0.078, 0.084, 0.052, 14]} />
                  <meshStandardMaterial color={CUP_OUTER} roughness={0.28} metalness={0.48} />
                </mesh>
                {/* Brushed dark-metallic outer cap ring */}
                <mesh
                  position={[side * 0.27, -0.038, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                >
                  <cylinderGeometry args={[0.052, 0.056, 0.012, 12]} />
                  <meshStandardMaterial color={BAND_RIM} roughness={0.24} metalness={0.72} />
                </mesh>
              </group>
            ))}

            {/* Glowing musical notes & sound particles floating out of both ear cups */}
            <HeadphoneParticles
              enabled={mode === "sit" || mode === "relax" || mode === "ride"}
              bpm={mode === "relax" ? 78 : 94}
              readyRef={particlesReadyRef}
            />
          </group>
        </group>

        {/* Smooth continuous spline-swept front forelegs (arms) with black claws */}
        {([-1, 1] as const).map((side) => {
          const armRef = side === -1 ? leftArm : rightArm;
          const armGeo = isWalking
            ? side === -1
              ? leftWalkArmGeo
              : rightWalkArmGeo
            : side === -1
              ? leftSeatedArmGeo
              : rightSeatedArmGeo;
          return (
            <group
              key={`arm-${side}`}
              ref={armRef}
              position={[side * 0.21, 0.72, 0.0]}
            >
              {/* Single seamless curved arm + paw mesh */}
              <mesh geometry={armGeo} castShadow receiveShadow>
                <meshStandardMaterial color={FUR_BRIGHT} roughness={0.86} />
              </mesh>

              {/* 3 crisp black claws emerging cleanly from the front paw */}
              {isWalking ? (
                [-0.04, 0, 0.04].map((cx, idx) => (
                  <mesh
                    key={`fclaw-walk-${side}-${idx}`}
                    castShadow
                    position={[side * 0.04 + cx, -0.56, 0.14]}
                    rotation={[Math.PI * 0.72, 0, -cx * 2]}
                  >
                    <coneGeometry args={[0.02, 0.072, 5]} />
                    <meshStandardMaterial color={CLAW_BLACK} roughness={0.35} />
                  </mesh>
                ))
              ) : (
                [-0.044, 0, 0.044].map((offset, idx) => (
                  <mesh
                    key={`fclaw-sit-${side}-${idx}`}
                    castShadow
                    position={[
                      side * -0.102 + offset * 0.78,
                      -0.462 - Math.abs(offset) * 0.15,
                      0.522 + offset * side * 0.52,
                    ]}
                    rotation={[Math.PI / 2 + 0.34, 0, side * 0.56 - offset * 2.2]}
                  >
                    <coneGeometry args={[0.023, 0.082, 5]} />
                    <meshStandardMaterial color={CLAW_BLACK} roughness={0.35} />
                  </mesh>
                ))
              )}
            </group>
          );
        })}
      </group>

      {/* Splayed chunky hind legs with oversized white paws & 3 bold black claws each */}
      {([-1, 1] as const).map((side) => {
        const yawRef = side === -1 ? leftLegYaw : rightLegYaw;
        const legRef = side === -1 ? leftLeg : rightLeg;
        return (
          <group
            key={`leg-${side}`}
            ref={yawRef}
            position={[side * 0.23, 0.19, 0.07]}
            rotation={[0, side * hipYaw, 0]}
          >
            <group ref={legRef} rotation={[legPitch, 0, 0]}>
              {/* Chunky thigh */}
              <mesh castShadow receiveShadow position={[0, -0.14, 0]}>
                <capsuleGeometry args={[0.145, 0.16, 6, 12]} />
                <meshStandardMaterial color={FUR} roughness={0.88} />
              </mesh>
              {/* Lower leg / ankle */}
              <mesh castShadow receiveShadow position={[0, -0.3, 0.01]}>
                <capsuleGeometry args={[0.132, 0.12, 6, 10]} />
                <meshStandardMaterial color={FUR_BRIGHT} roughness={0.88} />
              </mesh>

              {/* Oversized chunky white hind paw facing forward/outward */}
              <group position={[0, -0.41, 0.035]}>
                <mesh castShadow receiveShadow scale={[1.08, 0.78, 1.32]}>
                  <sphereGeometry args={[0.162, 12, 10]} />
                  <meshStandardMaterial color={FUR_BRIGHT} roughness={0.88} />
                </mesh>

                {/* 3 prominent pitch-black pointed claws along the outer/front edge of each paw */}
                {[
                  { x: side * 0.105, y: -0.075, z: 0.145, rz: side * -0.42 },
                  { x: side * 0.12, y: -0.095, z: 0.045, rz: side * -0.52 },
                  { x: side * 0.105, y: -0.085, z: -0.06, rz: side * -0.48 },
                ].map((c, idx) => (
                  <mesh
                    key={`hclaw-${side}-${idx}`}
                    castShadow
                    position={[c.x, c.y, c.z]}
                    rotation={[Math.PI + 0.35, 0, c.rz]}
                  >
                    <coneGeometry args={[0.038, 0.135, 6]} />
                    <meshStandardMaterial color={CLAW_BLACK} roughness={0.32} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}

/** Animated bear used in the home (sitting -> standing on descent), works (walking), and cozy home (relaxing). */
export function Bear({
  progressRef,
  walkingRef,
  mode = "sit",
  particlesReadyRef,
}: {
  progressRef: ProgressRef;
  walkingRef: WalkingRef;
  mode?: BearMode;
  particlesReadyRef?: React.MutableRefObject<boolean>;
}) {
  const group = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLegYaw = useRef<THREE.Group>(null);
  const rightLegYaw = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    if (mode === "sit") {
      // Preserved Home vibin' sit -> unhurried crouch & graceful jump onto the rocket (0.045 -> 0.15)
      const crouch = smoothstep(0.045, 0.075, p) * (1 - smoothstep(0.075, 0.104, p));
      const airborne = smoothstep(0.07, 0.108, p) * (1 - smoothstep(0.118, 0.15, p));
      const riding = smoothstep(0.112, 0.15, p);
      // Reduce seated bounce during jump, then return to a chill head-nod vibe when cruising / stopped
      const vibe = 1 - smoothstep(0.048, 0.092, p) + smoothstep(0.14, 0.18, p) * 0.85;

      // Expressive 360 loop-de-loop rider animation (0.695 -> 0.932):
      // aero tuck on climb -> carefree upside-down one-hand wave at apex -> smooth G-force pull-out!
      const loopEnv = smoothstep(0.695, 0.73, p) * (1 - smoothstep(0.898, 0.932, p));
      const loopT = smoothstep(0.722, 0.905, p);
      const climbTuck = smoothstep(0.0, 0.24, loopT) * (1 - smoothstep(0.26, 0.44, loopT)) * loopEnv;
      const apexWave = smoothstep(0.28, 0.44, loopT) * (1 - smoothstep(0.6, 0.78, loopT)) * loopEnv;
      const pullOutG = smoothstep(0.7, 0.86, loopT) * (1 - smoothstep(0.88, 1.0, loopT)) * loopEnv;
      const waveFlutter = Math.sin(t * 8.5) * 0.16 * apexWave;

      const bpm = 94;
      const hit = beatHit(t, bpm);
      const hitLag = beatHit(Math.max(0, t - 0.055), bpm);
      const halfBeatWave = Math.sin((t * bpm * Math.PI) / 60);
      const barWave = Math.sin((t * bpm * Math.PI) / 120);
      walkingRef.current = riding > 0.5;

      if (group.current) {
        const beatBounce = hit * 0.018 * vibe * (1 - airborne) * (1 - loopEnv * 0.75);
        // Subtle weightless float upward at apex, slight seat compression during climb & pull-out G's
        const loopSeatY = apexWave * 0.038 - (climbTuck + pullOutG) * 0.025;
        group.current.position.y = beatBounce - crouch * 0.09 + airborne * 0.06 + loopSeatY;
        // Lean slightly forward onto the handlebars while riding; tuck tighter climbing, sit proud at apex
        group.current.rotation.x =
          lerp(0, 0.14, riding) + climbTuck * 0.16 - apexWave * 0.12 - pullOutG * 0.08;
        group.current.position.z = 0;
      }

      if (torso.current) {
        const grooveNod = hitLag * 0.055 * vibe * (1 - loopEnv * 0.7);
        const grooveSway = halfBeatWave * 0.042 * vibe * (1 - loopEnv * 0.7);
        torso.current.rotation.x =
          lerp(-0.06, 0.08, riding) +
          crouch * 0.22 +
          grooveNod * (1 - riding * 0.65) +
          climbTuck * 0.14 -
          apexWave * 0.16 -
          pullOutG * 0.12;
        torso.current.rotation.z = grooveSway * (1 - riding * 0.5) - apexWave * 0.14;
      }

      if (head.current) {
        head.current.rotation.x =
          0.03 +
          hit * 0.155 * vibe * (1 - loopEnv * 0.75) +
          Math.sin(t * 1.4) * 0.02 -
          riding * 0.1 -
          climbTuck * 0.18 +
          apexWave * 0.12;
        // Glances playfully toward the camera while waving upside-down at the apex!
        head.current.rotation.y =
          barWave * 0.11 * vibe * (1 - loopEnv) +
          Math.sin(t * 0.55) * 0.04 -
          apexWave * 0.42;
        head.current.rotation.z =
          -0.02 + halfBeatWave * 0.075 * vibe * (1 - loopEnv) + apexWave * 0.16;
      }

      const oddBeatTap = Math.max(0, halfBeatWave) * hit * 0.09 * vibe;
      const evenBeatTap = Math.max(0, -halfBeatWave) * hit * 0.09 * vibe;
      // Legs straddle the rocket fuselage snugly onto the side foot-pegs when riding
      if (leftLegYaw.current) {
        leftLegYaw.current.rotation.y = lerp(-0.56, -0.78, riding);
      }
      if (rightLegYaw.current) {
        rightLegYaw.current.rotation.y = lerp(0.56, 0.78, riding);
      }
      if (leftLeg.current) {
        leftLeg.current.rotation.x =
          lerp(-1.42 + oddBeatTap, -0.62 + airborne * 0.35, riding + airborne * 0.5) +
          apexWave * 0.08;
      }
      if (rightLeg.current) {
        rightLeg.current.rotation.x =
          lerp(-1.42 + evenBeatTap, -0.62 - airborne * 0.25, riding + airborne * 0.5) -
          apexWave * 0.08;
      }
      // Left paw keeps gripping the handlebar; right paw raises high into a carefree wave at the apex!
      if (leftArm.current) {
        leftArm.current.rotation.set(
          lerp(hitLag * 0.065 * vibe, -0.34, riding) - airborne * 0.3,
          lerp(0, -0.24, riding),
          lerp(0, -0.16, riding),
        );
      }
      if (rightArm.current) {
        const gripX = lerp(hitLag * 0.065 * vibe, -0.34, riding) - airborne * 0.3;
        const gripY = lerp(0, 0.24, riding);
        const gripZ = lerp(0, 0.16, riding);
        rightArm.current.rotation.set(
          lerp(gripX, -2.15, apexWave) + waveFlutter * 0.5,
          lerp(gripY, -0.15, apexWave),
          lerp(gripZ, 0.78, apexWave) + waveFlutter,
        );
      }
      return;
    }

    if (mode === "relax") {
      // Scene 5 -> 6 (0.84 -> 0.94): arrives standing, then sits down & vibes softly on the cozy pillow
      const sitDown = smoothstep(0.84, 0.93, p);
      const settleBack = smoothstep(0.9, 0.97, p);
      const arriveWalk = (1 - sitDown) * Math.sin(t * 5.2) * 0.28;
      const chillHit = beatHit(t, 78) * sitDown;
      const chillSway = Math.sin((t * 78 * Math.PI) / 60) * sitDown;

      if (group.current) {
        const breathe = chillHit * 0.012;
        group.current.position.y = lerp(0.32, 0.0, sitDown) + breathe;
        group.current.rotation.x = lerp(0, -0.18, settleBack);
        group.current.position.z = lerp(-0.18, 0.04, sitDown);
      }

      if (torso.current) {
        torso.current.rotation.x = lerp(0.03, -0.14, sitDown) + chillHit * 0.038;
        torso.current.rotation.z = chillSway * 0.032;
      }

      if (head.current) {
        head.current.rotation.x = 0.04 + chillHit * 0.12;
        head.current.rotation.y = Math.sin(t * 0.55) * 0.1;
        head.current.rotation.z = -0.03 + chillSway * 0.06;
      }

      if (leftLegYaw.current) leftLegYaw.current.rotation.y = lerp(0, -0.56, sitDown);
      if (rightLegYaw.current) rightLegYaw.current.rotation.y = lerp(0, 0.56, sitDown);
      if (leftLeg.current) {
        leftLeg.current.rotation.x = lerp(arriveWalk, -1.42 + Math.max(0, chillSway) * chillHit * 0.07, sitDown);
      }
      if (rightLeg.current) {
        rightLeg.current.rotation.x = lerp(-arriveWalk, -1.42 + Math.max(0, -chillSway) * chillHit * 0.07, sitDown);
      }
      if (leftArm.current) leftArm.current.rotation.x = lerp(-arriveWalk * 0.4, chillHit * 0.05, sitDown);
      if (rightArm.current) rightArm.current.rotation.x = lerp(arriveWalk * 0.4, chillHit * 0.05, sitDown);
      return;
    }

    const walkPhase = smoothstep(0.42, 0.78, p);
    const isWalking = mode === "walk" || (walkPhase > 0.01 && walkPhase < 0.99);
    walkingRef.current = isWalking;
    const rest = mode === "walk" ? smoothstep(0.86, 0.96, p) : 0;

    if (group.current) {
      const walkBob = isWalking ? Math.abs(Math.sin(t * 6.5)) * 0.035 : 0;
      group.current.position.y = 0.32 + walkBob + lerp(0, -0.18, rest);
      group.current.rotation.x = lerp(0, -Math.PI / 2.35, rest);
      group.current.position.z = lerp(0, 0.16, rest);
    }

    if (head.current) {
      head.current.rotation.y = Math.sin(t * 0.8) * 0.06;
      head.current.rotation.x = Math.sin(t * 1.5) * 0.03 - lerp(0, 0.1, rest);
      head.current.rotation.z = -0.03 + Math.sin(t * 0.9) * 0.02;
    }

    const swing = isWalking ? Math.sin(t * 6.5) * 0.55 * (1 - rest) : 0;
    if (leftLegYaw.current) leftLegYaw.current.rotation.y = lerp(0, -0.5, rest);
    if (rightLegYaw.current) rightLegYaw.current.rotation.y = lerp(0, 0.5, rest);
    if (leftLeg.current) leftLeg.current.rotation.x = lerp(swing, -1.35, rest);
    if (rightLeg.current) rightLeg.current.rotation.x = lerp(-swing, -1.35, rest);
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.65 - lerp(0, 0.3, rest);
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.65 - lerp(0, 0.3, rest);
  });

  return (
    <BearModel
      group={group}
      torso={torso}
      head={head}
      leftArm={leftArm}
      rightArm={rightArm}
      leftLegYaw={leftLegYaw}
      rightLegYaw={rightLegYaw}
      leftLeg={leftLeg}
      rightLeg={rightLeg}
      mode={mode}
      particlesReadyRef={particlesReadyRef}
    />
  );
}

/** Same polar bear model for the about scene, gently reclined on the pillow. */
export function RestingBear({ progressRef }: { progressRef: ProgressRef }) {
  const group = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);

  useFrame((state) => {
    const p = progressRef.current;
    const show = smoothstep(0.86, 0.95, p);
    if (!group.current) return;
    group.current.visible = show > 0.01;
    group.current.scale.setScalar(0.32 * show);
    if (head.current) {
      const t = state.clock.elapsedTime;
      head.current.rotation.z = -0.03 + Math.sin(t * 0.7) * 0.03;
      head.current.rotation.x = 0.04 + Math.sin(t * 0.5) * 0.03;
    }
  });

  return (
    <group
      ref={group}
      position={[0.72, 1.08, -0.52]}
      rotation={[-Math.PI / 2.35, 0, -0.45]}
      scale={0.0001}
    >
      <BearModel head={head} mode="rest" />
    </group>
  );
}
