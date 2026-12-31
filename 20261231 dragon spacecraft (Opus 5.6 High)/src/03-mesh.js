// Mesh builder. Everything in the film is made of the few shapes in this file.
// Vertex, 28 bytes: position f32x3, normal i8x3 + material i8, colour u8x4, surface coordinates in metres f32x2.
const MAT = { PAINT: 0, SKIN: 1, CLOTH: 2, GOLD: 3, SAW: 4, ROSA: 5, RAD: 6, GLASS: 7, HULL: 8, CELL: 9, METAL: 10, BLACK: 11, EMIT: 12, DARK: 13, FACE: 14 };
class Grow { constructor(T, n) { this.a = new T(n); this.n = 0; } need(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(max(this.a.length * 2, this.n + k)); b.set(this.a.subarray(0, this.n)); this.a = b; } } get view() { return this.a.subarray(0, this.n); } }
class Geo {
  constructor() { this.f = new Grow(Float32Array, 7 * 4096); this.I = new Grow(Uint32Array, 8192); this.J = new Grow(Uint32Array, 8192); this.nv = 0; this.S = []; this.M = null; this.mat = 0; this.col = [.8, .8, .8]; this.small = false; this.u32 = null; }
  // --- state: transform stack, material, colour; "small" parts are left out of the coarse light passes
  push(M) { this.S.push(this.M); this.M = this.M ? M4.mul(this.M, M) : M; return this; }
  pop() { this.M = this.S.pop(); return this; }
  at(M, fn) { this.push(M); fn(this); return this.pop(); }
  set(mat, col, a = 1) { this.mat = mat; if (col) this.col = col; this.alpha = a; return this; }
  tiny(fn) { const s = this.small; this.small = true; fn(this); this.small = s; return this; }
  v(p, n, u = 0, v = 0) {
    if (this.M) { p = M4.pt(this.M, p); n = nrm(M4.dir(this.M, n)); }
    const f = this.f; f.need(7); if (this.bufOf !== f.a.buffer) { this.bufOf = f.a.buffer; this.i8 = new Int8Array(f.a.buffer); this.u8 = new Uint8Array(f.a.buffer); }
    const o = f.n, b = o * 4; f.a[o] = p[0]; f.a[o + 1] = p[1]; f.a[o + 2] = p[2]; for (let k = 0; k < 3; k++) { this.i8[b + 12 + k] = round(clamp(n[k], -1, 1) * 127); this.u8[b + 16 + k] = round(clamp(this.col[k]) * 255); }
    this.i8[b + 15] = this.mat; this.u8[b + 19] = round(clamp(this.alpha ?? 1) * 255); f.a[o + 5] = u; f.a[o + 6] = v; f.n += 7; return this.nv++;
  }
  tri(a, b, c) { const I = this.small ? this.J : this.I; I.need(3); I.a[I.n] = a; I.a[I.n + 1] = b; I.a[I.n + 2] = c; I.n += 3; }
  quad(a, b, c, d, uv) { const n = nrm(cross(sub(b, a), sub(d, a))), w = dist(a, b), h = dist(a, d), q = uv || [0, 0]; const i = this.v(a, n, q[0], q[1]), j = this.v(b, n, q[0] + w, q[1]), k = this.v(c, n, q[0] + w, q[1] + h), l = this.v(d, n, q[0], q[1] + h); this.tri(i, j, k); this.tri(i, k, l); return this; }
  // surface from a function (u, v in 0..1) -> point; uvf gives surface coordinates
  grid(fn, nu, nv, o = {}) {
    const e = 1e-3, base = this.nv, sg = o.flip ? -1 : 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = fn(u, v), a = o.wrap ? u + e : min(u + e, 1), b = o.wrap ? u - e : max(u - e, 0); let n; if (o.n) n = o.n(u, v, p); else { n = cross(sub(fn(a, v), fn(b, v)), sub(fn(u, min(v + e, 1)), fn(u, max(v - e, 0)))); n = nrm(n); if (!(len3(n) > .5)) n = [0, 1, 0]; n = mul(n, sg); } if (o.colf) this.col = o.colf(u, v, p); const t = o.uvf ? o.uvf(u, v, p) : [u, v]; this.v(p, n, t[0], t[1]); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (o.skip && o.skip((i + .5) / nu, (j + .5) / nv)) continue; const a = base + i * (nv + 1) + j, b = a + nv + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); } return this;
  }
  // box with small chamfers, so that every edge catches some light. c = centre, h = half sizes
  box(c, h, b = -1) {
    if (b < 0) b = min(.02, min(h[0], h[1], h[2]) * .25); const q = (s, ax) => { const p = [0, 1, 2].map(i => c[i] + s[i] * (h[i] - (i === ax ? 0 : b))); return p; }, off = this.nv, id = {}, n = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let ax = 0; ax < 3; ax++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz], a = (ax + 1) % 3, d = (ax + 2) % 3, P = q(s, ax); id[[ax, sx, sy, sz]] = this.v(P, mul(n[ax], s[ax]), P[a], P[d]); }
    const g = (ax, s) => id[[ax, ...s]];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const a = (ax + 1) % 3, d = (ax + 2) % 3, k = (x, y) => { const r = [0, 0, 0]; r[ax] = s; r[a] = x; r[d] = y; return g(ax, r); }; this.tri(k(-1, -1), k(1, -1), k(1, 1)); this.tri(k(-1, -1), k(1, 1), k(-1, 1)); }
    if (b > 0) { for (let ax = 0; ax < 3; ax++) { const a = (ax + 1) % 3, d = (ax + 2) % 3; for (const x of [-1, 1]) for (const y of [-1, 1]) { const s = t => { const r = [0, 0, 0]; r[ax] = t; r[a] = x; r[d] = y; return r; }; this.tri(g(a, s(-1)), g(a, s(1)), g(d, s(1))); this.tri(g(a, s(-1)), g(d, s(1)), g(d, s(-1))); } } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) this.tri(g(0, [x, y, z]), g(1, [x, y, z]), g(2, [x, y, z])); }
    return this;
  }
  // cylinder or cone between two points
  cyl(a, b, r0, r1 = r0, n = 12, caps = 3) {
    const d = sub(b, a), L = len3(d), f = nrm(d), [x, y] = basis(f), sl = (r0 - r1) / L, base = this.nv;
    for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, e = add(mul(x, cos(t)), y, sin(t)), N = nrm(add(e, f, sl)), u = t * max(r0, r1); this.v(add(a, e, r0), N, u, 0); this.v(add(b, e, r1), N, u, L); }
    for (let i = 0; i < n; i++) { const k = base + i * 2; this.tri(k, k + 1, k + 2); this.tri(k + 1, k + 3, k + 2); }
    for (const [on, c, r, N] of [[caps & 1, a, r0, mul(f, -1)], [caps & 2, b, r1, f]]) if (on && r > 0) { const m = this.v(c, N, 0, 0); for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, e = add(mul(x, cos(t)), y, sin(t)); this.v(add(c, e, r), N, cos(t) * r, sin(t) * r); if (i) this.tri(m, m + i, m + i + 1); } } return this;
  }
  // turned shape about the y axis: list of [radius, y]; a point given twice makes a hard edge
  lathe(pr, n = 48, o = {}) {
    const a0 = o.a0 || 0, a1 = o.a1 ?? 2 * PI, segs = []; let cur = [pr[0]]; for (let i = 1; i < pr.length; i++) { const same = abs(pr[i][0] - pr[i - 1][0]) + abs(pr[i][1] - pr[i - 1][1]) < 1e-7; if (same) { segs.push(cur); cur = [pr[i]]; } else cur.push(pr[i]); } segs.push(cur); let L0 = 0;
    for (const s of segs) { if (s.length < 2) continue; const m = s.length, base = this.nv, N = [], L = [L0]; for (let j = 0; j < m; j++) { const p = s[max(0, j - 1)], q = s[min(m - 1, j + 1)]; let x = q[1] - p[1], y = -(q[0] - p[0]); const l = hypot(x, y) || 1; N.push([x / l, y / l]); if (j) L.push(L[j - 1] + hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1])); } L0 = L[m - 1];
      const R = o.ur ?? max(...s.map(q => q[0])), sg = o.flip ? -1 : 1; for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n), c = cos(t), q = sin(t); for (let j = 0; j < m; j++) this.v([s[j][0] * c, s[j][1], s[j][0] * q], [N[j][0] * c * sg, N[j][1] * sg, N[j][0] * q * sg], t * R, o.vy ? s[j][1] : L[j]); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = a + m; this.tri(a, a + 1, b); this.tri(b, a + 1, b + 1); } }
    return this;
  }
  hard(pr, n, o) { const q = []; pr.forEach((p, i) => { q.push(p); if (i && i < pr.length - 1) q.push(p); }); return this.lathe(q, n, o); }
  torus(R, r, y = 0, n = 48, m = 8, o = {}) { const p = []; for (let j = 0; j <= m; j++) { const t = j / m * 2 * PI; p.push([R + r * cos(t), y + r * sin(t)]); } return this.lathe(p, n, o); }
  ball(c, r, n = 16, sc = [1, 1, 1]) { return this.grid((u, v) => { const t = u * 2 * PI, q = v * PI; return [c[0] + r * sc[0] * sin(q) * cos(t), c[1] - r * sc[1] * cos(q), c[2] + r * sc[2] * sin(q) * sin(t)]; }, n, max(6, n >> 1), { n: (u, v) => { const t = u * 2 * PI, q = v * PI; return nrm([sin(q) * cos(t) / sc[0], -cos(q) / sc[1], sin(q) * sin(t) / sc[2]]); }, uvf: (u, v) => [u * 6.28 * r, v * 3.14 * r] }); }
  // tube along a list of points (smoothed when o.s is given)
  tube(pts, r, n = 6, o = {}) {
    if (o.s) { const q = [], m = pts.length; for (let i = 0; i < m - 1; i++) { const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(m - 1, i + 2)]; for (let k = 0; k < o.s; k++) { const t = k / o.s, t2 = t * t, t3 = t2 * t; q.push([0, 1, 2].map(x => .5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t2 + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t3))); } } q.push(pts[m - 1]); pts = q; }
    const m = pts.length, base = this.nv; let x = null, L = 0; for (let j = 0; j < m; j++) { const f = nrm(sub(pts[min(m - 1, j + 1)], pts[max(0, j - 1)])); x = x ? nrm(sub(x, mul(f, dot(x, f)))) : basis(f)[0]; const y = cross(f, x); if (j) L += dist(pts[j], pts[j - 1]); for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, e = add(mul(x, cos(t)), y, sin(t)); this.v(add(pts[j], e, r), e, t * r, L); } }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); } return this;
  }
  // flat outline (list of [x, y]) pushed out along z
  slab(pts, z0, z1) { const n = pts.length, area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), P = area < 0 ? pts.slice().reverse() : pts; for (const [z, s] of [[z0, -1], [z1, 1]]) { const m = this.v([P.reduce((a, p) => a + p[0], 0) / n, P.reduce((a, p) => a + p[1], 0) / n, z], [0, 0, s]), k = P.map(p => this.v([p[0], p[1], z], [0, 0, s], p[0], p[1])); for (let i = 0; i < n; i++) this.tri(m, k[i], k[(i + 1) % n]); } for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]); } return this; }
  ring(n, fn, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * PI; this.push(M4.trs([0, 0, 0], -a)); fn(this, i, a); this.pop(); } return this; }      // repeats a part around the y axis; in the part, +x points outwards
  upload() {
    const F = this.f.view, n1 = this.I.n, n2 = this.J.n; let c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < F.length; i += 7) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], F[i + k]); hi[k] = max(hi[k], F[i + k]); } c = mul(add(lo, hi), .5); this.c = c; this.r = dist(c, hi); this.lo = lo; this.hi = hi;
    const ix = new Uint32Array(n1 + n2); ix.set(this.I.view); ix.set(this.J.view, n1); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 2, gl.FLOAT, false, 20]].forEach(([l, n, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, q, 28, o); }); gl.bindVertexArray(null);
    this.n1 = n1; this.n2 = n2; this.tris = (n1 + n2) / 3; this.f = this.I = this.J = this.i8 = this.u8 = this.bufOf = null; return this;
  }
  draw(all) { const n = this.n1 + (all ? this.n2 : 0); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0); stat.tris += n / 3; stat.calls++; }
}
const M4rot = (ax, a, p = [0, 0, 0]) => { const [x, y, z] = nrm(ax), c = cos(a), s = sin(a), t = 1 - c, m = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1], q = M4.dir(m, p); m[12] = p[0] - q[0]; m[13] = p[1] - q[1]; m[14] = p[2] - q[2]; return new Float32Array(m); };
