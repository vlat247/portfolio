precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uPixelSize;
uniform float uWarmth;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return value;
}

// Crisp 8x8 Bayer ordered dithering (recursive 2x2 -> 4x4 -> 8x8).
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * 0.5 + a.y * a.y * 0.75);
}
float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}
float bayer8(vec2 a) {
  return bayer4(0.5 * a) * 0.25 + bayer2(a);
}

// Convert authored sRGB palette stops into linear space once.
vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 screenUv = gl_FragCoord.xy / res;
  float aspect = res.x / res.y;

  // Aspect-corrected coordinates so glows and gradients stay balanced on every screen.
  vec2 aspectUv = vec2((screenUv.x - 0.5) * aspect, screenUv.y - 0.5);
  vec2 pointerAspect = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);

  float t = uTime * 0.045;

  // Subtle cursor-driven drift + domain-warped deep-space nebula clouds.
  vec2 warpOffset = (uPointer - 0.5) * 0.16;
  vec2 cloudCoord = aspectUv * 2.1 + warpOffset;
  float warpA = fbm(cloudCoord + vec2(t * 0.4, -t * 0.22));
  float warpB = fbm(cloudCoord * 1.55 + vec2(warpA * 1.25, -warpA * 0.85) - vec2(t * 0.25, t * 0.16));

  // Subtle diagonal deep-space gradient (mostly dark void with soft upper-right nebula drift).
  float diagGrad = clamp(screenUv.y * 0.58 + screenUv.x * 0.42, 0.0, 1.0);

  // Faint cool lunar rim halo behind the bottom-left moon & bear.
  vec2 moonAnchor = vec2((0.23 - 0.5) * aspect, 0.36 - 0.5);
  float moonHalo = exp(-dot(aspectUv - moonAnchor, aspectUv - moonAnchor) * 4.2) * 0.22;

  // Distant moody nebula pocket in the upper-right cosmos.
  vec2 nebulaAnchor = vec2((0.76 - 0.5) * aspect, 0.74 - 0.5);
  float nebulaBloom = exp(-dot(aspectUv - nebulaAnchor, aspectUv - nebulaAnchor) * 2.4) * 0.34;

  // Cursor-responsive dark-nebula glow that gently awakens nearby Bayer dither bands.
  float pointerDistSq = dot(aspectUv - pointerAspect, aspectUv - pointerAspect);
  float pointerGlow = exp(-pointerDistSq * 6.5) * 0.28;

  // Keep overall scalar field low so outer space stays deep, dark, and starry.
  float field =
    diagGrad * 0.18 +
    smoothstep(0.28, 0.85, warpB) * 0.34 +
    moonHalo +
    nebulaBloom * (0.5 + warpA * 0.65) +
    pointerGlow;

  // Deep space edge vignette.
  float vignette = smoothstep(1.32, 0.18, length(aspectUv * vec2(0.84, 1.08)));
  field *= mix(0.45, 1.0, vignette);

  // Lock 8x8 Bayer dither strictly to the active pixelation grid.
  float cellSize = max(3.0, uPixelSize);
  vec2 ditherCoord = floor(gl_FragCoord.xy / cellSize);
  float dither = bayer8(ditherCoord) - 0.5;

  float steps = 6.0;
  float dithered = clamp(field + dither * (0.95 / steps), 0.0, 1.0);
  float band = floor(dithered * steps) / (steps - 1.0);

  // Subtle hue variation between deep cosmic navy-indigo and dark nebula plum.
  float hueShift = clamp(warpA * 0.65 + pointerGlow * 1.1 + screenUv.x * 0.2, 0.0, 1.0);

  vec3 c0 = srgbToLinear(vec3(0.018, 0.011, 0.038)); // #05030a deep void black-violet
  vec3 c1 = srgbToLinear(vec3(0.038, 0.024, 0.085)); // #0a0616 dark space navy
  vec3 c2 = srgbToLinear(vec3(0.068, 0.042, 0.148)); // #110b26 midnight indigo
  vec3 c3 = srgbToLinear(mix(vec3(0.088, 0.072, 0.220), vec3(0.125, 0.058, 0.225), hueShift)); // deep indigo / dark violet
  vec3 c4 = srgbToLinear(mix(vec3(0.135, 0.115, 0.315), vec3(0.195, 0.088, 0.310), hueShift)); // cosmic nebula glow
  vec3 c5 = srgbToLinear(mix(vec3(0.205, 0.180, 0.425), vec3(0.290, 0.135, 0.420), hueShift)); // subtle dither peak

  // Gentle warm dusk shift when arriving at the Cozy 3D Home (Scene 5-6).
  if (uWarmth > 0.001) {
    vec3 warmDusk = srgbToLinear(vec3(0.22, 0.12, 0.19));
    c3 = mix(c3, warmDusk * 0.75, uWarmth * 0.35);
    c4 = mix(c4, warmDusk, uWarmth * 0.4);
  }

  vec3 color = c0;
  color = mix(color, c1, step(0.18, band));
  color = mix(color, c2, step(0.38, band));
  color = mix(color, c3, step(0.58, band));
  color = mix(color, c4, step(0.78, band));
  color = mix(color, c5, step(0.94, band));

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
