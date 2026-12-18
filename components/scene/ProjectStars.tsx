"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { projects } from "@/lib/projects";

type StarFlightSpec = {
  passP: number;
  offsetY: number;
  z: number;
  twinklePhase: number;
  twinkleRate: number;
  scale: number;
};

// Unified celestial starlight color for the entire constellation (stars + connecting threads)
const CONSTELLATION_COLOR = "#dfe8ff";
const CONSTELLATION_BASE_Y = 0.98;
const CONSTELLATION_SPEED = 88.0;

// All 6 stars sit in 3 subtle background depth layers positioned high in the upper sky
// and low in the lower sky so the bear & rocket fly cleanly through the open middle corridor!
const STAR_SLOTS: StarFlightSpec[] = [
  { passP: 0.292, offsetY: 1.68, z: -1.48, twinklePhase: 0.0, twinkleRate: 2.7, scale: 0.82 },
  { passP: 0.31, offsetY: 2.45, z: -3.28, twinklePhase: 1.4, twinkleRate: 3.3, scale: 0.72 },
  { passP: 0.336, offsetY: -1.78, z: -2.18, twinklePhase: 2.5, twinkleRate: 2.5, scale: 0.85 },
  { passP: 0.354, offsetY: -2.55, z: -3.68, twinklePhase: 3.7, twinkleRate: 3.1, scale: 0.7 },
  { passP: 0.381, offsetY: 1.82, z: -1.56, twinklePhase: 4.9, twinkleRate: 2.8, scale: 0.84 },
  { passP: 0.399, offsetY: -1.85, z: -2.68, twinklePhase: 5.8, twinkleRate: 3.4, scale: 0.76 },
];

// Single continuous constellation thread connecting stars one-to-one (0 -> 1 -> 2 -> 3 -> 4 -> 5)
const CONSTELLATION_EDGES: readonly [number, number, number][] = [
  [0, 1, 1.0],
  [1, 2, 1.0],
  [2, 3, 1.0],
  [3, 4, 1.0],
  [4, 5, 1.0],
];

const STAR_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Real astronomical shining star profile (strictly circular mask — zero square clipping)
const STAR_FRAG = `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uHover;
  uniform float uTwinkle;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);

    float edgeMask = smoothstep(0.98, 0.52, r);
    if (edgeMask <= 0.001) discard;

    // 1. Bright pinpoint white stellar nucleus
    float coreRadius = mix(115.0, 80.0, uHover);
    float core = exp(-r * r * coreRadius);

    // 2. Soft astronomical inner corona
    float corona = exp(-r * r * mix(16.5, 11.5, uHover)) * mix(0.42, 0.68, uHover);

    // 3. Crisp tapered horizontal & vertical diffraction spikes
    float spikeLen = mix(0.72, 0.92, uHover) * (0.92 + 0.1 * uTwinkle);
    float spikeFallX = smoothstep(spikeLen, 0.0, abs(p.x));
    float spikeFallY = smoothstep(spikeLen, 0.0, abs(p.y));
    float spikeH = exp(-abs(p.y) * mix(35.0, 26.0, uHover)) * pow(spikeFallX, 1.7);
    float spikeV = exp(-abs(p.x) * mix(35.0, 26.0, uHover)) * pow(spikeFallY, 1.7);

    // 4. Delicate 45-degree secondary sparkle rays
    vec2 d = vec2(p.x + p.y, p.x - p.y) * 0.70710678;
    float diagLen = spikeLen * 0.5;
    float diagH = exp(-abs(d.y) * 45.0) * pow(smoothstep(diagLen, 0.0, abs(d.x)), 1.9);
    float diagV = exp(-abs(d.x) * 45.0) * pow(smoothstep(diagLen, 0.0, abs(d.y)), 1.9);

    float spikes = (spikeH + spikeV) * 0.82 + (diagH + diagV) * 0.32;

    float intensity = (core * 1.45 + corona + spikes * (0.85 + 0.25 * uTwinkle)) * edgeMask;
    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);

    float whiteMix = clamp(core * 1.25 + spikes * 0.55, 0.0, 1.0);
    vec3 starRgb = mix(uColor, vec3(1.0, 0.99, 0.97), whiteMix);

    gl_FragColor = vec4(starRgb * (1.0 + uHover * 0.28), alpha);
  }
`;

