precision highp float;

varying float vBright;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.005) discard;

  // Square point sprites keep the crisp dotted starfield aesthetic, toned subtly.
  vec3 warm = vec3(0.95, 0.91, 0.85);
  vec3 cool = vec3(0.54, 0.60, 0.86);
  vec3 color = mix(cool, warm, vBright);

  gl_FragColor = vec4(color * vBright * 0.78, vAlpha * 0.82);
  #include <colorspace_fragment>
}
