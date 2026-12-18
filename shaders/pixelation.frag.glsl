precision highp float;

uniform sampler2D tDiffuse;
uniform sampler2D tBear;
uniform vec2 uResolution;
uniform float uPixelSize;       // Environment pixelation (1.0 at Home; ramps during Scene 1/5 scroll)
uniform float uQuantize;
uniform float uBearActive;      // 1.0 during Bear-only intro reveal, 0.0 once settled
uniform float uBearPixelSize;   // Large square pixels -> 1.0 smooth 3D (ONLY affects the Bear!)
uniform float uBearOpacity;     // 0.0 -> 1.0 fade-in as the bear materializes
varying vec2 vUv;

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 envUv = vUv;

  // Permanent crisp square retro pixelation across the 3D screen
  if (uPixelSize > 1.05) {
    vec2 snappedEnv = (floor((vUv * res) / uPixelSize) + 0.5) * uPixelSize;
    envUv = clamp(snappedEnv / res, vec2(0.001), vec2(0.999));
  }

  vec4 envTex = texture2D(tDiffuse, envUv);
  vec3 outRgb = envTex.rgb;

  // Subtle retro color quantization only during the 3D <-> Pixel-Art RPG scroll bridge
  if (uQuantize > 0.001) {
    float levels = mix(36.0, 14.0, clamp(uQuantize, 0.0, 1.0));
    vec3 quant = floor(outRgb * levels + 0.5) / levels;
    outRgb = mix(outRgb, quant, uQuantize * 0.65);
  }

  // Isolated Bear-only progressive pixel-to-3D materialization pass:
  // Uses exact 1:1 square pixel cells sampled ONLY from the transparent bear layer.
  if (uBearActive > 0.5 && uBearOpacity > 0.001) {
    vec2 bearUv = vUv;
    float pSize = max(1.0, uBearPixelSize);

    if (pSize > 1.05) {
      // Exact square pixels in screen pixel coordinates regardless of viewport aspect ratio
      vec2 pixelCoord = vUv * res;
      vec2 snapped = (floor(pixelCoord / pSize) + 0.5) * pSize;
      bearUv = clamp(snapped / res, vec2(0.001), vec2(0.999));
    }

    vec4 bearTex = texture2D(tBear, bearUv);

    // Crisp pixel-block alpha edge while heavily pixelated, smoothly relaxing to antialiased alpha at 1px
    float blockyMix = smoothstep(2.0, 10.0, pSize);
    float crispAlpha = step(0.18, bearTex.a);
    float alpha = mix(bearTex.a, crispAlpha, blockyMix) * uBearOpacity;

    // Premultiply-safe color recovery + subtle cosmic render-in shimmer when blocks are large
    vec3 bearRgb = bearTex.a > 0.005 ? bearTex.rgb / bearTex.a : vec3(0.0);
    float shimmer = blockyMix * 0.14 * uBearOpacity;
    bearRgb += vec3(0.18, 0.14, 0.34) * shimmer;

    outRgb = mix(outRgb, bearRgb, clamp(alpha, 0.0, 1.0));
  }

  gl_FragColor = vec4(outRgb, 1.0);
  #include <colorspace_fragment>
}
