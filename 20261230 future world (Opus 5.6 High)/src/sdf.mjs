// Signed-distance modelling: shapes are formulas, this file turns them into triangle meshes.
export const { abs, min, max, sqrt, hypot, sin, cos, exp, floor, PI, atan2, sign, pow } = Math;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, gauss = x => exp(-x * x);
export const smax = (a, b, r) => { const u = max(r + a, 0), v = max(r + b, 0); return min(-r, max(a, b)) + sqrt(u * u + v * v); };   // round intersection
export const smin = (a, b, r) => { const u = max(r - a, 0), v = max(r - b, 0); return max(r, min(a, b)) - sqrt(u * u + v * v); };   // round union
export const blend = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); };                  // soft, clay-like union
export const box = (x, y, z, a, b, c, r = 0) => { const p = abs(x) - a + r, q = abs(y) - b + r, s = abs(z) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
export const ell = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; };
export const caps = (x, y, z, a, b, ra, rb) => { const X = x - a[0], Y = y - a[1], Z = z - a[2], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], t = clamp((X * u + Y * v + Z * w) / (u * u + v * v + w * w)); return hypot(X - u * t, Y - v * t, Z - w * t) - mix(ra, rb, t); };
// smooth curve through control points: tabulated, then blurred so that its curvature has no steps (reflections show every step)
export function curve(pts, blur = .05) {
  const P = [...pts].sort((a, b) => a[0] - b[0]), lo = P[0][0] - 1, hi = P[P.length - 1][0] + 1, N = 4096, T = new Float64Array(N), st = (hi - lo) / (N - 1);
  const m = P.map((p, i) => i === 0 || i === P.length - 1 ? 0 : (P[i + 1][1] - P[i - 1][1]) / (P[i + 1][0] - P[i - 1][0])); m[0] = (P[1][1] - P[0][1]) / (P[1][0] - P[0][0]); const e = P.length - 1; m[e] = (P[e][1] - P[e - 1][1]) / (P[e][0] - P[e - 1][0]);
  for (let i = 0; i < N; i++) { const x = lo + i * st; if (x <= P[0][0]) { T[i] = P[0][1] + m[0] * (x - P[0][0]); continue; } if (x >= P[e][0]) { T[i] = P[e][1] + m[e] * (x - P[e][0]); continue; } let k = 0; while (x > P[k + 1][0]) k++; const h = P[k + 1][0] - P[k][0], t = (x - P[k][0]) / h, a = t * t, b = a * t; T[i] = (2 * b - 3 * a + 1) * P[k][1] + (b - 2 * a + t) * h * m[k] + (3 * a - 2 * b) * P[k + 1][1] + (b - a) * h * m[k + 1]; }
  let S = T; if (blur) { const r = Math.ceil(blur / st), pass = A => { const o = new Float64Array(N); let s = 0; const at = i => A[clamp(i, 0, N - 1)]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } return o; }; S = pass(pass(pass(T))); }
  return x => { const q = clamp((x - lo) / st, 0, N - 1.001), i = q | 0; return S[i] + (S[i + 1] - S[i]) * (q - i); };
}
// surface nets on a sparse grid; vertices are pulled onto the exact surface, normals come from the formula's gradient
// mirror: the shape is the same on both sides of x = 0, so only one half is worked out
export function mesh(f, lo, hi, h, attr, mirror = false) {
  if (mirror) lo = [-h / 2, lo[1], lo[2]];
  const B = 8, n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h / B)), S = B * h, NX = n[0] * B + 4, NY = n[1] * B + 4, cells = new Map(), P = [], F = [], C = new Float32Array(729), key = (i, j, k) => (k * NY + j) * NX + i, edges = [];
  for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) {
    const x0 = lo[0] + a * S, y0 = lo[1] + b * S, z0 = lo[2] + c * S; if (abs(f(x0 + S / 2, y0 + S / 2, z0 + S / 2)) > S * 1.35) continue;
    let pos = 0; for (let k = 0, q = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++, q++) { C[q] = f(x0 + i * h, y0 + j * h, z0 + k * h); if (C[q] > 0) pos++; } if (!pos || pos === 729) continue;
    for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const o = (k * 9 + j) * 9 + i, v = [C[o], C[o + 1], C[o + 9], C[o + 10], C[o + 81], C[o + 82], C[o + 90], C[o + 91]]; let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0; const ed = (p, q, ax) => { if ((v[p] < 0) === (v[q] < 0)) return; const t = v[p] / (v[p] - v[q]); sx += (p & 1) + (ax === 0 ? t : 0); sy += (p >> 1 & 1) + (ax === 1 ? t : 0); sz += (p >> 2) + (ax === 2 ? t : 0); cnt++; };
      ed(0, 1, 0); ed(2, 3, 0); ed(4, 5, 0); ed(6, 7, 0); ed(0, 2, 1); ed(1, 3, 1); ed(4, 6, 1); ed(5, 7, 1); ed(0, 4, 2); ed(1, 5, 2); ed(2, 6, 2); ed(3, 7, 2);
      const I = a * B + i + 1, J = b * B + j + 1, K = c * B + k + 1; cells.set(key(I, J, K), P.length / 3); P.push(x0 + (i + sx / cnt) * h, y0 + (j + sy / cnt) * h, z0 + (k + sz / cnt) * h);
      if ((v[0] < 0) !== (v[1] < 0)) edges.push(I, J, K, 0, v[0] < 0 ? 1 : 0); if ((v[0] < 0) !== (v[2] < 0)) edges.push(I, J, K, 1, v[0] < 0 ? 1 : 0); if ((v[0] < 0) !== (v[4] < 0)) edges.push(I, J, K, 2, v[0] < 0 ? 1 : 0);
    } }
  for (let e = 0; e < edges.length; e += 5) { const [I, J, K, ax, inn] = edges.slice(e, e + 5), g = (a, b, c) => cells.get(key(I - a, J - b, K - c)); let q = ax === 0 ? [g(0, 0, 0), g(0, 1, 0), g(0, 1, 1), g(0, 0, 1)] : ax === 1 ? [g(0, 0, 0), g(0, 0, 1), g(1, 0, 1), g(1, 0, 0)] : [g(0, 0, 0), g(1, 0, 0), g(1, 1, 0), g(0, 1, 0)]; if (q.some(v => v === undefined)) continue; if (!inn) q.reverse(); F.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const N = P.length / 3, nor = new Float32Array(P.length), e = h * .35; let extra = attr && new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz, l; for (let it = 0; it < 3; it++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = hypot(gx, gy, gz) || 1; if (it === 2) break; const s = clamp(f(x, y, z) / (l / (2 * e)), -h * .6, h * .6) / l; x -= gx * s; y -= gy * s; z -= gz * s; } P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l; if (attr) extra.set(attr(x, y, z, nor.subarray(i * 3, i * 3 + 3)), i * 4); }
  if (mirror) { const map = new Uint32Array(N), Q = P.slice(), n2 = Array.from(nor), x2 = extra && Array.from(extra), F2 = F.slice(); let c = N; for (let i = 0; i < N; i++) { if (abs(P[i * 3]) < h * .1) { map[i] = i; Q[i * 3] = 0; continue; } map[i] = c++; Q.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); n2.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); if (x2) x2.push(extra[i * 4], extra[i * 4 + 1], extra[i * 4 + 2], extra[i * 4 + 3]); } for (let k = 0; k < F.length; k += 3) { const a = map[F[k]], b = map[F[k + 1]], d = map[F[k + 2]]; if (a === F[k] && b === F[k + 1] && d === F[k + 2]) continue; F2.push(a, d, b); } return { pos: Float32Array.from(Q), nor: Float32Array.from(n2), idx: Uint32Array.from(F2), extra: x2 && Float32Array.from(x2) }; }
  return { pos: Float32Array.from(P), nor, idx: Uint32Array.from(F), extra };
}
// binary file: vertex count, index count, then per vertex position f32x3, normal i16x4, extra u8x4 (24 bytes), then indices u32
export function pack(m) { const n = m.pos.length / 3, b = Buffer.alloc(8 + n * 24 + m.idx.length * 4), f = new Float32Array(b.buffer, b.byteOffset + 8, n * 6), s = new Int16Array(b.buffer, b.byteOffset + 8, n * 12), u = new Uint8Array(b.buffer, b.byteOffset + 8, n * 24); b.writeUInt32LE(n, 0); b.writeUInt32LE(m.idx.length, 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (k < 3) { f[i * 6 + k] = m.pos[i * 3 + k]; s[i * 12 + 6 + k] = Math.round(clamp(m.nor[i * 3 + k], -1, 1) * 32767); } u[i * 24 + 20 + k] = m.extra ? Math.round(clamp(m.extra[i * 4 + k]) * 255) : 0; } new Uint32Array(b.buffer, b.byteOffset + 8 + n * 24, m.idx.length).set(m.idx); return b; }
