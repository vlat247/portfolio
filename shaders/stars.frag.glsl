precision highp float;

varying float vBright;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.005) discard;

  // Square point sprites keep the crisp dotted starfield aesthetic.
  vec3 warm = vec3(1.0, 0.96, 0.88);
  vec3 cool = vec3(0.62, 0.68, 0.92);
  vec3 color = mix(cool, warm, vBright);

  gl_FragColor = vec4(color * vBright, vAlpha);
  #include <colorspace_fragment>
}
