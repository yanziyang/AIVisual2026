// Renderer, textures and the light shared by every material.
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.autoClear = false; renderer.debug.checkShaderErrors = Q.has('debug'); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const gl = renderer.getContext();
const camera = new THREE.PerspectiveCamera(24, 1, 2, 3000), scene = new THREE.Scene();
const LDIR = new THREE.Vector3(-.40, .60, .69).normalize();

// Sand grains: a repeating 5 mm block. r: height of the grain, g: its random number, b: fine roughness, a: soft cloud noise
const GR = 128, grainMM = 5, grainData = new Uint8Array(GR * GR * GR * 4);
(() => {
  const C = 16, cs = GR / C, h = new Float32Array(GR * GR * GR), id = new Uint8Array(GR * GR * GR); const seed = seed_; setSeed(5);
  for (let c = 0; c < C * C * C * 1.7; c++) {        // each grain is a rough stone: a ball cut by random flat faces
    const e = c < C * C * C ? c : rnd() * C * C * C | 0, x = (e % C + rnd()) * cs, y = ((e / C | 0) % C + rnd()) * cs, z = ((e / C / C | 0) + rnd()) * cs, r = cs * (.42 + .62 * Math.pow(rnd(), 1.8)), g = rnd() * 255 | 0, R = Math.ceil(r), cut = [];
    for (let i = 0; i < 7; i++) { const u = rr(-1, 1), t = rnd() * 6.2832, w = Math.sqrt(1 - u * u), d = 1 / (r * rr(.62, .95)); cut.push(w * Math.cos(t) * d, w * Math.sin(t) * d, u * d); }
    for (let k = -R; k <= R; k++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const px = Math.round(x) + i, py = Math.round(y) + j, pz = Math.round(z) + k, X = px - x, Y = py - y, Z = pz - z; let q = Math.sqrt(X * X + Y * Y + Z * Z) / r; for (let i = 0; i < 21; i += 3) { const d = X * cut[i] + Y * cut[i + 1] + Z * cut[i + 2]; if (d > q) q = d; } const v = 1 - q * q; if (v <= 0) continue;
      const n = ((pz & 127) * GR + (py & 127)) * GR + (px & 127); if (v > h[n]) { h[n] = v; id[n] = g; }
    }
  }
  const lat = (n, s) => { const a = new Float32Array(n * n * n).map(() => rnd()); return (x, y, z) => { x *= n / GR; y *= n / GR; z *= n / GR; const i = x | 0, j = y | 0, k = z | 0; let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w); const A = (i, j, k) => a[((k % n) * n + j % n) * n + i % n]; const e = (q, r) => { const p = A(i, q, r); return p + (A(i + 1, q, r) - p) * u; }; const a0 = e(j, k), a1 = e(j + 1, k), b0 = e(j, k + 1), b1 = e(j + 1, k + 1), f = a0 + (a1 - a0) * v; return f + (b0 + (b1 - b0) * v - f) * w; }; };
  const n4 = lat(4), n8 = lat(8), n16 = lat(16), n32 = lat(32);
  for (let k = 0, n = 0; k < GR; k++) for (let j = 0; j < GR; j++) for (let i = 0; i < GR; i++, n++) {
    grainData[n * 4] = Math.sqrt(h[n]) * 255; grainData[n * 4 + 1] = id[n]; grainData[n * 4 + 2] = (n32(i, j, k) * .6 + rnd() * .4) * 255; grainData[n * 4 + 3] = (n4(i, j, k) * .5 + n8(i, j, k) * .3 + n16(i, j, k) * .2) * 255;
  }
  setSeed(seed);
})();
const vol = (data, w, h, d, format, mips) => { const t = new THREE.Data3DTexture(data, w, h, d); t.format = format; t.type = THREE.UnsignedByteType; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!mips; t.unpackAlignment = 1; t.wrapS = t.wrapT = t.wrapR = mips ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
const grainTex = vol(grainData, GR, GR, GR, THREE.RGBAFormat, true), grainFast = vol(grainData, GR, GR, GR, THREE.RGBAFormat, true), soilT = vol(soilTex, NX, NY, NZ, THREE.RGFormat), occT = vol(occTex, OX, OY, OZ, THREE.RedFormat);
grainFast.minFilter = THREE.LinearMipmapNearestFilter;   // the same grains without blending between detail levels: half the cost, for everything where a step cannot be seen
const overlay = new Uint8Array(MX * MY * 4), overT = new THREE.DataTexture(overlay, MX, MY); overT.magFilter = overT.minFilter = THREE.LinearFilter;   // r: damp, g: scent trail
// Only the few cells that changed are sent to the graphics chip
function uploadSoil() {
  if (soil.all) { soil.all = false; soil.dirty.length = 0; soilT.needsUpdate = true; for (let n = 0; n < occ.length; n++) occTex[n] = occ[n] / 64; occT.needsUpdate = true; return; }
  if (!soil.dirty.length) return;
  const prop = renderer.properties.get(soilT); if (!prop.__webglTexture || soil.dirty.length > 160) { soil.all = true; soil.dirty.length = 0; return; }
  const state = renderer.state; state.activeTexture(gl.TEXTURE7); state.bindTexture(gl.TEXTURE_3D, prop.__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, NX); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, NY);
  for (const [i0, i1, j0, j1, k0, k1] of soil.dirty) {
    gl.texSubImage3D(gl.TEXTURE_3D, 0, i0, j0, k0, i1 - i0 + 1, j1 - j0 + 1, k1 - k0 + 1, gl.RG, gl.UNSIGNED_BYTE, soilTex, ((k0 * NY + j0) * NX + i0) * 2);
    for (let k = k0 >> 2; k <= k1 >> 2; k++) for (let j = j0 >> 2; j <= j1 >> 2; j++) for (let i = i0 >> 2; i <= i1 >> 2; i++) { const n = (k * OY + j) * OX + i; occTex[n] = occ[n] / 64; }
  }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); soil.dirty.length = 0; occT.needsUpdate = true;
}
let overAge = 0;
function uploadOverlay(dt) {
  if ((overAge += dt) < .25) return; overAge = 0;
  for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) { const n = j * MX + i, c = (j * 2) * CX + i * 2; overlay[n * 4] = wet[n] * 255; overlay[n * 4 + 1] = 255 * Math.min(1, Math.sqrt(Math.max(trail[c], trail[c + 1], trail[c + CX], trail[c + CX + 1], j < MY - 1 ? trail[c + 2 * CX] : 0, j < MY - 1 ? trail[c + 3 * CX] : 0) / 22)); }
  overT.needsUpdate = true;
}