// Delicate glowing constellation thread connecting adjacent stars
const THREAD_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const THREAD_FRAG = `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    // Taper gently away from both star centers so threads kiss the stars cleanly
    float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float across = abs(vUv.y - 0.5) * 2.0;
    float lineCore = exp(-across * across * 6.5) * smoothstep(1.0, 0.35, across);

    // Subtle shimmering starlight flow along the constellation thread
    float shimmer = 0.84 + 0.16 * sin(vUv.x * 16.0 - uTime * 1.4);
    float alpha = endFade * lineCore * shimmer * uOpacity;
    if (alpha <= 0.002) discard;

    gl_FragColor = vec4(uColor, alpha);
  }
`;

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function ProjectStars({
  progressRef,
  selectedProjectId,
  onSelectProject,
}: {
  progressRef: React.MutableRefObject<number>;
  rocketGroupRef?: React.MutableRefObject<THREE.Group | null>;
  selectedProjectId: string | null;
  onSelectProject: (id: string) => void;
}) {
  const { size, camera } = useThree();
  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const starQuadRefs = useRef<(THREE.Mesh | null)[]>([]);
  const threadRefs = useRef<(THREE.Mesh | null)[]>([]);
  const hoverAmountsRef = useRef<number[]>(projects.map(() => 0));
  const hoveredIdRef = useRef<string | null>(null);
  const selectedIdRef = useRef<string | null>(selectedProjectId);

  // Scratch vectors & matrix for zero-allocation constellation thread alignment
  const starPosRef = useRef<THREE.Vector3[]>(projects.map(() => new THREE.Vector3()));
  const starPresenceRef = useRef<number[]>(projects.map(() => 0));
  const scratchMid = useRef(new THREE.Vector3());
  const scratchDir = useRef(new THREE.Vector3());
  const scratchToCam = useRef(new THREE.Vector3());
  const scratchUp = useRef(new THREE.Vector3());
  const scratchFwd = useRef(new THREE.Vector3());
  const scratchBasis = useRef(new THREE.Matrix4());

  useEffect(() => {
    selectedIdRef.current = selectedProjectId;
  }, [selectedProjectId]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  const assets = useMemo(() => {
    const starQuadGeo = new THREE.PlaneGeometry(1.18, 1.18);
    const threadGeo = new THREE.PlaneGeometry(1, 1);
    const hitGeo = new THREE.SphereGeometry(0.46, 10, 8);
    const hitMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
    });

    const unifiedColor = new THREE.Color(CONSTELLATION_COLOR);

    const items = projects.map((project, idx) => {
      const slot = STAR_SLOTS[idx % STAR_SLOTS.length];
      const starMat = new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: {
          uColor: { value: unifiedColor.clone() },
          uOpacity: { value: 0.0 },
          uHover: { value: 0.0 },
          uTwinkle: { value: 0.5 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      return { project, slot, starMat };
    });

    const threadMats = CONSTELLATION_EDGES.map(() => {
      return new THREE.ShaderMaterial({
        vertexShader: THREAD_VERT,
        fragmentShader: THREAD_FRAG,
        uniforms: {
          uColor: { value: unifiedColor.clone() },
          uOpacity: { value: 0.0 },
          uTime: { value: 0.0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
    });

    return { starQuadGeo, threadGeo, hitGeo, hitMat, items, threadMats };
  }, []);

  useEffect(() => {
    return () => {
      assets.starQuadGeo.dispose();
      assets.threadGeo.dispose();
      assets.hitGeo.dispose();
      assets.hitMat.dispose();
      for (const item of assets.items) {
        item.starMat.dispose();
      }
      for (const mat of assets.threadMats) {
        mat.dispose();
      }
    };
  }, [assets]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const p = clamp01(progressRef.current);
    const t = state.clock.elapsedTime;
    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.9;
    const tanHalfFov = Math.tan((42 * Math.PI) / 360);

    const sectionActive = p > 0.16 && p < 0.54;
    const camX = camera.position.x;
    const camZ = camera.position.z;

    const hoverAmounts = hoverAmountsRef.current;
    const starPositions = starPosRef.current;
    const starPresences = starPresenceRef.current;

    for (let i = 0; i < projects.length; i++) {
      const grp = groupRefs.current[i];
      if (!grp) continue;

      const project = projects[i];
      const slot = STAR_SLOTS[i % STAR_SLOTS.length];
      const rel = slot.passP - p;

      // Subtle background-layer parallax so deeper stars drift slightly slower in 3D space
      const depthParallax = 1.0 + (slot.z + 2.4) * 0.045;
      const x = rel * CONSTELLATION_SPEED * depthParallax;
      const y = CONSTELLATION_BASE_Y + slot.offsetY * (isNarrow ? 0.8 : 1.0);
      const z = slot.z;
      starPositions[i].set(x, y, z);

      if (!sectionActive) {
        grp.visible = false;
        starPresences[i] = 0;
        continue;
      }

      const distToCam = Math.max(1.5, camZ - z);
      const visibleHalfW = distToCam * tanHalfFov * aspect;
      const edgePad = 1.35;
      const relCamX = x - camX;

      if (Math.abs(relCamX) > visibleHalfW + edgePad) {
        grp.visible = false;
        starPresences[i] = 0;
        continue;
      }

      const enterFade = smoothstep(visibleHalfW + edgePad, visibleHalfW - 0.9, relCamX);
      const exitFade = smoothstep(-(visibleHalfW + edgePad), -(visibleHalfW - 0.9), relCamX);
      const presence = enterFade * exitFade;
      starPresences[i] = presence;

      if (presence < 0.005) {
        grp.visible = false;
        continue;
      }

      grp.visible = true;

      const isActive =
        hoveredIdRef.current === project.id || selectedIdRef.current === project.id;
      hoverAmounts[i] += ((isActive ? 1 : 0) - hoverAmounts[i]) * Math.min(1, dt * 10);
      const hoverMix = hoverAmounts[i];

      grp.position.set(x, y, z);

      const twinkle =
        0.5 +
        0.35 * Math.sin(t * slot.twinkleRate + slot.twinklePhase) +
        0.15 * Math.sin(t * slot.twinkleRate * 2.3 + slot.twinklePhase * 1.7);

      // Gentle atmospheric softness for stars sitting in deeper back layers
      const depthBrightness = 1.0 - clamp01((-slot.z - 1.45) / 3.2) * 0.2;
      const baseScale = slot.scale * (isNarrow ? 0.84 : 1.0);
      const activeScale = 1.0 + hoverMix * 0.32;
      grp.scale.setScalar(baseScale * activeScale);

      const quad = starQuadRefs.current[i];
      if (quad) {
        quad.quaternion.copy(camera.quaternion);
        quad.rotateZ(Math.sin(t * 0.45 + slot.twinklePhase) * 0.08);

        const mat = quad.material as THREE.ShaderMaterial;
        mat.uniforms.uOpacity.value =
          presence * depthBrightness * (0.9 + 0.1 * twinkle);
        mat.uniforms.uHover.value = hoverMix;
        mat.uniforms.uTwinkle.value = twinkle;
      }
    }

    // Update constellation threads connecting stars across all 3 background depth layers
    for (let e = 0; e < CONSTELLATION_EDGES.length; e++) {
      const threadMesh = threadRefs.current[e];
      if (!threadMesh) continue;

      if (!sectionActive) {
        threadMesh.visible = false;
        continue;
      }

      const [idxA, idxB, weight] = CONSTELLATION_EDGES[e];
      if (idxA >= projects.length || idxB >= projects.length) {
        threadMesh.visible = false;
        continue;
      }

      const a = starPositions[idxA];
      const b = starPositions[idxB];
      const threadVis = Math.max(starPresences[idxA], starPresences[idxB]);

      if (threadVis < 0.005) {
        threadMesh.visible = false;
        continue;
      }

      const mid = scratchMid.current.addVectors(a, b).multiplyScalar(0.5);
      const dir = scratchDir.current.subVectors(b, a);
      const len = dir.length();
      if (len < 0.001) {
        threadMesh.visible = false;
        continue;
      }
      dir.divideScalar(len);

      // Billboard ribbon around segment axis so the thread always faces the camera cleanly
      const toCam = scratchToCam.current.subVectors(camera.position, mid).normalize();
      const up = scratchUp.current.crossVectors(toCam, dir).normalize();
      const fwd = scratchFwd.current.crossVectors(dir, up).normalize();
      scratchBasis.current.makeBasis(dir, up, fwd);

      const edgeHover = Math.max(hoverAmounts[idxA], hoverAmounts[idxB]);
      const thickness = (0.048 + edgeHover * 0.024) * (0.85 + 0.15 * weight);

      threadMesh.visible = true;
      threadMesh.position.copy(mid);
      threadMesh.quaternion.setFromRotationMatrix(scratchBasis.current);
      threadMesh.scale.set(len, thickness, 1);

      const tMat = threadMesh.material as THREE.ShaderMaterial;
      tMat.uniforms.uTime.value = t;
      tMat.uniforms.uOpacity.value = threadVis * weight * (0.32 + edgeHover * 0.34);
    }
  });

  return (
    <group name="project-constellation">
      {/* Thin glowing threads linking stars into a constellation */}
      {assets.threadMats.map((mat, idx) => (
        <mesh
          key={`thread-${idx}`}
          ref={(el) => {
            threadRefs.current[idx] = el;
          }}
          geometry={assets.threadGeo}
          material={mat}
          visible={false}
          frustumCulled={false}
          renderOrder={1}
        />
      ))}

      {/* Unified-color shining stars sitting in the background sky */}
      {assets.items.map(({ project, starMat }, idx) => (
        <group
          key={project.id}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              starQuadRefs.current[idx] = el;
            }}
            geometry={assets.starQuadGeo}
            material={starMat}
            renderOrder={2}
          />

          <mesh
            geometry={assets.hitGeo}
            material={assets.hitMat}
            onPointerOver={(e) => {
              e.stopPropagation();
              hoveredIdRef.current = project.id;
              document.body.style.cursor = "pointer";
              onSelectProject(project.id);
            }}
            onPointerOut={() => {
              if (hoveredIdRef.current === project.id) {
                hoveredIdRef.current = null;
              }
              document.body.style.cursor = "auto";
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectProject(project.id);
              const targetUrl = project.liveUrl || project.githubUrl;
              if (targetUrl) {
                window.open(targetUrl, "_blank", "noopener,noreferrer");
              }
            }}
          />
        </group>
      ))}
    </group>
  );
}
