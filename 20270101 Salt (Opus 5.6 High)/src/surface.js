// A whole surface without a single picture: surface.json (scripts/as_code.py) -> colour, relief, gloss, paint, age and dirt, changed while the page runs.
// No imports: pass your own THREE (r163 or later, WebGLRenderer).
//
//   import { loadSurface } from './surface.js';
//   const skin = await apply(THREE, model, null, { code: loadSurface(THREE, renderer, table) });   // apply() of three-capture.js; table = the parsed surface.json
//   skin.set('paint', { amount: 0.6, color: '#4f7f9e', gloss: 0.4 });  skin.set('wear', { amount: 0.5 });  skin.set('grime', { amount: 0.8 });
//   skin.brush(renderer, hit.point, 0.03, { from: lastPoint });  skin.brush(renderer, hit.point, 0.03, { dirt: true });  skin.brush.clear(renderer);
//
// The tables hold what is larger than a few mm. They are drawn once, on the graphics card, into the atlas of the object. Everything finer is made for
// every pixel by a small generator that fits the material (KINDS), in millimetres and from measured numbers, so it stays sharp from close by.
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Uint8Array(128); [...CHARS].forEach((c, i) => { LOOKUP[c.charCodeAt(0)] = i; });
const SETS = ['base', 'wear', 'mask']; // three tables per piece: the first look, the old look (with its dirt), and paint order / dirt / corner shadow
export const KINDS = ['general', 'wood', 'hide', 'metal', 'glaze', 'crust', 'crumb', 'cloth'];

/** JSON -> plain arrays for the graphics card. */
export function unpack(s, size) {
  const N = size, k = N / s.size, P = s.at, head = new Float32Array(P.length * 12 * 4), quad = new Float32Array(P.length * 4); let cells = 0, many = 0;
  for (const name of SETS) if (s[name]) { many += (s[name].strokes.length + (s[name].hue?.strokes.length ?? 0)) / 4; cells += s[name].text.length; }
  const knots = new Float32Array(cells + 1), marks = new Float32Array(Math.ceil(many) * 8), turn = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)]); let at = 0, o = 0;
  const M = 512, map = new Int16Array(M * M).fill(-1), step = s.size / M; // which piece lies here? rough first, then exactly
  P.forEach(([x, y, w, h], n) => { quad.set([x * k, y * k, w * k, h * k], 4 * n); for (let j = Math.floor(y / step); j <= Math.min(M - 1, (y + h) / step); j++) for (let i = Math.floor(x / step); i <= Math.min(M - 1, (x + w) / step); i++) if (map[j * M + i] < 0 || (x <= (i + 0.5) * step && (i + 0.5) * step < x + w && y <= (j + 0.5) * step && (j + 0.5) * step < y + h)) map[j * M + i] = n; });
  const inside = (n, x, y) => { const p = P[n]; return x >= p[0] && x < p[0] + p[2] && y >= p[1] && y < p[1] + p[3]; };
  const piece = (x, y) => { const i = Math.floor(x / step), j = Math.floor(y / step), n = map[j * M + i]; if (n >= 0 && inside(n, x, y)) return n; for (let b = Math.max(0, j - 1); b < Math.min(M, j + 2); b++) for (let a = Math.max(0, i - 1); a < Math.min(M, i + 2); a++) { const m = map[b * M + a]; if (m >= 0 && inside(m, x, y)) return m; } return P.findIndex((_, m) => inside(m, x, y)); };
  SETS.forEach((name, t) => {
    if (!s[name]) { if (name === 'wear') for (let n = 0; n < P.length; n++) head.copyWithin(n * 48 + 16, n * 48, n * 48 + 16); return; } // no old look: the same colours, without the strokes
    const { text, hue } = s[name], power = new Float32Array(P.length); let i = 0;
    s[name].head.forEach((h, n) => { for (let c = 0; c < 3; c++) { const [gx, gy, lo, hi] = h.slice(4 * c, 4 * c + 4); head.set([gx, gy, at, c && hue ? hue.axis[n][c - 1] : 0], (n * 12 + t * 4 + c) * 4); for (let q = gx * gy; q > 0; q--) knots[at++] = lo + (LOOKUP[text.charCodeAt(i++)] / 63) * (hi - lo); } });
    for (const { strokes: d, amp, step: z = 1, axis } of hue ? [s[name], hue] : [s[name]]) if (d) {
    const T = s.tile * z, side = s.size / T, f = k * z, code = (i) => LOOKUP[d.charCodeAt(i)]; let q = 2 * side * side;
    for (let tile = 0; tile < side * side; tile++) for (let c = code(2 * tile) * 64 + code(2 * tile + 1); c > 0; c--, q += 4) {
      const x = (tile % side) * T + ((code(q) + 0.5) * T) / 64, y = Math.floor(tile / side) * T + ((code(q + 1) + 0.5) * T) / 64, kind = code(q + 2), j = kind - s.round.length, e = (code(q + 3) - 32) / 31, n = piece(x, y); if (n < 0) continue;
      const long = j < 0 ? null : s.long[(j / 12) | 0], a = (long ? long[0] : s.round[kind]) * f, l = (long ? long[1] : s.round[kind]) * f, [u, v] = turn[j < 0 ? 0 : j % 12], A = Math.max(a, 0.6), S = Math.max(l, A), g = Math.sign(e) * e * e * amp * Math.min(1, (a * l) / (A * S)); if (!axis) power[n] += g * g * S * A * Math.PI; // strokes thinner than a texel would flicker
      marks[o] = x * k; marks[o + 1] = y * k; marks[o + 2] = u * S; marks[o + 3] = v * S; marks[o + 4] = A / S; marks[o + 5] = g; marks[o + 6] = axis ? 3 : t; marks[o + 7] = n; o += 8;
    } }
    s[name].head.forEach((h, n) => head.set([h[12], h[13], Math.sqrt(power[n] / (quad[4 * n + 2] * quad[4 * n + 3])) + 0.3, 1], (n * 12 + t * 4 + 3) * 4));
  });
  return { head, knots, marks: marks.subarray(0, o), quad };
}