const SM = 1792, shadowRT = new THREE.WebGLRenderTarget(SM, SM, { depthTexture: new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType), generateMipmaps: false });
shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare; shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = THREE.LinearFilter;
const sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000), G = {
  uSoil: { value: soilT }, uOcc: { value: occT }, uGrain: { value: grainTex }, uGrainF: { value: grainFast }, uOver: { value: overT }, uShadow: { value: shadowRT.depthTexture }, uSun: { value: new THREE.Matrix4() }, uTexel: { value: .1 },
  uPx: { value: .001 }, uScent: { value: 0 }, uTime: { value: 0 }, uCam: { value: camera.position }, uL: { value: LDIR }, uWarm: { value: 1 }
};
const COMMON = `
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
uniform sampler3D uSoil, uOcc, uGrain, uGrainF; uniform sampler2D uOver; uniform sampler2DShadow uShadow; uniform mat4 uSun; uniform vec3 uCam, uL; uniform float uTexel, uPx, uScent, uTime;
const vec3 LO = vec3(${XL}., ${YB}., -${DEPTH}.), SZ = vec3(${W}., ${SOIL + AIR}., ${DEPTH}.);
const vec3 KEY = vec3(3.15, 2.86, 2.42);
vec3 uvw(vec3 p) { return (p - LO) / SZ; }
float occAt(vec3 p) { return p.z > 0. ? 0. : textureLod(uOcc, uvw(p), 0.).r; }
vec3 ambient(vec3 n) {                       // soft light: window side bright and cool, room side warm and dim, table bounce below
  vec3 a = mix(vec3(.30, .24, .19), vec3(.66, .70, .78), n.y * .5 + .5);
  return a * .62 + vec3(.62, .66, .74) * pow(max(dot(n, vec3(-.46, .25, .85)), 0.), 1.5);
}
vec3 env(vec3 r, float rough) {              // what shiny things reflect: a tall window with bars, pale walls, a dark floor
  vec3 c = mix(vec3(.16, .12, .09), vec3(.52, .52, .54), smoothstep(-.5, .7, r.y)); c *= .55 + .45 * smoothstep(-.6, .6, r.z);
  vec3 u = normalize(cross(vec3(0, 1, 0), uL)), v = cross(uL, u); float d = dot(r, uL); vec2 w = vec2(dot(r, u), dot(r, v)) / max(d, .05); float s = .05 + rough * .5;
  float win = smoothstep(.62 + s, .62 - s, abs(w.x)) * smoothstep(.86 + s, .86 - s, abs(w.y)) * step(0., d); float bar = smoothstep(.0, .05 + s, abs(w.x)) * smoothstep(.0, .05 + s, abs(w.y - .22));
  return c + vec3(5.2, 5.0, 4.7) * win * mix(bar, 1., clamp(rough * 1.6, 0., 1.)) / (1. + rough * 2.2);
}
float frameShade(vec3 p) {                   // shadow of the wooden frame, which stands proud of the glass
  vec3 q = p + uL * ((7. - p.z) / uL.z); return smoothstep(${AIR}. + 2., ${AIR}. - 3.5, q.y) * smoothstep(${XL}. - 2., ${XL}. + 3.5, q.x);
}
float antShade(vec3 p, float wide) {
  vec4 s = uSun * vec4(p, 1.); vec3 q = s.xyz * .5 + .5; if (q.x < .01 || q.y < .01 || q.x > .99 || q.y > .99) return 1.; q.z -= .0006; float k = max(wide / uTexel, 1.) / ${SM}., a = 0.;
  for (int i = 0; i < 4; i++) { float r = sqrt((float(i) + .5) / 4.), t = float(i) * 2.4; a += textureLod(uShadow, vec3(q.xy + vec2(cos(t), sin(t)) * r * k, q.z), 0.); } return a / 4.;
}
vec3 film(vec3 c) { c *= .50; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = clamp(c, 0., 1.); return mix(12.92 * c, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
const material = (vs, fs, uniforms = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...G, ...uniforms }, vertexShader: 'uniform mat4 projectionMatrix, viewMatrix, modelMatrix;\n' + COMMON + vs, fragmentShader: COMMON + 'layout(location=0) out vec4 o;\n' + fs, ...o });
