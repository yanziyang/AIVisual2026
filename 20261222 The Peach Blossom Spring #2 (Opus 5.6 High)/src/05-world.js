// Layout. The stream runs along z from the river (z = 190) to its spring at the foot of the mountain (z = 8).
// The cave crosses z = 0 ... -42 and opens above a closed valley. Stream surface y = 0, paddy surface y = 0.25.
const cx = z => smooth(9, 44, z) * (9.5 * sin(z / 27 + .75) + 2.6 * sin(z / 11.5 + 2)) * (1 - .8 * smooth(145, 185, z));
const hw = z => 4.5 + .7 * sin(z / 15) + 15 * smooth(146, 192, z) + 2.6 * smooth(30, 17, z);
const PEACH = [122, 21], PADDY_Y = .25;
// cave: x, floor y, z, half width, height
const TUN = [[0, .78, 1.2, 1.25, 2.6], [0, .82, -1.2, .95, 2.3], [.7, 1.0, -6, .60, 2.08], [1.8, 1.45, -11, .55, 2.05], [1.7, 2.1, -16, .60, 2.2], [.3, 3.0, -21, .75, 2.4], [-1.1, 3.9, -26, 1.0, 2.7], [-1.1, 4.7, -31, 1.35, 3.1], [-.4, 5.35, -36, 1.85, 3.7], [0, 5.8, -41.5, 2.5, 4.4], [0, 5.8, -44, 2.7, 4.6]];
const tunAt = curve(TUN.map(p => [-p[2], p]));
const WALK = [[0, -41.5], [.3, -45], [-1.2, -51], [-4.4, -58], [-4.2, -66], [-1.6, -75], [.6, -84], [1.2, -93], [1.4, -101], [3.4, -108], [6.6, -113], [9, -116.6]], SEAT = [9, -116.6];
function densify(pts, step = .5) { // centripetal-ish Catmull-Rom, evenly spaced
  const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)]; for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t; o.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(pts[pts.length - 1]);
  const r = [o[0]]; let acc = 0; for (let i = 1; i < o.length; i++) { acc += hypot(...o[i].map((v, q) => v - o[i - 1][q])); if (acc >= step) { r.push(o[i]); acc = 0; } } r.push(o[o.length - 1]); return r;
}
const PATH_IN = densify(WALK, .4), SIDE = [densify([[1.2, -93], [-8, -94.5], [-22, -99], [-34, -101]], .6), densify([[2, -104], [14, -103], [27, -104], [38, -101]], .6), densify([[3.4, -108], [-6, -111], [-14, -118], [-20, -127]], .6), densify([[9, -116.6], [18, -118], [27, -122]], .6)];
const pGrid = new Map(); [[PATH_IN, 0], ...SIDE.map(s => [s, .35])].forEach(([l, w]) => l.forEach(p => { const k = floor(p[0] / 4) + ',' + floor(p[1] / 4); (pGrid.get(k) || pGrid.set(k, []).get(k)).push([p[0], p[1], w]); }));
function pathDist(x, z) { let b = 9; const i = floor(x / 4), j = floor(z / 4); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const l = pGrid.get((i + a) + ',' + (j + c)); if (l) for (const p of l) { const d = hypot(p[0] - x, p[1] - z) + p[2]; if (d < b) b = d; } } return b; }
const POND = { x: -19, z: -112, rx: 10, rz: 6.5 }, pondD = (x, z) => { const a = (x - POND.x) / POND.rx, b = (z - POND.z) / POND.rz; return hypot(a, b) + .12 * sin(atan2(b, a) * 3 + 1); };
const YARD = { x: 9, z: -119, r: 9 };
// terraced plots: returns distance to the nearest bund and the plot's kind (0 flooded, 1 young rice, 2 rape in flower, 3 greens, 4 ploughed)
const FZ = [-103, -63], FX = 56;
function field(x, z) {
  const wx = x + 2.2 * sin(z * .09 + 1) + 1.1 * sin(x * .17 + z * .05), wz = z + 2.0 * sin(x * .075) + .9 * sin(x * .19 + 2), cz = floor(wz / 8.2), fz = wz / 8.2 - cz, sx = 12.5, ox = hash(cz, 5) * sx, qx = floor((wx + ox) / sx), fx = (wx + ox) / sx - qx;
  const d = min(min(fx, 1 - fx) * sx, min(fz, 1 - fz) * 8.2), h = hash(qx, cz, 3); return { d, kind: h < .30 ? 0 : h < .62 ? 1 : h < .76 ? 2 : h < .90 ? 3 : 4, id: qx * 31 + cz };
}
const inField = (x, z) => smooth(FX, FX - 3, abs(x + 2)) * smooth(FZ[0], FZ[0] + 1.6, z + 1.6 * sin(x * .11)) * smooth(FZ[1], FZ[1] - 2.5, z + 2.5 * sin(x * .08));
function massif(x, z) { // the mountain the cave pierces
  const n = fbm(x * .055 + 40, z * .055, 4), k = smooth(1.6, 7, abs(x)), side = smooth(12, 46, abs(x)), front = smooth(-1.6 + 1.5 * side, -9 - 17 * side, z + (fbm(x * .16 + 3, 7, 3) - .5) * 6 * k * side), back = smooth(-40.6 - 2 * side, -31.5 + 12 * side, z - (fbm(x * .15 + 9, 3, 3) - .5) * 6 * side);
  return min(front, back) * (26 + 32 * n + 6 * fbm(x * .3, z * .3, 3));
}
function H(x, z) {
  if (z > -20) {
    const c = cx(z), w = hw(z), d = abs(x - c), n = fbm(x * .07 + 3, z * .07, 3), end = smooth(9.6, 7.4, z + .3 * sin(x * 1.1));
    let h = d < w ? -1.35 * (1 - pow(d / w, 2.6)) - .03 : lerp(-.03, .50 + n * .5, smooth(0, 2.2, d - w)) + (fbm(x * .35, z * .35, 2) - .5) * .22 * smooth(0, 2, d - w);
    h = lerp(h, .55 + n * .25 + .25 * smooth(4, 0, z), end);
    const far = 1 - .9 * smooth(120, 176, z);
    h += smooth(w + 10, w + 75, d) * (16 + 46 * pow(fbm(x * .02 + 9, z * .02, 4), 1.3)) * far + smooth(w + 4, w + 18, d) * n * 2.2 * far;
    const M = z < 6 ? massif(x, z) : 0; return M > .001 ? max(h, M + min(h, .8) * smooth(3, -2, z)) : h;
  }
  const r = fbm(x * .021 + 11, z * .021 + 5, 4), rr = 1 - abs(2 * fbm(x * .016 + 3, z * .016 + 8, 3) - 1), edge = max(smooth(50, 128, abs(x + 2)), smooth(-146, -262, z));
  let h = .62 + (fbm(x * .11, z * .11, 3) - .5) * .32 - .05;
  const f = inField(x, z); if (f > 0) { const q = field(x, z), top = .50, bed = q.kind < 2 ? .06 : q.kind === 4 ? .40 : .42; h = lerp(h, lerp(top, bed, smooth(.22, .55, q.d)), f); }
  const p = pondD(x, z); if (p < 1.5) h = lerp(-.9, h, smooth(.75, 1.10, p));
  h += edge * (12 + 95 * r * rr) + smooth(40, 60, abs(x + 2)) * r * 4;
  const sl = smooth(-70, -45, z), tal = 5.9 * sl + (r - .5) * 5 * sl * smooth(4, 14, abs(x)); h = h * (1 - sl) + tal + sl * smooth(12, 60, abs(x)) * 14 * r;
  const pd = pathDist(x, z); if (pd < 2.6) { const s2 = smooth(-69, -45, z), ph = lerp(.56, 5.82, s2); h = lerp(ph, h, smooth(.75, 2.4, pd)); }
  if (z > -46) h = lerp(h, 5.82, smooth(3.6, 2.2, abs(x)) * smooth(-46, -43.5, z));
  const M = z > -62 ? massif(x, z) : 0; return M > .001 ? max(h, M) : h;
}
// ---- a 25 cm map of the ground for shaders: height, grass density, bare earth, plot kind
const MAPR = [-90, -190, 180, 425], MW = 720, MH = 1700; let mapData, texMap;
const groundAt = (x, z) => { const u = clamp((x - MAPR[0]) / MAPR[2] * MW - .5, 0, MW - 1.01), v = clamp((z - MAPR[1]) / MAPR[3] * MH - .5, 0, MH - 1.01), i = floor(u), j = floor(v), a = u - i, b = v - j, g = (p, q) => mapData[(q * MW + p) * 4]; return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b); };
const houses = []; // footprints, filled by the village: [x, z, half w, half d, yaw]
function coverAt(x, z, h, slope) { // grass density and bare earth
  let g = 1, s = 0;
  if (z > -20) { g = smooth(.10, .34, h) * smooth(-1, 5, z); if (z < 9) { const q = smooth(1.5, .7, abs(x + .2 * sin(z)) + (noise2(x * 2, z * 2) - .5) * .8); s = max(s, q * .95); g *= 1 - q * .9; } }
  else { const f = inField(x, z), pd = pathDist(x, z), n = (noise2(x * 1.7, z * 1.7) - .5) * .5; s = smooth(1.15, .62, pd + n); g = 1 - smooth(1.35, .8, pd + n); if (f > .3) { const q = field(x, z); if (q.d > .42) { g = 0; s = max(s, q.kind < 2 ? .85 : 1); } else g *= .75; } if (pondD(x, z) < 1.08) g = 0; const yd = hypot(x - YARD.x, (z - YARD.z) * 1.1) + (noise2(x * .9, z * .9) - .5) * 3; s = max(s, smooth(10, 7.5, yd)); g *= smooth(7.5, 10.5, yd); for (const b of houses) { const c = cos(b[4]), e = sin(b[4]), dx = x - b[0], dz = z - b[1], u = abs(dx * c - dz * e) - b[2], v = abs(dx * e + dz * c) - b[3], q = max(u, v) + n; s = max(s, smooth(1.6, .6, q)); g *= smooth(.9, 1.9, q); } }
  return [g * smooth(.9, .55, slope) * (.55 + .6 * fbm(x * .14, z * .14, 3)), s];
}
function makeMap() {
  mapData = new Float32Array(MW * MH * 4); const dx = MAPR[2] / MW, dz = MAPR[3] / MH;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) mapData[(j * MW + i) * 4] = H(MAPR[0] + (i + .5) * dx, MAPR[1] + (j + .5) * dz);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const k = (j * MW + i) * 4, x = MAPR[0] + (i + .5) * dx, z = MAPR[1] + (j + .5) * dz, h = mapData[k], sx = (mapData[(j * MW + min(MW - 1, i + 1)) * 4] - h) / dx, sz = (mapData[(min(MH - 1, j + 1) * MW + i) * 4] - h) / dz, [g, s] = coverAt(x, z, h, hypot(sx, sz)); const hole = z < .3 && z > -42.6 && abs(x) < 3.4; mapData[k + 1] = hole ? 0 : g; mapData[k + 2] = hole ? 1 : s; if (z < -20 && inField(x, z) > .5) { const q = field(x, z); mapData[k + 3] = q.d > .5 ? q.kind + 1 : 0; } }
  texMap = tex2(MW, MH, gl.RGBA32F); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MW, MH, gl.RGBA, gl.FLOAT, mapData);
}
// ---- meshes
function makeTerrain() {
  const zs = []; for (let z = 226; z > -330; z -= z > -150 ? .4 : 1.4) zs.push(z); const K = 112, out = [], cen = z => z > 0 ? cx(z) : 0, sx = k => sign(k) * (.32 * abs(k) + .00010 * pow(abs(k), 3));
  const C = 2 * K + 1, P = new Float32Array(zs.length * C * 3); zs.forEach((z, j) => { const c = cen(z); for (let i = 0; i < C; i++) { const x = c + sx(i - K), k = (j * C + i) * 3; P[k] = x; P[k + 1] = H(x, z); P[k + 2] = z; } });
  const at = (j, i) => { const k = (clamp(j, 0, zs.length - 1) * C + clamp(i, 0, C - 1)) * 3; return [P[k], P[k + 1], P[k + 2]]; };
  for (let j0 = 0; j0 < zs.length - 1; j0 += 60) { const m = new Mesh(61 * C), j1 = min(zs.length - 1, j0 + 60), mid = [cen(zs[(j0 + j1) >> 1]), 0, zs[(j0 + j1) >> 1]]; for (let j = j0; j <= j1; j++) for (let i = 0; i < C; i++) { const p = at(j, i), n = nrm(cross(sub(at(j + 1, i), at(j - 1, i)), sub(at(j, i - 1), at(j, i + 1)))); m.v(sub(p, mid), n[1] < 0 ? mul(n, -1) : n, 0, 0); } for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < C - 1; i++) { const a = j * C + i; m.idx.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); } out.push({ mesh: m.upload(), at: mid }); }
  return out;
}
function makeCave() {
  const m = new Mesh(70000); m.layer = 2; m.kind = 1; m.c = [.46, .46, .47]; const S = 132, rows = []; for (let d = .2; d <= 43; d += .085) rows.push(d); const n = rows.length, P = [];
  for (const d of rows) { const [x, y, z, w, h] = tunAt(d), fl = 1 + 1.4 * smooth(1.6, .2, d) + .22 * smooth(41.3, 43, d), r = []; for (let s = 0; s <= S; s++) { const a = s / S * PI * 2, ca = cos(a), sa = sin(a), low = sa < 0; let px = ca * w * (1 + (low ? .1 * min(1, -sa * 3) : -.12 * sa * sa)), py = low ? h * .5 + sa * h * .5 * (1 - .0 * ca) : h * .5 + sa * h * .5; if (low) py = max(py, .02 + .42 * smooth(.45, 1.05, abs(ca)) * (1 - smooth(39.8, 41.6, d)) + .20 * (fbm(ca * w * 3 + 9, z * 2.2, 3) - .5) * (1 - smooth(40.5, 42, d))) - .22 * smooth(42.2, 43, d) - .06 * smooth(.9, .2, d); const q = [px * 1.1 + 7, py * 1.1, z * .75], b = ridge3(...q, 4), b2 = fbm3(q[0] * 3.1, q[1] * 3.1, q[2] * 3.1, 3), up = py < .25 ? .12 : 1, k = (.05 + .75 * b * (.35 + .45 * w)) * up + (b2 - .5) * .16 * (py < .25 ? .5 : 1); r.push([x + px * fl + ca * k, y + (py - h * .5) * (low ? 1 : fl) + h * .5 + (py < .25 ? (b2 - .5) * .10 : sa * k), z + (b2 - .5) * .1]); } P.push(r); }
  for (let j = 0; j < n; j++) for (let s = 0; s <= S; s++) { const g = (a, b) => P[clamp(a, 0, n - 1)][(b + S) % S]; let nn = nrm(cross(sub(g(j + 1, s), g(j - 1, s)), sub(g(j, s + 1), g(j, s - 1)))); const q = tunAt(rows[j]), to = [q[0] - P[j][s][0], q[1] + q[4] * .5 - P[j][s][1], 0]; if (dot(nn, to) < 0) nn = mul(nn, -1); const cav = dot(sub(add(mul(add(g(j - 2, s), g(j + 2, s)), .25), add(g(j, s - 2), g(j, s + 2)), .25), P[j][s]), nn); m.ao = clamp(.80 - cav * 3.2, .22, 1); m.v(P[j][s], nn, 0, 0); }
  for (let j = 0; j < n - 1; j++) for (let s = 0; s < S; s++) { const a = j * (S + 1) + s; m.idx.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); }
  return m.upload();
}
function icosphere(k) { const t = (1 + sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; for (let i = 0; i < k; i++) { const M = new Map(), mid = (a, b) => { const q = a < b ? a * 1e6 + b : b * 1e6 + a; if (!M.has(q)) { M.set(q, V.length); V.push(nrm(add(V[a], V[b]))); } return M.get(q); }, G = []; for (const [a, b, c] of F) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); G.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } F = G; } return [V, F]; }
function makeRock(seed, k = 4) { // angular limestone boulder: a sphere cut by random planes, then roughened
  const [V, F] = icosphere(k), R = Rng(seed), cut = []; for (let i = 0; i < 15; i++) cut.push([nrm([R() - .5, (R() - .5) * .9, R() - .5]), R.r(.55, .88)]);
  const P = V.map(v => { let r = 1; for (const [n, d] of cut) { const q = dot(v, n); if (q > .05) r = min(r, d / q); } r = lerp(r, 1, .12); r *= 1 + (fbm3(v[0] * 2.2 + seed, v[1] * 2.2, v[2] * 2.2, 5) - .5) * .35 + (ridge3(v[0] * 5 + seed, v[1] * 5, v[2] * 5, 3) - .5) * .06; return [v[0] * r * 1.12, v[1] * r * .74, v[2] * r]; }), N = V.map(() => [0, 0, 0]); for (const f of F) { const n = cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]])); for (const i of f) N[i] = add(N[i], n); }
  const m = new Mesh(V.length + 8); m.layer = 2; m.kind = 1; P.forEach((p, i) => { m.ao = clamp(.5 + .55 * smooth(-.6, .25, p[1]), .3, 1); m.v(p, nrm(N[i]), 0, 0); }); for (const f of F) m.idx.push(...f); return m.upload();
}

