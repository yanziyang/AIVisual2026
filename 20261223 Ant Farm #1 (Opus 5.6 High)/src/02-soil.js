// The soil: a 3D grid of 0.5 mm cells. Units are millimetres. x: left to right, y: up (0 = original ground), z: 0 at the front glass, -10 at the back.
const VS = .5, W = 280, SOIL = 120, AIR = 40, DEPTH = 10, P = 2;
const NX = W / VS, NY = (SOIL + AIR) / VS, NZ = DEPTH / VS;
const GX = NX + 2 * P, GY = NY + 2 * P, GZ = NZ + 2 * P, GXY = GX * GY, GN = GXY * GZ;
const XL = -W / 2, YB = -SOIL;
const DIGZ = -7.6;                                 // nothing is dug deeper than this behind the glass
const SPOIL = 0, NATIVE = 128, STONE = 255;
const vox = new Uint8Array(GN);                    // how full each cell is, 0..255. Glass, frame and lid are a solid border
const mat = new Uint8Array(GN);                    // dug-out spoil, undisturbed soil or stone
const phi = new Uint8Array(GN);                    // smoothed fullness including the glass: the surface the ants walk on is phi = 127.5
const soilTex = new Uint8Array(NX * NY * NZ * 2);  // smoothed fullness and material without the glass, for drawing
// Coarse map, 1 mm squares seen from the front: used for finding the way
const CX = W, CY = SOIL + AIR, colSum = new Int32Array(CX * CY), open = new Uint8Array(CX * CY);
const COLZ = Math.round((DEPTH + DIGZ) / VS) + P;  // first grid layer counted
const COLMAX = 4 * (GZ - P - COLZ) * 255;
const soil = { version: 1, dirty: [], removed: 0, area: 0 };
// Coarse 2 mm fullness for soft light inside the tunnels
const OX = NX / 4, OY = NY / 4, OZ = NZ / 4, occ = new Float32Array(OX * OY * OZ), occTex = new Uint8Array(OX * OY * OZ);

const gi = x => (x - XL) / VS + P - .5, gj = y => (y - YB) / VS + P - .5, gk = z => (z + DEPTH) / VS + P - .5;
const cellOf = (x, y) => clamp(Math.floor(y - YB), 0, CY - 1) * CX + clamp(Math.floor(x - XL), 0, CX - 1);

function setVox(n, i, j, k, v) {
  const d = v - vox[n]; if (!d) return; vox[n] = v;
  occ[(((k - P) >> 2) * OY + ((j - P) >> 2)) * OX + ((i - P) >> 2)] += d;
  if (k < COLZ) return;
  const c = ((j - P) >> 1) * CX + ((i - P) >> 1); colSum[c] += d;
  const o = colSum[c] < COLMAX * .66 ? 1 : 0;
  if (o !== open[c]) { open[c] = o; soil.version++; if (c < (SOIL - 1) * CX) soil.area += o ? 1 : -1; }
}
const K3 = [1, 2, 1];
function refresh(i0, i1, j0, j1, k0, k1) {        // recompute the smoothed fields in a box of cells and mark it for upload
  i0 = Math.max(P - 1, i0 - 1); j0 = Math.max(P - 1, j0 - 1); k0 = Math.max(P - 1, k0 - 1);   // one layer into the glass and frame
  i1 = Math.min(GX - P, i1 + 1); j1 = Math.min(GY - P, j1 + 1); k1 = Math.min(GZ - P, k1 + 1);
  for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const n = k * GXY + j * GX + i, edge = i <= P || j <= P || k <= P || i >= GX - P - 1 || j >= GY - P - 1 || k >= GZ - P - 1;
    let a = 0, b = 0;
    for (let c = -1; c <= 1; c++) for (let d = -1; d <= 1; d++) {
      const w = K3[c + 1] * K3[d + 1], m = n + c * GXY + d * GX; a += w * (vox[m - 1] + 2 * vox[m] + vox[m + 1]);
      if (edge) {
        const kk = clamp(k + c, P, GZ - P - 1), jj = clamp(j + d, P, GY - P - 1), q = kk * GXY + jj * GX;
        b += w * (vox[q + Math.max(P, i - 1)] + 2 * vox[q + i] + vox[q + Math.min(GX - P - 1, i + 1)]);
      }
    }
    phi[n] = a >> 6; if (i < P || j < P || k < P || i >= GX - P || j >= GY - P || k >= GZ - P) continue;
    const t = (((k - P) * NY + (j - P)) * NX + (i - P)) * 2; soilTex[t] = (edge ? b : a) >> 6; soilTex[t + 1] = mat[n];
  }
  soil.dirty.push([Math.max(0, i0 - P), Math.min(NX - 1, i1 - P), Math.max(0, j0 - P), Math.min(NY - 1, j1 - P), Math.max(0, k0 - P), Math.min(NZ - 1, k1 - P)]);
}
// Sample the walking surface: fullness in S.f (surface at .5) and its gradient per mm
const S = { f: 0, x: 0, y: 0, z: 0 };
function sample(x, y, z) {
  let a = clamp(gi(x), 0, GX - 1.001), b = clamp(gj(y), 0, GY - 1.001), c = clamp(gk(z), 0, GZ - 1.001);
  const i = a | 0, j = b | 0, k = c | 0, n = k * GXY + j * GX + i; a -= i; b -= j; c -= k;
  const v0 = phi[n], v1 = phi[n + 1], v2 = phi[n + GX], v3 = phi[n + GX + 1], m = n + GXY, v4 = phi[m], v5 = phi[m + 1], v6 = phi[m + GX], v7 = phi[m + GX + 1];
  const e0 = v0 + (v1 - v0) * a, e1 = v2 + (v3 - v2) * a, e2 = v4 + (v5 - v4) * a, e3 = v6 + (v7 - v6) * a;
  const f0 = e0 + (e1 - e0) * b, f1 = e2 + (e3 - e2) * b, s = 1 / 255, g = s / VS;
  S.f = (f0 + (f1 - f0) * c) * s; S.z = (f1 - f0) * g; S.y = ((e1 - e0) * (1 - c) + (e3 - e2) * c) * g;
  S.x = (((v1 - v0) * (1 - b) + (v3 - v2) * b) * (1 - c) + ((v5 - v4) * (1 - b) + (v7 - v6) * b) * c) * g;
  return S.f;
}
const solidAt = (x, y, z) => sample(x, y, z) > .5;

