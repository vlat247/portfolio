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

void main() {
  vec2 uv = vUv * vec2(3.0, 1.6);
  float t = uTime * 0.013;

  float n = fbm(uv + vec2(t, t * 0.35));
  float n2 = fbm(uv * 1.6 - vec2(t * 0.5, t * 0.15));

  vec3 deep = vec3(0.016, 0.011, 0.032);
  vec3 purple = vec3(0.085, 0.042, 0.15);
  vec3 blue = vec3(0.028, 0.042, 0.115);

  vec3 color = mix(deep, purple, smoothstep(0.32, 0.88, n) * 0.75);
  color = mix(color, blue, smoothstep(0.4, 0.9, n2) * 0.3);

  gl_FragColor = vec4(color, 1.0);
}
