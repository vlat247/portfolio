uniform float uTime;

attribute float aSize;
attribute float aPhase;
attribute float aBright;

varying float vBright;

void main() {
  // Gentle twinkle, never fully dark so the field stays readable.
  vBright = aBright * (0.82 + 0.18 * sin(uTime * 1.4 + aPhase));

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Fixed pixel size in the low-resolution render target. No size attenuation:
  // stars stay crisp squares after nearest-neighbour upscaling.
  gl_PointSize = aSize;
}
