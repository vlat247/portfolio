precision highp float;

varying float vBright;

void main() {
  // Square point sprites (no circular mask) keep the retro pixel look.
  vec3 warm = vec3(1.0, 0.96, 0.88);
  vec3 cool = vec3(0.62, 0.68, 0.92);
  vec3 color = mix(cool, warm, vBright);

  gl_FragColor = vec4(color * vBright, 1.0);
  #include <colorspace_fragment>
}
