// Shapes: boxes, tubes, balls, lofts, and a mesher for distance fields. Everything in the film is built from these.
// One unit is 5 centimetres: 20 units to the metre.
// Colours are given as they look on screen (0..1) and squared in the shader. extra = [material / 255, a, b, c].
const MAT = { plain: 0, eye: 2, skin: 31, pouch: 32, bill: 33, plaster: 40, tile: 41, cobble: 42, tar: 43, wood: 44, wall: 45, rock: 46, land: 47, cloth: 48, wicker: 49, bark: 50, leaf: 60, petal: 61, blade: 64, glass: 65, fish: 66, feather: 74 };
const mt = (m, a = .5, b = 0, c = 0) => [(typeof m === 'string' ? MAT[m] : m) / 255, a, b, c];
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const M3 = { x: 1 };
Object.assign(Mesh.prototype, {
  quad(a, b, c, d, col, ex, uv) { const n = nrm(cross(sub(b, a), sub(d, a))), e = i => uv ? [ex[0], uv[i][0], uv[i][1], ex[3]] : ex, s = this.v(a, n, col, e(0)); this.v(b, n, col, e(1)); this.v(c, n, col, e(2)); this.v(d, n, col, e(3)); this.idx.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; },
  // centre and half sizes; M optionally places it
  box(x, y, z, a, b, c, col, ex, M) { const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(q => { const p = [x + q[0] * a, y + q[1] * b, z + q[2] * c]; return M ? M4.pt(M, p) : p; }); for (const f of [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]) this.quad(...f.map(i => P[i]), col, ex); return this; },
  // surface over a grid: f(u, v) -> { p, c, e }, normals from the neighbours
  sheet(nu, nv, f, flip = 0) {
    const s = this.count, G = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(f(i / nu, j / nv)); const at = (i, j) => G[clamp(i, 0, nu) * (nv + 1) + clamp(j, 0, nv)].p;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const g = G[i * (nv + 1) + j]; let n = g.n; if (!n) { let du = sub(at(i + 1, j), at(i - 1, j)), dv = sub(at(i, j + 1), at(i, j - 1)); if (g.wu) du = sub(i === 0 || i === nu ? at(1, j) : at(i + 1, j), i === 0 || i === nu ? at(nu - 1, j) : at(i - 1, j)); if (g.wv) dv = sub(j === 0 || j === nv ? at(i, 1) : at(i, j + 1), j === 0 || j === nv ? at(i, nv - 1) : at(i, j - 1)); n = cross(du, dv); if (len3(n) < 1e-9) n = g.o ? sub(g.p, g.o) : [0, 1, 0]; n = nrm(n); if (flip) n = mul(n, -1); } this.v(g.p, n, g.c, g.e); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = s + i * (nv + 1) + j; this.idx.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1); } return this;
  },
  // ball with a shaping function: f(direction) -> point
  ball(c, r, col, ex, n = 12, f) { const R = Array.isArray(r) ? r : [r, r, r]; return this.sheet(n, n * 2, (u, v) => { const a = u * PI, b = v * 2 * PI, d = [sin(a) * cos(b), cos(a), sin(a) * sin(b)], p = f ? f(d) : [c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]]; return { p, n: f ? undefined : nrm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]), c: typeof col === 'function' ? col(d, p) : col, e: typeof ex === 'function' ? ex(d, p) : ex, wv: 1, o: c }; }, 1); },
  // tube through points [x, y, z, radius]; colour may depend on the distance along it
  tube(P, col, ex, m = 8, k = 0, cap = 1) {
    const K = k || P.length - 1, f = P.length > 2 || k ? curve(P.map((p, i) => [i, p])) : t => P[0].map((v, i) => lerp(v, P[1][i], t)), L = P.length - 1, s = this.count; let u = null;
    for (let i = 0; i <= K; i++) { const t = i / K * L, c = f(t); let d = sub(f(min(t + .02, L)), f(max(t - .02, 0))); d = len3(d) < 1e-9 ? [0, 1, 0] : nrm(d); u = u ? sub(u, mul(d, dot(u, d))) : cross(d, abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); u = nrm(u); const w = cross(d, u); for (let j = 0; j <= m; j++) { const p = j / m * 2 * PI, g = add(mul(u, cos(p)), w, sin(p)); this.v(add(c, g, c[3]), g, typeof col === 'function' ? col(i / K, p) : col, typeof ex === 'function' ? ex(i / K, p) : ex); } }
    for (let i = 0; i < K; i++) for (let j = 0; j < m; j++) { const q = s + i * (m + 1) + j; this.idx.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); }
    if (cap) for (const [i, g] of [[0, -1], [K, 1]]) { const c = f(i / K * L), d = mul(nrm(sub(f(L), f(L - .02))), g), o = this.v(c.slice(0, 3), i ? d : mul(nrm(sub(f(.02), f(0))), -1), typeof col === 'function' ? col(i / K, 0) : col, typeof ex === 'function' ? ex(i / K, 0) : ex); for (let j = 0; j < m; j++) this.idx.push(o, s + i * (m + 1) + j, s + i * (m + 1) + j + 1); }
    return this;
  },
  // profile [radius, y] turned around the y axis
  lathe(P, col, ex, m = 32) { for (let i = 0; i < P.length - 1; i++) { const [r0, y0] = P[i], [r1, y1] = P[i + 1], n0 = nrm([y1 - y0, r0 - r1, 0]), s = this.count; for (let j = 0; j <= m; j++) { const a = j / m * 2 * PI, c = cos(a), q = sin(a), n = [n0[0] * c, n0[1], n0[0] * q]; this.v([r0 * c, y0, r0 * q], n, col, ex); this.v([r1 * c, y1, r1 * q], n, col, ex); } for (let j = 0; j < m; j++) { const q = s + j * 2; this.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } return this; },
  add(m, M, tint) { const s = this.count; for (let i = 0; i < m.p.length / 3; i++) { const p = [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]], n = [m.n[i * 4], m.n[i * 4 + 1], m.n[i * 4 + 2]]; this.v(M ? M4.pt(M, p) : p, M ? nrm(M4.dir(M, n)) : n, tint ? [m.c[i * 4] * tint[0], m.c[i * 4 + 1] * tint[1], m.c[i * 4 + 2] * tint[2], m.c[i * 4 + 3]] : m.c.slice(i * 4, i * 4 + 4), m.e.slice(i * 4, i * 4 + 4)); } for (const i of m.idx) this.idx.push(s + i); return this; },
});
// ---- distance fields to meshes (surface nets, then pulled onto the true surface) ----
const smin = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - h * h * h / (k * k) / 6; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell3 = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; };
const capS = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - lerp(ra, rb, t); };
const rbox = (x, y, z, a, b, c, r) => { const u = abs(x) - a + r, v = abs(y) - b + r, w = abs(z) - c + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; };
function sdf(M, f, lo, hi, st, attr) {   // x is mirrored: f sees |x|, only f(x >= 0) needs to make sense
  const F = (x, y, z) => f(abs(x), y, z), nx = Math.ceil((hi[0] - lo[0]) / st) + 1, ny = Math.ceil((hi[1] - lo[1]) / st) + 1, nz = Math.ceil((hi[2] - lo[2]) / st) + 1, D = new Float32Array(nx * ny * nz), id = (i, j, k) => (i * ny + j) * nz + k, X = i => lo[0] + i * st, Y = i => lo[1] + i * st, Z = i => lo[2] + i * st, B = 5;
  for (let i = 0; i < nx; i += B) for (let j = 0; j < ny; j += B) for (let k = 0; k < nz; k += B) { const i1 = min(i + B, nx) - 1, j1 = min(j + B, ny) - 1, k1 = min(k + B, nz) - 1, r = hypot(i1 - i + 1, j1 - j + 1, k1 - k + 1) * st / 2, d = F((X(i) + X(i1)) / 2, (Y(j) + Y(j1)) / 2, (Z(k) + Z(k1)) / 2), skip = abs(d) > r * 2.4; for (let a = i; a <= i1; a++) for (let b = j; b <= j1; b++) for (let c = k; c <= k1; c++) D[id(a, b, c)] = skip ? d : F(X(a), Y(b), Z(c)); }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], s0 = M.count;
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) { let m = 0; for (let q = 0; q < 8; q++) if (D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))] < 0) m |= 1 << q; if (!m || m === 255) continue; let sx = 0, sy = 0, sz = 0, n = 0; for (let a = 0; a < 8; a++) for (let e = 0; e < 3; e++) { const b = a | 1 << e; if (b === a || (m >> a & 1) === (m >> b & 1)) continue; const da = D[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], db = D[id(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))], t = da / (da - db); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } vi[id(i, j, k)] = P.length; P.push([X(i) + sx / n * st, Y(j) + sy / n * st, Z(k) + sz / n * st]); }
  const h = st * .3, G = p => [(F(p[0] + h, p[1], p[2]) - F(p[0] - h, p[1], p[2])) / (2 * h), (F(p[0], p[1] + h, p[2]) - F(p[0], p[1] - h, p[2])) / (2 * h), (F(p[0], p[1], p[2] + h) - F(p[0], p[1], p[2] - h)) / (2 * h)];
  for (let p of P) { for (let q = 0; q < 2; q++) { const g = G(p), d = clamp(F(...p) / max(dot(g, g), .1), -st, st); p = sub(p, mul(g, d)); } const n = nrm(G(p)); let ao = 0; for (const r of [2, 5, 10]) ao += clamp(1 - F(...add(p, n, r * st)) / (r * st)) / 3; const a = attr(p, n); M.v(p, n, [a.c[0], a.c[1], a.c[2], (a.c[3] ?? 1) * clamp(1 - ao * 1.1, .15, 1)], a.e); }
  const quad = (a, b, c, d, fl) => { if (min(a, b, c, d) < 0) return; a += s0; b += s0; c += s0; d += s0; fl ? M.idx.push(a, b, c, a, c, d) : M.idx.push(a, c, b, a, d, c); };
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) { const s = D[id(i, j, k)] < 0; if (s !== D[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s); if (s !== D[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s); if (s !== D[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s); }
  return M;
}
// ---- instances: 20 floats each = matrix rows, tint, parameters ----
const INST = [[4, 4, gl.FLOAT, false, 0], [5, 4, gl.FLOAT, false, 16], [6, 4, gl.FLOAT, false, 32], [7, 4, gl.FLOAT, false, 48], [8, 4, gl.FLOAT, false, 64]];
const PART = {};   // every rigid mesh by name
const putInst = (a, i, M, t, p) => { a[i] = M[0]; a[i + 1] = M[4]; a[i + 2] = M[8]; a[i + 3] = M[12]; a[i + 4] = M[1]; a[i + 5] = M[5]; a[i + 6] = M[9]; a[i + 7] = M[13]; a[i + 8] = M[2]; a[i + 9] = M[6]; a[i + 10] = M[10]; a[i + 11] = M[14]; for (let k = 0; k < 4; k++) { a[i + 12 + k] = t ? t[k] ?? 1 : 1; a[i + 16 + k] = p ? p[k] || 0 : 0; } };
class Stream { // growable list of instances per mesh, uploaded in one go
  constructor() { this.m = new Map(); }
  clear() { for (const s of this.m.values()) s.n = 0; }
  slot(k) { let s = this.m.get(k); if (!s) { s = { a: new Float32Array(20 * 64), n: 0, b: { b: gl.createBuffer(), stride: 80, attrs: INST } }; this.m.set(k, s); } if ((s.n + 1) * 20 > s.a.length) { const a = new Float32Array(s.a.length * 2); a.set(s.a); s.a = a; } return s; }
  put(k, M, t, p) { const s = this.slot(k); putInst(s.a, s.n++ * 20, M, t, p); }
  raw(k, src, i) { const s = this.slot(k), o = s.n++ * 20; for (let q = 0; q < 20; q++) s.a[o + q] = src[i + q]; }
  upload() { for (const s of this.m.values()) if (s.n) { gl.bindBuffer(gl.ARRAY_BUFFER, s.b.b); gl.bufferData(gl.ARRAY_BUFFER, s.a.subarray(0, s.n * 20), gl.STREAM_DRAW); } }
  draw(skip) { for (const [k, s] of this.m) if (s.n && !(skip && skip(k))) PART[k].draw(s.b, 0, s.n); }
}
// a part whose vertices are worked out anew for every image: scarf, pouch, brake cable
class DynPart {
  constructor() { this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); this.vaos = new Map(); this.R = 1e5; this.ni = 0; }
  set(m) { const n = m.count, b = new ArrayBuffer(n * 28), f = new Float32Array(b), i16 = new Int16Array(b), u8 = new Uint8Array(b); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 7 + k] = m.p[i * 3 + k]; for (let k = 0; k < 4; k++) { i16[i * 14 + 6 + k] = round(clamp(m.n[i * 4 + k], -1, 1) * 32767); u8[i * 28 + 20 + k] = round(clamp(m.c[i * 4 + k]) * 255); u8[i * 28 + 24 + k] = round(clamp(m.e[i * 4 + k]) * 255); } } gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STREAM_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.idx), gl.STREAM_DRAW); this.ni = m.idx.length; }
}
DynPart.prototype.vao = Mesh.prototype.vao; DynPart.prototype.draw = Mesh.prototype.draw;
Stream.prototype.dyn = function (k, m) { (PART[k] ||= new DynPart()).set(m); this.put(k, M4.id()); };
// what never moves, sorted into slices along the coast; copied into a Stream after a check against the view or the light
const SLICE = 500;
class Statics {
  constructor() { this.s = new Map(); }
  put(k, M, t, p) { const z = floor(M[14] / SLICE); let c = this.s.get(z); if (!c) this.s.set(z, c = new Map()); let s = c.get(k); if (!s) c.set(k, s = []); const o = s.length; s.length += 20; putInst(s, o, M, t, p); return this; }
  freeze() { this.box = []; for (const [z, c] of this.s) { const b = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], l: [] }; for (const [k, s] of c) { const a = Float32Array.from(s), rs = new Float32Array(a.length / 20), R = PART[k].R; for (let i = 0; i < a.length; i += 20) { const r = rs[i / 20] = R * max(hypot(a[i], a[i + 4], a[i + 8]), hypot(a[i + 1], a[i + 5], a[i + 9]), hypot(a[i + 2], a[i + 6], a[i + 10])); for (let q = 0; q < 3; q++) { b.lo[q] = min(b.lo[q], a[i + 3 + q * 4] - r); b.hi[q] = max(b.hi[q], a[i + 3 + q * 4] + r); } } b.l.push([k, a, rs]); } b.c = mul(add(b.lo, b.hi), .5); b.r = dist(b.lo, b.hi) / 2; this.box.push(b); } this.s = null; return this; }
  gather(S, test) { for (const b of this.box) { if (!test(...b.c, b.r, '*')) continue; for (const [k, a, rs] of b.l) for (let i = 0; i < a.length; i += 20) if (test(a[i + 3], a[i + 7], a[i + 11], rs[i / 20], k)) S.raw(k, a, i); } }
}
