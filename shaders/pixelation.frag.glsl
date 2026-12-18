precision highp float;

uniform sampler2D tDiffuse;
uniform sampler2D tBear;
uniform vec2 uResolution;
uniform float uPixelSize;       // Permanent retro 4px pixelation (ramps during Scene 1/5 scroll)
uniform float uQuantize;
uniform float uBearActive;      // 1.0 when Bear is rendered on isolated Layer 1 (intro OR click burst)
uniform float uBearPixelSize;   // Base square pixel size for the bear layer (52 -> 4 in intro; 4 on click)
uniform float uBearOpacity;     // 0.0 -> 1.0 fade-in during intro; 1.0 on click
uniform vec2 uClickUv;          // Screen UV of last click on the bear
uniform float uClickStrength;   // 1.0 -> 0.0 decaying intensity of localized bear-only click pixelation
uniform float uClickRadius;     // Aspect-corrected radius of the small pixelated patch on the bear
uniform float uBlackout;        // 0.0 -> 1.0 dramatic blackout veil during fast spin -> pixel game warp
varying vec2 vUv;

float cellHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 envUv = vUv;

  // Permanent crisp square retro pixelation across the 3D environment (Layer 0)
  // NEVER affected by the bear click burst or bear intro pixelation!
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

  // Isolated Bear Layer (Layer 1):
  // - Normal state: matches the permanent 4px retro pixelation cleanly
  // - Intro reveal: 52px -> 4px strictly on Layer 1
  // - Click burst: localized 40px -> 4px clipped strictly inside the bear's silhouette (zero bg bleed!)
  if (uBearActive > 0.5 && uBearOpacity > 0.001) {
    vec2 pixelCoord = vUv * res;
    vec4 baseBear = texture2D(tBear, envUv);
    float pSize = max(1.0, uBearPixelSize);
    float clickShimmer = 0.0;
    bool inClickBurst = false;

    // Only apply the extra-large click pixelation strictly inside the bear's own silhouette
    if (uClickStrength > 0.005 && uClickRadius > 0.001 && baseBear.a > 0.1) {
      float aspect = res.x / res.y;
      float burstSize = mix(max(uPixelSize, 4.0), 40.0, pow(uClickStrength, 1.35));

      vec2 burstCellIdx = floor(pixelCoord / burstSize);
      vec2 burstCenterUv = clamp(((burstCellIdx + 0.5) * burstSize) / res, vec2(0.001), vec2(0.999));
      vec2 delta = (burstCenterUv - uClickUv) * vec2(aspect, 1.0);
      float dist = length(delta);
      float edgeJitter = (cellHash(burstCellIdx) - 0.5) * 0.03;

      if (dist + edgeJitter < uClickRadius) {
        pSize = max(pSize, burstSize);
        clickShimmer = smoothstep(0.15, 1.0, uClickStrength) * 0.14;
        inClickBurst = true;
      }
    }

    vec2 bearUv = vUv;
    if (pSize > 1.05) {
      vec2 snapped = (floor(pixelCoord / pSize) + 0.5) * pSize;
      bearUv = clamp(snapped / res, vec2(0.001), vec2(0.999));
    }

    vec4 bearTex = texture2D(tBear, bearUv);

    // If a large click-burst cell center happened to land on transparent space outside the bear,
    // fall back to the bear's normal color at this pixel so there's never a hole or bg bleed.
    if (inClickBurst && bearTex.a < 0.18) {
      bearTex = baseBear;
    }

    float blockyMix = smoothstep(2.0, 10.0, pSize);
    float crispAlpha = step(0.18, bearTex.a);
    float alpha = mix(bearTex.a, crispAlpha, blockyMix) * uBearOpacity;

    vec3 bearRgb = bearTex.a > 0.005 ? bearTex.rgb / bearTex.a : vec3(0.0);
    float introShimmer = uBearPixelSize > 5.5 ? blockyMix * 0.14 * uBearOpacity : 0.0;
    bearRgb += vec3(0.18, 0.14, 0.34) * max(introShimmer, clickShimmer);

    outRgb = mix(outRgb, bearRgb, clamp(alpha, 0.0, 1.0));
  }

  // Dramatic stepped pixel-blackout transition into the RPG game (like GBC area warp)
  if (uBlackout > 0.001) {
    float blackoutFade = smoothstep(0.0, 1.0, uBlackout);
    outRgb = mix(outRgb, vec3(0.002, 0.001, 0.005), blackoutFade);
  }

  gl_FragColor = vec4(outRgb, 1.0);
  #include <colorspace_fragment>
}
