uniform float uTime;
uniform float uBirth;       // 0 -> 1: stars gradually appear
uniform float uOrbitPhase;  // smoothly decelerating accumulated orbit angle
uniform float uSettle;      // 0 -> 1: stars fly from orbit into exact Home positions
uniform vec3 uOrbitCenter;  // world-space screen center for orbital swirl

attribute float aSize;
attribute float aPhase;
attribute float aBright;
attribute vec3 aOrbit;      // x = orbit radius, y = angular speed, z = plane tilt
attribute float aBirthDelay;

varying float vBright;
varying float vAlpha;

float clamp01(float v) {
  return min(1.0, max(0.0, v));
}

float smooth01(float e0, float e1, float x) {
  float t = clamp01((x - e0) / max(0.0001, e1 - e0));
  return t * t * (3.0 - 2.0 * t);
}

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

void main() {
  // During the orbital loading screen, show only a curated subset (~20%) of stars
  // so the vortex stays minimal and dreamy; remaining sky-dome stars fade in as they settle.
  float isOrbitStar = step(aBirthDelay, 0.22);
  float orbitBirth = smooth01(aBirthDelay * 2.8, aBirthDelay * 2.8 + 0.38, uBirth) * isOrbitStar;
  float settleFadeIn = smooth01(0.25, 0.92, uSettle) * (1.0 - isOrbitStar);
  float appear = clamp01(orbitBirth + settleFadeIn);

  // Orbit position around the screen center at per-star radius, speed, and tilt
  float r = aOrbit.x;
  float speed = aOrbit.y;
  float tilt = aOrbit.z;
  float angle = aPhase + uOrbitPhase * speed;

  vec3 orbitOffset = vec3(
    cos(angle) * r,
    sin(angle) * r * cos(tilt),
    sin(angle) * r * sin(tilt) - 3.6
  );
  vec3 orbitPos = uOrbitCenter + orbitOffset;

  // Staggered per-star settling directly into each star's exact final Home position
  float settleStart = aBirthDelay * 0.22;
  float starSettle = smooth01(settleStart, settleStart + 0.78, uSettle);
  float eased = easeInOutCubic(starSettle);

  // Subtle tangential spiral arc while traveling from orbit to final Home coordinate
  vec3 pos = mix(orbitPos, position, eased);

  // Gentle twinkle, never fully dark once born
  vBright = aBright * (0.82 + 0.18 * sin(uTime * 1.4 + aPhase));
  vAlpha = appear;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Size stars to match the permanent 4px screen pixel grid cleanly
  gl_PointSize = aSize * mix(4.5, 4.0, eased) * step(0.005, appear);
}
