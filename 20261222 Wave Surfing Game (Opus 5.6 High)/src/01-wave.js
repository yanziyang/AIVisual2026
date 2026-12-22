// ---------------------------------------------------------------------------
// The wave. One analytic description, written in scalar GLSL. The GPU compiles
// it as is; the CPU physics runs the same text translated to JavaScript, so the
// surfer always stands exactly on the water that is drawn.
//
// Cross-section, from sea to shore:  back -> crest -> lip top -> lip tip ->
// lip underside -> wall -> flat.  "ph" is the breaking phase at a point along
// the crest: < 0 still green, 0 lip starts to throw, ~1 lip lands (tube),
// > 2 the tube has collapsed to white water.
// ---------------------------------------------------------------------------
const WAVE_SRC = `
const float LAM = 100.0;
const float HALF_LAM = 50.0;
const float LPH = 15.0;
float wPh(float z, float zb, float dir) { return dir * (zb - z) / LPH; }
float wHe(float ph, float H) {
  return H * mix(0.6, 1.0, smoothstep(-7.0, -1.0, ph)) * mix(1.0, 0.5, smoothstep(1.9, 3.6, ph));
}
float wF(float ph, float H) { return 2.0 + H * mix(2.7, 1.25, smoothstep(-5.5, -0.2, ph)); }
float wSt(float ph) { return 0.93 * smoothstep(-4.2, 0.1, ph) * (1.0 - 0.6 * smoothstep(2.1, 3.4, ph)); }
float wallX(float q, float F, float st) { return F * mix(q, 1.0 - cos(q * 1.570796), st); }
float wallY(float q, float He, float st) {
  return He * mix(0.5 + 0.5 * cos(q * 3.141593), 1.0 - sin(q * 1.570796), st);
}
float dipY(float u, float F, float He) {
  float k = (u - F) / (0.6 * F);
  float b = max(0.0, 1.0 - k * k);
  return -0.07 * He * b * b;
}
float backY(float u, float He) {
  float c = cos(1.570796 * clamp(u / 48.0, -1.0, 1.0));
  return He * c * c;
}
float lipXL(float F) { return 0.80 * F; }
float lipQs(float ph) { return 0.22 * smoothstep(0.0, 0.4, ph); }
float lipXt(float ph, float F) { return lipXL(F) * pow(clamp(ph / 1.05, 0.0, 1.0), 0.72); }
float lipY(float X, float F, float He) {
  float k = X / lipXL(F);
  return He * (1.0 + 0.10 * k - 1.14 * k * k);
}
float crestOff(float z, float seed) {
  return 3.2 * sin(z * 0.019 + seed) + 1.3 * sin(z * 0.047 + seed * 2.3);
}
float offW(float u) { return 1.0 - smoothstep(26.0, 48.0, abs(u)); }
float matBack(float u, float F) { float k = 1.0 + u / HALF_LAM; return u + 0.3 * F * k * k; }
float matWall(float q, float F) { return F * (0.3 + 0.7 * q); }
float chopY(float x, float z, float t) {
  return 0.17 * sin(x * 0.31 + z * 0.12 + t * 1.1) + 0.13 * sin(x * 0.21 - z * 0.37 + t * 1.3)
       + 0.09 * sin(x * 0.67 + z * 0.49 - t * 1.7) + 0.06 * sin(x * 1.13 - z * 0.83 + t * 2.1)
       + 0.24 * sin(x * 0.09 + z * 0.07 + t * 0.6);
}
`;

// Scalar GLSL -> JavaScript. Only what WAVE_SRC uses.
const Wave = (() => {
  const js = WAVE_SRC
    .replace(/const float (\w+)/g, 'const $1')
    .replace(/float (\w+)\(([^)]*)\)\s*\{/g, (_, n, a) => `function ${n}(${a.replace(/float /g, '')}) {`)
    .replace(/\bfloat (\w+)\s*=/g, 'let $1 =');
  const names = [...js.matchAll(/(?:function|const) (\w+)/g)].map(m => m[1]);
  return new Function(`
    const {sin, cos, abs, max, min, pow, exp, sqrt, floor} = Math;
    const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
    const mix = (a, b, t) => a + (b - a) * t;
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    ${js}
    return {${names.join(',')}};`)();
})();
