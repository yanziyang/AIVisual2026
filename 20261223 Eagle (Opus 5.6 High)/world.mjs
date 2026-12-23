// Grows the landscape. Rivers cut into rising rock (stream-power law, solved implicitly), valley floors fill with sediment,
// then 1.5 million raindrops carve the middle square at 5 m. Everything follows from SEED, so the same mountains come out every time.
//   node world.mjs WORKDIR [preview]      writes WORKDIR/world/*.bin and, with "preview", hillshades as PGM
// Finished stages are kept (rivers.bin, far.bin, hero.bin); delete a file to run its stage and the later ones again.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const SEED = 11, FAR = 1024, FAR_M = 40, HERO = 2048, HERO_M = 5;            // cells and metres per cell: 40.96 km and 10.24 km squares
const { max, min, abs, floor, sqrt, exp, hypot, sin, cos, PI } = Math, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s + SEED * 7919 | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
function vnoise(x, y, s = 0) { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v) * 2 - 1; }
const fbm = (x, y, o, s = 0, g = .5) => { let a = 1, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * vnoise(x, y, s + i * 17); n += a; a *= g; const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; } return r / n; };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- valley line: where the big glacier once ran. x east, z south, metres, origin in the middle of the hero square ----
export const VALLEY = [[-20480, 5200], [-15000, 3600], [-10000, 1500], [-6000, 1900], [-2500, 900], [600, -250], [3600, 500], [7000, 2300], [11500, 1300], [16000, 3000], [20480, 2300]];
const cat = (P, t) => { const i = clamp(floor(t), 0, P.length - 2), u = t - i, a = P[max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[min(i + 2, P.length - 1)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
const line = []; for (let t = 0; t <= VALLEY.length - 1; t += .02) line.push(cat(VALLEY, t));
export function valley(x, z) { let b = 1e18, k = 0; for (let i = 0; i < line.length; i += 6) { const d = (x - line[i][0]) ** 2 + (z - line[i][1]) ** 2; if (d < b) { b = d; k = i; } } for (let i = max(0, k - 6); i < min(line.length, k + 7); i++) { const d = (x - line[i][0]) ** 2 + (z - line[i][1]) ** 2; if (d < b) { b = d; k = i; } } return [sqrt(b), k / (line.length - 1)]; }

// ---- priority flood: gives every cell a way downhill and an order to visit them ----
function flood(h, N, order, rec, seed = 0) {
  const n = N * N, done = new Uint8Array(n), heap = new Int32Array(n + 8), key = new Float32Array(n + 8), f = new Float32Array(n); let hs = 0;
  const push = (i, k) => { let c = hs++; while (c) { const p = c - 1 >> 1; if (key[p] <= k) break; heap[c] = heap[p]; key[c] = key[p]; c = p; } heap[c] = i; key[c] = k; };
  const pop = () => { const r = heap[0], i = heap[--hs], k = key[hs]; let c = 0; for (; ;) { let q = c * 2 + 1; if (q >= hs) break; if (q + 1 < hs && key[q + 1] < key[q]) q++; if (key[q] >= k) break; heap[c] = heap[q]; key[c] = key[q]; c = q; } heap[c] = i; key[c] = k; return r; };
  for (let i = 0; i < N; i++) for (const j of [i, n - N + i, i * N, i * N + N - 1]) if (!done[j]) { done[j] = 1; f[j] = h[j]; rec[j] = j; push(j, h[j]); }
  let c = 0; const D = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1];
  while (hs) { const i = pop(); order[c++] = i; let best = 0, r = rec[i]; const x = i % N, y = i / N | 0; for (let k = 0; k < 8; k++) { const j = i + D[k]; if (x === 0 && (k === 0 || k === 4 || k === 6) || x === N - 1 && (k === 1 || k === 5 || k === 7) || j < 0 || j >= n) continue; if (!done[j]) { done[j] = 1; f[j] = max(h[j], f[i] + .002 + .02 * hash(j, 3, 77)); rec[j] = i; push(j, f[j]); } else if (x && y && x < N - 1 && y < N - 1) { const s = (f[i] - f[j]) / (k > 3 ? 1.4142 : 1) * (.35 + hash(i, k, seed)); if (s > best) { best = s; r = j; } } } rec[i] = r; }
  return f;
}
function grow(N, cell, h, U, steps, dt, K, m, talus) {
  const n = N * N, order = new Int32Array(n), rec = new Int32Array(n), A = new Float32Array(n);
  for (let s = 0; s < steps; s++) {
    flood(h, N, order, rec, s % 7 * 31); A.fill(cell * cell); for (let c = n - 1; c >= 0; c--) { const i = order[c]; if (rec[i] !== i) A[rec[i]] += A[i]; }
    for (let c = 0; c < n; c++) { const i = order[c], r = rec[i]; if (r === i) continue; const dx = (i % N !== r % N && (i / N | 0) !== (r / N | 0) ? 1.4142 : 1) * cell, F = K[i] * dt * A[i] ** m / dx; let v = (h[i] + U[i] * dt + F * h[r]) / (1 + F); const lim = h[r] + talus[i] * dx; if (v > lim) v = mix(v, lim, .8); h[i] = v; }
    const o = h.slice(), D = min(.12, .03 * dt / (cell * cell)); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; h[i] += D * (o[i - 1] + o[i + 1] + o[i - N] + o[i + N] - 4 * o[i]); }
  }
  return { A, rec, order };
}
const blur = (h, N, k = 1) => { for (let q = 0; q < k; q++) { const o = h.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; h[i] = o[i] * .25 + (o[i - 1] + o[i + 1] + o[i - N] + o[i + N]) * .125 + (o[i - N - 1] + o[i - N + 1] + o[i + N - 1] + o[i + N + 1]) * .0625; } } return h; };
// cubic sampling of a grid at world metres
function sampler(h, N, cell) { const w = t => [((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((-3 * t + 4) * t + 1) * t / 2, (t - 1) * t * t / 2]; return (x, z) => { const u = x / cell + N / 2 - .5, v = z / cell + N / 2 - .5, i = floor(u), j = floor(v), a = w(u - i), b = w(v - j); let r = 0; for (let q = 0; q < 4; q++) { const J = clamp(j + q - 1, 0, N - 1) * N; let s = 0; for (let p = 0; p < 4; p++) s += a[p] * h[J + clamp(i + p - 1, 0, N - 1)]; r += b[q] * s; } return r; }; }

// ---- rain: single drops run downhill, pick up soil when fast and drop it when slow ----
function rain(h, N, drops, seed, hard) {
  const R = rng(seed), B = [], rad = 2; let ws = 0; for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const w = max(0, rad + .3 - hypot(x, y)); if (w) { B.push([x, y, w]); ws += w; } } for (const b of B) b[2] /= ws;
  for (let q = 0; q < drops; q++) { let x = 3 + R() * (N - 7), y = 3 + R() * (N - 7), dx = 0, dy = 0, v = 1, w = 1, s = 0;
    for (let k = 0; k < 64; k++) { const i = x | 0, j = y | 0, u = x - i, t = y - j, p = j * N + i, a = h[p], b = h[p + 1], c = h[p + N], d = h[p + N + 1], gx = mix(b - a, d - c, t), gy = mix(c - a, d - b, u), H = mix(mix(a, b, u), mix(c, d, u), t);
      dx = dx * .12 - gx * .88; dy = dy * .12 - gy * .88; const l = hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 3 || y < 3 || x > N - 4 || y > N - 4) break;
      const I = x | 0, J = y | 0, U = x - I, T = y - J, P = J * N + I, H2 = mix(mix(h[P], h[P + 1], U), mix(h[P + N], h[P + N + 1], U), T), dh = H2 - H, cap = max(-dh, .02) * v * w * 5;
      if (s > cap || dh > 0) { const e = dh > 0 ? min(dh, s) : (s - cap) * .25; s -= e; h[p] += e * (1 - u) * (1 - t); h[p + 1] += e * u * (1 - t); h[p + N] += e * (1 - u) * t; h[p + N + 1] += e * u * t; }
      else { const e = min((cap - s) * .3 * hard[p], -dh); s += e; for (const [bx, by, bw] of B) h[p + by * N + bx] -= e * bw; }
      v = sqrt(max(0, v * v - dh * .6)); if (v > 6) v = 6; w *= .97; } }
}

