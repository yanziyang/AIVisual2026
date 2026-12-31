// Shape builder: every model in the film is made from these few primitives. A Brush keeps a matrix and writes transformed vertices into a Mesh.
// Vertex colour = paint colour (sRGB). Fourth colour channel = how open the point is to the sky. extra = [material, sway in the wind, glow, free].
class Brush {
  constructor(m = new Mesh()) { this.mesh = m; this.M = M4.id(); this.ex = [0, 0, 0, 0]; this.stack = []; }
  at(...m) { this.stack.push(this.M); this.M = M4.chain(this.M, ...m); return this; } pop() { this.M = this.stack.pop(); return this; }
  set(mat = 0, sway = 0, glow = 0, w = 0) { this.ex = [mat / 16, sway, glow, w]; return this; }
  v(p, n, c, ao = 1, ex) { return this.mesh.v(M4.pt(this.M, p), nrm(M4.dir(this.M, n)), [c[0], c[1], c[2], ao], ex || this.ex); }
  quad(a, b, c, d, col, ao) { const n = nrm(cross(sub(b, a), sub(d, a))), k = [a, b, c, d].map((p, i) => this.v(p, n, col, Array.isArray(ao) ? ao[i] : ao)); this.mesh.tri(k[0], k[1], k[2]); this.mesh.tri(k[0], k[2], k[3]); return this; }
  box(c, h, col, ao = [1, 1]) { const [x, y, z] = c, [a, b, d] = h, q = (i, j, k) => [x + i * a, y + j * b, z + k * d], lo = ao[0], hi = ao[1], s = [lo, hi, hi, lo], f = Array.isArray(col[0]) ? col : [col, col, col];
    this.quad(q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1), f[0], [lo, lo, hi, hi]); this.quad(q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1), f[0], [lo, lo, hi, hi]); this.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), f[1], [lo, lo, hi, hi]); this.quad(q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1), f[1], [lo, lo, hi, hi]); this.quad(q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1), f[2], hi); this.quad(q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1), f[2], lo); return this; }
  // fn(u, v) -> point; normals from the surface itself. col may be a function of (u, v)
  grid(fn, nu, nv, col, o = {}) {
    const base = this.mesh.count, e = 1e-3, g = (a, b) => fn(clamp(a), clamp(b)), cf = typeof col === 'function';
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = fn(u, v); let du = sub(g(u + e, v), g(u - e, v)), dv = sub(g(u, v + e), g(u, v - e)); if (len3(du) < 1e-7) { const w = v < .5 ? v + .03 : v - .03; du = sub(g(u + e, w), g(u - e, w)); } if (len3(dv) < 1e-7) { const w = u < .5 ? u + .03 : u - .03; dv = sub(g(w, v + e), g(w, v - e)); } let n = nrm(cross(du, dv)); if (o.flip) n = mul(n, -1); if (o.n) n = o.n(p, n, u, v); this.v(p, n, cf ? col(u, v, p) : col, o.ao ? o.ao(u, v) : 1, o.ex ? o.ex(u, v) : undefined); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; if (o.flip) { this.mesh.tri(a, a + 1, b); this.mesh.tri(a + 1, b + 1, b); } else { this.mesh.tri(a, b, a + 1); this.mesh.tri(a + 1, b, b + 1); } } return this;
  }
  // tube along points; r = radius per point (number, array or function of 0..1); flat = squash of the cross-section [side, up]; ends are rounded unless o.open
  tube(pts, r, col, o = {}) {
    const n = pts.length, k = o.n || 10, R = i => typeof r === 'function' ? r(i / (n - 1)) : Array.isArray(r) ? r[i] : r, fl = o.flat || [1, 1], cf = typeof col === 'function'; const rings = []; let up = o.up || [0, 1, .01];
    for (let i = 0; i < n; i++) { const d = nrm(sub(pts[min(n - 1, i + 1)], pts[max(0, i - 1)])); let s = cross(up, d); if (len3(s) < 1e-4) s = cross([1, .1, 0], d); s = nrm(s); const u = nrm(cross(d, s)); if (!o.up) up = u; rings.push([pts[i], d, s, u, R(i), i / (n - 1), 0]); }
    if (!o.open) { const cap = (q, dir) => { const [p, d, s, u, rr, f] = q, m = min(fl[0], fl[1]), a = [.55, .87, 1].map(h => [add(p, d, dir * rr * m * h), d, s, u, rr * sqrt(max(0, 1 - h * h)) + 1e-5, f, dir * h]); return dir < 0 ? a.reverse() : a; }; rings.unshift(...cap(rings[0], -1)); rings.push(...cap(rings[rings.length - 1], 1)); }
    const base = this.mesh.count, m = rings.length; rings.forEach(([p, d, s, u, rr, f, c]) => { const co = cf ? col(f) : col; for (let j = 0; j < k; j++) { const a = j / k * 2 * PI, x = cos(a), y = sin(a), nn = nrm(add(add(mul(s, x / fl[0]), u, y / fl[1]), d, c * 1.6)); this.v(add(add(p, s, x * rr * fl[0]), u, y * rr * fl[1]), nn, co, o.ao ? o.ao(f) : 1, o.ex ? o.ex(f) : undefined); } });
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < k; j++) { const a = base + i * k + j, b = base + i * k + (j + 1) % k; this.mesh.tri(a, b, a + k); this.mesh.tri(b, b + k, a + k); } return this;
  }
  cyl(a, b, r0, r1, col, o = {}) { const d = nrm(sub(b, a)); this.tube([a, b], [r0, r1], col, { open: true, n: 14, ...o }); if (!o.nocap) for (const [p, r, s] of [[a, r0, -1], [b, r1, 1]]) { if (r < 1e-3) continue; const [x, y] = basis(d), k = o.n || 14, c = this.v(p, mul(d, s), o.cap || col, o.ao ? 1 : 1), q = []; for (let j = 0; j < k; j++) { const t = j / k * 2 * PI; q.push(this.v(add(add(p, x, r * cos(t)), y, r * sin(t)), mul(d, s), o.cap || col)); } for (let j = 0; j < k; j++) s > 0 ? this.mesh.tri(c, q[j], q[(j + 1) % k]) : this.mesh.tri(c, q[(j + 1) % k], q[j]); } return this; }
  ell(c, r, col, o = {}) { const n = o.n || 12, R = Array.isArray(r) ? r : [r, r, r]; return this.grid((u, v) => { const a = v * PI, b = u * 2 * PI; return [c[0] + R[0] * sin(a) * cos(b), c[1] + R[1] * cos(a), c[2] + R[2] * sin(a) * sin(b)]; }, n * 2, n, col, { ...o, n: p => nrm([(p[0] - c[0]) / R[0] ** 2, (p[1] - c[1]) / R[1] ** 2, (p[2] - c[2]) / R[2] ** 2]), flip: false }); }
  ring(c, ax, R, r, col, o = {}) { const [x, y] = basis(nrm(ax)), n = o.m || 36, p = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; p.push(add(add(c, x, R * cos(a)), y, R * sin(a))); } return this.tube(p, r, col, { open: true, n: 6, ...o }); }
  // organic shape from a distance function, meshed with surface nets; col may be a function of (point, normal)
  field(f, lo, hi, q, col, o = {}) {
    const [nx, ny, nz] = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / q) + 1), D = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i, VI = new Int32Array(nx * ny * nz).fill(-1), E = q * .05;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * q, lo[1] + j * q, lo[2] + k * q);
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = (x, y, z) => nrm([f(x + E, y, z) - f(x - E, y, z), f(x, y + E, z) - f(x, y - E, z), f(x, y, z + E) - f(x, y, z - E)]);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let s = 0; const d = C.map(c => D[id(i + c[0], j + c[1], k + c[2])]); for (const x of d) if (x < 0) s++; if (!s || s === 8) continue; let X = 0, Y = 0, Z = 0, m = 0; for (const [a, b] of ED) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]); X += lerp(C[a][0], C[b][0], t); Y += lerp(C[a][1], C[b][1], t); Z += lerp(C[a][2], C[b][2], t); m++; } let p = [lo[0] + (i + X / m) * q, lo[1] + (j + Y / m) * q, lo[2] + (k + Z / m) * q]; const n0 = g(...p), dd = f(...p); if (abs(dd) < q) p = add(p, n0, -dd * .8); const n = g(...p), cc = typeof col === 'function' ? col(p, n) : col; VI[id(i, j, k)] = this.v(p, n, cc, o.ao ? o.ao(p, n) : 1, o.ex ? o.ex(p, n) : undefined); }
    const Q = (a, b, c, d, fl) => { const v = [VI[a], VI[b], VI[c], VI[d]]; if (v.some(x => x < 0)) return; fl ? (this.mesh.tri(v[0], v[1], v[2]), this.mesh.tri(v[2], v[1], v[3])) : (this.mesh.tri(v[0], v[2], v[1]), this.mesh.tri(v[1], v[2], v[3])); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; if (a !== D[id(i + 1, j, k)] < 0) Q(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j - 1, k), id(i, j, k), a); if (a !== D[id(i, j + 1, k)] < 0) Q(id(i - 1, j, k - 1), id(i, j, k - 1), id(i - 1, j, k), id(i, j, k), !a); if (a !== D[id(i, j, k + 1)] < 0) Q(id(i - 1, j - 1, k), id(i, j - 1, k), id(i - 1, j, k), id(i, j, k), a); } return this;
  }
  done() { return this.mesh.upload(); }
}
// distance helpers for field()
const sdEll = (x, y, z, cx, cy, cz, a, b, c) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k0 = hypot(X, Y, Z), k1 = hypot(X / a, Y / b, Z / c); return k0 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const sdCap = (x, y, z, a, b, r0, r1 = r0) => { const p = [x - a[0], y - a[1], z - a[2]], d = sub(b, a), h = clamp(dot(p, d) / dot(d, d)); return hypot(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - lerp(r0, r1, h); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
// a mesh that is rebuilt for every picture: cloth, hair, limbs
class Fluid extends Mesh {
  constructor() { super(); this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); this.vaos = new Map(); }
  begin() { this.p = []; this.n = []; this.c = []; this.e = []; this.idx = []; return new Brush(this); }
  upload() { const n = this.count, b = new ArrayBuffer(n * 24), f = new Float32Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (k < 3) f[i * 6 + k] = this.p[i * 3 + k]; i8[i * 24 + 12 + k] = round(clamp(this.n[i * 4 + k], -1, 1) * 127); u8[i * 24 + 16 + k] = round(clamp(this.c[i * 4 + k]) * 255); u8[i * 24 + 20 + k] = round(clamp(this.e[i * 4 + k]) * 255); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STREAM_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STREAM_DRAW); this.ni = this.idx.length; return this; }
}
