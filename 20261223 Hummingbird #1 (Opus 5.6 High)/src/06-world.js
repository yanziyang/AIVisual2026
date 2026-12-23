// The valley: land, mountains, and where every plant stands. North is -z.
const HN = 1024, HS = 760; let HD;
const landRaw = (x, z) => { const r = hypot(x, z); return (fbm(x * .011 + 40, z * .011 + 40, 4) - .5) * 9 + (fbm(x * .07 + 9, z * .07 + 3, 3) - .5) * .8 + pow(max(0, r - 120) / 260, 2) * 26 * (z > 0 ? 1.2 : .5) - 1.2 * exp(-(x * x + z * z) / 900); };
function land(x, z) { const u = clamp((x / HS + .5) * HN - .5, 0, HN - 1.001), v = clamp((z / HS + .5) * HN - .5, 0, HN - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * HN + i; return lerp(lerp(HD[k], HD[k + 1], a), lerp(HD[k + HN], HD[k + HN + 1], a), b); }
const MT = [ // big shapes: x, z, height, radius east-west, radius north-south
  [-900, -3300, 1020, 900, 1000], [500, -3900, 1330, 1250, 1150], [2300, -3300, 980, 1100, 1100], [-2700, -2700, 900, 1200, 1100], [3900, -1700, 1000, 1300, 1500], [-4000, -500, 950, 1400, 1700], [3300, 1300, 760, 1500, 1500], [-3000, 2100, 700, 1500, 1500], [300, 3900, 800, 2600, 1500], [1500, -2100, 420, 800, 600], [-1500, -1700, 380, 800, 600]];
function mountH(x, z) {
  const r = hypot(x, z); let h = 0; const wx = (fbm(x * .0011 + 3, z * .0011, 4) - .5) * 1700, wz = (fbm(x * .0011, z * .0011 + 8, 4) - .5) * 1700;
  for (const [a, b, H, ra, rb] of MT) { const d = hypot((x + wx - a) / ra, (z + wz - b) / rb); h = max(h, H * (.62 * exp(-d * d * 1.5) + .38 * pow(max(0, 1 - d * .55), 1.1))) + H * .10 * exp(-d * d * 1.4); }
  const rd = ridge3(x * .0013, z * .0013, 1.5, 5), rf = ridge3(x * .005, z * .005, 4.5, 4); h *= .34 + 1.05 * rd; h += (rf - .4) * 230 * smooth(80, 700, h) + (fbm(x * .004, z * .004, 4) - .5) * 60 * smooth(380, 900, r); return h * smooth(375, 1500, r) + lerp(land(clamp(x, -370, 370), clamp(z, -370, 370)), 30, smooth(375, 900, r));
}
let hgtTex, noiseTex;
const placed = { giliaHero: [], sun: [], nest: null }, LAY = []; // LAY: plant layers
// free space around her path: filled by the film before plants are sown
const KEEP = []; const pathClear = (x, z, h, r) => { for (const k of KEEP) { const dx = x - k[0], dz = z - k[2]; if (abs(dx) < .8 && abs(dz) < .8) { const d = hypot(dx, dz); if (d < r + k[3] && h > k[1] - k[3] - .02) return false; } } return true; };
// sow plants: cells of size c, up to n per cell, over a disc; dens(x, z) 0..1; meshes by level of detail
function layer(o) {
  const cells = [], data = [], V = o.meshes.length, rng = Rng(o.seed), c = o.cell, buckets = new Map();
  for (const [cx, cz, R] of o.areas) for (let j = floor((cz - R) / c); j <= (cz + R) / c; j++) for (let i = floor((cx - R) / c); i <= (cx + R) / c; i++) { const x = (i + .5) * c, z = (j + .5) * c; if (hypot(x - cx, z - cz) < R + c * .5 && hypot(x, z) < 372) buckets.set(i + ',' + j, [i, j]); }
  for (const [i, j] of buckets.values()) {
    const L = Array.from({ length: V }, () => []); let y0 = 1e9, y1 = -1e9;
    for (let k = 0; k < o.n; k++) { const x = (i + rng()) * c, z = (j + rng()) * c, s = rng.r(o.s[0], o.s[1]), v = rng() * V | 0, d = o.dens ? o.dens(x, z) : 1, q = rng(), yaw = o.yaw ? o.yaw(rng) : rng() * 6.283, tx = rng.r(-1, 1) * (o.tilt || 0), tz = rng.r(-1, 1) * (o.tilt || 0), sd = rng() * 60 | 0; if (q > d || !pathClear(x, z, land(x, z) + o.h * s, o.r * s)) continue; const y = land(x, z); y0 = min(y0, y); y1 = max(y1, y); L[v].push([x, y - .01 * s, z, s, yaw, tx, tz, sd]); }
    const ranges = L.map(a => { const f = data.length / 8; a.forEach((q, k) => { q[7] += (k + .5) / a.length * .98 + .01; data.push(...q); }); return [f, a.length]; });
    if (y1 > -1e8) cells.push({ x: (i + .5) * c, y: (y0 + y1) / 2 + o.h * .5, z: (j + .5) * c, r: c * .75 + o.h * o.s[1] * .6 + (y1 - y0) / 2, ranges });
  }
  const inst = new Inst(new Float32Array(data)); LAY.push({ ...o, cells, inst }); return inst.n;
}
const up = l => l.map(m => { const q = m.m || m; return q.upload(); });
// single objects with their own matrix: {mesh, M, r}
const PROPS = []; const prop = (mesh, M, tag, seed = 0) => { const o = { mesh, M, tag, seed, r: mesh.R * len3([M[0], M[1], M[2]]) }; PROPS.push(o); return o; };
const PATCH = { gilia: [0, 0], sun: [15, -9], larkspur: [21, -26], aspen: [38, -46], nest: [-20, 9] };
const near = (x, z, p, r) => exp(-((x - p[0]) ** 2 + (z - p[1]) ** 2) / (r * r));
const patchy = (x, z, f, s, a, b) => smooth(a, b, fbm(x * f + s, z * f + s * 2, 3));
function makeLand() {
  HD = new Float32Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HD[j * HN + i] = landRaw(((i + .5) / HN - .5) * HS, ((j + .5) / HN - .5) * HS);
  hgtTex = tex2(HN, HN, gl.R32F); bindTex(15, hgtTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HN, HN, gl.RED, gl.FLOAT, HD);
  // tiling noise: four independent fractal channels
  const N = 512, d = new Uint8Array(N * N * 4), lat = (x, y, p, s) => { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const h = (a, b) => hash(((a % p) + p) % p, ((b % p) + p) % p, s); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  const ch = [0, 1, 2, 3].map(c => { const f = new Float32Array(N * N); let lo = 9, hi = -9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .5, p = 8; for (let o = 0; o < 6; o++) { v += a * lat(x / N * p, y / N * p, p, c * 10 + o); a *= .5; p *= 2; } f[y * N + x] = v; lo = min(lo, v); hi = max(hi, v); } return f.map(v => (v - lo) / (hi - lo)); });
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = ch[c][i] * 255; noiseTex = tex2(N, N, gl.RGBA8, { levels: 9, wrap: gl.REPEAT }); bindTex(15, noiseTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
  // polar grid for the ground, denser near the eye
  const g = new Mesh(), nr = 170, na = 300; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = i ? .02 * pow(378 / .02, i / nr) : 0, a = j / na * 6.283185307; g.v([cos(a) * r, 0, sin(a) * r], [0, 1, 0], [0, 0, 0]); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j, q = k + na + 1; g.idx.push(k, k + 1, q, k + 1, q + 1, q); } G.ground = g.upload();
  const mt = new Mesh(), mr = 150, ma = 900, P = []; for (let i = 0; i <= mr; i++) for (let j = 0; j <= ma; j++) { const r = 372 * pow(9000 / 372, i / mr), a = j / ma * 6.283185307, x = cos(a) * r, z = sin(a) * r; P.push([x, i === 0 ? -20 : mountH(x, z), z]); }
  for (let i = 0; i <= mr; i++) for (let j = 0; j <= ma; j++) { const k = i * (ma + 1) + j, at = (a, b) => P[clamp(a, 0, mr) * (ma + 1) + ((b % ma) + ma) % ma], n = nrm(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))); mt.v(P[k], n[1] < 0 ? mul(n, -1) : n, [0, 0, 0]); } for (let i = 0; i < mr; i++) for (let j = 0; j < ma; j++) { const k = i * (ma + 1) + j, q = k + ma + 1; mt.idx.push(k, k + 1, q, k + 1, q + 1, q); } G.mount = mt.upload();
}
function sow() {
  const P = PATCH, A = [[P.gilia[0], P.gilia[1], 17], [P.sun[0], P.sun[1], 13], [P.larkspur[0], P.larkspur[1], 13], [P.aspen[0], P.aspen[1], 20], [P.nest[0], P.nest[1] - 4, 9]], Aw = [[6, -14, 62], [38, -46, 50]], wood = (x, z) => near(x, z, P.aspen, 21);
  const lod = (f, seeds, ls) => ls.map(l => up(seeds.map(s => f(s, l)))), T = (n, s, a, b, sp, w, hd) => seed => grassTuft(Rng(seed), n, s, a, b, sp, w, hd);
  const g0 = up([1, 2, 3, 4].map(T(9, 7, .16, .46, .055, .0021, .10))), g1 = up([5, 6, 7].map(T(9, 4, .18, .48, .06, .0024, .10))), g2 = up([8, 9, 10].map(T(9, 3, .22, .50, .12, .0040, .10))), g3 = up([11, 12, 13].map(T(9, 2, .26, .58, .38, .0125, 0)));
  layer({ name: 'grass near', seed: 1, areas: A, cell: 1, n: 46, s: [.65, 1.12], h: .45, r: .06, tilt: .12, meshes: g0, lods: [g0, g1], ld: [1.6], fade: [3.2, 7.5], cast: 2 });
  layer({ name: 'grass mid', seed: 2, areas: Aw, cell: 3, n: 120, s: [.75, 1.15], h: .48, r: .13, tilt: .12, meshes: g2, lods: [g2], ld: [], fade: [12, 30], cast: 2 });
  layer({ name: 'grass far', seed: 3, areas: [[0, -30, 150]], cell: 10, n: 120, s: [.8, 1.25], h: .55, r: .35, tilt: .1, meshes: g3, lods: [g3], ld: [], fade: [34, 135], cast: 0 });
  const g4 = up([14, 15, 16].map(T(16, 3, .05, .15, .10, .0026, 0))); layer({ name: 'turf', seed: 12, areas: A, cell: 1, n: 100, s: [.7, 1.4], h: .12, r: .1, tilt: .1, meshes: g4, lods: [g4], ld: [], fade: [3.5, 9], cast: 1 });
  const F = (name, f, seeds, o) => { const L = lod(f, seeds, name === 'gilia' ? [1, 2] : [1, 2]), Q = lod(f, seeds.slice(0, 2), name === 'gilia' ? [3, 4] : [2, 3]), b = { tilt: .1, areas: Aw, h: .45, r: .07 }; layer({ name: name + ' near', meshes: L[0], lods: L, ld: [name === 'gilia' ? 1 : 1.8], cell: 2, fade: [5, 10], cast: 2, ...b, ...o, n: o.n * .6 | 0 }); return layer({ name: name + ' far', meshes: Q[0], lods: Q, ld: [9], cell: 8, fade: [24, 60], cast: 1, ...b, ...o, n: o.n * 7, seed: o.seed + 40 }); };
  F('gilia', giliaPlant, [21, 22, 23], { seed: 4, n: 7, s: [.72, 1.02], h: .62, r: .10, dens: (x, z) => .75 * near(x, z, P.gilia, 7) + .10 * patchy(x, z, .09, 3, .5, .7) + .22 * near(x, z, P.larkspur, 8) });
  F('sunflower', sunflowerPlant, [31, 32, 33], { seed: 5, n: 7, s: [.72, 1.0], h: .72, r: .12, yaw: r => r.r(-.9, .9), dens: (x, z) => .95 * near(x, z, P.sun, 9) + .28 * patchy(x, z, .06, 11, .52, .7) });
  F('fleabane', fleabanePlant, [41, 42, 43], { seed: 6, n: 9, s: [.75, 1.05], h: .4, r: .09, dens: (x, z) => .22 + .5 * patchy(x, z, .10, 7, .45, .65) - .4 * wood(x, z) });
  F('larkspur', larkspurPlant, [51, 52, 53], { seed: 7, n: 8, s: [.75, 1.1], h: .5, r: .06, dens: (x, z) => .9 * near(x, z, P.larkspur, 8) + .35 * patchy(x, z, .08, 23, .5, .68) });
  F('paintbrush', paintPlant, [61, 62, 63], { seed: 8, n: 6, s: [.75, 1.1], h: .4, r: .07, dens: (x, z) => .45 * near(x, z, P.larkspur, 9) + .4 * patchy(x, z, .10, 31, .5, .68) });
  F('yarrow', whitePlant, [71, 72, 73], { seed: 9, n: 5, s: [.75, 1.05], h: .46, r: .07, dens: (x, z) => .12 + .5 * patchy(x, z, .12, 41, .5, .66) });
  F('flax', flaxPlant, [81, 82, 83], { seed: 10, n: 5, s: [.8, 1.1], h: .45, r: .13, dens: (x, z) => .10 + .6 * patchy(x, z, .11, 53, .5, .66) });
  const hb = [0, 1].map(l => up([91, 92, 93].map(s => herbPlant(s, l)))); layer({ name: 'herbs', seed: 11, areas: Aw, cell: 2, n: 34, s: [.7, 1.5], h: .15, r: .08, tilt: .1, meshes: hb[0], lods: hb, ld: [1.6], fade: [9, 24], cast: 2 });
  // aspens
  const trunks = up([1, 2, 3, 4].map(s => aspenTrunk(s))), sp = [0, 1].map(l => up([1, 2, 3].map(s => aspenSprig(s, l)))), rng = Rng(404), tr = [], sprigs = [];
  for (let k = 0; k < 900 && tr.length < 120; k++) { const a = rng() * 6.283, r = sqrt(rng()) * 21, x = P.aspen[0] + cos(a) * r, z = P.aspen[1] + sin(a) * r * .9; if (tr.some(t => hypot(t[0] - x, t[2] - z) < 1.7) || KEEP.some(q => hypot(q[0] - x, q[2] - z) < .62)) continue; tr.push([x, land(x, z) - .1, z, rng.r(.75, 1.15), rng() * 6.283, 0, 0, (rng() * 60 | 0) + .02]); }
  LAY.push({ name: 'aspen trunks', cells: [{ x: P.aspen[0], y: 5, z: P.aspen[1], r: 30, ranges: [0, 1, 2, 3].map(v => [round(v * tr.length / 4), round((v + 1) * tr.length / 4) - round(v * tr.length / 4)]) }], inst: new Inst(new Float32Array(tr.flat())), lods: [trunks], ld: [], fade: [300, 400], cast: 3 });
  const cells = []; for (const t of tr) { const o = []; for (let i = 0; i < 330; i++) { const q = pow(rng(), .8), y = lerp(.30, 1.06, q) * 9 * t[3], R = 1.65 * t[3] * pow(sin(PI * min(1, .12 + q * .80)), .8), a = rng() * 6.283, r = R * sqrt(rng()); o.push([t[0] + cos(a) * r, t[1] + y, t[2] + sin(a) * r, rng.r(.8, 1.3), rng() * 6.283, rng.r(-.4, .4), rng.r(-.4, .4), rng() * 60 | 0]); } const rg = [0, 1, 2].map(v => { const f = sprigs.length / 8, L = o.filter((_, i) => i % 3 === v); L.forEach((q, k) => { q[7] += (k + .5) / L.length * .5 + .01; sprigs.push(...q); }); return [f, L.length]; }); cells.push({ x: t[0], y: t[1] + 6 * t[3], z: t[2], r: 5, ranges: rg }); }
  LAY.push({ name: 'aspen leaves', cells, inst: new Inst(new Float32Array(sprigs)), lods: sp, ld: [5], fade: [100, 260], cast: 3 }); placed.trunks = tr;
  // spruces of the middle distance, in stands
  const far = KEEP.filter((_, i) => i % 12 === 0), ST = [0, 1].map(l => up([1, 2, 3].map(s => spruceTree(s, l)))), S = [[], [], []]; for (let k = 0; k < 5200; k++) { const a = rng() * 6.283, r = lerp(62, 372, sqrt(rng())), x = cos(a) * r, z = sin(a) * r; const d = patchy(x, z, .017, 71, .50, .60) * smooth(60, 90, r); if (rng() > d || hypot(x - P.aspen[0], z - P.aspen[1]) < 27 || far.some(q => hypot(q[0] - x, q[2] - z) < 30)) continue; S[k % 3].push([x, land(x, z) - .3, z, rng.r(7, 19), rng() * 6.283, rng.r(-.02, .02), rng.r(-.02, .02), (rng() * 60 | 0) + .02]); }
  const sectors = []; const dat = []; for (let s = 0; s < 24; s++) { const rg = S.map(l => { const f = dat.length / 8, q = l.filter(t => floor((atan2(t[2], t[0]) / 6.2832 + .5) * 24 * .99999) === s); q.forEach(t => dat.push(...t)); return [f, q.length]; }); const a = (s + .5) / 24 * 6.2832 - PI; sectors.push({ x: cos(a) * 215, y: 10, z: sin(a) * 215, r: 175, ranges: rg }); }
  LAY.push({ name: 'spruces', cells: sectors, inst: new Inst(new Float32Array(dat)), lods: [ST[1]], ld: [], fade: [900, 1000], cast: 0 }); placed.near3 = ST[0];
  for (const l of LAY) console.log(l.name, l.inst.n, 'plants,', l.lods.map(q => (q.reduce((a, m) => a + m.tris, 0) / q.length / 1000).toFixed(2) + 'k').join(' / '), 'triangles each');
}