export function rivers(log = console.log) {
  let h = null, prev = 0, A; const t0 = Date.now(); log('rivers cut the mountains');
  for (const [N, steps, dt] of [[256, 70, 6e4], [512, 34, 4e4], [1024, 16, 2e4]]) {                      // coarse to fine: large valleys first, then their side gullies
    const n = N * N, cell = FAR * FAR_M / N, g = new Float32Array(n), U = new Float32Array(n), K = new Float32Array(n), T = new Float32Array(n), up = h && sampler(h, prev, FAR * FAR_M / prev);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) * cell, z = (j + .5 - N / 2) * cell, k = j * N + i, [d] = valley(x, z), wx = x + 1400 * fbm(x / 6000, z / 6000, 3, 3), wz = z + 1400 * fbm(x / 6000, z / 6000, 3, 5);
      const big = .62 + .6 * fbm(wx / 9000, wz / 9000, 4, 9), v = sstep(200, 1900, d + 350 * fbm(x / 2500, z / 2500, 2, 21)); U[k] = 1.15e-3 * clamp(big, .12, 1.3) * mix(.04, 1, v); K[k] = 2.6e-6 * (1 + .6 * fbm(wx / 1500, wz / 1500, 3, 31) + .25 * sin(wx / 900 + wz / 400)); T[k] = clamp(1.0 + .5 * fbm(x / 1800, z / 1800, 3, 41), .6, 1.6);
      const w = cell * 2.2; g[k] = up ? up(x + w * fbm(x / (9 * cell), z / (9 * cell), 2, 53), z + w * fbm(x / (9 * cell), z / (9 * cell), 2, 57)) + cell * .25 * fbm(x / (3 * cell), z / (3 * cell), 2, 59) : 120 * fbm(x / 3000, z / 3000, 5, 51) + 90; }
    ({ A } = grow(N, cell, g, U, steps, dt, K, .5, T)); h = g; prev = N; log('  ', N, 'cells', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const n = h.length;
  let hi = 0; for (const v of h) hi = max(hi, v); const sc = 3000 / hi; for (let i = 0; i < n; i++) h[i] = h[i] * sc;
  return { h, A };
}
export const WL = 160, LAKE = [-4300, 900];                                      // lake level, and where the lake lies along x
export const water = x => WL + max(0, x - LAKE[1]) * .0045 - max(0, LAKE[0] - x) * .006;                   // water surface of lake and river
const zv = x => { let lo = 0, hi = line.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; line[m][0] < x ? lo = m : hi = m; } return mix(line[lo][1], line[hi][1], clamp((x - line[lo][0]) / (line[hi][0] - line[lo][0]))); };
export const river = x => zv(x) + 210 * sin(x / 260 + 1.3 * sin(x / 610)) * sstep(LAKE[1] - 100, LAKE[1] + 700, x) * (1 + .4 * sin(x / 1130)) + 160 * sin(x / 310) * sstep(LAKE[0] - 100, LAKE[0] - 900, x);
// shapes the bottom of the main valley: lake basin, gravel flats, river bed
export function valleyFloor(x, z, h) {
  const [d] = valley(x, z), n = fbm(x / 420, z / 420, 4, 101), w = 520 + 160 * fbm(x / 1700, 3, 2, 105), W = water(x), inLake = sstep(LAKE[0] - 60, LAKE[0] + 350, x + 120 * n) * sstep(LAKE[1] + 60, LAKE[1] - 420, x + 160 * n);
  const flat = W + 2.2 + 1.6 * fbm(x / 90, z / 90, 3, 103) + max(0, d - 120) * .012, bowl = W + 4 - 34 * sstep(w * 1.15, w * .45, d + 130 * n), f = mix(flat, bowl, inLake) + max(0, d - w) * .11; const k = 45, q = clamp(.5 + .5 * (h - f) / k); let r = mix(f, h, q) + k * q * (1 - q); r = mix(r, f, sstep(w * 1.35, w * .8, d));
  if (inLake < .98) { const rd = abs(z - river(x)) * .8, bed = W - 1.6; r = mix(mix(bed, r, sstep(9, 26, rd + 5 * n)), r, inLake); } return r;
}
export function floors({ h, A }) {
  const N = FAR, n = N * N;
  // sediment fills the valley floors: a flat bed whose height follows the nearest large river
  const bed = new Float32Array(n).fill(1e9), dist = new Float32Array(n).fill(1e9), ar = new Float32Array(n); for (let i = 0; i < n; i++) if (A[i] > 6e6) { bed[i] = h[i]; dist[i] = 0; ar[i] = A[i]; }
  const pass = (i, j, d) => { if (dist[j] + d < dist[i]) { dist[i] = dist[j] + d; bed[i] = bed[j]; ar[i] = ar[j]; } }; for (let q = 0; q < 2; q++) { for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; pass(i, i - 1, 1); pass(i, i - N, 1); pass(i, i - N - 1, 1.41); pass(i, i - N + 1, 1.41); } for (let y = N - 2; y > 0; y--) for (let x = N - 2; x > 0; x--) { const i = y * N + x; pass(i, i + 1, 1); pass(i, i + N, 1); pass(i, i + N + 1, 1.41); pass(i, i + N - 1, 1.41); } }
  for (let i = 0; i < N; i++) { bed[i] = bed[i + N]; bed[n - N + i] = bed[n - 2 * N + i]; dist[i] = dist[n - N + i] = 0; } for (let y = 0; y < N; y++) { bed[y * N] = bed[y * N + 1]; bed[y * N + N - 1] = bed[y * N + N - 2]; dist[y * N] = dist[y * N + N - 1] = 0; } for (let i = 0; i < n; i++) if (bed[i] > 1e8) bed[i] = h[i], dist[i] = 0;
  blur(bed, N, 10); for (let i = 0; i < n; i++) { const W = clamp(sqrt(ar[i]) * .012, 25, 130), f = bed[i] + W * .75 + dist[i] * FAR_M * .035, a = h[i] - f, k = W * .6, q = clamp(.5 + .5 * a / k, 0, 1); h[i] = mix(f, h[i], q) + k * q * (1 - q); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) * FAR_M, z = (j + .5 - N / 2) * FAR_M; if (valley(x, z)[0] < 2600) h[j * N + i] = valleyFloor(x, z, h[j * N + i]); }
  return h;
}
// the marmots' meadow: a glacier-worn shoulder high on the spur, ending in a cliff above the lake
export const BENCH = { x: -2760, z: -640, h: WL + 612 };
export function bench(x, z, h) {
  const dx = x - BENCH.x, dz = z - BENCH.z, n = fbm(x / 130, z / 130, 3, 201), r = hypot(dx / (dx < 0 ? 215 : 235), dz / (dz < 0 ? 330 : 300)) + .30 * n + .16 * fbm(x / 45, z / 45, 3, 207); if (r > 1.75) return h;
  const top = BENCH.h - dz * .085 - dx * .02 + 9 * fbm(x / 160, z / 160, 3, 203) + 1.6 * fbm(x / 34, z / 34, 3, 205) + max(0, -dz - 180) ** 2 * .0011, edge = dz > 0 || abs(dx) > 150 ? sstep(1.30, .84, r) ** 1.4 : sstep(1.5, .75, r); return mix(h, top, edge);
}
export function hero(far, log = console.log) {
  const N = HERO, n = N * N, S = sampler(far, FAR, FAR_M), h = new Float32Array(n), hard = new Float32Array(n);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) * HERO_M, z = (j + .5 - N / 2) * HERO_M, a = S(x, z), e = 20, gx = (S(x + e, z) - S(x - e, z)) / 40, gz = (S(x, z + e) - S(x, z - e)) / 40, s = hypot(gx, gz), rough = sstep(.15, .9, s), hiA = sstep(700, 1700, a);
    // ridged detail on steep ground, rock bands on the highest walls
    const w = 60 * fbm(x / 400, z / 400, 2, 61); let r = 0, am = 1, f = 1 / 330; for (let o = 0; o < 5; o++) { r += am * (1 - 2 * abs(vnoise((x + w) * f, (z - w) * f, 70 + o))); am *= .48; f *= 2.07; }
    let H = a + r * mix(2.5, 40, rough) * mix(.6, 1, hiA) + 2 * fbm(x / 60, z / 60, 3, 81); const band = 46 + 14 * vnoise(x / 900, z / 900, 91), q = (H + 22 * fbm(x / 500, z / 500, 3, 95)) / band, qf = q - floor(q), step = (floor(q) + sstep(.25, .8, qf) - q) * band; H += step * .5 * rough * mix(.35, 1, hiA) * sstep(-.1, .5, fbm(x / 1300, z / 1300, 2, 97) + .25);
    h[j * N + i] = H; hard[j * N + i] = mix(1, .35, rough) * mix(1, .7, hiA); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hard[j * N + i] *= h[j * N + i] < WL + 60 ? .15 : 1;
  log('rain'); const t = Date.now(); rain(h, N, 1500000 * +(process.env.RAIN || 1), SEED + 5, hard); log('  ', ((Date.now() - t) / 1000).toFixed(0), 's');
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5 - N / 2) * HERO_M, z = (j + .5 - N / 2) * HERO_M, k = j * N + i; if (h[k] < WL + 260 && valley(x, z)[0] < 1500) h[k] = valleyFloor(x, z, h[k]); h[k] = bench(x, z, h[k]); }
  return h;
}
const shade = (h, N, cell, f) => { const wet = (i, x) => h[i] < water(x); const o = Buffer.alloc(N * N); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x, gx = (h[i + 1] - h[i - 1]) / (2 * cell), gz = (h[i + N] - h[i - N]) / (2 * cell), l = sqrt(1 + gx * gx + gz * gz); o[i] = 255 * clamp(.15 + .85 * max(0, (.6 * gx + .5 * gz + .62) / l)) * (.55 + .45 * clamp(h[i] / 2400)); if (wet(i, (x + .5 - N / 2) * cell) && valley((x + .5 - N / 2) * cell, (y + .5 - N / 2) * cell)[0] < 1500) o[i] = 20; } fs.writeFileSync(f, Buffer.concat([Buffer.from(`P5 ${N} ${N} 255\n`), o])); };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.join(process.argv[2] || '.', 'world'); fs.mkdirSync(dir, { recursive: true }); let fresh = false;
  const file = f => path.join(dir, f), load = f => { const b = fs.readFileSync(file(f)); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }, stage = (f, make) => { if (!fresh && fs.existsSync(file(f))) return load(f); fresh = true; const a = make(); fs.writeFileSync(file(f), Buffer.from(a.buffer)); return a; };
  const RA = stage('rivers.bin', () => { const { h, A } = rivers(), o = new Float32Array(h.length * 2); o.set(h); o.set(A, h.length); return o; }), n = FAR * FAR;
  const far = stage('far.bin', () => floors({ h: RA.slice(0, n), A: RA.slice(n) })), H = stage('hero.bin', () => hero(far));
  const st = a => { let lo = 1e9, hi = -1e9; for (const v of a) { lo = min(lo, v); hi = max(hi, v); } return [lo.toFixed(0), hi.toFixed(0)]; }; console.log('far', st(far), 'hero', st(H));
  if (process.argv[3]) { shade(far, FAR, FAR_M, file('far.pgm')); shade(H, HERO, HERO_M, file('hero.pgm')); }
}
