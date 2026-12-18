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
import { projects, type Project } from "@/lib/projects";
import { Bear, RestingBear } from "./Bear";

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
// Home camera & look targets are computed dynamically per aspect ratio so the
// asteroid + polar bear stay anchored cleanly in the bottom-left corner.
const CAM_CLOSE = new THREE.Vector3(0, 1.6, 2.4);
const CAM_ISO = new THREE.Vector3(2.8, 2.8, 2.8);
const CAM_ABOUT = new THREE.Vector3(1.8, 1.55, 1.8);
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

function Stars({ count = 1000 }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const ref = useRef<THREE.Points>(null);

  const attributes = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const brights = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Even spherical shell around the camera path.
      const r = 14 + Math.random() * 10;
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const s = Math.sqrt(1 - u * u);

      positions[i * 3] = r * s * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * s * Math.sin(theta);

      const hero = Math.random() > 0.92;
      sizes[i] = hero ? 2 : 1;
      brights[i] = hero ? 0.88 + Math.random() * 0.12 : 0.22 + Math.random() * 0.5;
      phases[i] = Math.random() * Math.PI * 2;
    }

    return { positions, sizes, phases, brights };
  }, [count]);

  useFrame((state) => {
    if (material.current) material.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (ref.current) ref.current.rotation.y = state.clock.elapsedTime * 0.006;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[attributes.positions, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[attributes.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[attributes.phases, 1]} />
        <bufferAttribute attach="attributes-aBright" args={[attributes.brights, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        vertexShader={starsVertex}
        fragmentShader={starsFragment}
        uniforms={{ uTime: { value: 0 } }}
        transparent={false}
        depthWrite={false}
      />
    </points>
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
  const { camera, pointer, size } = useThree();
  const world = useRef<THREE.Group>(null);
  const asteroidGroup = useRef<THREE.Group>(null);
  const bearOnAsteroid = useRef<THREE.Group>(null);
  const walkingBear = useRef<THREE.Group>(null);
  const walkingRef = useRef(false);
  const reduced = useReducedMotion();
  const camHome = useRef(new THREE.Vector3(1.85, 2.22, 5.65));
  const lookHome = useRef(new THREE.Vector3(1.75, 1.76, 0));
  const look = useRef(new THREE.Vector3(1.75, 1.76, 0));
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
    (window as unknown as { __debug?: unknown }).__debug = { camera: state.camera, scene: state.scene };
    const raw = progressRef.current;
    const p = clamp01(raw);
    const t = state.clock.elapsedTime;

    // Segment blends
    const approach = smoothstep(0.05, 0.32, p); // camera moves toward asteroid
    const tilt = smoothstep(0.28, 0.52, p); // reveal top surface
    const works = smoothstep(0.40, 0.56, p); // isometric works view
    const toAbout = smoothstep(0.82, 0.96, p); // move to pillow / about
    const walkPhase = smoothstep(0.44, 0.82, p);

    // Responsive bottom-left framing for the home hero:
    // Shifting camera + look target to the right (+X) and slightly upward (+Y)
    // places the asteroid + sitting polar bear cleanly in the bottom-left corner
    // across wide desktop monitors without cropping on narrow/mobile viewports.
    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.9;
    const homeDistZ = isNarrow ? 6.5 : 5.65;
    const homeOffsetX = isNarrow
      ? THREE.MathUtils.clamp(aspect * 0.55, 0.18, 0.5)
      : THREE.MathUtils.clamp(aspect * 1.15, 0.95, 2.25);
    camHome.current.set(homeOffsetX, 2.22, homeDistZ);
    lookHome.current.set(homeOffsetX * 0.95, 1.76, 0);

    // Camera targets
    desiredCam.current.copy(camHome.current).lerp(CAM_CLOSE, approach);
    desiredCam.current.lerp(CAM_ISO, works);
    desiredCam.current.lerp(CAM_ABOUT, toAbout);

    // Mouse parallax mostly in home
    const parallaxAmount = (1 - works) * 0.28;
    desiredCam.current.x += pointer.x * parallaxAmount;
    desiredCam.current.y += pointer.y * parallaxAmount * 0.35;

    const damp = reduced.current ? 1 : 0.06;
    camera.position.lerp(desiredCam.current, damp);

    // Look target
    look.current.copy(lookHome.current).lerp(LOOK_SURFACE, approach);
    look.current.lerp(LOOK_WORKS, works);
    look.current.lerp(LOOK_ABOUT, toAbout);
    camera.lookAt(look.current);

    // Asteroid rotation / reveal
    if (asteroidGroup.current) {
      // Face the bear slightly right (~21deg) from the bottom-left corner to match
      // the reference 3/4 view; rotate further once scroll transitions begin.
      const homeYaw = 0.36;
      asteroidGroup.current.rotation.y = lerp(homeYaw, homeYaw + 1.15, approach);
      asteroidGroup.current.rotation.x = lerp(0.14, -0.45, tilt) + lerp(0, 0.2, works);
      asteroidGroup.current.rotation.z = lerp(0, 0.08, tilt);
      asteroidGroup.current.position.y = lerp(-0.2, -0.45, tilt);
    }

    // Bear sitting on top (home) fades out as walking bear appears
    if (bearOnAsteroid.current) {
      const sitScale = 1 - smoothstep(0.34, 0.46, p);
      bearOnAsteroid.current.visible = sitScale > 0.02;
      bearOnAsteroid.current.scale.setScalar(1.15 * Math.max(0.001, sitScale));
      bearOnAsteroid.current.position.y = 0.94 + Math.sin(t * 1.5) * 0.008;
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

      <ambientLight intensity={0.62} color="#d6ccff" />
      <directionalLight
        position={[4, 6, 4]}
        intensity={1.4}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      {/* Cool back/top rim light keeps the white fur & dark headphone arch crisp against space */}
      <pointLight position={[-3.2, 3.6, -2.6]} intensity={1.15} color="#9eb4ff" />
      <pointLight position={[0, -2, 2.5]} intensity={0.3} color="#ffb4e1" />

      <Stars />

      <group ref={world}>
        <group ref={asteroidGroup}>
          <Asteroid />
          <Road />

          {/* Bear sitting on the asteroid (home scene) — framed in bottom-left */}
          <group ref={bearOnAsteroid} position={[0, 0.94, 0.05]} scale={1.15}>
            <Bear progressRef={progressRef} walkingRef={walkingRef} mode="sit" />
          </group>

          {/* Walking bear (works scene) */}
          <group ref={walkingBear} position={[-0.75, 0.96, 0.55]} scale={0.32} visible={false}>
            <Bear progressRef={progressRef} walkingRef={walkingRef} mode="walk" />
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


function PixelationEffect({ pixelSize = 4 }: { pixelSize?: number }) {
  const { gl, scene, camera, size } = useThree();

  const { target, material, quadScene, quadCamera } = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rt.texture.generateMipmaps = false;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: rt.texture },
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

    return { target: rt, material: mat, quadScene: postScene, quadCamera: postCamera };
  }, []);

  useEffect(() => {
    const width = Math.max(1, Math.floor(size.width / pixelSize));
    const height = Math.max(1, Math.floor(size.height / pixelSize));
    target.setSize(width, height);
  }, [size, pixelSize, target]);

  useEffect(() => {
    return () => {
      target.dispose();
      material.dispose();
      quadScene.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        mesh.geometry.dispose();
      });
    };
  }, [target, material, quadScene]);

  useFrame(() => {
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);

    gl.setRenderTarget(null);
    gl.clear();
    gl.render(quadScene, quadCamera);
  }, 1);

  return null;
}

export default function PortfolioScene({ progressRef, activeProjectRef, onProjectHover }: SceneProps) {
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
        />
        <PixelationEffect pixelSize={4} />
      </Suspense>
    </Canvas>
  );
}