const LAB = /* glsl */`
vec3 labToLinear(vec3 c) { float y = (c.x + 16.) / 116.; vec3 f = vec3(y + c.y / 500., y, y - c.z / 200.), v = mix((116. * f - 16.) * 27. / 24389., f * f * f, step(6. / 29., f)) * vec3(.95047, 1., 1.08883);
  return clamp(vec3(3.2404542 * v.x - 1.5371385 * v.y - .4985314 * v.z, -.969266 * v.x + 1.8760108 * v.y + .041556 * v.z, .0556434 * v.x - .2040259 * v.y + 1.0572252 * v.z), 0., 1.); }`;

/** What ages first? 0 = at once, 1 = last, spread evenly, so half the slider has aged half the surface. The rule of `order` in unwrap.py, worked out from the two drawn looks when the page
 *  opens, nothing is stored for it: how far apart are they at 1.5, 6 and 25 mm, against the 150 mm around and against the whole object? Apart as the eye sees it (the main part of
 *  CIEDE2000); with the plain distance in Lab the pale, washed out places would go too early. */
function ageOrder(THREE, renderer, draw, [one, two], N, mm) {
  const half = (n) => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), broad = half(N / 4), apart = half(N), wide = half(N / 8), order = half(N), small = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const pass = (to, uniforms, code) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms, vertexShader: 'out vec2 q; void main() { q = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; precision highp sampler2D; in vec2 q; out vec4 o;
      vec4 soft(sampler2D t, float s) { float l = max(log2(s) - .3, 0.), a = exp2(l) / float(textureSize(t, 0).x), w = 0.; vec4 v = vec4(0.); for (int y = -3; y < 4; y++) for (int x = -3; x < 4; x++) { vec2 d = vec2(x, y); float g = exp(-.5 * dot(d, d) * exp2(2. * l) / (s * s)); v += g * textureLod(t, q + d * a, l); w += g; } return v / w; } // s: texels
      ${code}` }); draw(g, m, to); m.dispose(); };
  const looks = { one: { value: one.texture }, two: { value: two.texture }, mm: { value: mm }, broad: { value: null } }, far = `uniform sampler2D one, two, broad; uniform float mm;
      vec3 lab(vec3 c) { vec3 v = c * mat3(.4124, .3576, .1805, .2126, .7152, .0722, .0193, .1192, .9505), f = pow(max(v / vec3(.95047, 1., 1.08883), .009), vec3(1. / 3.)); return vec3(116. * f.y, 500. * (f.x - f.y), 200. * (f.y - f.z)); }
      float at(float s) { vec3 a = lab(soft(one, s / mm).rgb), b = lab(soft(two, s / mm).rgb); float c = length(a.yz), d = length(b.yz), m = .5 * (c + d), l = .5 * (a.x + b.x) - 50., k = c - d, h = max(dot(a.yz - b.yz, a.yz - b.yz) - k * k, 0.), L = (a.x - b.x) / (1. + .015 * l * l / sqrt(20. + l * l)), K = k / (1. + .045 * m), H = 1. + .015 * m; return sqrt(L * L + K * K + h / (H * H)); }