// Take a round bite out of the soil. Returns the volume removed in cubic mm
function carve(x, y, z, r, quiet) {
  const a = gi(x), b = gj(y), c = gk(z), R = r / VS + 1;
  const i0 = Math.max(P, Math.ceil(a - R)), i1 = Math.min(GX - P - 1, Math.floor(a + R)), j0 = Math.max(P, Math.ceil(b - R)), j1 = Math.min(GY - P - 1, Math.floor(b + R));
  const k0 = Math.max(COLZ, Math.ceil(c - R)), k1 = Math.min(GZ - P - 1, Math.floor(c + R)); let sum = 0;
  for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const n = k * GXY + j * GX + i; if (!vox[n] || mat[n] === STONE) continue;
    const v = clamp((Math.hypot(i - a, j - b, k - c) - r / VS + .5) * 255, 0, 255) | 0;
    if (v < vox[n]) { sum += vox[n] - v; setVox(n, i, j, k, v); }
  }
  if (sum && !quiet) refresh(i0, i1, j0, j1, k0, k1);
  const vol = sum / 255 * VS * VS * VS; soil.removed += vol; return vol;
}

// Soil that no longer hangs on to anything falls to bits: clear small islands inside a box
const mark = new Uint8Array(GN), stackI = new Int32Array(400000);
function clearIslands(x0, x1, y0, y1, quiet) {
  const i0 = clamp(gi(x0) | 0, P, GX - P - 1), i1 = clamp(gi(x1) | 0, P, GX - P - 1), j0 = clamp(gj(y0) | 0, P, GY - P - 1), j1 = clamp(gj(y1) | 0, P, GY - P - 1), k0 = P, k1 = GZ - P - 1; let top = 0, hit = 0;
  // attached means attached in the picture: soilTex is the soil as drawn
  const on = quiet ? n => vox[n] >= 128 : n => soilTex[(((n / GXY | 0) - P) * NX * NY + (((n % GXY) / GX | 0) - P) * NX + n % GX - P) * 2] >= 118;
  const each = f => { for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(k * GXY + j * GX + i, i, j, k); };
  each((n, i, j, k) => { mark[n] = 0; if (on(n) && (i === i0 || i === i1 || j === j0 || j === j1 || k === k0)) { mark[n] = 1; if (top < stackI.length) stackI[top++] = n; } });
  while (top) { const n = stackI[--top], k = n / GXY | 0, j = (n % GXY) / GX | 0, i = n % GX; for (const [d, ok] of [[1, i < i1], [-1, i > i0], [GX, j < j1], [-GX, j > j0], [GXY, k < k1], [-GXY, k > k0]]) if (ok && !mark[n + d] && on(n + d)) { mark[n + d] = 1; if (top < stackI.length) stackI[top++] = n + d; } }
  each((n, i, j, k) => { if (!mark[n] && vox[n]) { if (on(n) || !(mark[n - 1] || mark[n + 1] || mark[n - GX] || mark[n + GX] || mark[n - GXY] || (mark[n + GXY] && k < k1))) { setVox(n, i, j, k, 0); hit++; } } });
  if (hit && !quiet) refresh(i0, i1, j0, j1, k0, k1); return hit;
}