function makeCliff(back) { // a sheer, ledged face around each mouth of the cave; a height map cannot overhang, this sheet can
  const nx = 300, ny = 170, XW = 33, YH = back ? 40 : 46, y00 = back ? 1 : -.6, m = new Mesh(nx * ny + 6000), hc = back ? [0, 8.0, 2.75, 2.65] : [0, 2.0, 1.16, 1.28], P = []; m.layer = 2; m.kind = 1; m.c = [.5, .5, .5];
  const sx = u => (u * .42 + .58 * u * u * u) * XW, face = (x, y) => { const e = hypot((x - hc[0]) / hc[2], max(y - hc[1], (hc[1] - y) * .35) / hc[3]), nr = smooth(1, 3.2, e), q = back ? 60 : 0, big = ridge3(x * .10 + q, y * .075, 3, 3), mid = ridge3(x * .33 + q, y * .22, 8, 4), sm = fbm3(x * 1.3 + q, y * 1.0, 2, 4), st = fract0(y * .16 + fbm(x * .12 + q, y * .1, 3) * 1.8), led = pow(st, 2) * .55; let d = (big - .45) * 4.6 * smooth(1, 7, e) + (mid - .4) * 1.5 * nr + (sm - .5) * .55 + led * nr * smooth(1.2, 3, e); d -= smooth(YH * .45, YH, y) * 9 + smooth(16, XW, abs(x)) * 7 + .05 * y; return d + (back ? .3 : -.1) + .35 * (1 - nr); };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = sx(i / nx * 2 - 1), v = j / ny, y = y00 + (v * .45 + .55 * v * v) * YH, d = face(x, y); P.push([x, y, back ? -42.0 - d : -.6 + d]); }
  const rim = P.map(p => { const e = hypot((p[0] - hc[0]) / hc[2], max(p[1] - hc[1], (hc[1] - p[1]) * .35) / hc[3]) + (fbm(p[0] * .9 + 5, p[1] * .9, 2) - .5) * .6; if (e < 1) { const k = 1 / max(e, .05); p[0] = hc[0] + (p[0] - hc[0]) * k; if (p[1] > hc[1]) p[1] = hc[1] + (p[1] - hc[1]) * k; const d = face(p[0], p[1]); p[2] = back ? -42.0 - d : -.6 + d; } return e; });
  const g = (j, i) => P[clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx)]; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = g(j, i); let n = nrm(cross(sub(g(j, i + 1), g(j, i - 1)), sub(g(j + 1, i), g(j - 1, i)))); if (back) n = mul(n, -1); const av = mul(add(add(g(j, i - 3), g(j, i + 3)), add(g(j - 3, i), g(j + 3, i))), .25); m.ao = clamp(.88 - dot(sub(av, p), n) * 1.1, .25, 1); m.v(p, n, 0, 0); }
  { // the throat: a rounded collar of rock leading from behind the rim into the tunnel
    const T = tunAt(back ? 40.6 : 1.7), nu = 150, nv = 16, pt = (u, v) => { const s = (u - .5) * 2, leg = abs(s) > .64, a = PI / 2 - clamp(s / .64, -1, 1) * PI / 2, dy = leg ? -(abs(s) - .64) / .36 * 3.4 : 0, ex = leg ? Math.sign(s) * sqrt(max(.2, 1 - pow(.35 * dy / hc[3], 2))) : cos(a), ey = leg ? 0 : sin(a), k = pow(v, .7), x0 = hc[0] + ex * hc[2] * 1.45, y0 = hc[1] + ey * hc[3] * 1.45 + dy, x1 = T[0] + ex * T[3] * 1.02, y1 = T[1] + T[4] * .5 + ey * T[4] * .5 * 1.02 + max(dy, -T[4] * .5 - .4), f = face(clamp(x0, -hc[2] * 1.6, hc[2] * 1.6), max(y0, .3)), z0 = (back ? -42.0 - f : -.6 + f), z1 = back ? -40.6 : -1.7, nz = (fbm3(x0 * 1.6 + 3, y0 * 1.6, v * 2.4 + (back ? 9 : 0), 4) - .5) * 1.1 * v * (1.15 - v) + (ridge3(x0 * .8, y0 * .8, v * 1.4, 3) - .5) * .5 * v; return [lerp(x0, x1, k) + ex * nz, lerp(y0, y1, k) + (ey || .0) * nz, lerp(z0, z1, v) + (back ? .22 : -.22) * (1 - v)]; }, Q = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) Q.push(pt(i / nu, j / nv)); const b = m.n, q = (j, i) => Q[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)]; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = q(j, i); let n = nrm(cross(sub(q(j, i + 1), q(j, i - 1)), sub(q(j + 1, i), q(j - 1, i)))); if (dot(n, [hc[0] - p[0], hc[1] - p[1], 0]) < 0) n = mul(n, -1); m.ao = lerp(.85, .62, j / nv); m.v(p, n, 0, 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; m.idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; if (rim[a] < 1 && rim[a + 1] < 1 && rim[a + nx + 1] < 1 && rim[a + nx + 2] < 1) continue; m.idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } return m.upload();
}
const fract0 = x => x - floor(x);
