// The nest: a signed distance field in millimetres (x right, y up, z towards the front glass at z = 0; positive = air),
// sampled into a grid per shot, and filled with individual grains of sand, humus and gravel.
const TUN = 3.05, QTUN = 3.7;
// tunnels: points, radius, time window in which they are dug (0..1 on the nest's growth clock; before 0 = founding queen)
const TUNNELS = {
  shaft: { p: [[8, 3, -2.6], [10.5, -10, -2.5], [5, -22, -2.6], [-1, -31, -3.2]], r: [QTUN + .5, QTUN, QTUN, QTUN], t: [-1, -.5] },
  t1: { p: [[4, -36.5, -2.2], [22, -42, -1.6], [38, -44, -1.7], [54, -54, -1.8]], r: TUN, t: [.02, .2] },
  t2: { p: [[-13, -37.5, -2], [-30, -44, -1.7], [-44, -46, -1.7], [-60, -57, -1.8]], r: TUN, t: [.08, .28] },
  t3: { p: [[22, -42, -1.6], [21, -56, -1.9], [11, -70, -1.7], [2, -80, -2.4]], r: TUN + .2, t: [.2, .36] },
  t4: { p: [[-30, -44, -1.7], [-34, -60, -1.8], [-43, -75, -1.7], [-56, -86, -1.9]], r: TUN, t: [.3, .5] },
  t5: { p: [[61, -60, -2], [54, -74, -1.7], [62, -88, -1.8], [57, -101, -2]], r: TUN, t: [.36, .58] },
  t6: { p: [[4, -86.5, -2.3], [24, -91, -1.7], [41, -104, -1.9]], r: TUN, t: [.46, .64] },
  t7: { p: [[-20, -89, -2.2], [-34, -101, -1.7], [-35, -113, -1.9]], r: TUN, t: [.52, .74] },
  t8: { p: [[-44, -46, -1.7], [-41, -28, -1.8], [-50, -14, -1.7], [-47, 3, -2]], r: TUN, t: [.34, .52] },
  t9: { p: [[38, -44, -1.7], [44, -28, -1.7], [58, -16, -1.8], [55, 3, -2]], r: TUN, t: [.3, .46] },
  t10: { p: [[-68, -90, -1.9], [-84, -98, -1.7], [-80, -115, -1.8], [-66, -122, -1.8]], r: TUN, t: [.68, .92] },
  t11: { p: [[68, -57, -1.9], [84, -65, -1.7], [87, -82, -2]], r: TUN, t: [.5, .7] },
  t12: { p: [[-73, -60, -1.9], [-88, -68, -1.7], [-86, -80, -1.7], [-94, -88, -1.8]], r: TUN, t: [.6, .85] },
  t13: { p: [[-35, -113, -1.9], [-14, -114, -1.8], [6, -121, -1.8], [26, -118, -1.7]], r: TUN, t: [.74, .98] },
  t14: { p: [[87, -86, -2], [90, -102, -1.7], [78, -114, -1.8]], r: TUN, t: [.76, .95] },
};
const CHAMBERS = {
  c0: { c: [-4, -35, -3.6], r: [12, 5.6, 7.5], fl: 3.4, t: [-.5, -.3] }, c1: { c: [61, -55.5, -3.1], r: [12.5, 6.2, 7], fl: 3.4, t: [.2, .32] },
  c2: { c: [-66, -58, -3], r: [11.5, 5.8, 6.6], fl: 3.2, t: [.28, .4] }, c3: { c: [-8, -83, -4.6], r: [18, 8.4, 10], fl: 4.6, t: [.36, .54] },
  c4: { c: [-62, -88, -2.8], r: [11, 5.6, 6.4], fl: 3.2, t: [.5, .62] }, c5: { c: [50, -106, -3.1], r: [12, 5.6, 6.5], fl: 3.4, t: [.6, .74] },
  c6: { c: [-29, -115.5, -3], r: [10.5, 5.6, 6.4], fl: 3.4, t: [.74, .86] }, c7: { c: [87, -83, -2.8], r: [7.5, 5, 5.5], fl: 3.2, t: [.7, .8] },
};
const smin = (a, b, k) => { const q = max(k - abs(a - b), 0) / k; return min(a, b) - q * q * k * .25; };
const segD = (p, a, b, ra, rb) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2], t = clamp((u * x + v * y + w * z) / (x * x + y * y + z * z)); return hypot(u - x * t, v - y * t, w - z * t) - lerp(ra, rb, t); };
const ellD = (p, c, r) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], a = hypot(x / r[0], y / r[1], z / r[2]), b = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return b < 1e-6 ? -min(r[0], r[1], r[2]) : a * (a - 1) / b; };
// smooth polyline through the tunnel points
const crom = (P, u) => { const n = P.length - 1, i = min(n - 1, floor(u * n)), f = u * n - i, g = q => P[clamp(q, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };

// soil state for a shot: grow = nest clock; extra prims allow local work (a half-dug shaft, a tunnel face)
class Soil {
  constructor({ lo, hi, h = .5, grow = 2, extra = [], skip = [], mounds = [[8, -4, 1]], flat = 1, seed = 1 }) {
    this.lo = lo; this.hi = hi; this.h = h; this.mounds = mounds; this.flat = flat; this.seed = seed; this.prims = []; this.all = [];
    const near = (a, b, r) => [0, 1, 2].every(k => max(a[k], b[k]) + r > lo[k] && min(a[k], b[k]) - r < hi[k]);
    const seg = (P, r, t0, t1, cut = 1) => { const N = (P.length - 1) * 6; for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N; if (u >= cut) break; const a = crom(P, u), b = crom(P, min(v, cut)), R = q => Array.isArray(r) ? r[min(r.length - 1, round(q * (r.length - 1)))] : r; if (near(a, b, 5)) this.prims.push({ a, b, ra: R(u), rb: R(v), t0: lerp(t0, t1, u), t1: lerp(t0, t1, v) }); } };
    const all = grow === 'film';
    for (const k in TUNNELS) { const T = TUNNELS[k]; if (skip.includes(k)) continue; const f = all ? 1 : clamp((grow - T.t[0]) / (T.t[1] - T.t[0])); if (f > 0) seg(T.p, T.r, T.t[0], T.t[1], f); }
    for (const k in CHAMBERS) { const C = CHAMBERS[k]; if (skip.includes(k)) continue; const f = all ? 1 : clamp((grow - C.t[0]) / (C.t[1] - C.t[0])); if (f > 0 && near(C.c, C.c, 18)) this.prims.push({ c: C.c, r: mul(C.r, pow(f, .4)), fl: C.fl * pow(f, .4), t0: C.t[0], t1: C.t[1] }); }
    for (const e of extra) e.p ? seg(e.p, e.r, 0, 0) : this.prims.push(e);
    this.n = [0, 1, 2].map(k => round((hi[k] - lo[k]) / h) + 1); const [nx, ny, nz] = this.n, F = this.F = new Float32Array(nx * ny * nz); let w = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[w++] = this.exact([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  }
  top(x, z) { let y = (noise2(x * .09 + 40, z * .09 + 7) - .5) * 2.2 * this.flat + (noise2(x * .33, z * .33 + 90) - .5) * .7; for (const [mx, mz, s, R = 11] of this.mounds) { const d = hypot(x - mx, (z - mz) * 1.0) / R; y += s * 3.6 * exp(-Math.pow((d - .82) * 2.6, 2)); } return y; }
  tunnel(p) {
    let d = 1e3; for (const q of this.prims) { let e; if (q.c) { e = ellD(p, q.c, q.r); e = -smin(-e, p[1] - (q.c[1] - q.fl), 1.4); } else e = segD(p, q.a, q.b, q.ra, q.rb); if (e < d + 1.5) d = d > 900 ? e : smin(d, e, 1.5); }
    return d;
  }
  exact(p) {
    const t = this.tunnel(p) + (noise3(p[0] * .42 + 9, p[1] * .42, p[2] * .42 + 5) - .5) * 1.1 + (noise3(p[0] * 1.3, p[1] * 1.3 + 31, p[2] * 1.3) - .5) * .42, s = (p[1] - this.top(p[0], p[2])) * .93;
    return max(-smin(-s, t, 1.2), p[2]);
  }
  // time at which the ground at p is dug away (for the time-lapse)
  dug(p) { let T = 9; for (const q of this.prims) { if (q.c) { const e = ellD(p, q.c, q.r); if (e < .9) T = min(T, lerp(q.t0, q.t1, pow(clamp(hypot((p[0] - q.c[0]) / q.r[0], (p[1] - q.c[1]) / q.r[1], (p[2] - q.c[2]) / q.r[2])), 2))); } else { const e = segD(p, q.a, q.b, q.ra, q.rb); if (e < .9) T = min(T, q.t0 + .002); } } return T + (noise3(p[0] * .8, p[1] * .8, p[2] * .8 + 60) - .5) * .02; }
  d(p) {
    const h = this.h, L = this.lo, [nx, ny, nz] = this.n, x = clamp((p[0] - L[0]) / h, 0, nx - 1.001), y = clamp((p[1] - L[1]) / h, 0, ny - 1.001), z = clamp((p[2] - L[2]) / h, 0, nz - 1.001), i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, F = this.F, o = i + nx * (j + ny * k), q = nx * ny;
    return ((F[o] * (1 - a) + F[o + 1] * a) * (1 - b) + (F[o + nx] * (1 - a) + F[o + nx + 1] * a) * b) * (1 - c) + ((F[o + q] * (1 - a) + F[o + q + 1] * a) * (1 - b) + (F[o + q + nx] * (1 - a) + F[o + q + nx + 1] * a) * b) * c;
  }
  // gradient without the glass plane, so that ants next to the glass still stand on the floor
  grad(p, e = .5) { const z = min(p[2], -e - .05); return nrm([this.d([p[0] + e, p[1], z]) - this.d([p[0] - e, p[1], z]), this.d([p[0], p[1] + e, z]) - this.d([p[0], p[1] - e, z]), this.d([p[0], p[1], z + e]) - this.d([p[0], p[1], z - e])]); }
  // walk from a point in the air along dir until the soil surface
  hit(o, dir, far = 12) { let t = 0; for (let i = 0; i < 60 && t < far; i++) { const d = this.d(add(o, dir, t)); if (d < .01) break; t += max(d * .8, .01); } return add(o, dir, t); }
  damp(p) { return smooth(-1.5, -14, p[1]) * clamp(.25 + 1.1 * fbm3(p[0] * .09 + 3, p[1] * .09, p[2] * .09, 3)) + .5 * smooth(-60, -125, p[1]) * noise2(p[0] * .05, p[1] * .05); }

  // grains; opt.fine: list of [centre, radius] where dust-size particles are added; opt.clear: [[points], radius] keeps large stones off ant paths
  fill(opt = {}) {
    const { lo, hi, seed } = this, G = this.G = { n: 0, cap: 1 << 16, pos: null, dat: null, time: null }, clear = opt.clear || [], gs = opt.size || 1;
    G.pos = new Float32Array(G.cap * 4); G.dat = new Uint8Array(G.cap * 16); G.time = new Float32Array(G.cap);
    const push = (p, r, kind, R, time = 9) => {
      if (G.n >= G.cap) { G.cap *= 2; for (const [k, C] of [['pos', Float32Array], ['dat', Uint8Array], ['time', Float32Array]]) { const a = new C(G[k].length * 2); a.set(G[k]); G[k] = a; } }
      const i = G.n++, d = G.dat, o = i * 16; G.pos.set([p[0], p[1], p[2], r], i * 4); G.time[i] = time;
      const q = [R() - .5, R() - .5, R() - .5, R() - .5], l = hypot(...q) || 1, s = new Int16Array(d.buffer, o, 4); for (let k = 0; k < 4; k++) s[k] = q[k] / l * 32767;
      const [c, tr] = grainColor(kind, R), v = .82 + R() * .36, dm = clamp(this.damp(p)); for (let k = 0; k < 3; k++) d[o + 8 + k] = clamp(c[k] * v) * 255; d[o + 11] = tr * 255;
      d[o + 12] = R() * 8 | 0; d[o + 13] = dm * 255; d[o + 14] = kind === 1 ? 255 : R() * 120; d[o + 15] = R() * 255;
    };
    const film = opt.film, layer = (c, prob, r0, r1, dLo, dHi, sd, fn) => {
      const a = [0, 1, 2].map(k => floor(lo[k] / c)), b = [0, 1, 2].map(k => Math.ceil(hi[k] / c));
      for (let k = a[2]; k < b[2]; k++) for (let j = a[1]; j < b[1]; j++) for (let i = a[0]; i < b[0]; i++) {
        const mid = this.d([(i + .5) * c, (j + .5) * c, min((k + .5) * c, -.02)]); if ((mid > dHi + c || mid < dLo - c) && !(film && mid > 0)) continue;
        const R = Rng((hash(i, j, k) * 4294967296 ^ sd * 7919 ^ seed) >>> 0); if (R() > prob) continue;
        const p = [(i + R()) * c, (j + R()) * c, (k + R()) * c]; if (p[2] > 0 || p.some((v, q) => v < lo[q] || v > hi[q])) continue;
        const r = r0 + (r1 - r0) * pow(R(), 1.8), d = this.d(p); fn(p, r, d, R);
      }
    };
    const kindOf = (p, R) => { const hum = smooth(-10, 0, p[1]) * .3 + .2; return R() < hum ? 1 : 0; };
    const main = (p, r, d, R) => { if (d < -.22 * r - (r > .4 ? .3 * r : 0) && d > -(r * .6 + .62)) push(p, r, kindOf(p, R), R); else if (film && d > -.3 && p[2] > -2.6) { const T = this.dug(p); if (T > -.2 && p[1] < this.top(p[0], p[2])) push(p, r, kindOf(p, R), R, T); } };
    layer(.43 * gs, 1, .17 * gs, .33 * gs, -.9, 0, 1, main);
    layer(1.35 * gs, .2, .34 * gs, .62 * gs, -1.2, 0, 2, main);
    // gravel
    if (!opt.noStones) layer(7.5, .4, .9, 2.3, -3.4, 0, 3, (p, r, d, R) => { if (d > -r * .55 || d < -r - .8) return; for (const [P, q] of clear) for (let i = 0; i < P.length - 1; i++) if (segD(p, P[i], P[i + 1], 0, 0) < q + r) return; push(p, r, 2, R); });
    // loose crumbs lying on floors
    layer(.8, .16, .09, .24, 0, .5, 4, (p, r, d, R) => { if (d < 0 || d > .6) return; const g = this.grad(p, .4); if (g[1] < .72) return; push(add(p, g, r * .55 - d - .05), r, R() < .3 ? 1 : 0, R); });
    for (const [c, rad] of opt.fine || []) { const sv = [this.lo, this.hi]; const L2 = [0, 1, 2].map(k => max(sv[0][k], c[k] - rad)), H2 = [0, 1, 2].map(k => min(sv[1][k], c[k] + rad)), s = .15; for (let z = L2[2]; z < H2[2]; z += s) for (let y = L2[1]; y < H2[1]; y += s) for (let x = L2[0]; x < H2[0]; x += s) { const d = this.d([x, y, z]); if (d < -.5 || d > -.06) continue; const R = Rng((hash(x * 91 | 0, y * 91 | 0, z * 91 | 0) * 4294967296) >>> 0); if (R() > .7 * (1 - dist([x, y, z], c) / rad)) continue; push([x + R() * s, y + R() * s, min(z + R() * s, -.02)], .018 + .05 * pow(R(), 2), R() < .62 ? 1 : 0, R); } }
    if (opt.also) opt.also(push, this);
    // hash of the visible grains for footing
    const cell = this.cell = new Map(), g = G.pos; for (let i = 0; i < G.n; i++) { if (G.time[i] < 9 || g[i * 4 + 3] < .1) continue; if (this.d([g[i * 4], g[i * 4 + 1], g[i * 4 + 2]]) < -g[i * 4 + 3] - .1) continue; const k = this.key(g[i * 4], g[i * 4 + 1], g[i * 4 + 2]); let l = cell.get(k); if (!l) cell.set(k, l = []); l.push(i); }
    return this;
  }
  key(x, y, z) { return (floor(x) + 512) * 1048576 + (floor(y) + 512) * 1024 + floor(z) + 512; }
  // lowest point a small sphere reaches when lowered along dir from o; on real grains, not only on the smooth surface
  foot(o, dir, far = 3) {
    const g = this.G.pos, seen = new Set(); let best = far, hitN = null; const base = this.hit(o, dir, far), tb = dist(base, o);
    for (let t = 0; t <= min(far, tb + 1); t += .5) { const p = add(o, dir, t); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const k = this.key(p[0] + a, p[1] + b, p[2] + c); if (seen.has(k)) continue; seen.add(k); const l = this.cell.get(k); if (l) for (const i of l) { const x = g[i * 4] - o[0], y = g[i * 4 + 1] - o[1], z = g[i * 4 + 2] - o[2], r = g[i * 4 + 3] * .94, m = x * dir[0] + y * dir[1] + z * dir[2], q = r * r - (x * x + y * y + z * z - m * m); if (q > 0) { const h = m - sqrt(q); if (h > -.2 && h < best) { best = h; hitN = nrm(sub(add(o, dir, h), [g[i * 4], g[i * 4 + 1], g[i * 4 + 2]])); } } } } }
    if (best > tb + .45) best = tb + .1; return [add(o, dir, best), hitN || mul(dir, -1)];
  }
  // remove grains inside a sphere (space for things that are placed by hand)
  carve(c, r) { const g = this.G; for (let i = 0; i < g.n; i++) if (dist([g.pos[i * 4], g.pos[i * 4 + 1], g.pos[i * 4 + 2]], c) < r) g.pos[i * 4 + 3] = 0; }
  // the dark fine earth between the grains
  matrix() { const F = this.F, n = this.n, m = new Mesh(), G = new Float32Array(F.length); for (let i = 0; i < F.length; i++) G[i] = F[i] + .42; for (let k = 0, w = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++, w++) if (j === 0 || i === 0 || k === 0 || i === n[0] - 1) G[w] = .5; m.flip = 1; const s = new Float32Array(G.length); for (let i = 0; i < s.length; i++) s[i] = G[i]; return surfaceNets(n[0], n[1], n[2], s, this.lo, this.h, m, null, p => [clamp(this.damp(p)), noise3(p[0] * 2, p[1] * 2, p[2] * 2), 1, 1]); }
}
// 0 mineral, 1 humus, 2 stone -> [colour, translucency]
function grainColor(kind, R) {
  if (kind === 1) return [mix3([.085, .05, .028], [.19, .115, .06], R()), 0];
  const q = R(); if (kind === 2) return q < .4 ? [mix3([.34, .29, .23], [.46, .41, .34], R()), .05] : q < .7 ? [mix3([.3, .19, .11], [.42, .27, .16], R()), .05] : [mix3([.16, .15, .14], [.26, .24, .22], R()), 0];
  if (q < .36) return [mix3([.42, .32, .21], [.6, .5, .37], R()), .5]; if (q < .58) return [mix3([.38, .2, .085], [.52, .33, .16], R()), .7]; if (q < .74) return [mix3([.44, .36, .28], [.62, .55, .45], R()), .2];
  if (q < .84) return [mix3([.06, .055, .05], [.14, .125, .11], R()), 0]; if (q < .93) return [mix3([.24, .1, .045], [.36, .17, .085], R()), .15]; return [mix3([.6, .58, .52], [.76, .73, .68], R()), .85];
}
// eight angular, slightly rounded grain shapes at four levels of detail
let GRAINS;
function makeGrains() {
  const ico = (() => { const t = (1 + sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; return { V, F }; })();
  const sphere = n => { let V = ico.V.slice(), F = ico.F; while (n--) { const M = new Map(), mid = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; let i = M.get(k); if (i === undefined) { i = V.push(nrm(add(V[a], V[b]))) - 1; M.set(k, i); } return i; }; F = F.flatMap(([a, b, c]) => { const d = mid(a, b), e = mid(b, c), f = mid(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]; }); } return { V, F }; };
  GRAINS = [...Array(8).keys()].map(v => {
    const R = Rng(v * 991 + 5), P = [...Array(9 + v % 4)].map(() => [nrm([R() - .5, R() - .5, R() - .5]), .66 + R() * .4]), sc = [R.r(.88, 1.2), R.r(.8, 1.02), R.r(.84, 1.1)], rnd = 16 + R() * 30;
    const rad = u => { let s = 0; for (const [n, h] of P) { const c = dot(u, n) / h; if (c > .05) s += pow(c, rnd); } return (1 / pow(s + pow(.86, rnd), 1 / rnd)) * (1 + .2 * (fbm3(u[0] * 2.1 + v * 7, u[1] * 2.1, u[2] * 2.1, 4) - .5) - .09 * pow(noise3(u[0] * 4 + v, u[1] * 4, u[2] * 4), 4)); };
    const at = u => { const r = rad(u); return [u[0] * r * sc[0], u[1] * r * sc[1], u[2] * r * sc[2]]; };
    return [3, 2, 1, 0].map(l => { const { V, F } = sphere(l), m = new Mesh(); for (const u of V) { const [a, b] = basis(u), e = l > 1 ? .04 : .12, n = nrm(cross(sub(at(nrm(add(u, b, e))), at(nrm(add(u, b, -e)))), sub(at(nrm(add(u, a, e))), at(nrm(add(u, a, -e)))))); m.v(at(u), dot(n, u) < 0 ? mul(n, -1) : n); } for (const f of F) m.idx.push(...f); return m.upload(); });
  });
}