// ---- the heap outside
const top_ = new Int16Array(NX * NZ);              // grid row of the highest filled cell in each column
const holes = [];                                  // nest entrances {x, r}
const keep = [];                                   // places where nothing may be dropped (food)
const holeCap = x => { let h = 1e9; for (const f of keep) if (Math.abs(x - f.x) < f.r + 1.6) return -1; for (const e of holes) h = Math.min(h, (Math.abs(x - e.x) - e.r - 1.2) * .62); return h; };
function scanTop(i, k) { let j = GY - P - 1; const b = (k + P) * GXY + i + P; while (j > P && vox[b + j * GX] < 128) j--; return top_[k * NX + i] = j; }
function groundY(x, z) { const i = clamp(Math.floor((x - XL) / VS), 0, NX - 1), k = clamp(Math.floor((z + DEPTH) / VS), 0, NZ - 1); return YB + (top_[k * NX + i] - P + 1) * VS; }
// Drop a load; it rolls to a lower place, then fills the lowest nearby cells, so the volume is conserved
function deposit(x, z, vol, quiet) {
  let i = clamp(Math.floor((x - XL) / VS), 1, NX - 2), k = clamp(Math.floor((z + DEPTH) / VS), 0, NZ - 1), left = vol / (VS * VS * VS) * 255;
  const bad = (i, k) => (top_[k * NX + i] - P + 1) * VS + YB > holeCap(XL + (i + .5) * VS);
  for (let s = 0; s < 60; s++) {
    let bi = i, bk = k, bh = top_[k * NX + i] + (bad(i, k) ? 40 : 0);
    for (let d = 0; d < 12; d++) {                 // grains come to rest at a slope of about 35 degrees
      const ii = i + [1, -1, 0, 0, 1, 1, -1, -1, 3, -3, 0, 0][d], kk = k + [0, 0, 1, -1, 1, -1, 1, -1, 0, 0, 3, -3][d]; if (ii < 0 || kk < 0 || ii >= NX || kk >= NZ) continue;
      let h = top_[kk * NX + ii] + (d < 4 ? .7 : d < 8 ? .9 : 2.1); if (holeCap(XL + (ii + .5) * VS) < 0) h += 400; else if (bad(ii, kk)) h += 40 - .1 * Math.abs(ii - i);
      if (h < bh) { bh = h; bi = ii; bk = kk; }
    }
    if (bi === i && bk === k) break; i = bi; k = bk;
  }
  let i0 = i, i1 = i, k0 = k, k1 = k, j0 = 1e9, j1 = 0;
  for (let s = 0; s < 40 && left > 1; s++) {
    let b = -1, bh = 1e9;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const ii = i + p, kk = k + q; if (ii < 0 || kk < 0 || ii >= NX || kk >= NZ || holeCap(XL + (ii + .5) * VS) < 0) continue;
      const n = (kk + P) * GXY + (top_[kk * NX + ii] + 1) * GX + ii + P, h = top_[kk * NX + ii] + vox[n] / 255 + Math.hypot(p, q) * .5; if (h < bh) { bh = h; b = kk * NX + ii; }
    }
    if (b < 0) break;
    const ii = b % NX, kk = b / NX | 0, j = top_[b] + 1; if (j >= GY - P - 8) break;
    const n = (kk + P) * GXY + j * GX + ii + P, add = Math.min(left, 255 - vox[n]) | 0; if (add <= 0 || vox[n] >= 250) { top_[b]++; continue; }
    mat[n] = SPOIL; setVox(n, ii + P, j, kk + P, vox[n] + add); left -= add; if (vox[n] >= 250) top_[b] = j;
    i0 = Math.min(i0, ii); i1 = Math.max(i1, ii); k0 = Math.min(k0, kk); k1 = Math.max(k1, kk); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
  }
  if (!quiet && j1) refresh(i0 + P, i1 + P, j0, j1, k0 + P, k1 + P);
}

