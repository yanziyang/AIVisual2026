// The trail as data: a closed loop with ruts, puddles, rocks and roots. The wheels and the picture read the same heights.
const Trail = (() => {
  // x, z, height of the centre line
  const CP = [[0, 0, .2], [8, 40, 0], [-6, 85, .3], [10, 125, .6], [50, 150, 2.2], [95, 140, 3.4], [120, 105, 2.4], [165, 95, .9], [205, 120, .2], [240, 100, -1.2], [245, 55, -2.6], [215, 20, -2.3],
    [225, -25, 1.2], [200, -70, 7.5], [150, -85, 14.6], [110, -60, 15.6], [70, -85, 12.4], [25, -75, 5.6], [5, -40, 1.4]];
  const DS = .125, RCH = 48, curve = new THREE.CatmullRomCurve3(CP.map(p => V3(p[0], p[2], p[1])), true, 'centripetal');
  const M = 24000, raw = [], acc = [0]; for (let i = 0; i <= M; i++) { raw.push(curve.getPoint(i / M)); if (i) acc.push(acc[i - 1] + hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z)); }
  const N = round(acc[M] / DS / RCH) * RCH, ds = acc[M] / N, L = acc[M];
  const X = new Float64Array(N), Z = new Float64Array(N), Yc = new Float64Array(N), TX = new Float64Array(N), TZ = new Float64Array(N), K = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) { const s = i * ds; while (acc[j + 1] < s) j++; const f = (s - acc[j]) / (acc[j + 1] - acc[j]); X[i] = lerp(raw[j].x, raw[j + 1].x, f); Z[i] = lerp(raw[j].z, raw[j + 1].z, f); Yc[i] = lerp(raw[j].y, raw[j + 1].y, f); }
  const wr = i => (i % N + N) % N;
  const blur = (a, r) => { const o = new Float64Array(N); let v = 0; for (let k = -r; k <= r; k++) v += a[wr(k)]; for (let i = 0; i < N; i++) { o[i] = v / (2 * r + 1); v += a[wr(i + r + 1)] - a[wr(i - r)]; } return o; };
  const Y = blur(blur(Yc, 30), 30);
  for (let i = 0; i < N; i++) { const a = wr(i - 4), b = wr(i + 4), dx = X[b] - X[a], dz = Z[b] - Z[a], l = hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = wr(i - 8), b = wr(i + 8); K[i] = (TZ[a] * TX[b] - TX[a] * TZ[b]) / (16 * ds); }   // + turns left
  const Ks = blur(blur(K, 24), 24);
  const sOf = k => { let bi = 0, bd = 1e9; for (let i = 0; i < N; i += 4) { const d = hypot(X[i] - CP[k][0], Z[i] - CP[k][1]); if (d < bd) { bd = d; bi = i; } } return bi * ds; };
  const S = { grove0: sOf(4) - 22, grove1: sOf(6) - 4, gorge0: sOf(6) + 12, gorge1: sOf(9) - 14, ford: (sOf(10) + sOf(11)) / 2 + 2, sand0: sOf(12) - 14, crest: sOf(14) - 9, sand1: sOf(15) + 14, down1: sOf(18) };
  const win = (s, a, b, f) => sstep(a - f, a + f, s) * (1 - sstep(b - f, b + f, s));
  const zone = s => { const gr = win(s, S.grove0, S.grove1, 7), go = win(s, S.gorge0, S.gorge1, 6), sa = win(s, S.sand0, S.sand1, 9); return { grove: gr, gorge: go, sand: sa, moor: clamp(1 - gr - go - sa) }; };
  const lerpA = (a, s) => { const f = s / ds, i = floor(f), t = f - i; return a[wr(i)] * (1 - t) + a[wr(i + 1)] * t; };

  // standing water: s, offset, half length, half width, depth
  const puddles = [[34, .15, 4.6, 1.5, .16], [57, -.35, 2.6, .8, .10], [72, .3, 3.4, 1.0, .12], [96, 0, 2.2, .75, .09], [121, -.2, 3.8, 1.15, .13], [149, .35, 2.4, .8, .10], [S.grove0 + 40, .2, 2.6, .8, .10], [S.gorge0 + 24, -.1, 3.6, 1.1, .11], [S.gorge0 + 58, .2, 3.0, 1.0, .10], [S.gorge1 - 12, 0, 3.8, 1.2, .12], [S.down1 - 34, .1, 2.4, .8, .09], [S.down1 + 8, -.2, 3.0, 1.0, .11]]
    .map(([s, lat, len, wid, dep], id) => ({ id, s, lat, len, wid, dep, level: lerpA(Y, s) - .055 }));
  const fordI = wr(round(S.ford / ds)), ford = { x: X[fordI], z: Z[fordI], tx: TX[fordI], tz: TZ[fordI], level: Y[fordI] - .02, half: 4.6 };
  // distance across the stream, and position along it (+ is the left of the trail)
  const stream = (x, z) => { const dx = x - ford.x, dz = z - ford.z, u = dx * ford.tz - dz * ford.tx, a = dx * ford.tx + dz * ford.tz; return [a + 7 * sin(u * .045) * sstep(9, 34, abs(u)), u]; };

  const wob = (s, k) => noise1(s * .11, k) * .6 + noise1(s * .31, k + 1) * .4;
  const rutA = s => .20 * wob(s, 40), rutB = s => rutA(s) + .52 + .10 * wob(s, 44), rutC = s => rutA(s) - .60 + .12 * wob(s, 48);

  // land away from the trail
  function base(x, z, s, lat) {
    const d = abs(lat), ty = lerpA(Y, s), zn = zone(s), w = sstep(5, 38, d);
    let h = ty + noise2(x * .16, z * .16, 3) * .30 * sstep(2, 7, d) + noise2(x * .45, z * .45, 4) * .13 * sstep(2.4, 5, d);
    const wild = 5.5 + 9 * fbm2(x * .011, z * .011, 4, 20) + sstep(60, 190, d) * (8 + 14 * noise2(x * .009, z * .009, 9));
    h = lerp(h, wild + noise2(x * .16, z * .16, 3) * .5, w);
    h += zn.gorge * sstep(5.4, 13, d) * (7.5 + 2.5 * noise2(x * .06, z * .06, 14)) * (1 - w);
    h += (zn.moor * .5 * sstep(2.6, 5.5, d) * (.5 + .5 * noise1(s * .07, 5)) + zn.sand * sstep(3, 7, d) * .5 * noise1(s * .09, 6)) * (1 - w);
    const [a, u] = stream(x, z), sd = abs(a);
    if (abs(u) < 90 && sd < 24) { const k = 1 - sstep(48, 75, abs(u)), bank = max(h, ford.level + .35 + .1 * noise2(x * .5, z * .5, 7)), bed = ford.level - .34 + .12 * noise2(x * .7, z * .7, 8), hs = lerp(bed, bank, sstep(ford.half - 1.1, ford.half + 4.5 + noise1(u * .2, 3), sd)); h = lerp(h, hs, k * (1 - sstep(14, 24, sd))); }
    return h;
  }
  // the trail surface itself, and what it is made of: wet, rock, sand, moss
  const out = [0, 0, 0, 0];
  function surface(s, lat, x, z) {
    const d = abs(lat), zn = zone(s), k = lerpA(Ks, s), b = base(x, z, s, lat), inT = 1 - sstep(1.5, 2.9, d + .35 * noise1(s * .6, sign(lat) + 60));
    const soft = zn.moor + zn.grove * .55 + zn.sand * .55 + zn.gorge * .12;
    let h = b - .05 * inT;
    const g = (c, w) => { const q = (lat - c) / w; return exp(-q * q); };
    const dA = .10 + .035 * noise1(s * .4, 70), dB = .07 + .05 * noise1(s * .23, 71), dC = .05 + .05 * noise1(s * .19, 72), a = rutA(s), rb = rutB(s), rc = rutC(s);
    const cut = dA * g(a, .125) + max(dB, 0) * g(rb, .12) + max(dC, 0) * g(rc, .13), lip = .042 * (g(a - .25, .09) + g(a + .25, .09)) + .025 * (g(rb + .24, .09) + g(rc - .24, .09));
    h += (lip - cut) * soft * inT;
    h += sstep(.7, 1.9, -lat * sign(k)) * sstep(.016, .06, abs(k)) * .42 * (1 - sstep(2, 3.4, d));                         // banked berm outside the bends
    h += inT * (.030 * noise1(s * .92, 80) + .016 * noise2(s * 2.6, lat * 2.2, 81) + .007 * noise2(s * 7, lat * 6.5, 82) * (1 - zn.sand * .5));
    h += zn.sand * inT * .060 * sin(s * TAU / 3.3) * sstep(S.sand0 + 14, S.sand0 + 24, s) * (1 - sstep(S.crest - 26, S.crest - 16, s));       // whoops on the climb
    const cr = s - S.crest; h += (.62 * sstep(-6.2, -.2, cr) * (1 - sstep(.1, 4.6, cr))) * (1 - sstep(2.4, 4, d));                              // the jump
    if (zn.gorge > .01) { const q = s * .55 + noise1(lat * 1.3, 90) * .35 + lat * .12, i = floor(q), f = q - i, st = i => ih(i, 91) * .15; h += zn.gorge * lerp(st(i), st(i + 1), sstep(.80, .97, f)) * inT * .85; }   // worn rock ledges
    let wet = .30 + .28 * noise2(s * .33, lat * .7, 61) + soft * .34 * (g(a, .19) + .7 * g(rb, .17) + .6 * g(rc, .17)), rock = zn.gorge * (.75 + .5 * noise2(s * .8, lat, 62)) * (1 - sstep(3, 5.5, d) * .3), sand = zn.sand * (1 - sstep(6, 9, d) * .4), moss = 1 - inT;
    for (const p of puddles) {
      let u = s - p.s; if (u > L / 2) u -= L; else if (u < -L / 2) u += L; if (abs(u) > p.len * 1.9) continue;
      const e = hypot(u / p.len, (lat - p.lat) / p.wid) + .16 * noise2(s * .9, lat * 1.7, 63 + p.id) + .06 * noise2(s * 3.1, lat * 4, 64);
      if (e < 1.75) { const bowl = p.level - p.dep * (1 - e * e) + (e > 1 ? (e - 1) * .03 : 0) + .012 * noise2(s * 5, lat * 5, 66); h = lerp(h, bowl, 1 - sstep(.92, 1.7, e)); wet = max(wet, 1.05 - sstep(.95, 1.8, e)); rock *= sstep(.9, 1.4, e) * .7 + .3; }
    }
    const [aS, uS] = stream(x, z), sd = abs(aS);
    if (sd < 14 && abs(uS) < 40) { const bed = ford.level - .20 + .07 * noise2(x * .8, z * .8, 67) + .03 * noise2(x * 3, z * 3, 68), q = sstep(ford.half - 1.0, ford.half + 4.2, sd); h = lerp(bed, max(h, ford.level + .02 + .06 * (sd - ford.half)), q); wet = max(wet, 1 - sstep(ford.half, ford.half + 5, sd)); rock = max(rock, .55 * (1 - q)); moss *= sstep(ford.half + 1, ford.half + 4, sd); }
    out[0] = clamp(wet); out[1] = clamp(rock); out[2] = clamp(sand); out[3] = clamp(moss * (1 - zn.gorge * .75) * (1 - zn.sand * .62));
    return h;
  }

  // the strip: rows every 12.5 cm along the trail, columns 7.5 cm apart where wheels run
  const COL = []; for (let v = 0; v < 1.36; v += .075) COL.push(v); for (let v = 1.5; v < 2.5; v += .16) COL.push(v); COL.push(2.72, 3.05, 3.45, 3.95, 4.6, 5.3, 6.1, 7);
  const LAT = [...COL.slice(1).reverse().map(v => -v), ...COL], C = LAT.length, H = new Float32Array(N * C), MAT = new Uint8Array(N * C * 4);
  for (let i = 0, k = 0; i < N; i++) for (let j = 0; j < C; j++, k++) { const la = LAT[j]; H[k] = surface(i * ds, la, X[i] + TZ[i] * la, Z[i] - TX[i] * la); for (let q = 0; q < 4; q++) MAT[k * 4 + q] = out[q] * 255; }
  const colOf = la => { let a = 0, b = C - 1; while (b - a > 1) { const m = a + b >> 1; LAT[m] <= la ? a = m : b = m; } return a; };

  // world position -> distance along the trail and offset from its centre
  const loc = { s: 0, lat: 0, i: 0, f: 0 };
  function locate(x, z, hint) {
    let i = hint, best = 1e9;
    if (hint == null) { for (let k = 0; k < N; k += 8) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < best) { best = d; i = k; } } }
    for (let n = 0; n < 60; n++) { const a = (x - X[i]) * TX[i] + (z - Z[i]) * TZ[i], j = wr(i + 1), b = (x - X[j]) * TX[j] + (z - Z[j]) * TZ[j]; if (a < 0) i = wr(i + min(-1, floor(a / ds))); else if (b >= 0) i = wr(i + max(1, floor(b / ds))); else { loc.f = a / (a - b); break; } }
    const j = wr(i + 1), f = loc.f, tx = lerp(TX[i], TX[j], f), tz = lerp(TZ[i], TZ[j], f), px = lerp(X[i], X[j], f), pz = lerp(Z[i], Z[j], f);
    loc.i = i; loc.s = (i + f) * ds; loc.lat = (x - px) * tz - (z - pz) * tx; return loc;
  }
  // the same far from the trail, by plain search: walking along the trail can end on the wrong branch there
  function locateFar(x, z) {
    let i = 0, best = 1e9; for (let k = 0; k < N; k += 4) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < best) { best = d; i = k; } } best = sqrt(best); if (best < 10) return locate(x, z);
    loc.i = i; loc.f = 0; loc.s = i * ds; loc.lat = best * (sign((x - X[i]) * TZ[i] - (z - Z[i]) * TX[i]) || 1); return loc;
  }
  let outer = null; const setOuter = f => outer = f;
  function strip(i, f, la) { const c = colOf(la), g = (la - LAT[c]) / (LAT[c + 1] - LAT[c]), a = i * C + c, b = wr(i + 1) * C + c; return f + g < 1 ? H[a] + (H[a + 1] - H[a]) * g + (H[b] - H[a]) * f : H[b + 1] + (H[b] - H[b + 1]) * (1 - g) + (H[a + 1] - H[b + 1]) * (1 - f); }   // same triangles as the mesh
  function ground(x, z, hint) { const l = locate(x, z, hint); return abs(l.lat) < 7 ? strip(l.i, l.f, l.lat) : outer ? outer(x, z) : base(x, z, l.s, l.lat); }

  // stones and roots standing out of the surface; `top` answers how high they are at a point
  const items = [], cell = 2, grid = new Map(), key = (i, j) => i * 4096 + j;
  const addItem = it => { items.push(it); const r = it.r; for (let i = floor((it.x - r) / cell); i <= floor((it.x + r) / cell); i++) for (let j = floor((it.z - r) / cell); j <= floor((it.z + r) / cell); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(it); } };
  function top(x, z, hint) { let h = ground(x, z, hint); const c = grid.get(key(floor(x / cell), floor(z / cell))); if (c) for (const it of c) { const t = it.top(x, z); if (t > h) h = t; } return h; }
  const water = (x, z, s, lat) => { for (const p of puddles) { let u = s - p.s; if (u > L / 2) u -= L; else if (u < -L / 2) u += L; if (abs(u) < p.len * 1.4 && abs(lat - p.lat) < p.wid * 1.5) return p.level; } const [a, u] = stream(x, z); return abs(a) < ford.half + 2.2 && abs(u) < 60 ? ford.level : -1e3; };
  const pos = (s, lat, o = V3()) => { s = (s % L + L) % L; const tx = lerpA(TX, s), tz = lerpA(TZ, s); return o.set(lerpA(X, s) + tz * lat, 0, lerpA(Z, s) - tx * lat); };
  return { N, ds, L, X, Z, Y, TX, TZ, K: Ks, S, C, LAT, H, MAT, RCH, wr, zone, base, puddles, ford, stream, locate, strip, locateFar, ground, top, water, pos, addItem, items, setOuter, lerpA, rutA, win };
})();
