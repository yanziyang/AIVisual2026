// Sculpts every animal and rock as a distance field, turns the field into a mesh and stores it for the renderer.
//   node src/sculpt.mjs WORKDIR [names]        COARSE=2.6 makes light copies, for the page
// Vertex, 24 bytes: position f32x3 | normal i8x3, flipper number i8 | occlusion, crease, material, jaw u8x4 | flipper span, mouth lining, edge, free u8x4
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import vm from 'node:vm';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
const here = path.dirname(fileURLToPath(import.meta.url));
vm.runInThisContext(fs.readFileSync(path.join(here, '01-math.js'), 'utf8') + ';globalThis.MX={clamp,lerp,smooth,Rng,noise3,fbm3,ridge3,fbm,curve,add,sub,mul,dot,cross,nrm,len3,mix3};');
const { clamp, lerp, smooth, Rng, noise3, fbm3, ridge3, fbm, curve, add, sub, mul, dot, cross, nrm, len3 } = globalThis.MX, { sqrt, abs, min, max, sin, cos, PI, hypot, floor, pow, exp, sign, round } = Math;
const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; }, smax = (a, b, k) => -smin(-a, -b, k);
// a curve sampled into a table: fast to look up
function prof(keys, n = 1600) { const f = curve(keys), a = keys[0][0], b = keys[keys.length - 1][0], t = new Float64Array(n + 2), k = n / (b - a); for (let i = 0; i <= n + 1; i++) t[i] = f(a + i / k); return x => { const u = clamp((x - a) * k, 0, n), i = u | 0; return t[i] + (t[i + 1] - t[i]) * (u - i); }; }
// distance to an ellipse-like cross-section
const ell = (y, z, h, w) => { const a = y / h, b = z / w, k = sqrt(a * a + b * b), g = hypot(a / h, b / w); return g < 1e-9 ? -min(h, w) : k * (k - 1) / g; };
const ell3 = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; };
const sq = (y, z, h, w, n) => { const a = abs(y) / h, b = abs(z) / w, k = pow(pow(a, n) + pow(b, n), 1 / n) || 1e-6; return (k - 1) * k / max(hypot(a / h, b / w), 1e-6) * .98; };
const seg = (px, py, pz, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - a[0] - dx * t, py - a[1] - dy * t, pz - a[2] - dz * t) - lerp(ra, rb, t); };
const body = o => { const t = prof(o.top), b = prof(o.bot), w = prof(o.wid), c = o.cen ? prof(o.cen) : () => 0, x0 = o.top[0][0], x1 = o.top[o.top.length - 1][0], n = o.n || 2; return (x, y, z) => { const q = clamp(x, x0, x1), Y = y - c(q), h = Y > 0 ? t(q) : b(q), d = n === 2 ? ell(Y, z, h, w(q)) : sq(Y, z, h, w(q), n), e = abs(x - q); return e > 0 ? hypot(max(d, 0), e) : d; }; };
// Wing-like fin. axis 'z': sticks out sideways; 'y': upright (up = 1 or -1)
function fin(o) {
  const hc = prof(o.chord), th = prof(o.thick), sw = prof(o.sweep), S = o.span, [px, py, pz] = o.at, bend = o.bend || 0;
  return (x, y, z) => { let s, q; if (o.axis === 'y') { s = (y - py) * (o.up || 1); q = z - pz; } else { s = z - pz; q = y - py - bend * s * s; } const u = clamp(s / S, 0, 1), c = max(hc(u), .02 * S), t = max(th(u), o.tmin || .0045 + .0045 * S); let v = (x - (px - sw(u))) / c; const over = max(s - S, 0), under = max(-s - .2 * S, 0); let vv = v > 0 ? v : v * (1 - .0 * v); const tt = t * (v > 0 ? 1 : lerp(1, .55, smooth(0, 1, -v))); const k = hypot(vv, q / tt), g = hypot(vv / c, q / tt / tt); let d = g < 1e-9 ? -tt : k * (k - 1) / g; d = max(d, -tt); if (over + under > 0) d = hypot(max(d, 0), over + under); return d; };
}
// Surface nets on a grid whose spacing may vary, then a few steps that pull each vertex onto the true surface.
const COARSE = +(process.env.COARSE || 1); // 1 for the film; larger makes light copies for the page
function axis(keys) { const f0 = curve(keys), f = x => f0(x) * COARSE, a = [keys[0][0]], end = keys[keys.length - 1][0]; while (a[a.length - 1] < end) a.push(a[a.length - 1] + f(a[a.length - 1])); return Float64Array.from(a); }
function mesh(f, X, Y, Z, attr, o = {}) {
  const nx = X.length, ny = Y.length, nz = Z.length, D = new Float32Array(nx * ny * nz), id = (i, j, k) => (i * ny + j) * nz + k, B = 4, sym = o.sym !== false; let evals = 0;
  for (let i = 0; i < nx; i += B) for (let j = 0; j < ny; j += B) for (let k = 0; k < nz; k += B) {
    const i1 = min(i + B, nx) - 1, j1 = min(j + B, ny) - 1, k1 = min(k + B, nz) - 1, cx = (X[i] + X[i1]) / 2, cy = (Y[j] + Y[j1]) / 2, cz = (Z[k] + Z[k1]) / 2, r = hypot(X[i1] - X[i], Y[j1] - Y[j], Z[k1] - Z[k]) / 2, d = f(cx, cy, sym ? abs(cz) : cz); evals++;
    const skip = abs(d) > r * (o.safe || 2.2) + (o.pad || .02);
    for (let a = i; a <= i1; a++) for (let b = j; b <= j1; b++) for (let c = k; c <= k1; c++) D[id(a, b, c)] = skip ? d : (evals++, f(X[a], Y[b], sym ? abs(Z[c]) : Z[c]));
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let m = 0, sx = 0, sy = 0, sz = 0, n = 0; for (let q = 0; q < 8; q++) if (D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (let e = 0; e < 3; e++) { const b = a | 1 << e; if (b === a || (m >> a & 1) === (m >> b & 1)) continue; const da = D[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], db = D[id(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))], t = da / (da - db), ax = X[i + (a & 1)], ay = Y[j + (a >> 1 & 1)], az = Z[k + (a >> 2)]; sx += ax + (X[i + (b & 1)] - ax) * t; sy += ay + (Y[j + (b >> 1 & 1)] - ay) * t; sz += az + (Z[k + (b >> 2)] - az) * t; n++; }
    vi[id(i, j, k)] = P.length / 3; P.push(sx / n, sy / n, sz / n);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) { const s = D[id(i, j, k)] < 0; if (s !== D[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s); if (s !== D[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s); if (s !== D[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s); }
  const N = P.length / 3, h = o.h || .003, F = sym ? (x, y, z) => f(x, y, abs(z)) : f, out = new Buf(N, I.length), G = (x, y, z, e) => [(F(x + e, y, z) - F(x - e, y, z)) / (2 * e), (F(x, y + e, z) - F(x, y - e, z)) / (2 * e), (F(x, y, z + e) - F(x, y, z - e)) / (2 * e)], ao = o.ao || [.02, .05, .12, .3];
  for (let i = 0; i < N; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const x0 = x, y0 = y, z0 = z, lim = (o.lim || .02); for (let q = 0; q < 2; q++) { const d = F(x, y, z), g = G(x, y, z, h), l = max(g[0] * g[0] + g[1] * g[1] + g[2] * g[2], .05), s = clamp(d / l, -lim, lim); x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; } if (hypot(x - x0, y - y0, z - z0) > lim * 1.5) { x = x0; y = y0; z = z0; }
    const n = nrm(G(x, y, z, h)); let a = 0, wt = 0; ao.forEach((r, q) => { const w = 1 / (1 + q * .4); a += w * clamp(1 - F(x + n[0] * r, y + n[1] * r, z + n[2] * r) / r); wt += w; }); const e = o.cav || .02, c = (F(x + e, y, z) + F(x - e, y, z) + F(x, y + e, z) + F(x, y - e, z) + F(x, y, z + e) + F(x, y, z - e) - 6 * F(x, y, z)) / e; out.vert(x, y, z, n, clamp(1 - a / wt * 1.05), clamp(.5 + c * .25), attr ? attr(x, y, z, n) : {}); }
  for (let i = 0; i < I.length; i++) out.I.push(I[i]); out.evals = evals; return out;
}
class Buf { constructor() { this.V = []; this.I = []; this.n = 0; } vert(x, y, z, n, ao, cav, a = {}) { this.V.push([x, y, z, n[0], n[1], n[2], a.flip || 0, ao, cav, a.mat || 0, a.jaw || 0, a.span || 0, a.mouth || 0, a.edge || 0, a.free || 0]); return this.n++; }
  save(file) { const b = Buffer.alloc(8 + this.n * 24 + this.I.length * 4), c = (v, s) => max(-127, min(127, round(v * 127))), u = v => round(clamp(v) * 255); b.writeUInt32LE(this.n, 0); b.writeUInt32LE(this.I.length, 4); let p = 8; for (const v of this.V) { b.writeFloatLE(v[0], p); b.writeFloatLE(v[1], p + 4); b.writeFloatLE(v[2], p + 8); b.writeInt8(c(v[3]), p + 12); b.writeInt8(c(v[4]), p + 13); b.writeInt8(c(v[5]), p + 14); b.writeInt8(v[6], p + 15); for (let k = 0; k < 4; k++) b.writeUInt8(u(v[7 + k]), p + 16 + k); for (let k = 0; k < 4; k++) b.writeUInt8(u(v[11 + k]), p + 20 + k); p += 24; } for (const i of this.I) { b.writeUInt32LE(i, p); p += 4; } fs.writeFileSync(file, b); }
  // eyeball
  ball(c, r, a, n = 40) { const s = this.n; for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 2; j++) { const t = i / n * PI, p = j / n * PI, d = [sin(t) * cos(p), cos(t), sin(t) * sin(p)]; this.vert(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r, d, 1, .5, a); } for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { const q = s + i * (2 * n + 1) + j; this.I.push(q, q + 1, q + 2 * n + 1, q + 1, q + 2 * n + 2, q + 2 * n + 1); } }
  // curved, ridged tooth from root b along direction d, leaning towards e
  tooth(b, d, e, len, r, a, m = 12, k = 10) { d = nrm(d); const u = nrm(cross(d, e)), w = cross(u, d), s = this.n; for (let i = 0; i <= k; i++) { const t = i / k, q = r * (1 - pow(t, 1.5)) * (1 - .0 * t) + .0006, c = add(add(b, d, len * t), w, len * .28 * t * t); for (let j = 0; j <= m; j++) { const p = j / m * 2 * PI, g = add(mul(u, cos(p)), w, sin(p)); this.vert(...add(c, g, q * (1 + .06 * cos(p * 6))), nrm(add(g, d, r / len)), t < .12 ? .45 : .95, t, a); } } for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const q = s + i * (m + 1) + j; this.I.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } }
}
// walks outwards from a point until the surface is met
const surf = (f, p, d) => { let t = 0; for (let i = 0; i < 300; i++) { const v = f(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); if (v > -.0005) break; t += max(-v * .5, .0008); } return add(p, d, t); };
const spanOf = (o, x, y, z) => clamp(((o.axis === 'y' ? (y - o.at[1]) * (o.up || 1) : z - o.at[2])) / o.span);
const META = {}, MAKE = {};

MAKE.lio = () => {
  // tail at 0, snout at 6.4. The mouth is sculpted open by REST so that the inside exists; the renderer closes it.
  const HX = 5.12, HY = -.03, REST = .42, ca = cos(REST), sa = sin(REST);
  const B = body({ n: 2.15, top: [[0, .02], [.4, .07], [1, .15], [1.6, .27], [2.3, .43], [3.1, .50], [3.9, .45], [4.5, .36], [4.95, .30], [5.3, .2], [5.45, .05]], bot: [[0, .02], [.4, .07], [1, .15], [1.6, .28], [2.3, .45], [3.1, .50], [3.9, .43], [4.5, .32], [4.95, .24], [5.2, .16], [5.45, .05]], wid: [[0, .012], [.4, .05], [1, .15], [1.6, .31], [2.3, .56], [3.1, .67], [3.9, .58], [4.5, .43], [4.95, .37], [5.3, .24], [5.45, .05]], cen: [[0, .02], [1.2, 0], [3, -.03], [4.6, 0], [5.45, .03]] });
  const uw = prof([[-.3, .30], [0, .345], [.18, .325], [.36, .255], [.6, .172], [.8, .132], [.98, .118], [1.12, .132], [1.22, .108], [1.275, .05], [1.29, .01]]), ut = prof([[-.3, .24], [0, .25], [.2, .235], [.4, .185], [.62, .13], [.85, .105], [1.05, .095], [1.2, .066], [1.275, .03], [1.29, .006]]), ub = prof([[-.3, .05], [.2, .05], [.7, .032], [1.2, .026], [1.29, .006]]);
  const lw = prof([[-.3, .28], [0, .315], [.18, .295], [.36, .235], [.6, .155], [.8, .118], [.98, .108], [1.1, .120], [1.19, .092], [1.24, .04], [1.255, .008]]), lb = prof([[-.3, .14], [0, .175], [.2, .165], [.4, .135], [.62, .105], [.85, .085], [1.1, .082], [1.2, .05], [1.255, .008]]), lt = prof([[-.3, .03], [.2, .032], [.8, .022], [1.255, .006]]);
  const jaw = (x, y) => { const dx = x - HX, dy = y - HY; return [ca * dx - sa * dy, sa * dx + ca * dy]; }; // into the lower jaw's own frame (undo the opening)
  const cap = (d, h, a, b) => { const q = max(h - b, a - h, 0); return q > 0 ? hypot(max(d, 0), q) : d; };
  const F = { fr: { at: [3.92, -.24, .36], span: 1.62, axis: 'z', bend: -.05, sweep: [[0, 0], [.3, .10], [.7, .44], [1, .86]], chord: [[0, .26], [.18, .32], [.45, .29], [.75, .20], [.93, .12], [1, .05]], thick: [[0, .12], [.25, .070], [.6, .040], [1, .014]] }, hi: { at: [1.98, -.22, .24], span: 1.72, axis: 'z', bend: -.04, sweep: [[0, 0], [.3, .13], [.7, .50], [1, .95]], chord: [[0, .25], [.18, .31], [.45, .285], [.75, .20], [.93, .12], [1, .05]], thick: [[0, .11], [.25, .066], [.6, .038], [1, .014]] } }, ff = fin(F.fr), fh = fin(F.hi), tf = fin({ at: [.55, .02, 0], span: .30, axis: 'y', sweep: [[0, 0], [1, .34]], chord: [[0, .30], [.5, .2], [1, .02]], thick: [[0, .03], [1, .006]] });
  const upper = (hx, hy, z) => { const q = clamp(hx, -.3, 1.29); return cap(sq(hy, z, hy > 0 ? ut(q) : ub(q), uw(q), hy > 0 ? 2.1 : 2.6), hx, -.02, 1.29); }, lower = (hx, hy, z) => { const q = clamp(hx, -.3, 1.255); return cap(sq(hy, z, hy > 0 ? lt(q) : lb(q), lw(q), hy > 0 ? 2.6 : 2.1), hx, .02, 1.255); };
  const E = { r: .052 }; let eye = null;
  const f = (x, y, z) => {
    let d = B(x, y, z);
    if (x > 3.2 || x < 4.9) { d = smin(d, ff(x, y, z), .16); d = smin(d, fh(x, y, z), .16); } if (x < 1.6) d = smin(d, tf(x, y, z), .06);
    if (x > 4.4) {
      const hx = x - HX, hy = y - HY - .012, [jx, jy0] = jaw(x, y), jy = jy0 + .012, open = smooth(.02, .3, hx);
      let u = upper(hx, hy, z), l = lower(jx, jy, z);
      // muscles at the back of the jaw, ridge along the snout, brow over the eye
      u = smin(u, ell3(hx - .1, hy - .13, z - .2, .26, .12, .12), .1); u = smin(u, seg(hx, hy, z, [.15, .235, 0], [1.05, .085, 0], .035, .012), .06);
      // cavities: roof, floor, throat
      if (hx > -.3) { u = smax(u, -ell3(hx - .46, hy + .045, z, .66, .085, max(uw(clamp(hx, -.3, 1.29)) - .055, .02)), .025); l = smax(l, -ell3(jx - .46, jy - .045, z, .64, .10, max(lw(clamp(jx, -.3, 1.25)) - .055, .02)), .025); l = smin(l, ell3(jx - .5, jy + .035 - .02 * cos(jx * 3), z, .46, .032, .085 - .03 * jx), .02); }
      let h = smin(u, l, lerp(.22, .004, open)); d = smin(d, h, lerp(.26, .02, smooth(0, .25, hx)));
      const tx = x - (HX + .10), ty = y - (HY - .055); d = smax(d, -ell3(tx * cos(.2) - ty * sin(.2), tx * sin(.2) + ty * cos(.2), z, .5, .075, .20), .05);
      if (eye) { const q = [x - eye.c[0], y - eye.c[1], z - eye.c[2]], r = len3(q), al = dot(q, eye.a), rr = sqrt(max(r * r - al * al, 0)); d = smin(d, hypot(rr - E.r * 1.05, al - E.r * .46) - E.r * .40, .035); d = smin(d, seg(x, y, z, add(eye.c, [-.14, .040, .004]), add(eye.c, [.13, .036, -.012]), .026, .018), .075); d = smax(d, -(r - E.r * 1.02), .008); }
      d = smax(d, -ell3(hx - .70, hy - .115, z - .062, .035, .02, .014), .012);
    }
    return d;
  };
  const p = surf(f, [HX + .50, .05, .03], nrm([0, .62, .78])); eye = { a: nrm([.18, .42, .89]) }; eye.c = add(p, eye.a, -E.r * .42);
  const jawW = (x, y) => { const dx = x - HX, dy = y - HY, a = Math.atan2(dy, max(dx, 1e-4)); return dx < -.25 ? 0 : (1 - smooth(-REST * .72, -REST * .28, a)) * smooth(-.16, .1, dx + .2 * max(0, -dy)); };
  const edge = fin => 0;
  const attr = (x, y, z, n) => { const q = abs(z), hx = x - HX, a = { jaw: x > HX - .3 ? jawW(x, y) : 0 }; const sf = spanOf(F.fr, x, y, q), sh = spanOf(F.hi, x, y, q); if (sf > 0 && ff(x, y, q) < .05 && x > 2.6) { a.flip = 1; a.span = sf; } else if (sh > 0 && fh(x, y, q) < .05 && x < 2.7) { a.flip = 2; a.span = sh; }
    if (hx > -.45) { const [jx, jy] = jaw(x, y), up = a.jaw < .5; const w = up ? uw(clamp(hx, -.3, 1.29)) : lw(clamp(jx, -.3, 1.25)), nyj = sa * n[0] + ca * n[1], face = up ? -n[1] : nyj, inset = w - q; const lim = up ? hy => hy < .03 : hy => hy > -.05; const deep = up ? (y - HY) < .06 : jy > -.10; a.mouth = deep && hx > -.42 ? smooth(.004, .03, inset) * smooth(-.35, .1, face) : 0; if (hx < .12 && q < .2 && y < HY + .05 && y > HY - .16) a.mouth = max(a.mouth, 1 - smooth(-.02, .12, hx - .02) * 0); if (B(x, y, q) > -.004 && hx < -.05 && q > .22) a.mouth = 0; }
    return a; };
  const X = axis([[-.05, .02], [1, .026], [1.4, .020], [4.4, .020], [4.9, .011], [6.45, .0085]]), Y = axis([[-.9, .02], [-.62, .012], [-.2, .0095], [.25, .0095], [.42, .016], [.62, .022]]), zh = axis([[0, .0095], [.34, .0095], [.45, .018], [2.15, .020]]), Z = Float64Array.from([...Array.from(zh).slice(1).reverse().map(v => -v), ...zh]);
  const m = mesh(f, X, Y, Z, attr, { ao: [.012, .04, .1, .24], cav: .014, h: .002, lim: .012 });
  // teeth: big fangs near the tip, smaller ones towards the cheek
  const R = Rng(4), T = (up, hx, len, r) => { const w = up ? uw : lw, z = w(hx) - (up ? .016 : .006), out = hx > 1.13 ? .25 : 0, s = up ? 1 : -1; for (const zz of [-1, 1]) { let b, d; const L = len * R.r(.85, 1.12) * (up ? 1 : .82), lean = R.r(-.08, .12); if (up) { b = [HX + hx, HY + .012 + .004, z * zz]; d = [out - .06 + lean, -1, zz * .30]; } else { const by = -.006; b = [HX + ca * hx + sa * by, HY - sa * hx + ca * by, z * zz]; const dl = [out - .06 + lean, 1]; d = [ca * dl[0] + sa * dl[1], -sa * dl[0] + ca * dl[1], zz * .42]; } m.tooth(b, d, [-1, 0, 0], L, r, { mat: .5, jaw: up ? 0 : 1 }, 12, 10); } };
  [[1.235, .085, .013], [1.175, .125, .017], [1.10, .15, .0195], [1.02, .105, .015], [.94, .085, .013], [.86, .10, .015], [.78, .118, .0165], [.70, .10, .015], [.62, .085, .0135], [.54, .075, .0125], [.46, .065, .011], [.385, .055, .010], [.315, .045, .009]].forEach(a => T(true, ...a));
  [[1.195, .095, .014], [1.14, .135, .018], [1.06, .12, .0165], [.98, .085, .013], [.90, .095, .014], [.82, .105, .015], [.74, .095, .014], [.66, .08, .013], [.58, .07, .012], [.50, .062, .011], [.425, .052, .010], [.35, .042, .009]].forEach(a => T(false, ...a));
  for (const s of [1, -1]) m.ball([eye.c[0], eye.c[1], eye.c[2] * s], E.r, { mat: 1 });
  META.lio = { L: 6.4, hinge: [HX, HY], rest: REST, eye: { c: eye.c, a: eye.a, r: E.r }, piv: [F.fr.at, F.hi.at], span: [F.fr.span, F.hi.span] }; return m;
};

MAKE.oph = () => {
  const B = body({ n: 2.05, top: [[.02, .02], [.3, .05], [.55, .062], [.9, .12], [1.4, .235], [1.9, .33], [2.35, .365], [2.75, .325], [3.0, .245], [3.2, .165], [3.36, .088], [3.5, .055], [3.7, .040], [3.9, .028], [3.985, .014], [4, .004]], bot: [[.02, .02], [.3, .05], [.55, .062], [.9, .12], [1.4, .25], [1.9, .36], [2.35, .385], [2.75, .315], [3.0, .215], [3.2, .135], [3.36, .083], [3.5, .060], [3.7, .044], [3.9, .030], [3.985, .013], [4, .004]], wid: [[.02, .012], [.3, .035], [.55, .05], [.9, .10], [1.4, .21], [1.9, .305], [2.35, .345], [2.75, .30], [3.0, .225], [3.2, .150], [3.36, .080], [3.5, .054], [3.7, .040], [3.9, .027], [3.985, .013], [4, .004]], cen: [[0, 0], [2.3, 0], [2.9, -.015], [3.3, -.045], [4, -.06]] });
  const F = { fr: { at: [2.62, -.17, .20], span: .74, axis: 'z', bend: -.12, sweep: [[0, 0], [.35, .05], [.7, .20], [1, .42]], chord: [[0, .13], [.25, .145], [.55, .118], [.82, .07], [1, .008]], thick: [[0, .05], [.3, .028], [1, .004]] }, hi: { at: [1.22, -.13, .12], span: .36, axis: 'z', bend: -.2, sweep: [[0, 0], [1, .20]], chord: [[0, .075], [.4, .075], [.8, .04], [1, .006]], thick: [[0, .028], [1, .004]] } }, ff = fin(F.fr), fh = fin(F.hi);
  const dors = fin({ at: [2.02, .27, 0], span: .40, axis: 'y', sweep: [[0, 0], [.5, .10], [1, .34]], chord: [[0, .27], [.35, .17], [.75, .085], [1, .012]], thick: [[0, .034], [1, .005]] }), tail = up => fin({ at: [.50, 0, 0], span: .56, axis: 'y', up, sweep: [[0, 0], [.3, .07], [.65, .24], [1, .50]], chord: [[0, .14], [.2, .14], [.6, .095], [1, .010]], thick: [[0, .034], [.3, .022], [1, .004]] }), t1 = tail(1), t2 = tail(-1);
  const eye = { c: [3.045, .035, .131], a: nrm([.20, .10, 1]), r: .094 };
  const ml = prof([[2.93, -.095], [3.1, -.085], [3.3, -.062], [3.6, -.058], [4, -.060]]);
  const f = (x, y, z) => {
    let d = B(x, y, z); if (x > 1.6 && x < 3.1) d = smin(d, ff(x, y, z), .10); if (x < 1.6) d = smin(d, fh(x, y, z), .06); if (x > 1.3 && x < 2.5) d = smin(d, dors(x, y, z), .09); if (x < 1) { d = smin(d, t1(x, y, z), .05); d = smin(d, t2(x, y, z), .05); }
    if (x > 2.7) {
      const q = [x - eye.c[0], y - eye.c[1], z - eye.c[2]], r = len3(q), al = dot(q, eye.a), rr = sqrt(max(r * r - al * al, 0)); // ring of the eyelid
      d = smin(d, hypot(rr - .072, al - .066) - .018, .055); d = smax(d, -max(r - .0955, -(al - .02)), .016);
      if (x > 2.92) { const g = hypot((y - ml(x)) * 1.0, max(0, .0 + (.012 - max(0, 0)))); d += .010 * exp(-(((y - ml(x)) / .0055) ** 2)) * smooth(2.93, 3.02, x) * (1 - smooth(3.97, 4, x)); }
      d = smax(d, -ell3(x - 3.27, y - .035, z - .088, .032, .010, .02), .008);
      d += .005 * exp(-(((x - 2.72 + .10 * (y + .1) ** 2 * 6) / .012) ** 2)) * 0;
    }
    return d;
  };
  const attr = (x, y, z) => { const q = abs(z), a = {}, sf = spanOf(F.fr, x, y, q), sh = spanOf(F.hi, x, y, q); if (sf > 0 && x > 1.7 && ff(x, y, q) < .03) { a.flip = 1; a.span = sf; } else if (sh > 0 && x < 1.5 && fh(x, y, q) < .02) { a.flip = 2; a.span = sh; } a.edge = max(smooth(.3, .54, abs(y)) * (x < .9 ? 1 : 0), x > 1.3 && x < 2.4 ? smooth(.45, .67, y) : 0); return a; };
  const X = axis([[-.05, .009], [.9, .011], [1.2, .013], [1.9, .011], [2.2, .0085], [2.6, .0085], [2.85, .0055], [2.93, .0030], [3.15, .0030], [3.2, .0055], [4.02, .0052]]), Y = axis([[-.62, .013], [-.36, .010], [-.27, .0055], [-.17, .0055], [-.09, .0032], [.15, .0032], [.18, .0055], [.3, .010], [.72, .012]]), zh = axis([[0, .0055], [.09, .0055], [.13, .0036], [.23, .0036], [.32, .009], [1.0, .009]]), Z = Float64Array.from([...Array.from(zh).slice(1).reverse().map(v => -v), ...zh]);
  const m = mesh(f, X, Y, Z, attr, { ao: [.01, .03, .08, .2], cav: .009, h: .0015, lim: .008 }); for (const s of [1, -1]) m.ball([eye.c[0], eye.c[1], eye.c[2] * s], eye.r, { mat: 1 }, 64);
  META.oph = { L: 4, hinge: [3, 0], rest: 0, eye, piv: [F.fr.at, F.hi.at], span: [F.fr.span, F.hi.span] }; return m;
};

MAKE.cry = () => {
  const B = body({ n: 2.1, top: [[0, .012], [.35, .05], [.8, .12], [1.3, .26], [1.8, .345], [2.2, .32], [2.6, .20], [3.0, .125], [3.5, .09], [4.0, .074], [4.22, .070], [4.36, .078], [4.46, .066], [4.56, .036], [4.62, .006]], bot: [[0, .012], [.35, .05], [.8, .12], [1.3, .26], [1.8, .33], [2.2, .29], [2.6, .18], [3.0, .12], [3.5, .088], [4.0, .072], [4.22, .066], [4.36, .058], [4.5, .042], [4.58, .024], [4.62, .006]], wid: [[0, .01], [.35, .04], [.8, .12], [1.3, .33], [1.8, .46], [2.2, .41], [2.6, .22], [3.0, .125], [3.5, .084], [4.0, .066], [4.22, .066], [4.36, .082], [4.46, .068], [4.56, .044], [4.62, .006]], cen: [[0, .03], [1, 0], [2.4, .02], [3.2, .03], [4.62, .02]] });
  const F = { fr: { at: [2.32, -.12, .26], span: 1.12, axis: 'z', bend: -.06, sweep: [[0, 0], [.35, .06], [.7, .24], [1, .5]], chord: [[0, .15], [.2, .19], [.5, .165], [.8, .11], [.94, .07], [1, .03]], thick: [[0, .066], [.3, .040], [1, .010]] }, hi: { at: [1.22, -.11, .17], span: 1.0, axis: 'z', bend: -.05, sweep: [[0, 0], [.35, .08], [.7, .28], [1, .54]], chord: [[0, .14], [.2, .175], [.5, .155], [.8, .10], [.94, .065], [1, .03]], thick: [[0, .06], [.3, .038], [1, .010]] } }, ff = fin(F.fr), fh = fin(F.hi), eye = { c: [4.425, .052, .054], a: nrm([.22, .35, .9]), r: .020 }, ml = prof([[4.3, -.012], [4.45, -.002], [4.62, .012]]), tf = fin({ at: [.42, .02, 0], span: .17, axis: 'y', sweep: [[0, 0], [1, .22]], chord: [[0, .22], [1, .01]], thick: [[0, .02], [1, .004]] });
  const f = (x, y, z) => { let d = B(x, y, z); d = smin(d, ff(x, y, z), .11); d = smin(d, fh(x, y, z), .11); if (x < .9) d = smin(d, tf(x, y, z), .04); if (x > 4.2) { const q = [x - eye.c[0], y - eye.c[1], z - eye.c[2]], r = len3(q), al = dot(q, eye.a), rr = sqrt(max(r * r - al * al, 0)); d = smin(d, hypot(rr - .0185, al - .010) - .0065, .014); d = smax(d, -(r - .0205), .003); d += .006 * exp(-(((y - ml(x)) / .0035) ** 2)) * smooth(4.31, 4.36, x); } return d; };
  const attr = (x, y, z) => { const q = abs(z), a = {}, sf = spanOf(F.fr, x, y, q), sh = spanOf(F.hi, x, y, q); if (sf > 0 && x > 1.65 && ff(x, y, q) < .03) { a.flip = 1; a.span = sf; } else if (sh > 0 && x < 1.65 && fh(x, y, q) < .03) { a.flip = 2; a.span = sh; } return a; };
  const X = axis([[-.05, .016], [2.5, .016], [3.2, .011], [4.15, .008], [4.25, .0038], [4.64, .0036]]), Y = axis([[-.45, .014], [-.14, .009], [-.05, .004], [.11, .004], [.16, .009], [.45, .014]]), zh = axis([[0, .0042], [.09, .0042], [.14, .010], [1.45, .012]]), Z = Float64Array.from([...Array.from(zh).slice(1).reverse().map(v => -v), ...zh]);
  const m = mesh(f, X, Y, Z, attr, { ao: [.01, .03, .08, .2], cav: .008, h: .0012, lim: .008 }), R = Rng(8); for (const s of [1, -1]) { m.ball([eye.c[0], eye.c[1], eye.c[2] * s], eye.r, { mat: 1 }, 24); for (let i = 0; i < 13; i++) { const x = 4.605 - i * .017, up = i % 2, p = surf(f, [x, ml(x), 0], [0, 0, 1]); m.tooth([x, ml(x) + (up ? .004 : -.004), (p[2] - .004) * s], [.1, up ? -1 : 1, s * .45], [-1, 0, 0], .024 * R.r(.8, 1.15) * (1 - i * .035), .0022, { mat: .5 }, 6, 5); } }
  META.cry = { L: 4.62, hinge: [4.3, 0], rest: 0, eye, piv: [F.fr.at, F.hi.at], span: [F.fr.span, F.hi.span] }; return m;
};

MAKE.lee = () => {
  const B = body({ n: 2.15, top: [[.3, .10], [1.0, .20], [1.7, .26], [3, .52], [5, .98], [7.5, 1.38], [10, 1.55], [12, 1.44], [13.3, 1.22], [14.4, .96], [15.2, .72], [15.7, .50], [16.0, .22]], bot: [[.3, .10], [1.0, .20], [1.7, .26], [3, .55], [5, 1.05], [7.5, 1.48], [10, 1.68], [12, 1.62], [13.3, 1.52], [14.4, 1.36], [15.1, 1.16], [15.6, .90], [16.0, .50]], wid: [[.3, .05], [1.0, .12], [1.7, .17], [3, .36], [5, .72], [7.5, 1.05], [10, 1.22], [12, 1.24], [13.3, 1.20], [14.4, 1.08], [15.2, .86], [15.7, .62], [16.0, .30]] });
  const F = { fr: { at: [12.0, -.95, .80], span: 3.1, axis: 'z', bend: -.05, sweep: [[0, 0], [.3, .35], [.7, 1.25], [1, 2.3]], chord: [[0, .46], [.2, .50], [.55, .36], [.85, .18], [1, .02]], thick: [[0, .14], [.3, .085], [1, .018]] }, hi: { at: [6.6, -1.05, .42], span: 1.0, axis: 'z', bend: -.2, sweep: [[0, 0], [1, .6]], chord: [[0, .32], [.4, .28], [1, .02]], thick: [[0, .09], [1, .015]] } }, ff = fin(F.fr), fh = fin(F.hi);
  const dors = fin({ at: [6.9, 1.15, 0], span: 1.35, axis: 'y', sweep: [[0, 0], [.5, .45], [1, 1.35]], chord: [[0, .85], [.4, .55], [.8, .28], [1, .03]], thick: [[0, .10], [1, .018]] }), anal = fin({ at: [3.9, -.62, 0], span: .85, axis: 'y', up: -1, sweep: [[0, 0], [1, .8]], chord: [[0, .5], [.5, .3], [1, .03]], thick: [[0, .07], [1, .015]] }), tail = up => fin({ at: [1.55, 0, 0], span: 2.7, axis: 'y', up, sweep: [[0, 0], [.3, .30], [.65, 1.0], [1, 2.0]], chord: [[0, .42], [.2, .48], [.6, .34], [1, .03]], thick: [[0, .13], [.3, .08], [1, .018]] }), t1 = tail(1), t2 = tail(-1);
  const eye = { c: [14.30, .42, .985], a: nrm([.25, .05, 1]), r: .115 }, mr = prof([[11.2, .05], [11.8, .75], [12.6, 1.10], [13.6, 1.12], [14.4, 1.00], [15.2, .80], [15.8, .56], [16.2, .3]]), mw = prof([[11.2, .05], [11.8, .62], [12.6, .98], [13.6, 1.03], [14.4, .96], [15.2, .75], [15.8, .50], [16.2, .3]]);
  // the front is cut by a slanted plane: the lower jaw hangs open behind the upper lip
  const front = (x, y, z) => x - (15.86 - 1.45 * smooth(.12, .98, abs(z)) * exp(-(((y + .12) / .55) ** 2)) - .50 * smooth(.1, -1.0, y));
  const f = (x, y, z) => {
    let d = B(x, y, z); if (x > 8 && x < 13) d = smin(d, ff(x, y, z), .30); if (x < 8) d = smin(d, fh(x, y, z), .18); if (x > 4 && x < 8.2) d = smin(d, dors(x, y, z), .30); if (x < 5) d = smin(d, anal(x, y, z), .2); if (x < 3) { d = smin(d, t1(x, y, z), .18); d = smin(d, t2(x, y, z), .18); }
    if (x > 10.8) {
      d = smax(d, front(x, y, z) * .55, .12); const c = -.17; let cav = ell(y - c, z, mr(x), mw(x)); if (x < 11.2) cav = hypot(max(cav, 0), 11.2 - x);
      d = smax(d, -cav, .10);
      // gill arches: hoops inside the mouth, pointing back towards the throat
      for (let i = 0; i < 5; i++) { const gx = 12.15 + i * .36 + .30 * (1 - smooth(0, 1.1, abs(y - c))); const k = hypot((y - c) / mr(x), z / mw(x)); const e = (1 - k) * min(mr(x), mw(x)); d = smin(d, max(hypot(x - gx, max(e - .16, 0)) - .045, cav - .06), .05); }
      const g = x - (12.35 - .42 * cos(clamp((y + .1) / 1.5, -1, 1) * 1.55)); d += .045 * exp(-((g / .05) ** 2)) * smooth(-.02, .3, z) * smooth(1.45, 1.1, abs(y)); // edge of the gill cover
      const q = [x - eye.c[0], y - eye.c[1], z - eye.c[2]], r = len3(q), al = dot(q, eye.a), rr = sqrt(max(r * r - al * al, 0)); d = smin(d, hypot(rr - .105, al - .055) - .04, .08); d = smax(d, -(r - .118), .012);
    }
    return d;
  };
  const attr = (x, y, z, n) => { const q = abs(z), a = {}, sf = spanOf(F.fr, x, y, q), sh = spanOf(F.hi, x, y, q); if (sf > 0 && x > 8 && ff(x, y, q) < .08) { a.flip = 1; a.span = sf; } else if (sh > 0 && x < 7.4 && fh(x, y, q) < .06) { a.flip = 2; a.span = sh; } if (x > 11) { const e = hypot((y + .17) / (mr(x) + .06), z / (mw(x) + .06)); a.mouth = 1 - smooth(.94, 1.03, e); } return a; };
  const X = axis([[-.8, .05], [11, .055], [11.8, .034], [16.1, .026]]), Y = axis([[-2.8, .06], [-1.7, .034], [-1.46, .022], [-1.0, .022], [-.85, .034], [1.6, .036], [2.8, .06]]), zh = axis([[0, .035], [1.25, .035], [1.6, .05], [4.1, .05]]), Z = Float64Array.from([...Array.from(zh).slice(1).reverse().map(v => -v), ...zh]);
  const m = mesh(f, X, Y, Z, attr, { ao: [.05, .15, .4, .9], cav: .05, h: .006, lim: .04, pad: .1 }); for (const s of [1, -1]) m.ball([eye.c[0], eye.c[1], eye.c[2] * s], eye.r, { mat: 1 }, 28);
  META.lee = { L: 16, hinge: [15, 0], rest: 0, eye, piv: [F.fr.at, F.hi.at], span: [F.fr.span, F.hi.span] }; return m;
};

// Rocks. Layers that stick out like shelves, broken by noise.
const strata = (y, s) => { const a = y * s, k = floor(a), t = a - k; return (abs(t - .5) * 2) ** 3 * .5 + .5 * noise3(k * 7.3, 1.5, 2.5); };
function rock(seed, sx, sy, sz, parts) {
  const f = (x, y, z) => { let d = 1e9; for (const [a, b, c, r, h] of parts) d = smin(d, ell3(x - a, y - b, z - c, r, h, r * .9), 1.2); if (d > 1.8) return d; const n = fbm3(x * .45 + seed, y * .45, z * .45, 3) - .5, e = ridge3(x * .9 + seed, y * .7, z * .9, 4) - .5, fine = fbm3(x * 3.1, y * 3.1 + seed, z * 3.1, 3) - .5; return (d - n * 1.7 - e * .75 + (strata(y + n * 3.2, .95) - .5) * .30 - fine * .22) * .72; };
  return mesh(f, axis([[-sx, .075], [sx, .075]]), axis([[-1.2, .075], [sy, .075]]), axis([[-sz, .075], [sz, .075]]), null, { sym: false, ao: [.08, .25, .7, 1.6], cav: .10, h: .02, lim: .05, safe: 2.6, pad: .3 });
}
MAKE.rock1 = () => rock(3.3, 4.6, 5.6, 4.2, [[-1.4, .2, 0, 2.4, 2.4], [1.4, 0, .6, 2.2, 1.7], [-1.0, 2.8, -.2, 1.3, 1.9]]);
MAKE.rock2 = () => rock(11.7, 5.4, 3.4, 4.2, [[0, 0, 0, 3.6, 1.5], [2.0, .5, -.5, 1.9, 1.5], [-2.4, .3, .8, 1.7, 1.2]]);
MAKE.rock3 = () => rock(23.1, 4.0, 9.4, 4.0, [[0, 0, 0, 2.6, 3.0], [.4, 3.6, .1, 1.7, 3.0], [.1, 6.6, .3, 1.25, 1.9]]);
MAKE.arch = () => rock(31.9, 8.4, 9.2, 4.0, [[-5.4, 0, 0, 2.3, 4.6], [5.4, 0, .4, 2.4, 4.4], [-4.4, 4.6, .1, 2.1, 2.2], [4.3, 4.6, .1, 2.0, 2.2], [-1.9, 6.2, 0, 2.2, 1.45], [1.9, 6.2, 0, 2.2, 1.45]]);
// A winding gorge, 96 m long, with three natural bridges. The line it follows is shared with the film (03-path.js).
export const gorge = x => 5.2 * sin(x * .068 + .4) + 2.0 * sin(x * .151 + 1.3);
MAKE.canyon = () => {
  const w = prof([[-8, 9], [0, 6.5], [14, 4.2], [30, 3.7], [44, 4.3], [58, 3.4], [74, 4.0], [88, 6], [100, 11]]), br = [[22, 9.0, 1.5], [47, 7.8, 1.3], [66, 9.6, 1.7]];
  const f = (x, y, z) => {
    const c = gorge(x), q = z - c, lean = 1 + .05 * (y - 5) + .22 * sin(y * .55 + x * .11), half = w(x) * (.72 + .075 * max(y, 0)) * lean, top = 15 + 3.2 * sin(x * .13) + 2 * sin(z * .3 + x * .05);
    let wall = half - abs(q); let d = max(wall * .9, y - top); const floorD = y - (.3 + .10 * q * q * .22 + .5 * sin(x * .5) * .4); d = smin(d, floorD, 1.6);
    for (const [bx, by, r] of br) { const a = hypot((x - bx) * .8, (y - by - .06 * q * q) * 1.15) - r * (1 + .06 * abs(q)); d = smin(d, a, 1.3); }
    if (d > 2.6 || d < -2.6) return d; const n = fbm3(x * .22, y * .26, z * .22, 3) - .5, e = ridge3(x * .55 + 5, y * .4, z * .55, 4) - .5, g = fbm3(x * 2.1, y * 2.1, z * 2.1, 3) - .5, up = smooth(.2, 2, y); return (d - n * 2.4 * (.3 + .7 * up) - e * 1.15 * up + (strata(y + n * 2, .8) - .5) * .75 * up - g * .26) * .62;
  };
  return mesh(f, axis([[-9, .19], [99, .19]]), axis([[-1.6, .17], [17, .19], [21, .25]]), axis([[-17, .19], [17, .19]]), null, { sym: false, ao: [.2, .6, 1.6, 4], cav: .22, h: .05, lim: .12, safe: 2.6, pad: .5 });
};

const names = Object.keys(MAKE);
if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, only] = process.argv.slice(2); if (!dir) { console.log('usage: node src/sculpt.mjs WORKDIR [names]'); process.exit(1); } const out = path.join(path.resolve(dir), 'world'); fs.mkdirSync(out, { recursive: true });
  const Q = only ? only.split(',') : names.slice(); let run = 0; const next = () => { while (run < 3 && Q.length) { const n = Q.shift(); run++; const t = Date.now(); new Worker(fileURLToPath(import.meta.url), { workerData: { n, out } }).on('error', e => { console.log(n, 'FAILED', e.stack); process.exitCode = 1; }).on('exit', () => { run--; console.log(n, ((Date.now() - t) / 1000).toFixed(1) + ' s'); next(); }); } }; next();
} else if (!isMainThread && workerData?.n) { const { n, out } = workerData, m = MAKE[n](); m.save(path.join(out, n + '.bin')); if (META[n]) fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(META[n])); console.log(n, (m.n / 1e3).toFixed(0) + 'k points', (m.I.length / 3e3).toFixed(0) + 'k triangles', (m.evals / 1e6).toFixed(1) + 'M samples'); }