// ---- a fresh farm
const stones = [];
function fillSoil() {
  vox.fill(255); phi.fill(255); mat.fill(NATIVE); occ.fill(0); colSum.fill(0); open.fill(0); soil.area = 0; soil.removed = 0; soil.version++; stones.length = 0; holes.length = 0;
  // stones are wedged between the panes, or sit in the back wall; the colony has to dig around them
  for (let s = 0; s < 40; s++) { const r = rr(1.6, 2.5) * (chance(.25) ? 1.6 : 1), back = s % 3 === 0; stones.push({ x: rr(-134, 134), y: rr(-117, -9), z: back ? -9 : -5, a: r * rr(1, 1.5), b: r * rr(.6, .9), c: back ? r * 1.3 : 7.5, t: rr(-.5, .5) }); }
  for (let s = stones.length - 1; s >= 0; s--) { const q = stones[s]; if (q.x > -66 && q.x < 4 && q.y > -62) stones.splice(s, 1); }
  for (let k = P; k < GZ - P; k++) for (let i = P; i < GX - P; i++) {
    const x = XL + (i - P + .5) * VS, z = -DEPTH + (k - P + .5) * VS, g = (noise(x * .045, 3) - .5) * 5 + (noise(x * .22, z * .3, 9) - .5) * 1.4;
    for (let j = P; j < GY - P; j++) { const n = k * GXY + j * GX + i, y = YB + (j - P + .5) * VS; vox[n] = clamp((g - y) / VS + .5, 0, 1) * 255 | 0; }
  }
  for (const s of stones) {
    const R = Math.max(s.a, s.c) + 1, c = Math.cos(s.t), q = Math.sin(s.t);
    for (let k = Math.max(P, gk(s.z - R) | 0); k < Math.min(GZ - P, gk(s.z + R)); k++) for (let j = Math.max(P, gj(s.y - R) | 0); j < gj(s.y + R); j++) for (let i = Math.max(P, gi(s.x - R) | 0); i < Math.min(GX - P, gi(s.x + R)); i++) {
      const x = XL + (i - P + .5) * VS - s.x, y = YB + (j - P + .5) * VS - s.y, z = -DEPTH + (k - P + .5) * VS - s.z;
      if (((x * c + y * q) / s.a) ** 2 + ((y * c - x * q) / s.b) ** 2 + (z / s.c) ** 2 < 1) mat[k * GXY + j * GX + i] = STONE;
    }
  }
  for (let k = P; k < GZ - P; k++) for (let j = P; j < GY - P; j++) for (let i = P; i < GX - P; i++) {
    const n = k * GXY + j * GX + i, v = vox[n]; occ[(((k - P) >> 2) * OY + ((j - P) >> 2)) * OX + ((i - P) >> 2)] += v;
    if (k >= COLZ) colSum[((j - P) >> 1) * CX + ((i - P) >> 1)] += v;
  }
  for (let c = 0; c < CX * CY; c++) { open[c] = colSum[c] < COLMAX * .66 ? 1 : 0; if (open[c] && c < (SOIL - 1) * CX) soil.area++; }
  soil.area0 = soil.area;
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) scanTop(i, k);
}
const refreshAll = () => { refresh(P, GX - P - 1, P, GY - P - 1, P, GZ - P - 1); soil.dirty.length = 0; soil.all = true; };

// ---- distance maps: for every open square, how far it is to walk to a goal. Ants follow them downhill, like a scent that gets stronger
const INF = 1e8, queue = new Int32Array(1 << 17), inQ = new Uint8Array(CX * CY);
class ScentMap {
  constructor(src) { this.src = src; this.d = new Int32Array(CX * CY).fill(INF); this.version = 0; }
  update() {
    const d = this.d; let h = 0, t = 0; const M = queue.length - 1; d.fill(INF); this.version = soil.version;
    for (const c of this.src()) if (open[c]) { d[c] = 0; queue[t++ & M] = c; inQ[c] = 1; }
    while (h !== t) {
      const c = queue[h++ & M], x = c % CX, y = c / CX | 0, v = d[c]; inQ[c] = 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
        if (!p && !q || x + p < 0 || x + p >= CX || y + q < 0 || y + q >= CY) continue;
        const n = c + q * CX + p; if (!open[n]) continue; const w = v + (p && q ? 14 : 10);
        if (w < d[n]) { d[n] = w; if (!inQ[n]) { inQ[n] = 1; queue[t++ & M] = n; } }
      }
    }
  }
  at(x, y) {                                       // distance in mm, looking a little way around if the square itself is not open
    const cx = Math.floor(x - XL), cy = Math.floor(y - YB); let b = INF;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const i = cx + p, j = cy + q; if (i >= 0 && j >= 0 && i < CX && j < CY) b = Math.min(b, this.d[j * CX + i]); }
    return b / 10;
  }
  dir(x, y, out) {                                 // unit direction downhill
    const cx = Math.floor(x - XL), cy = Math.floor(y - YB); let b = INF, bx = 0, by = 0;
    for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) {
      const i = cx + p, j = cy + q; if (i < 0 || j < 0 || i >= CX || j >= CY) continue; const v = this.d[j * CX + i]; if (v >= INF) continue;
      const ex = XL + i + .5 - x, ey = YB + j + .5 - y, s = v + 11 * Math.hypot(ex, ey); if (s < b) { b = s; bx = ex; by = ey; }
    }
    const l = Math.hypot(bx, by); if (b >= INF || l < 1e-3) { out.x = out.y = 0; return INF; }
    out.x = bx / l; out.y = by / l; return b / 10;
  }
}