`;
  pass(broad, looks, `${far} void main() { o = vec4(at(6.) + .5 * at(25.)); }`); looks.broad.value = broad.texture; // what is wide needs few texels: a third of the work
  pass(apart, looks, `${far} void main() { float on = step(1e-4, distance(textureLod(one, q, 0.).rgb, textureLod(two, q, 0.).rgb)); o = vec4(on * (at(1.5) + textureLod(broad, q, 0.).r), on, 0., 1.); }`);
  pass(wide, { t: { value: apart.texture }, mm: { value: mm } }, 'uniform sampler2D t; uniform float mm; void main() { o = soft(t, 150. / mm); }');
  pass(order, { t: { value: apart.texture }, wide: { value: wide.texture } }, `uniform sampler2D t, wide;
      void main() { vec2 d = textureLod(t, q, 0.).rg; vec4 near = textureLod(wide, q, 0.), all = textureLod(t, vec2(.5), 11.); float v = d.x / (near.x / max(near.y, .05) + 3.) + d.x / (6. * all.x / max(all.y, .01) + 1.); o = vec4(1. - v / (v + .8), d.y, 0., 1.); }`);
  pass(small, { t: { value: order.texture } }, 'uniform sampler2D t; void main() { o = vec4(textureLod(t, q, 0.).rg, 0., 1.); }');
  const px = new Uint8Array(512 * 512 * 4), sum = new Float64Array(257); let n = 0; renderer.readRenderTargetPixels(small, 0, 0, 512, 512, px);
  for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 127) { sum[px[i] + 1]++; n++; } for (let i = 0; i < 256; i++) sum[i + 1] += sum[i];
  for (const t of [broad, apart, wide, small]) t.dispose(); g.dispose(); return { order, even: Array.from({ length: 33 }, (_, i) => (n ? sum[Math.min(256, i * 8)] / n : i / 32)) };
}

/** Draw the tables into the atlas: colour + relief of the first look, the same of the old look, masks, and a small map of piece numbers. */
export function drawTables(THREE, renderer, s, size) {
  const N = size, { head, knots, marks, quad } = unpack(s, N), n = s.at.length;
  const data = (a, w, format, k) => { const h = Math.ceil(a.length / k / w), b = new Float32Array(w * h * k); b.set(a); const t = new THREE.DataTexture(b, w, h, format, THREE.FloatType); t.needsUpdate = true; return t; };
  const target = (w, o) => new THREE.WebGLRenderTarget(w, w, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, ...o });
  const strokes = target(N, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const out = [target(N, { colorSpace: THREE.SRGBColorSpace }), target(N, { colorSpace: THREE.SRGBColorSpace }), target(N, {}), target(N / 2, { generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })];
  const flat = (count) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.instanceCount = count; return g; };
  const cam = new THREE.Camera(), draw = (g, m, to) => { const o = new THREE.Mesh(g, m), c = new THREE.Scene(); o.frustumCulled = false; c.add(o); renderer.setRenderTarget(to); renderer.render(c, cam); };
  const base = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  const heads = data(head, 12 * 32, THREE.RGBAFormat, 4), U = { head: { value: heads }, knots: { value: data(knots, 1024, THREE.RedFormat, 1) }, strokes: { value: strokes.texture }, quads: { value: data(quad, 32, THREE.RGBAFormat, 4) }, N: { value: N }, which: { value: 0 }, order: { value: null }, even: { value: new Array(33).fill(1) }, mm: { value: s.mm / N } };
  const g1 = flat(marks.length / 8), all = new THREE.InstancedInterleavedBuffer(marks, 8); g1.setAttribute('a', new THREE.InterleavedBufferAttribute(all, 4, 0)); g1.setAttribute('b', new THREE.InterleavedBufferAttribute(all, 4, 4));
  const g2 = flat(n); g2.setAttribute('at', new THREE.InstancedBufferAttribute(quad, 4)); g2.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(s.at.flatMap((p, i) => [i, p[5], p[6], p[7]])), 4));
  const was = renderer.getRenderTarget(), auto = renderer.autoClear, old = new THREE.Color(), alpha = renderer.getClearAlpha(), tone = renderer.toneMapping; renderer.getClearColor(old); renderer.autoClear = true; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0, 0);
  draw(g1, new THREE.ShaderMaterial({ ...base, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: U,
    vertexShader: 'in vec4 a, b; uniform sampler2D quads; uniform float N; out vec2 q, p; flat out vec4 box; flat out vec2 ink; void main() { vec2 c = position.xy * 6. - 3.; q = c; vec2 u = a.zw, v = vec2(-a.w, a.z) * b.x; p = a.xy + c.x * u + c.y * v; int i = int(b.w); box = texelFetch(quads, ivec2(i % 32, i / 32), 0); ink = b.yz; gl_Position = vec4(p / N * 2. - 1., 0., 1.); }',
    fragmentShader: 'in vec2 q, p; flat in vec4 box; flat in vec2 ink; out vec4 o; void main() { if (any(lessThan(p, box.xy - 3.)) || any(greaterThan(p, box.xy + box.zw + 3.))) discard; float r = dot(q, q); if (r > 9.) discard; float v = ink.x * (exp(-.5 * r) - .011109); o = vec4(ink.y < .5 ? v : 0., ink.y > .5 && ink.y < 1.5 ? v : 0., ink.y > 1.5 && ink.y < 2.5 ? v : 0., ink.y > 2.5 ? v : 0.); }' }), strokes);
  const paint = new THREE.ShaderMaterial({ ...base, uniforms: U,
    vertexShader: 'in vec4 at, info; uniform float N; out vec2 q; flat out vec4 i; void main() { vec2 p = at.xy - 3. + position.xy * (at.zw + 6.); q = (p - at.xy) / at.zw; i = info; gl_Position = vec4(p / N * 2. - 1., 0., 1.); }',
    fragmentShader: `precision highp float; precision highp sampler2D; in vec2 q; flat in vec4 i; out vec4 o; uniform sampler2D head, knots, strokes; uniform int which; uniform sampler2D order, quads; uniform float mm, even[33];${LAB}
      vec4 w(float f) { float g = 1. - f; return vec4(g * g * g, 3. * f * f * f - 6. * f * f + 4., -3. * f * f * f + 3. * f * f + 3. * f + 1., f * f * f) / 6.; }
      vec4 H(int k) { int j = int(i.x) * 12 + k; return texelFetch(head, ivec2(j % 384, j / 384), 0); }
      float knot(ivec2 g, int o, int x, int y) { int j = o + clamp(y, 0, g.y - 1) * g.x + clamp(x, 0, g.x - 1); return texelFetch(knots, ivec2(j & 1023, j >> 10), 0).x; }
      float row(ivec2 g, int o, ivec2 c, int y, vec4 X) { return dot(X, vec4(knot(g, o, c.x - 1, y), knot(g, o, c.x, y), knot(g, o, c.x + 1, y), knot(g, o, c.x + 2, y))); }
      float grid(vec4 h, vec2 u) { vec2 z = u * h.xy - .5, f = fract(z); ivec2 g = ivec2(h.xy), c = ivec2(floor(z)); int o = int(h.z); vec4 X = w(f.x); return dot(w(f.y), vec4(row(g, o, c, c.y - 1, X), row(g, o, c, c.y, X), row(g, o, c, c.y + 1, X), row(g, o, c, c.y + 2, X))); }
      vec3 table(int t, float d, float e) { vec2 u = clamp(q, 0., 1.); vec4 k = H(t * 4 + 3); return vec3(grid(H(t * 4), u), grid(H(t * 4 + 1), u), grid(H(t * 4 + 2), u)) + d * vec3(1., k.xy) + e * vec3(0., H(1).w, H(2).w); }
      void main() {
        if (which == 3) { o = vec4(i.y / 255., i.z / 4., mod(i.x, 256.) / 255., i.w / 16.); return; }
        ivec2 at = ivec2(gl_FragCoord.xy); vec4 d = texelFetch(strokes, at, 0); vec3 t = table(which, d[which], which == 0 ? d.w : 0.);
        if (which < 2) { o = vec4(labToLinear(t), .5 + .5 * clamp(d[which] / (3. * H(which * 4 + 3).z), -1., 1.)); return; }
        vec2 z = min(q, 1. - q) * texelFetch(quads, ivec2(int(i.x) % 32, int(i.x) / 32), 0).zw * mm; float e = clamp(texelFetch(order, at, 0).r, 0., .9999) * 32.; int j = int(e);
        o = vec4(H(11).w < .5 ? vec3(.45 + .5 * exp(-max(min(z.x, z.y), 0.) / 9.), 0., 1.) : t / 100., mix(even[j], even[j + 1], fract(e))); // no table: a coat goes first along the borders
      }` });
  const plain = new THREE.Color(...s.plain); let age;
  out.forEach((to, i) => { U.which.value = i; if (i === 2 && s.wear) { age = ageOrder(THREE, renderer, draw, out, N, s.mm / N); U.order.value = age.order.texture; U.even.value = age.even; } renderer.setClearColor(i < 2 ? plain : i === 2 ? new THREE.Color(0.5, 0, 0.8) : new THREE.Color(0, 0.25, 0), i === 3 ? 1 / 16 : 0.5); draw(g2, paint, to); });
  renderer.setRenderTarget(was); renderer.setClearColor(old, alpha); renderer.autoClear = auto; renderer.toneMapping = tone;
  age?.order.dispose(); strokes.dispose(); g1.dispose(); g2.dispose(); paint.dispose(); for (const k of ['head', 'knots', 'quads']) U[k].value.dispose();
  return { out: out.map((t) => { t.texture.channel = 1; return t.texture; }), strokes: marks.length / 8 };
}

/** Numbers for the shader.
 *  skinU: 0 paint amount, gloss, thickness (mm), grain | 1 paint colour | 2 wear amount, relief (mm), never, - | 3 grime amount, size of the atlas in mm, -, relief (mm) | 4 how fast grime covers | 5 colour of the dirt
 *  skinF, per material: 0 strength (L*) of the bands 0.125, 0.25, 0.5, 1 mm | 1 the same at 2 and 4 mm, length / width, light (+) or dark (-) marks | 2 roughness, size of the motif (mm), share of marks, relief | 3 tint, strength of the motif (L*) | 4 colour of the marks */
export const SKIN_GLSL = /* glsl */`
uniform sampler2D skinC, skinO, skinM, skinK, skinHand; uniform ivec4 skinN; // 2, 3, 4, 6: ends of loops the compiler cannot see; it would write out every round and take ten seconds for it
 uniform vec4 skinU[6], skinF[5]; varying highp vec3 vSkinP; varying vec3 vSkinN;
