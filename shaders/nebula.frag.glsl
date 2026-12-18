precision highp float;

uniform float uTime;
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
    p *= 2.0;
    amplitude *= 0.5;
  }
  return value;
}

// Compact 4x4 Bayer ordered dither (0..~0.94), no lookup arrays.
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

void main() {
  vec2 uv = vUv;
  float t = uTime * 0.008;

  // Two drifting cloud layers, scaled up so more detail crosses the view.
  vec2 p = vec2(uv.x * 5.0, uv.y * 3.2);
  float cloudA = fbm(p + vec2(t, -t * 0.35));
  float cloudB = fbm(p * 1.9 + vec2(4.0, 1.7) - vec2(t * 0.45, t * 0.15));

  // Broad vertical gradient + a soft upper glow give the sky some direction.
  float vertical = mix(0.15, 0.75, uv.y);
  float glow = 1.0 - smoothstep(0.05, 0.62, distance(uv, vec2(0.5, 0.6)));

  float field = cloudA * 0.42 + cloudB * 0.18 + vertical * 0.24 + glow * 0.24;

  // Ordered dither, quantized in the low-res target so the stipple stays chunky.
  float dither = (bayer4(gl_FragCoord.xy) - 0.47) * (1.0 / 9.0);
  field += dither;

  // Posterize into distinct dark bands.
  float levels = 9.0;
  float bands = floor(clamp(field, 0.0, 1.0) * levels) / (levels - 1.0);

  // Authored as display colours, stored as linear values so the pixelation
  // pass applies the sRGB conversion exactly once.
  vec3 black = vec3(0.0006, 0.0004, 0.0013);
  vec3 navy = vec3(0.0018, 0.0012, 0.0044);
  vec3 purple = vec3(0.0068, 0.0037, 0.0142);
  vec3 violet = vec3(0.0150, 0.0080, 0.0310);

  // Hard steps keep the bands readable; the Bayer dither softens their edges.
  vec3 color = black;
  color = mix(color, navy, step(0.16, bands));
  color = mix(color, purple, step(0.42, bands));
  color = mix(color, violet, step(0.72, bands));

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
