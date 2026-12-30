// A drop hits still water: axisymmetric incompressible flow with gravity, viscosity and surface tension.
//   node src/sim/drop.mjs WORKDIR [cells per cm] [seconds] [impact speed, cm/s]
// One phase (air has no weight), staggered grid, level set for the surface, ghost-fluid pressure at the interface.
// Writes WORKDIR/sim/drop.json: for every half millisecond the outline of the water as polylines [r, z, nr, nz].
import fs from 'node:fs'; import path from 'node:path';
const work = process.argv[2], RES = Number(process.argv[3]) || 44, TEND = Number(process.argv[4]) || .13;
const R = 4.6, Z0 = -2.6, Z1 = 2.9, h = 1 / RES, Nr = Math.round(R / h), Nz = Math.round((Z1 - Z0) / h), g = 981, sig = 72, nu = .012;
const D = .50, U = Number(process.argv[5]) || 185, zc = D / 2 + .10, S = Nr + 1;
const N = (Nr + 1) * (Nz + 1), id = (i, j) => i + j * S, F = () => new Float64Array(N);
let u = F(), w = F(), phi = F(), u2 = F(), w2 = F(), phi2 = F(); const kap = F();
const cr = i => (i + .5) * h, cz = j => Z0 + (j + .5) * h;
for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) phi[id(i, j)] = Math.min(cz(j), Math.hypot(cr(i), cz(j) - zc) - D / 2);
for (let j = 0; j <= Nz; j++) for (let i = 0; i < Nr; i++) if (Math.hypot(cr(i), Z0 + j * h - zc) < D / 2 + 4 * h && Z0 + j * h > .05) w[id(i, j)] = -U;
// cubic sampling of a grid of ni x nj values whose first sample sits at (or, oz); mirror at the axis
function samp(a, r, z, or, oz, ni, nj, odd) {
  let x = (r - or) / h, y = (z - oz) / h; y = Math.max(0, Math.min(nj - 1.0001, y)); x = Math.min(ni - 1.0001, x);
  const i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j; let lo = 1e30, hi = -1e30, out = 0;
  const ws0 = -.5 * s + s * s - .5 * s * s * s, ws1 = 1 - 2.5 * s * s + 1.5 * s * s * s, ws2 = .5 * s + 2 * s * s - 1.5 * s * s * s, ws3 = -.5 * s * s + .5 * s * s * s;
  const wt0 = -.5 * t + t * t - .5 * t * t * t, wt1 = 1 - 2.5 * t * t + 1.5 * t * t * t, wt2 = .5 * t + 2 * t * t - 1.5 * t * t * t, wt3 = -.5 * t * t + .5 * t * t * t;
  for (let q = -1; q < 3; q++) {
    const jj = Math.max(0, Math.min(nj - 1, j + q)), wt = q === -1 ? wt0 : q === 0 ? wt1 : q === 1 ? wt2 : wt3; let row = 0;
    for (let p = -1; p < 3; p++) { let ii = i + p, sg = 1; if (ii < 0) { ii = or === 0 ? -ii : -ii - 1; sg = odd; } if (ii >= ni) ii = ni - 1; const v = a[ii + jj * S] * sg; row += v * (p === -1 ? ws0 : p === 0 ? ws1 : p === 1 ? ws2 : ws3); if (p >= 0 && p < 2 && q >= 0 && q < 2) { if (v < lo) lo = v; if (v > hi) hi = v; } }
    out += row * wt;
  }
  return out < lo ? lo : out > hi ? hi : out;
}
const su = (r, z) => samp(u, r, z, 0, Z0 + h / 2, Nr + 1, Nz, -1), sw = (r, z) => samp(w, r, z, h / 2, Z0, Nr, Nz + 1, 1), sp = (a, r, z) => samp(a, r, z, h / 2, Z0 + h / 2, Nr, Nz, 1);
const lin = (a, r, z, or, oz, ni, nj, odd) => { let x = (r - or) / h, y = Math.max(0, Math.min(nj - 1.0001, (z - oz) / h)), sg = 1; if (x < 0) { if (or === 0) { x = -x; sg = odd; } else x = 0; } x = Math.min(ni - 1.0001, x); const i = x | 0, j = y | 0, s = x - i, t = y - j, k = i + j * S; return sg * ((a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + S] * (1 - s) + a[k + S + 1] * s) * t); };
const lu = (r, z) => lin(u, r, z, 0, Z0 + h / 2, Nr + 1, Nz, -1), lw = (r, z) => lin(w, r, z, h / 2, Z0, Nr, Nz + 1, 1);
const BAND = 12 * h;
function back(r, z, dt) { const a = lu(r, z), b = lw(r, z), rm = Math.abs(r - .5 * dt * a), zm = z - .5 * dt * b; return [Math.abs(r - dt * lu(rm, zm)), z - dt * lw(rm, zm)]; }
function redistance() {
  const fix = new Uint8Array(N), o = phi, d = phi2; d.fill(1e3);
  for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) {
    const k = id(i, j), a = o[k]; let dx = 1e9, dy = 1e9; const f = b => a * b < 0 ? h * Math.abs(a) / (Math.abs(a) + Math.abs(b)) : 1e9;
    if (i > 0) dx = Math.min(dx, f(o[k - 1])); if (i < Nr - 1) dx = Math.min(dx, f(o[k + 1])); if (j > 0) dy = Math.min(dy, f(o[k - S])); if (j < Nz - 1) dy = Math.min(dy, f(o[k + S]));
    if (dx < 1e8 || dy < 1e8) { d[k] = 1 / Math.sqrt(1 / (dx * dx) + 1 / (dy * dy)); fix[k] = 1; }
  }
  for (let sw = 0; sw < 4; sw++) for (let jj = 0; jj < Nz; jj++) for (let ii = 0; ii < Nr; ii++) {
    const i = sw & 1 ? Nr - 1 - ii : ii, j = sw & 2 ? Nz - 1 - jj : jj, k = id(i, j); if (fix[k]) continue;
    const a = Math.min(i > 0 ? d[k - 1] : 1e3, i < Nr - 1 ? d[k + 1] : 1e3), b = Math.min(j > 0 ? d[k - S] : 1e3, j < Nz - 1 ? d[k + S] : 1e3), q = Math.abs(a - b) >= h ? Math.min(a, b) + h : .5 * (a + b + Math.sqrt(2 * h * h - (a - b) * (a - b))); if (q < d[k]) d[k] = q;
  }
  for (let k = 0; k < N; k++) d[k] = o[k] < 0 ? -d[k] : d[k]; [phi, phi2] = [phi2, phi];
}
function extrapolate(a, ni, nj, known) {     // carries the velocity a few cells into the air
  let layer = []; const st = new Uint8Array(N); for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) if (known(i, j)) st[id(i, j)] = 1; else a[id(i, j)] = 0;
  for (let q = 0; q < 14; q++) { layer = []; for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const k = id(i, j); if (st[k]) continue; let s = 0, n = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const x = i + c, y = j + b; if (x < 0 || y < 0 || x >= ni || y >= nj) continue; const m = id(x, y); if (st[m] === 1) { const v = b && c ? .5 : 1; s += a[m] * v; n += v; } } if (n) layer.push(k, s / n); } for (let i = 0; i < layer.length; i += 2) { a[layer[i]] = layer[i + 1]; st[layer[i]] = 1; } if (!layer.length) break; }
}
const p = F(), rhs = F(), diag = F(), Ar = F(), Az = F(), res = F(), sv = F(), zv = F(), q = F(), pre = F();
function project(dt) {
  // curvature
  for (let j = 1; j < Nz - 1; j++) for (let i = 0; i < Nr - 1; i++) { const k = id(i, j); if (Math.abs(phi[k]) > 3 * h) { kap[k] = 0; continue; } const L = i ? k - 1 : k, LU = i ? k + S - 1 : k + S, LD = i ? k - S - 1 : k - S, fr = (phi[k + 1] - phi[L]) / (2 * h), fz = (phi[k + S] - phi[k - S]) / (2 * h), frr = (phi[k + 1] - 2 * phi[k] + phi[L]) / (h * h), fzz = (phi[k + S] - 2 * phi[k] + phi[k - S]) / (h * h), frz = (phi[k + S + 1] - phi[LU] - phi[k - S + 1] + phi[LD]) / (4 * h * h), m = fr * fr + fz * fz + 1e-9; kap[k] = Math.max(-1 / h, Math.min(1 / h, (frr * fz * fz - 2 * fr * fz * frz + fzz * fr * fr) / (m * Math.sqrt(m)) + fr / Math.sqrt(m) / cr(i))); }
  const c = dt / (h * h); let any = 0; diag.fill(0); Ar.fill(0); Az.fill(0); rhs.fill(0);
  for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) {
    const k = id(i, j); if (phi[k] >= 0) { p[k] = 0; continue; } any++; const r = cr(i), a = i * h, b = (i + 1) * h; let s = -(b * u[k + 1] - a * u[k] + r * (w[k + S] - w[k])) / h, d = 0;
    const side = (m, A, isR, isU) => { if (phi[m] < 0) { d += c * A; if (isR) Ar[k] = -c * A; if (isU) Az[k] = -c * A; } else { const th = Math.max(.08, phi[k] / (phi[k] - phi[m])), pi = sig * (kap[k] * (1 - th) + kap[m] * th); d += c * A / th; s += c * A / th * pi; } };
    if (i > 0) side(k - 1, a, 0, 0); if (i < Nr - 1) side(k + 1, b, 1, 0); if (j > 0) side(k - S, r, 0, 0); if (j < Nz - 1) side(k + S, r, 0, 1); diag[k] = d; rhs[k] = s;
  }
  // conjugate gradients with modified incomplete Cholesky
  for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); if (!diag[k]) { pre[k] = 0; continue; } const l = i ? Ar[k - 1] * pre[k - 1] : 0, b = j ? Az[k - S] * pre[k - S] : 0; let e = diag[k] - l * l - b * b - .97 * ((i ? Ar[k - 1] * Az[k - 1] * pre[k - 1] * pre[k - 1] : 0) + (j ? Az[k - S] * Ar[k - S] * pre[k - S] * pre[k - S] : 0)); if (e < .25 * diag[k]) e = diag[k]; pre[k] = 1 / Math.sqrt(e); }
  const M = () => { for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); if (diag[k]) q[k] = (res[k] - (i ? Ar[k - 1] * pre[k - 1] * q[k - 1] : 0) - (j ? Az[k - S] * pre[k - S] * q[k - S] : 0)) * pre[k]; else q[k] = 0; } for (let j = Nz - 1; j >= 0; j--) for (let i = Nr - 1; i >= 0; i--) { const k = id(i, j); if (diag[k]) zv[k] = (q[k] - Ar[k] * pre[k] * zv[k + 1] - Az[k] * pre[k] * zv[k + S]) * pre[k]; else zv[k] = 0; } };
  const A = (x, o) => { for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); if (!diag[k]) { o[k] = 0; continue; } o[k] = diag[k] * x[k] + Ar[k] * x[k + 1] + Az[k] * x[k + S] + (i ? Ar[k - 1] * x[k - 1] : 0) + (j ? Az[k - S] * x[k - S] : 0); } };
  const out = new Float64Array(N); A(p, out); let r0 = 0; for (let k = 0; k < N; k++) { res[k] = diag[k] ? rhs[k] - out[k] : 0; r0 = Math.max(r0, Math.abs(rhs[k])); } M(); sv.set(zv); let rz = 0; for (let k = 0; k < N; k++) rz += res[k] * zv[k]; let it = 0;
  for (; it < 300; it++) { A(sv, out); let sA = 0; for (let k = 0; k < N; k++) sA += sv[k] * out[k]; if (!(sA > 0)) break; const al = rz / sA; let m = 0; for (let k = 0; k < N; k++) { p[k] += al * sv[k]; res[k] -= al * out[k]; const v = Math.abs(res[k]); if (v > m) m = v; } if (m < r0 * 2e-5) break; M(); let n = 0; for (let k = 0; k < N; k++) n += res[k] * zv[k]; const be = n / rz; rz = n; for (let k = 0; k < N; k++) sv[k] = zv[k] + be * sv[k]; }
  const cd = dt / h, grad = (a, b) => { const A = phi[a] < 0, B = phi[b] < 0; if (A && B) return p[b] - p[a]; if (!A && !B) return 0; const l = A ? a : b, o = A ? b : a, th = Math.max(.08, phi[l] / (phi[l] - phi[o])), pi = sig * (kap[l] * (1 - th) + kap[o] * th), d = (pi - p[l]) / th; return A ? d : -d; };
  for (let j = 0; j < Nz; j++) for (let i = 0; i <= Nr; i++) { const k = id(i, j); u[k] = i === 0 || i === Nr ? 0 : u[k] - cd * grad(k - 1, k); }
  for (let j = 0; j <= Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); w[k] = j === 0 ? 0 : j === Nz ? w[k - S] : w[k] - cd * grad(k - S, k); }
  extrapolate(u, Nr + 1, Nz, (i, j) => i === 0 || i === Nr || phi[id(i, j)] < 0 || phi[id(i - 1, j)] < 0); extrapolate(w, Nr, Nz + 1, (i, j) => j === 0 || (j < Nz && phi[id(i, j)] < 0) || phi[id(i, j - 1)] < 0); return it;
}
function advect(dt) {
  for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); if (Math.abs(phi[k]) > BAND) { phi2[k] = phi[k]; continue; } const [r, z] = back(cr(i), cz(j), dt); phi2[k] = sp(phi, r, z); }
  for (let j = 0; j < Nz; j++) for (let i = 1; i < Nr; i++) { const k = id(i, j); if (Math.min(phi[k], phi[k - 1]) > 6 * h) { u2[k] = 0; continue; } const [r, z] = back(i * h, cz(j), dt); u2[k] = su(r, z); }
  for (let j = 1; j <= Nz; j++) for (let i = 0; i < Nr; i++) { const k = id(i, j); if (Math.min(phi[Math.min(j, Nz - 1) * S + i], phi[k - S]) > 6 * h) { w2[k] = 0; continue; } const [r, z] = back(cr(i), Z0 + j * h, dt); w2[k] = sw(r, z) - g * dt; }
  [phi, phi2] = [phi2, phi]; [u, u2] = [u2, u]; [w, w2] = [w2, w]; const c = nu * dt / (h * h);
  for (let j = 1; j < Nz - 1; j++) for (let i = 1; i < Nr - 1; i++) { const k = id(i, j), sponge = 1 - Math.min(1, dt * 90) * Math.max(0, (i * h - R + .9) / .9) ** 2, r = i * h; u2[k] = (u[k] + c * (u[k + 1] + u[k - 1] + u[k + S] + u[k - S] - 4 * u[k] + h * (u[k + 1] - u[k - 1]) / (2 * r) - h * h * u[k] / (r * r))) * sponge; w2[k] = (w[k] + c * (w[k + 1] + w[k - 1] + w[k + S] + w[k - S] - 4 * w[k])) * sponge; }
  for (let j = 1; j < Nz - 1; j++) for (let i = 1; i < Nr - 1; i++) { const k = id(i, j); u[k] = u2[k]; w[k] = w2[k]; }
}
function outline() {       // marching squares over the cell centres, joined into polylines; the axis is closed by mirroring
  const seg = new Map(), pt = (a, b, ra, za, rb, zb) => { const s = phi[a] / (phi[a] - phi[b]); return [ra + (rb - ra) * s, za + (zb - za) * s]; }, segs = [];
  const val = (i, j) => phi[id(i < 0 ? 0 : i, j)], rr = i => i < 0 ? 0 : cr(i);
  for (let j = 0; j < Nz - 1; j++) for (let i = -1; i < Nr - 1; i++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(q => val(...q)), e = []; for (let q = 0; q < 4; q++) { const a = q, b = (q + 1) % 4; if ((v[a] < 0) !== (v[b] < 0)) { const s = v[a] / (v[a] - v[b]), A = c[a], B = c[b], key = A[0] < B[0] || A[1] < B[1] ? `${A}|${B}` : `${B}|${A}`; e.push([key, rr(A[0]) + (rr(B[0]) - rr(A[0])) * s, cz(A[1]) + (cz(B[1]) - cz(A[1])) * s, v[a] < 0]); } } for (let q = 0; q + 1 < e.length; q += 2) segs.push(e.length === 4 ? [e[q], e[q + 1]] : [e[0], e[1]]); }
  const at = new Map(); segs.forEach((s, n) => s.forEach(e => { if (!at.has(e[0])) at.set(e[0], []); at.get(e[0]).push(n); })); const used = new Uint8Array(segs.length), lines = [];
  const walk = (n, from) => { const L = []; let k = from; for (; ;) { used[n] = 1; const s = segs[n], a = s[0][0] === k ? s[0] : s[1], b = a === s[0] ? s[1] : s[0]; if (!L.length) L.push(a); L.push(b); k = b[0]; const m = at.get(k).find(q => !used[q]); if (m === undefined) return L; n = m; } };
  segs.forEach((s, n) => { if (used[n]) return; const end = s.find(e => at.get(e[0]).length === 1); if (end) lines.push(walk(n, end[0])); }); segs.forEach((s, n) => { if (!used[n]) lines.push(walk(n, s[0][0])); });
  const f = x => +x.toFixed(4); return lines.filter(l => l.length > 3).map(l => l.map(([, r, z]) => { const e = h * .6, nr = r < 1e-6 ? 0 : sp(phi, r + e, z) - sp(phi, Math.abs(r - e), z), nz = sp(phi, r, z + e) - sp(phi, r, z - e), m = Math.hypot(nr, nz) || 1; return [f(r), f(z), +(nr / m).toFixed(3), +(nz / m).toFixed(3)]; }));
}
const vol = () => { let s = 0; for (let j = 0; j < Nz; j++) for (let i = 0; i < Nr; i++) s += Math.max(0, Math.min(1, .5 - phi[id(i, j)] / h)) * cr(i) * h * h * 2 * Math.PI; return s; };
let t = 0, n = 0, next = 0; const frames = [], t0 = Date.now(), v0 = vol(); redistance();
while (t < TEND) {
  if (t >= next - 1e-9) { frames.push({ t: +t.toFixed(5), lines: outline() }); next += .0005; if (frames.length % 20 === 1) { const top = Math.max(...frames.at(-1).lines.flat().map(q => q[1])), bot = Math.min(...frames.at(-1).lines.flat().map(q => q[1])); console.log((t * 1000).toFixed(1) + ' ms', n, 'steps, top', top.toFixed(2), 'bottom', bot.toFixed(2), 'pieces', frames.at(-1).lines.length, 'volume', (vol() / v0).toFixed(4), ((Date.now() - t0) / 1000).toFixed(0) + ' s'); fs.writeFileSync(path.join(work, 'sim/drop.json'), JSON.stringify({ D, U, h, frames })); } }
  let m = 1; for (let k = 0; k < N; k++) { const i = k % S, j = (k / S) | 0; if (j < Nz && i < Nr && phi[k] < h) m = Math.max(m, Math.abs(u[k]), Math.abs(w[k])); } const dt = Math.min(.8 * h / m, .8 * Math.sqrt(h * h * h / (2 * Math.PI * sig)), next - t + 1e-7);
  advect(dt); if (n % 3 === 0) redistance(); project(dt); t += dt; n++;
}
fs.writeFileSync(path.join(work, 'sim/drop.json'), JSON.stringify({ D, U, h, frames })); console.log('done', frames.length, 'outlines', n, 'steps', ((Date.now() - t0) / 1000).toFixed(0), 's, cells', Nr * Nz);