vec3 skinColor; float skinRough, skinAO; vec2 skinSlope;
struct SkinFine { float L, h, mark, pit, n1, n2; }; // light and dark (L*), height (mm), marks of another colour, pits where dirt stays, two noises for ragged borders
float skinHash(vec2 p) { uvec2 q = uvec2(ivec2(p) + 40000) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.; }
float skinNoise(highp vec2 p) { highp vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(skinHash(i), skinHash(i + vec2(1, 0)), f.x), mix(skinHash(i + vec2(0, 1)), skinHash(i + 1.), f.x), f.y) * 2. - 1.; }
float skinStep(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
// 1 while a thing of this size (mm) is well seen, 0 when it is finer than the pixels
float skinSee(float size, float px) { return skinStep(size / px - .7); }
float skinBands(highp vec2 q, vec2 px, float stretch, int from, int to) {
  float f = 0., z = .125 * exp2(float(from));
  for (int k = from; k < min(to, skinN.w); k++, z *= 2.) { float see = skinSee(z, max(px.y, px.x / stretch)); if (see > 0.) f += see * (k < 4 ? skinF[0][k] : skinF[1][k - 4]) * skinNoise(q / vec2(z * stretch, z) + float(k) * 19.7); }
  return f;
}
// distance to the nearest point, to the border between two cells, and a number of the cell
vec3 skinCells(highp vec2 p) {
  highp vec2 i = floor(p), f = p - i; float a = 9., b = 9., id = 0.;
  for (int y = -1; y < skinN.x; y++) for (int x = -1; x < skinN.x; x++) { vec2 o = vec2(x, y), n = i + o, r = o + vec2(skinHash(n), skinHash(n + 57.)) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = skinHash(n + 113.); } else b = min(b, d); }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
}
float skinScratch(highp vec2 q, float px) { float v = 0., s = max(px * .8, .03); for (int k = 0; k < skinN.y; k++) { float t = .35 + 1.13 * float(k); highp vec2 p = vec2(q.x * cos(t) + q.y * sin(t), q.y * cos(t) - q.x * sin(t)) / vec2(46., 9.); p.x += 13. * skinHash(vec2(floor(p.y), k)); vec2 i = floor(p), r = p - i; float a = skinHash(i + 9.);
  float y = abs(r.y - .5 - .3 * (a - .5) - .12 * (r.x - .5) * (fract(a * 9.) - .5)) * 9.; v = max(v, step(a, .3) * (1. - smoothstep(.05, .05 + s, y)) * min(1., .07 / s) * skinStep(4. * r.x) * skinStep(4. * (1. - r.x))); } return v; }
