precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPixelSize;
uniform float uScroll;
uniform vec2 uFlightDrift;
uniform vec4 uWaves[4];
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
    p = p * 2.02 + vec2(1.7, 9.2);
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

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 screenUv = gl_FragCoord.xy / res;
  float aspect = res.x / res.y;

  vec2 aspectUv = vec2((screenUv.x - 0.5) * aspect, screenUv.y - 0.5);
  vec2 pointerAspect = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);
  vec2 toCursor = aspectUv - pointerAspect;
  float cursorDist = length(toCursor);

  float t = uTime * 0.22;

  // Whole-screen continuously drifting cosmic nebula clouds (tracks 2D flight heading including 360 loop!)
  vec2 flightPan = vec2(uFlightDrift.x * 0.25 + uScroll * 1.35, uFlightDrift.y * 0.25 - uScroll * 0.26);
  vec2 cloudCoord = aspectUv * 1.85 + flightPan;

  // Two counter-drifting domain-warped FBM layers flowing across the ENTIRE viewport
  float warpA = fbm(cloudCoord + vec2(t * 0.45, -t * 0.28));
  float warpB = fbm(cloudCoord * 1.35 + vec2(warpA * 1.6 - t * 0.35, -warpA * 1.1 + t * 0.24));
  float warpC = fbm(cloudCoord * 2.1 + vec2(-t * 0.28, t * 0.32));

  // Two broad wandering nebula swells drifting smoothly all across the screen
  vec2 wanderA = vec2(sin(t * 0.42) * 0.65 * aspect, cos(t * 0.31) * 0.42);
  vec2 wanderB = vec2(cos(t * 0.36 + 2.1) * 0.6 * aspect, sin(t * 0.44 + 1.3) * 0.4);
  float driftSwellA = exp(-dot(aspectUv - wanderA, aspectUv - wanderA) * 1.6) * 0.28;
  float driftSwellB = exp(-dot(aspectUv - wanderB, aspectUv - wanderB) * 1.8) * 0.24;

  // Small, whisper-subtle cursor dither lift (~1 step softly grazing nearby Bayer dots)
  float pointerHint = exp(-cursorDist * cursorDist * 28.0) * 0.085;

  // Subtle expanding click dither ring (up to 4 simultaneous waves)
  float waveField = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 w = uWaves[i];
    if (w.w > 0.001) {
      vec2 waveAspect = vec2((w.x - 0.5) * aspect, w.y - 0.5);
      float dist = length(aspectUv - waveAspect);
      float tWave = clamp(w.z, 0.0, 1.0);

      float radius = 0.02 + pow(tWave, 0.78) * 0.58;
      float delta = dist - radius;
      float ringWidth = mix(0.036, 0.075, tWave);

      float fadeIn = smoothstep(0.0, 0.06, tWave);
      float fadeOut = pow(1.0 - tWave, 1.6);
      float ring = exp(-(delta * delta) / (ringWidth * ringWidth));

      waveField += ring * 0.105 * fadeIn * fadeOut * w.w;
    }
  }

  // Full-screen moving dither field
  float field =
    smoothstep(0.14, 0.88, warpB) * 0.56 +
    smoothstep(0.22, 0.84, warpC) * 0.18 +
    driftSwellA +
    driftSwellB +
    pointerHint +
    waveField;

  // Very gentle edge soften so dithered clouds still flow cleanly into every corner
  float vignette = smoothstep(1.85, 0.25, length(aspectUv * vec2(0.75, 0.95)));
  field *= mix(0.76, 1.0, vignette);

  // Pixel-grid-locked 8x8 Bayer ordered dithering
  float cellSize = max(3.0, uPixelSize);
  vec2 ditherCoord = floor(gl_FragCoord.xy / cellSize);
  float dither = bayer8(ditherCoord) - 0.5;

  float steps = 8.0;
  float dithered = clamp(field + dither * (0.96 / steps), 0.0, 1.0);
  float band = floor(dithered * steps) / (steps - 1.0);

  // Multi-axis hue blending across the same cosmic indigo/violet/plum/iris palette
  float pWorks = smoothstep(0.16, 0.38, uScroll) * (1.0 - smoothstep(0.45, 0.62, uScroll));
  float pStack = smoothstep(0.44, 0.60, uScroll) * (1.0 - smoothstep(0.68, 0.82, uScroll));
  float pContact = smoothstep(0.80, 0.96, uScroll);

  float hueWarm = clamp(warpA * 0.72 + pointerHint * 1.2 + screenUv.x * 0.2, 0.0, 1.0);
  float hueIris = clamp(warpC * 0.85 + screenUv.y * 0.25, 0.0, 1.0);

  // 8-stop rich deep-space palette (obsidian -> navy -> royal indigo -> plum -> iris -> orchid -> amethyst)
  vec3 c0 = srgbToLinear(vec3(0.016, 0.010, 0.034)); // #040309 deep cosmic void
  vec3 c1 = srgbToLinear(vec3(0.032, 0.022, 0.074)); // #080613 abyssal blue-black
  vec3 c2 = srgbToLinear(mix(vec3(0.048, 0.038, 0.125), vec3(0.068, 0.034, 0.122), hueWarm)); // ultramarine / dark plum
  vec3 c3 = srgbToLinear(mix(vec3(0.072, 0.056, 0.185), vec3(0.105, 0.048, 0.180), hueWarm)); // midnight indigo / twilight violet
  vec3 c4 = srgbToLinear(
    mix(
      mix(vec3(0.095, 0.088, 0.255), vec3(0.145, 0.064, 0.240), hueWarm),
      vec3(0.110, 0.078, 0.275),
      hueIris * 0.45
    )
  ); // sapphire / royal amethyst / deep iris
  vec3 c5 = srgbToLinear(
    mix(
      mix(vec3(0.130, 0.128, 0.325), vec3(0.205, 0.088, 0.305), hueWarm),
      vec3(0.165, 0.105, 0.345),
      hueIris * 0.5
    )
  ); // twilight periwinkle / berry-plum / dusty iris
  vec3 c6 = srgbToLinear(
    mix(vec3(0.175, 0.168, 0.400), vec3(0.275, 0.122, 0.385), hueWarm)
  ); // soft cosmic lavender / muted orchid
  vec3 c7 = srgbToLinear(
    mix(vec3(0.235, 0.225, 0.485), vec3(0.345, 0.165, 0.460), hueWarm)
  ); // rare subtle nebula peak

  // Subtle chapter palette shifts during rocket flight
  c4 = mix(c4, srgbToLinear(vec3(0.088, 0.135, 0.295)), pWorks * 0.45);
  c5 = mix(c5, srgbToLinear(vec3(0.115, 0.175, 0.315)), pStack * 0.48);
  c5 = mix(c5, srgbToLinear(vec3(0.225, 0.108, 0.245)), pContact * 0.45);
  c6 = mix(c6, srgbToLinear(vec3(0.295, 0.145, 0.310)), pContact * 0.4);

  vec3 color = c0;
  color = mix(color, c1, step(0.13, band));
  color = mix(color, c2, step(0.27, band));
  color = mix(color, c3, step(0.41, band));
  color = mix(color, c4, step(0.55, band));
  color = mix(color, c5, step(0.69, band));
  color = mix(color, c6, step(0.83, band));
  color = mix(color, c7, step(0.95, band));

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
