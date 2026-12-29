// Shapes: boxes, tubes, balls, lofts, petals, and a mesher for distance fields. Everything in the film is built from these.
// Colours are given as they look on screen (0..1) and squared in the shader. extra = [material / 255, a, b, c].
const MAT = { plain: 0, chitin: 1, eye: 2, pollen: 3, wall: 10, trim: 11, glass: 12, paint: 13, iron: 14, roof: 15, awning: 16, sign: 17, bulb: 18, pave: 19, car: 20, tyre: 21, chrome: 22, lamp: 23, tram: 24, cloth: 30, skin: 31, fish: 40, far: 45, stone: 46, bark: 50, leaf: 60, petal: 61, floret: 62, fluff: 63, blade: 64, stem: 65 };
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
// one petal or leaf standing on a ring: base at radius r, height y, turned by a, raised by `up`, curling by `curl` towards its tip
function petal(M, o) {
  const { a, y = 0, r = 0, len, wid, up = .2, curl = 0, cup = .2, tip = .5, base = .35, mat = 'petal', c0, c1, nu = 6, nv = 4, ruf = 0, seed = 0, notch = 0, x = 0, z = 0, tw = 0 } = o, ca = cos(a), sa = sin(a), sh = v => { const b = pow(sin(PI * pow(v, base < .3 ? .55 : .8) * .5 + 0), .8), e = pow(clamp(1 - pow(v, 1 / max(tip, .05) * 1.6)), .5); return max(lerp(base, 1, b) * e, .0); };
  // walk along the bent centre line
  const C = [[0, 0]]; for (let i = 1; i <= 24; i++) { const t = (i - .5) / 24, g = up + curl * t; C.push([C[i - 1][0] + cos(g) * len / 24, C[i - 1][1] + sin(g) * len / 24]); }
  M.sheet(nu, nv, (u, v) => { const k = u * 24, i = min(floor(k), 23), q = [lerp(C[i][0], C[i + 1][0], k - i), lerp(C[i][1], C[i + 1][1], k - i)], g = up + curl * u, s = (v - .5) * 2, w = s * wid * .5 * sh(u) * (1 - notch * u * u * 0), h = cup * wid * s * s * .5 * sh(u) + ruf * wid * sin(u * 9 + s * 7 + seed) * u * .3 + tw * s * wid * .4 * u, back = notch * len * u * u * u * (1 - abs(s)) * .25 + (1 - cos(s * 1.2)) * len * .08 * u, d = r + q[0] - sin(g) * h - back * cos(g), e = y + q[1] + cos(g) * h; return { p: [x + ca * d - sa * w, e, z + sa * d + ca * w], c: [...mix3(c0, c1, smooth(0, .8, u)), lerp(.55, 1, smooth(0, .35, u))], e: mt(mat, u, v, o.fl ?? 0) }; });
}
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
class Statics { // what never moves; copied into a Stream after a check against the view or the light
  constructor() { this.m = new Map(); }
  put(k, M, t, p) { let s = this.m.get(k); if (!s) this.m.set(k, s = []); const o = s.length; s.length += 20; putInst(s, o, M, t, p); return this; }
  freeze() { for (const [k, s] of this.m) this.m.set(k, Float32Array.from(s)); return this; }
  gather(S, test) { for (const [k, a] of this.m) { const R = PART[k].R; for (let i = 0; i < a.length; i += 20) { const sc = hypot(a[i], a[i + 4], a[i + 8]), s2 = max(sc, hypot(a[i + 1], a[i + 5], a[i + 9]), hypot(a[i + 2], a[i + 6], a[i + 10])); if (test(a[i + 3], a[i + 7], a[i + 11], R * s2, k)) S.raw(k, a, i); } } }
}