#if SKIN_KIND == 1
// Wood. x runs along the grain. Fibres, and pores: short thin dashes that crowd in the dark rings. From afar the pores are only a fine even grain, streaks would look like brush strokes.
SkinFine skinMake(highp vec2 q, vec2 px, float ring) {
  q.y += .1 * ring + .9 * skinNoise(q * vec2(.021, .06)); float f = skinBands(q, px, skinF[1].z, 0, 3) + mix(.4, 1., skinStep(px.y / .7 - .2)) * skinBands(mat2(.82, .57, -.57, .82) * q, vec2(max(px.x, px.y)), 1.25, 3, 6), pore = 0., rows = skinNoise(vec2(q.x * .025, q.y * .62) + 3.) + .5 * skinNoise(vec2(q.x * .05, q.y * 1.7) + 8.), crowd = clamp(1. + .55 * rows - 2.6 * ring, .04, 2.4);
  for (int k = 0; k < skinN.z; k++) {
    vec2 c = skinF[2].y * vec2(3.1, .3) * (k == 0 ? 1. : k == 1 ? .74 : k == 2 ? .55 : .4); highp vec2 g = q / c + float(k) * 7.3; g.x += 31. * skinHash(vec2(floor(g.y), 3 + k)); vec2 i = floor(g), r = g - i; float a = skinHash(i), b = skinHash(i + 71.), w = c.y * mix(.07, .2, b * b), s = max(.6 * px.y, .01);
    float on = step(a, min(skinF[2].z * crowd, .95)), y = abs(r.y - .3 - .4 * fract(a * 57.) - .16 * (r.x - .5) * (b - .5) - .05 * sin(r.x * 7. + a * 40.)) * c.y, x = abs(r.x - .5) / mix(.14, .5, fract(b * 7.));
    pore = max(pore, on * (1. - smoothstep(w - s, w + s, y)) * min(1., w / s) * (1. - smoothstep(.3, 1., x)) * mix(.3, 1., fract(b * 13.)));
  }
  pore *= 1. - skinStep(px.y / .8 - .25);
  f *= clamp(1. - .9 * ring, .5, 1.5); // the rings with the pores are the rough ones
  return SkinFine(f - skinF[3].w * pore + .3 * rows * skinF[0].w * skinSee(1.6, px.y), (.004 * f - .045 * pore) * skinF[2].w, 0., pore, 0., 0.);
}
#elif SKIN_KIND == 2
// Hide. A net of creases around small pebbles, wider folds here and there; the creases are pale where the hide is worn and dark elsewhere.
SkinFine skinMake(highp vec2 q, vec2 px2, float ring) {
  float z = skinF[2].y, px = px2.x, worn = skinNoise(q / 13. + 7.) + .6 * skinNoise(q / 4.7 + 2.) + .8 * ring; highp vec2 w = q + z * .7 * vec2(skinNoise(q / z * .6), skinNoise(q / z * .6 + 31.));
  vec3 c = skinCells(w / z), d = skinCells(w / (2.9 * z) + 5.); float a = 1.3 * px / z, b = a / 2.9;
  float line = (1. - smoothstep(.02, .2 + a, c.y)) * skinSee(z, 2. * px), fold = (1. - smoothstep(.01, .1 + b, d.y)) * skinStep(.45 + skinNoise(q / 17.)) * skinSee(2.9 * z, 2. * px);
  float tone = clamp(.15 + skinF[1].w + 1.2 * worn, -1., 1.), net = .8 * line + .6 * fold;
  return SkinFine(skinBands(q, px2, 1., 0, 6) + skinF[3].w * (net * tone + .3 * (c.z - .5) * skinSee(z, 2. * px)), (.018 * (1. - c.x) * skinSee(z, 2. * px) - .014 * line - .045 * fold) * skinF[2].w, 0., .6 * net, 0., 0.);
}
#elif SKIN_KIND == 3
// Metal. x runs along the brush lines; dull blotches and dark specks where it has tarnished.
SkinFine skinMake(highp vec2 q, vec2 px, float ring) {
  float f = skinBands(q, px, skinF[1].z, 0, 3), e = skinBands(q, px, 1.4, 3, 6), p = max(px.x, px.y); vec3 c = skinCells(q / skinF[2].y); float r = mix(.06, .3, c.z * c.z), s = p / skinF[2].y;
  float spot = step(fract(c.z * 37.), skinF[2].z * (1. - ring)) * (1. - smoothstep(r - s, r + s + .05, c.x + .1 * skinNoise(q * 5.))) * skinSee(.6 * skinF[2].y, p), line = skinScratch(q * 1.7, p);
  return SkinFine(f + e + skinF[3].w * (.5 * line - spot), (.0025 * f - .01 * line - .006 * spot) * skinF[2].w, 0., spot, 0., 0.);
}
#elif SKIN_KIND == 4
// Glaze. Iron specks of several sizes, pinholes, a skin that is not quite flat.
SkinFine skinMake(highp vec2 q, vec2 px2, float ring) {
  float px = px2.x, speck = 0., hole = 0.;
  for (int k = 0; k < skinN.y; k++) { float t = k == 0 ? 2.6 : k == 1 ? 1.5 : .8; vec3 c = skinCells(q / t + float(k) * 9.); float n = fract(c.z * 41.), r = t * mix(.02, .085, fract(c.z * 7.) * fract(c.z * 7.)), s = .7 * px, on = step(n, skinF[2].z * (.5 + .5 * skinNoise(q / 19. + float(k)))), d = c.x * t + .35 * r * skinNoise(q * 9.); speck = max(speck, on * (1. - smoothstep(r - s, r + s + .4 * r, d)) * min(1., r / s) * mix(.35, 1., fract(c.z * 17.))); hole = max(hole, step(.985, n) * (1. - smoothstep(.04, .09 + s, d)) * skinSee(.2, px)); }
  return SkinFine(skinBands(q, px2, 1., 0, 6) - skinF[3].w * hole, (.012 * skinNoise(q / 6.) + .005 * skinNoise(q / 2.3) + .008 * speck - .05 * hole) * skinF[2].w, .85 * speck, hole, 0., 0.);
}
#elif SKIN_KIND == 5
// Crust. Blisters of three sizes, darker around them, fine cracks, and flour that clings in patches.
SkinFine skinMake(highp vec2 q, vec2 px2, float ring) {
  float px = px2.x, L = skinBands(q, px2, 1., 0, 6), h = .003 * L, z = skinF[2].y; highp vec2 w = q + .35 * z * vec2(skinNoise(q / z / 1.4), skinNoise(q / z / 1.4 + 17.));
  for (int k = 0; k < skinN.y; k++, z *= 2.3) { vec3 c = skinCells(w * vec2(.72, 1.) / z + float(k) * 13.); float r = mix(.18, .52, c.z), s = .08 + px / z, on = step(fract(c.z * 23.), .55) * skinSee(z, 2. * px), dome = on * (1. - smoothstep(r - s, r + s, c.x)), rim = on * (1. - smoothstep(r, r + .16 + s, c.x)) - dome, up = on * sqrt(max(0., 1. - c.x * c.x / (r * r))); L += skinF[3].w * (.55 * dome + .35 * up - .6 * max(rim, 0.)); h += .13 * min(z, 3.) * up; }
  float a = abs(skinNoise(w / 5.5 + 3.) + .3 * skinNoise(q / 1.3)), crack = (1. - smoothstep(.0, .05 + .2 * px, a)) * skinStep(1.4 * skinNoise(q / 21. + 8.) - .2) * skinSee(.7, px); L -= .7 * skinF[3].w * crack; h -= .07 * crack;
  float cloud = .9 * skinNoise(q / 14. + 4.) + .5 * skinNoise(q / 4.1), dust = cloud + (.7 * skinNoise(q / .27) + .8 * skinNoise(q / .12 + 9.)) * skinSee(.25, px), t = mix(1.6, -.2, sqrt(skinF[2].z)), mark = .92 * step(.001, skinF[2].z) * smoothstep(t, t + .35 + 1.2 * (1. - skinSee(.25, px)), dust);
  return SkinFine(L, (h + .1 * mark) * skinF[2].w, mark, crack, 0., 0.);
}
#elif SKIN_KIND == 6
// Crumb. Holes of three sizes with a pale skin around them, and threads pulled between.
SkinFine skinMake(highp vec2 q, vec2 px2, float ring) {
  float px = px2.x, z = skinF[2].y; highp vec2 w = q + .45 * z * vec2(skinNoise(q / z), skinNoise(q / z + 17.)); float L = skinBands(w, px2, skinF[1].z, 0, 6), h = .004 * L, pit = 0.;
  for (int k = 0; k < skinN.y; k++, z *= 2.3) { vec3 c = skinCells(w * vec2(.75, 1.) / z + float(k) * 13.); float r = mix(.12, .5, c.z * c.z), on = step(fract(c.z * 29.), skinF[2].z) * skinSee(z, 2. * px), hole = on * (1. - smoothstep(.6 * r, r, c.x)), rim = max(on * (1. - smoothstep(r, r + .14, c.x)) - on * (1. - smoothstep(.8 * r, r, c.x)), 0.); L += skinF[3].w * (.5 * rim - hole * (.6 + .4 * (1. - c.x / r))); h += .1 * min(z, 3.) * (.3 * rim - hole); pit = max(pit, hole); }
  return SkinFine(L, h * skinF[2].w, 0., pit, 0., 0.);
}
#elif SKIN_KIND == 7
// Cloth. Threads over and under each other, x and y of the piece; every thread a little lighter or darker, thicker or thinner than the next.
SkinFine skinMake(highp vec2 q, vec2 px, float ring) {
  highp vec2 z = skinF[2].y * vec2(1., skinF[1].z), p = q / z + .22 * vec2(skinNoise(q / 13.), skinNoise(q / 13. + 40.)); p += .16 * vec2(skinNoise(vec2(floor(p.x), p.y * .23)), skinNoise(vec2(p.x * .23, floor(p.y)) + 9.));
  vec2 i = floor(p), c = cos(6.28318 * (p - .5)), tone = vec2(skinHash(vec2(i.x, 3.)), skinHash(vec2(7., i.y))) - .5; float over = mod(i.x + i.y, 2.) * 2. - 1., see = skinSee(.42 * min(z.x, z.y), max(px.x, px.y)), near = skinSee(.12 * z.x, max(px.x, px.y));
  float weave = .7 * (c.x + c.y) + .3 * over * (c.x - c.y) + .9 * (over > 0. ? tone.x : tone.y), fray = skinNoise(over > 0. ? q * vec2(9., 1.6) / z.x : q * vec2(1.6, 9.) / z.x);
  float hole = see * skinStep(-.5 * (c.x + c.y) - .35), f = skinBands(q, vec2(max(px.x, px.y)), 1., 0, 6);
  return SkinFine(f + skinF[3].w * (see * weave * (1. + .4 * skinNoise(q / 17.)) + .5 * near * fray - .9 * hole), (.03 * see * weave + .012 * near * fray) * skinF[2].w, 0., .7 * hole, 0., 0.);
}
#else
// Anything else: noise with the strength, the direction and the light or dark marks that were measured, band by band.
SkinFine skinMake(highp vec2 q, vec2 px, float ring) {
  float f = skinBands(q, px, skinF[1].z, 0, 6), s = length(skinF[0]) * .33 + .01; f += skinF[1].w * .5 * (f * f / s - s);
  return SkinFine(f, .012 * f * skinF[2].w, 0., clamp(-.12 * f, 0., 1.), 0., 0.);
}
#endif
SkinFine skinFull(highp vec2 q, vec2 px, float ring) { SkinFine f = skinMake(q, px, ring); float p = max(px.x, px.y); f.n1 = skinNoise(q / vec2(3.2, 1.5)) * skinSee(2.2, p); f.n2 = skinNoise(q / vec2(1.1, .55) + 5.) * skinSee(.8, p); return f; }
// Everything at one place; returns the height in mm.
float skinAt(highp vec2 uv, highp vec2 gx, highp vec2 gy, vec2 px, highp vec3 P, float pp, bool full) {
  vec4 c = textureGrad(skinC, uv, gx, gy), o = textureGrad(skinO, uv, gx, gy), m = textureGrad(skinM, uv, gx, gy), k = textureGrad(skinK, uv, gx, gy); vec2 hand = textureGrad(skinHand, uv, gx, gy).rg; float much = k.g * 4., ring = c.a * 2. - 1., oldRing = o.a * 2. - 1.;
#if SKIN_FLOW
  float scale = max(floor(k.a * 160. + .5) / 10., .1), t = radians(floor(k.r * 255. + .5)); mat2 T = mat2(cos(t), -sin(t), sin(t), cos(t)); highp vec2 q = T * (uv * skinU[3].y / scale) + floor(k.b * 255. + .5) * vec2(37.3, 11.9);
  SkinFine f = skinFull(q, vec2(length(vec2(px.x * cos(t), px.y * sin(t))), length(vec2(px.x * sin(t), px.y * cos(t)))) / scale, ring);
#else
  vec3 w = pow(abs(normalize(vSkinN)), vec3(6.)); int a = w.x > w.y ? (w.x > w.z ? 0 : 2) : (w.y > w.z ? 1 : 2), b = (a + 1) % 3, d3 = (a + 2) % 3; if (w[d3] > w[b]) b = d3; // laid on by position: no seam where two pieces of the atlas meet
  highp vec2 q = vec2(P[(a + 1) % 3], P[(a + 2) % 3]) + float(a) * 91.7; float t = .5 * smoothstep(.04, .5, w[b] / (w[a] + w[b])); SkinFine f = SkinFine(0., 0., 0., 0., 0., 0.);
  for (int i = 0; i < skinN.x; i++) { float part = i == 0 ? 1. - t : t; if (part > 0.) { SkinFine g = skinFull(i == 0 ? q : vec2(P[(b + 1) % 3], P[(b + 2) % 3]) + float(b) * 91.7, vec2(pp), ring); f.L += part * g.L; f.h += part * g.h; f.mark += part * g.mark; f.pit += part * g.pit; f.n1 += part * g.n1; f.n2 += part * g.n2; } }
#endif
  f.L *= much; f.h *= min(much, 1.2); f.pit *= min(1., 1.4 * much);
  float h = .5 + .22 * ring + .03 * clamp(f.L, -5., 5.) - .1 * f.pit, e = .1, p = skinU[0].x, v = skinU[2].x, d = skinU[3].x, edge = .11 * f.n1 + .07 * f.n2 + skinU[0].w * (h - .5);
  float paint = skinStep((p * (skinU[2].z + e) - m.r - 1.3 * hand.r + edge * min(1., 6. * p * (1. - p) + 7. * hand.r * (1. - hand.r))) / e);
  float wear = skinStep((v * 1.2 - m.a - .8 * edge * min(1., 6. * v * (1. - v))) / .2);
  float scratch = skinScratch(q, max(px.x, pp)) * (.25 + .75 * v), corner = 1. - m.b; m.g *= 1. - wear * (1. - paint); // the old look brings its dirt along; the slider must not lay it on a second time
  float grime = m.g * skinStep((d * 1.14 - 1. + m.g) / .14) + d * (.35 * corner * corner + .16 * f.pit) + max(d - 1., 0.) * (.5 * m.g + .12 + .5 * max(.5 - h, 0.) + .05 * f.n1); grime = max(grime * (1. - .9 * hand.r), hand.g * (.42 - .5 * (h - .5) + .08 * f.n1));
  float bare = skinU[3].w * .55 * ring * skinF[2].w + f.h, aged = skinU[2].y * .8 * oldRing + 1.5 * f.h - .1 * scratch, wood = mix(bare, aged, wear);
  float height = mix(wood, .6 * wood + skinU[0].z * (1. + .05 * f.n1), paint) + .05 * grime;
  if (full) {
    vec3 light = skinF[3].rgb * f.L * .05, a1 = mix(c.rgb * exp(light) * (1. + .12 * scratch), skinF[4].rgb, f.mark), b1 = o.rgb * exp(1.35 * light + .35 * scratch);
    vec3 coat = skinU[1].rgb * exp(.2 * ring + .018 * f.L - .06 * f.pit + .035 * f.n1 + .05 * skinNoise(q / vec2(90., 22.)) - .15 * corner * corner);
    a1 = mix(mix(a1, b1, wear), coat, paint); vec3 through = exp(-grime * skinU[4].rgb); skinColor = a1 * through + skinU[5].rgb * (1. - through); skinAO = m.b;
    float r = mix(skinF[2].x * (1. - .12 * ring - .006 * f.L + .12 * f.pit), SKIN_KIND == 4 ? skinF[2].x : .95, f.mark); r = mix(r, min(r + .14, 1.), wear); r = mix(r, clamp(1. - .8 * skinU[0].y + .05 * f.n1 + .1 * f.pit, .08, 1.), paint); skinRough = clamp(mix(r, .95, min(1.6 * grime, 1.)), .06, 1.);
  }
  return height;
}
void skinRead(highp vec2 uv) {
  highp vec2 x = dFdx(uv), y = dFdy(uv); highp vec3 P = vSkinP, X = dFdx(P), Y = dFdy(P); vec2 px = vec2(length(vec2(x.x, y.x)), length(vec2(x.y, y.y))) * skinU[3].y; float pp = sqrt(max(length(X) * length(Y), 1e-8)), h = 0.; skinSlope = vec2(0.);
  for (int i = 0; i < skinN.y; i++) { // here, one pixel to the right, one pixel up; as a loop it is compiled once, not three times
    vec2 s = vec2(i == 1, i == 2); float v = skinAt(uv + s.x * x + s.y * y, x, y, px, P + s.x * X + s.y * Y, pp, i == 0); if (i == 0) h = v; else if (i == 1) skinSlope.x = v - h; else skinSlope.y = v - h;
  }
}
vec3 skinNormal(vec3 at, vec3 n, float face) { vec3 x = dFdx(at), y = dFdy(at), a = cross(y, n), b = cross(n, x); float d = dot(x, a) * face; return normalize(abs(d) * n - sign(d) * skinU[2].w * (skinSlope.x * a + skinSlope.y * b)); }`;

/** Give the result to apply(..., { code }). size: atlas in texels (the memory it takes goes with its square); hand: width of the texture that remembers the brush; unit: mm per scene unit. */
export function loadSurface(THREE, renderer, s, { size = 2048, hand = 1024, relief = 1, unit = 1000 } = {}) {
  if (s.kind !== 'surface' || s.v !== 3) throw new Error('surface: this is not a surface.json of scripts/as_code.py');
  const t0 = performance.now(), { out, strokes } = drawTables(THREE, renderer, s, size), { paint, grime } = s.layers, k = (v) => new THREE.Vector4(...v, 0), U = Array.from({ length: 6 }, () => new THREE.Vector4());
  U[0].set(0, 0.35, 0.16, 0.5); U[1] = k(paint?.color ?? [0.5, 0.5, 0.5]); U[2].set(0, 0.34 * relief, 0.8, 1 / unit); U[3].set(0, s.mm, 0, 0.1 * relief); U[4] = k(grime?.through ?? [2.3, 2.5, 2.85]); U[5] = k(grime?.dirt ?? [0.045, 0.034, 0.024]);
  const target = new THREE.WebGLRenderTarget(hand, hand, { depthBuffer: false }), state = {}, uniforms = { skinU: { value: U }, skinN: { value: [2, 3, 4, 6] }, skinC: { value: out[0] }, skinO: { value: out[1] }, skinM: { value: out[2] }, skinK: { value: out[3] }, skinHand: { value: target.texture } };
  /** Puts the surface on a MeshStandardMaterial; id: the material's number in shots.json. */
  const dress = (m, id = 1) => {
    const q = s.parts[id] ?? {}, b = q.bands ?? [0, 0, 0, 0, 0, 0], kind = Math.max(0, KINDS.indexOf(q.kind)), flow = q.flow ? 1 : 0;
    const skinF = { value: [new THREE.Vector4(...b.slice(0, 4)), new THREE.Vector4(b[4], b[5], q.stretch ?? 1, q.tone ?? 0), new THREE.Vector4(q.rough ?? m.roughness, q.size ?? 1, q.share ?? 0, (q.relief ?? 1) * relief), new THREE.Vector4(...(q.tint ?? [1, 1, 1]), q.motif ?? 0), new THREE.Vector4(...(q.mark ?? [0.8, 0.68, 0.5]), 0)] };
    m.map = out[0]; m.roughness = 1; m.bumpMap = m.roughnessMap = m.aoMap = null; m.customProgramCacheKey = () => `surface ${kind} ${flow}`;
    m.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, uniforms, { skinF }); const put = (chunk, code) => { p.fragmentShader = p.fragmentShader.replace(`#include <${chunk}>`, code); };
      p.vertexShader = p.vertexShader.replace('void main() {', 'attribute vec3 rest_p, rest_n; varying highp vec3 vSkinP; varying vec3 vSkinN;\nvoid main() {\n  vSkinP = rest_p; vSkinN = rest_n;');
      put('map_pars_fragment', `#include <map_pars_fragment>\n#define SKIN_KIND ${kind}\n#define SKIN_FLOW ${flow}\n${SKIN_GLSL}`); put('map_fragment', 'skinRead(vMapUv); diffuseColor.rgb = skinColor;');
      put('roughnessmap_fragment', 'float roughnessFactor = skinRough;'); put('normal_fragment_maps', '#include <normal_fragment_maps>\nnormal = skinNormal(-vViewPosition, normal, faceDirection);');
      put('aomap_fragment', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= skinAO; reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), skinAO, material.roughness);`);
    };
  };
  const set = (name, { amount, color, gloss, thickness } = {}) => {
    const at = { paint: [0, 'x', 1], wear: [2, 'x', 1], grime: [3, 'x', 2] }[name]; if (!at || !s.layers[name]) throw new Error(`surface: no layer called ${name}`);
    if (amount !== undefined) U[at[0]][at[1]] = Math.min(at[2], Math.max(0, amount));
    if (name === 'paint') { if (color !== undefined) { const c = new THREE.Color(color); U[1].set(c.r, c.g, c.b, 0); } if (gloss !== undefined) U[0].y = gloss; if (thickness !== undefined) U[0].z = thickness; }
    return (state[name] = { ...state[name], amount: U[at[0]][at[1]], ...(color !== undefined && { color }), ...(gloss !== undefined && { gloss }) });
  };
  // The brush draws the parts flat, in atlas position, and marks what lies near the point in space: it runs across part borders and never spills into a neighbour of the atlas.
  let kit; const V = new THREE.Vector3();
  const brush = (renderer, point, radius, { from = point, dirt = false } = {}) => {
    if (!kit) {
      const mat = (wireframe) => new THREE.ShaderMaterial({ wireframe, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: kit.uniforms,
        vertexShader: 'attribute vec2 uv1; varying vec3 p; void main() { p = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = vec4(uv1 * 2. - 1., 0., 1.); }',
        fragmentShader: 'uniform vec3 one, two; uniform float r; uniform vec4 ink; varying vec3 p; float h(vec3 i) { return fract(sin(dot(mod(i, 97.), vec3(12.71, 31.17, 7.47))) * 4375.85453); } float n(vec3 q) { vec3 i = floor(q), f = fract(q); f *= f * (3. - 2. * f); vec4 v = mix(vec4(h(i), h(i + vec3(0, 1, 0)), h(i + vec3(0, 0, 1)), h(i + vec3(0, 1, 1))), vec4(h(i + vec3(1, 0, 0)), h(i + vec3(1, 1, 0)), h(i + vec3(1, 0, 1)), h(i + 1.)), f.x); vec2 w = mix(v.xz, v.yw, f.y); return mix(w.x, w.y, f.z); } void main() { vec3 d = two - one, q = p / r * 6.; float t = clamp(dot(p - one, d) / max(dot(d, d), 1e-12), 0., 1.), s = distance(p, one + t * d) / r + .55 * (n(q) - .5) + .3 * (n(q * 2.7) - .5); gl_FragColor = ink * (1. - smoothstep(.1, 1., s)); }' });
      kit = { scene: new THREE.Scene(), cam: new THREE.Camera(), uniforms: { one: { value: new THREE.Vector3() }, two: { value: new THREE.Vector3() }, r: { value: 1 }, ink: { value: new THREE.Vector4() } }, copies: [] };
      const both = [mat(false), mat(true)]; // the wire covers the half pixels along the border of a part
      for (const m of api.meshes) for (const w of both) { const c = new THREE.Mesh(m.geometry, w); c.frustumCulled = c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; kit.scene.add(c); kit.copies.push([c, m]); }
    }
    kit.uniforms.one.value.copy(from); kit.uniforms.two.value.copy(point); kit.uniforms.r.value = radius; kit.uniforms.ink.value.set(dirt ? 0 : 1, dirt ? 1 : 0, 0, 0); let any = false;
    const reach = radius + V.copy(point).distanceTo(from);
    for (const [c, m] of kit.copies) { m.updateWorldMatrix(true, false); c.matrixWorld.copy(m.matrixWorld); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere; c.visible = V.copy(s.center).applyMatrix4(m.matrixWorld).distanceTo(point) < reach + s.radius * m.matrixWorld.getMaxScaleOnAxis(); any ||= c.visible; }
    if (any) into(renderer, () => renderer.render(kit.scene, kit.cam));
  };
  const into = (renderer, f) => { const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.autoClear = false; f(); renderer.setRenderTarget(was); renderer.autoClear = auto; };
  brush.clear = (renderer) => into(renderer, () => { const c = new THREE.Color(), a = renderer.getClearAlpha(); renderer.getClearColor(c); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(c, a); });

  const api = { dress, set, brush, state, names: Object.keys(s.layers), color: paint && `#${new THREE.Color(...paint.color).getHexString()}`, meshes: [], ms: performance.now() - t0, strokes, uniforms };
  return api;
}
