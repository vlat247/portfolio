"use client";

import { useMemo, useRef, type Ref } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type ProgressRef = React.MutableRefObject<number>;
type WalkingRef = React.MutableRefObject<boolean>;

type BearMode = "sit" | "walk" | "rest";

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
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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
}: BearRefs) {
  const torsoGeo = useMemo(() => createTorsoGeometry(), []);

  const isWalking = mode === "walk";
  const hipYaw = isWalking ? 0 : 0.56;
  const legPitch = isWalking ? 0 : -1.42;
  const armPitch = isWalking ? 0.08 : -0.56;
  const elbowBend = isWalking ? -0.1 : -0.34;
  const elbowInward = isWalking ? 0.05 : 0.58;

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
          </group>
        </group>

        {/* Front forelegs (arms) sweeping from shoulders into the lap with black claws */}
        {([-1, 1] as const).map((side) => {
          const armRef = side === -1 ? leftArm : rightArm;
          return (
            <group
              key={`arm-${side}`}
              ref={armRef}
              position={[side * 0.255, 0.71, 0.03]}
              rotation={[armPitch, side * -0.1, side * 0.28]}
            >
              {/* Shoulder cap */}
              <mesh castShadow position={[0, -0.02, 0]} scale={[1.05, 1.0, 1.05]}>
                <sphereGeometry args={[0.108, 10, 8]} />
                <meshStandardMaterial color={FUR} roughness={0.88} />
              </mesh>
              {/* Upper arm */}
              <mesh castShadow position={[0, -0.17, 0]}>
                <capsuleGeometry args={[0.095, 0.23, 6, 10]} />
                <meshStandardMaterial color={FUR} roughness={0.88} />
              </mesh>

              {/* Forearm & clawed front paw tucked forward onto the lap */}
              <group
                position={[0, -0.33, 0]}
                rotation={[elbowBend, 0, side * -elbowInward]}
              >
                <mesh castShadow position={[0, -0.12, 0]}>
                  <capsuleGeometry args={[0.088, 0.16, 6, 10]} />
                  <meshStandardMaterial color={FUR_BRIGHT} roughness={0.88} />
                </mesh>
                {/* Front paw */}
                <mesh
                  castShadow
                  position={[0, -0.25, 0.02]}
                  scale={[1.04, 1.18, 0.82]}
                >
                  <sphereGeometry args={[0.104, 10, 8]} />
                  <meshStandardMaterial color={FUR_BRIGHT} roughness={0.88} />
                </mesh>
                {/* 3 black claws on each front paw (visible at center lap) */}
                {[-0.048, 0, 0.048].map((cx, idx) => (
                  <mesh
                    key={`fclaw-${side}-${idx}`}
                    castShadow
                    position={[cx, -0.34, 0.05]}
                    rotation={[Math.PI - 0.32, 0, cx * 2.2]}
                  >
                    <coneGeometry args={[0.024, 0.085, 5]} />
                    <meshStandardMaterial color={CLAW_BLACK} roughness={0.35} />
                  </mesh>
                ))}
              </group>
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

/** Animated bear used in the home (sitting) and works (walking) sections. */
export function Bear({
  progressRef,
  walkingRef,
  mode = "sit",
}: {
  progressRef: ProgressRef;
  walkingRef: WalkingRef;
  mode?: BearMode;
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
    const walkPhase = smoothstep(0.42, 0.78, p);
    const isWalking = mode === "walk" || (walkPhase > 0.01 && walkPhase < 0.99);
    walkingRef.current = isWalking;
    const rest = mode === "walk" ? smoothstep(0.86, 0.96, p) : 0;

    if (group.current) {
      if (mode === "sit") {
        // Gentle breathing / chill float in place on the asteroid
        group.current.position.y = Math.sin(t * 1.5) * 0.008;
        group.current.rotation.x = 0;
        group.current.position.z = 0;
      } else {
        const walkBob = isWalking ? Math.abs(Math.sin(t * 6.5)) * 0.035 : 0;
        // Raise walking bear slightly so upright feet touch the asteroid road
        group.current.position.y = 0.32 + walkBob + lerp(0, -0.18, rest);
        group.current.rotation.x = lerp(0, -Math.PI / 2.35, rest);
        group.current.position.z = lerp(0, 0.16, rest);
      }
    }

    if (torso.current && mode === "sit") {
      // Subtle chill groove as if listening to music on headphones
      torso.current.rotation.x = -0.06 + Math.sin(t * 2.4) * 0.018;
      torso.current.rotation.z = Math.sin(t * 1.2) * 0.015;
    }

    if (head.current) {
      if (mode === "sit") {
        // Chill rhythmic head nod to the beat + gentle look around
        head.current.rotation.x = 0.04 + Math.sin(t * 2.4 - 0.35) * 0.045;
        head.current.rotation.y = Math.sin(t * 0.65) * 0.08;
        head.current.rotation.z = -0.03 + Math.sin(t * 1.2) * 0.025;
      } else {
        head.current.rotation.y = Math.sin(t * 0.8) * 0.06;
        head.current.rotation.x = Math.sin(t * 1.5) * 0.03 - lerp(0, 0.1, rest);
        head.current.rotation.z = -0.03 + Math.sin(t * 0.9) * 0.02;
      }
    }

    if (mode === "walk") {
      const swing = isWalking ? Math.sin(t * 6.5) * 0.55 * (1 - rest) : 0;
      if (leftLegYaw.current) leftLegYaw.current.rotation.y = lerp(0, -0.5, rest);
      if (rightLegYaw.current) rightLegYaw.current.rotation.y = lerp(0, 0.5, rest);
      if (leftLeg.current) leftLeg.current.rotation.x = lerp(swing, -1.35, rest);
      if (rightLeg.current) rightLeg.current.rotation.x = lerp(-swing, -1.35, rest);
      if (leftArm.current) leftArm.current.rotation.x = 0.08 - swing * 0.65 - lerp(0, 0.3, rest);
      if (rightArm.current) rightArm.current.rotation.x = 0.08 + swing * 0.65 - lerp(0, 0.3, rest);
    } else {
      // Subtle idle paw & foot vibe while seated
      const groove = Math.sin(t * 2.4) * 0.022;
      if (leftLeg.current) leftLeg.current.rotation.x = -1.42 + groove;
      if (rightLeg.current) rightLeg.current.rotation.x = -1.42 - groove * 0.8;
      if (leftArm.current) leftArm.current.rotation.x = -0.56 + groove * 0.6;
      if (rightArm.current) rightArm.current.rotation.x = -0.56 + groove * 0.6;
    }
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
