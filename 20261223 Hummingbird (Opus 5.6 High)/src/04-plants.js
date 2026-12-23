// Surface table (reflectance in red, green, blue, ultraviolet) and the plants of a Rocky Mountain meadow in July. Units are metres.
const MAT = {}, MA = new Float32Array(56 * 4), MB = new Float32Array(56 * 4), MC = new Float32Array(56 * 4); let matN = 0;
// name, colour at the start, colour at the end, [pattern, gloss, roughness, light let through]
const mat = (name, a, b, c) => { MAT[name] = matN; MA.set(a, matN * 4); MB.set(b || a, matN * 4); MC.set(c, matN * 4); matN++; };
mat('grass', [.055, .115, .018, .008], [.16, .22, .05, .014], [1, .35, .5, .75]);
mat('leaf', [.045, .10, .02, .008], [.075, .15, .03, .010], [1, .5, .42, .6]);
mat('stem', [.07, .12, .035, .012], [.11, .13, .04, .014], [0, .3, .5, .15]);
mat('gilia', [.66, .030, .018, .012], [.86, .42, .30, .05], [3, .3, .42, .55]);
mat('giliaTube', [.60, .028, .020, .012], [.70, .034, .020, .012], [10, .35, .4, .35]);
mat('filament', [.80, .46, .38, .14], null, [0, .2, .5, .6]);
mat('anther', [.80, .66, .36, .10], null, [0, .1, .7, .2]);
mat('ray', [.78, .47, .012, .012], [.86, .58, .020, .62], [2, .2, .5, .55]);
mat('disc', [.30, .17, .018, .010], [.62, .36, .03, .015], [8, .1, .7, .1]);
mat('larkspur', [.10, .045, .40, .26], [.19, .08, .62, .46], [10, .25, .45, .5]);
mat('white', [.74, .76, .66, .10], [.86, .86, .80, .16], [10, .1, .6, .4]);
mat('paint', [.62, .060, .035, .014], [.82, .13, .05, .018], [10, .15, .55, .5]);
mat('daisy', [.50, .38, .70, .30], [.60, .47, .80, .50], [10, .15, .5, .5]);
mat('flax', [.26, .36, .80, .40], [.34, .46, .90, .55], [10, .2, .45, .6]);
mat('eye', [.78, .55, .04, .02], [.86, .62, .06, .03], [8, .1, .7, .1]);
mat('needle', [.022, .060, .026, .012], [.050, .115, .050, .030], [0, .55, .38, .12]);
mat('twig', [.12, .075, .045, .022], [.20, .14, .09, .04], [11, .1, .8, 0]);
mat('bark', [.10, .070, .048, .025], [.24, .19, .15, .08], [11, .05, .85, 0]);
mat('aspen', [.66, .65, .53, .22], [.030, .026, .022, .014], [4, .15, .6, 0]);
mat('aspenLeaf', [.060, .112, .024, .010], [.095, .15, .034, .014], [1, .6, .35, .62]);
mat('lichen', [.34, .40, .30, .12], [.60, .66, .52, .28], [7, .05, .8, .1]);
mat('silk', [.70, .68, .62, .62], null, [0, .5, .3, .4]);
mat('down', [.44, .35, .24, .22], [.66, .57, .44, .38], [7, .05, .85, .2]);
mat('chick', [.035, .032, .034, .02], [.17, .12, .08, .05], [7, .15, .6, 0]);
mat('chickSkin', [.09, .055, .05, .03], [.16, .10, .08, .04], [0, .25, .5, .05]);
mat('gape', [.80, .30, .05, .05], [.90, .48, .08, .28], [0, .5, .3, .4]);
mat('chickBill', [.72, .46, .10, .12], [.20, .14, .08, .05], [0, .5, .3, .1]);
mat('bill', [.018, .016, .017, .014], [.030, .027, .027, .022], [0, 1.0, .27, 0]);
mat('tongue', [.70, .62, .56, .3], null, [0, .9, .2, .8]);
mat('rufous', [.50, .16, .035, .020], [.62, .25, .06, .030], [5, .30, .45, 0]);
mat('bronze', [.16, .20, .035, .05], [.42, .16, .04, .03], [5, .7, .32, 0]);
mat('gorget', [1.0, .20, .015, .34], null, [6, 1.2, .25, 0]);
mat('breast', [.74, .70, .62, .32], [.62, .36, .18, .08], [5, .15, .6, 0]);
mat('wing', [.13, .105, .10, .06], [.05, .042, .04, .025], [9, .4, .35, .4]);
mat('tail', [.50, .17, .04, .02], [.03, .026, .026, .015], [0, .35, .4, .1]);
mat('eyeball', [.006, .006, .007, .006], null, [0, 1.6, .12, 0]);
mat('beeY', [.80, .56, .07, .05], [.86, .66, .16, .08], [0, .1, .7, .4]);
mat('beeK', [.018, .016, .016, .012], null, [0, .4, .45, 0]);
mat('beeR', [.60, .22, .05, .03], null, [0, .1, .7, .4]);
mat('faceDown', [.060, .062, .034, .022], [.13, .12, .055, .035], [0, .3, .5, .1]);
mat('plumeR', [.42, .13, .03, .018], [.60, .24, .06, .03], [1, .2, .5, .05]);
mat('plumeB', [.13, .15, .03, .04], [.40, .17, .04, .03], [0, .5, .35, .05]);
mat('plumeW', [.70, .64, .54, .28], [.84, .80, .74, .42], [0, .1, .6, .15]);
mat('dry', [.34, .27, .13, .05], [.42, .34, .18, .07], [0, .1, .7, .5]);
mat('water', [1, 1, 1, 1], null, [0, 1, .05, 0]);
const bent = p => (u) => p + (1 - p) * u, sinw = (w, a = .8) => u => w * pow(max(0, sin(PI * (.06 + .94 * u))), a);
// frame whose +z looks along d
const facing = (p, d, roll = 0, s = 1) => { d = nrm(d); const [r, u] = basis(d), c = cos(roll), q = sin(roll); return M4.basis(mul(add(mul(r, c), u, q), s), mul(add(mul(u, c), r, -q), s), mul(d, s), p); };

function grassTuft(rng, n, segs, h0, h1, spread, w, seedHeads = 0) {
  const m = new Mesh();
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.283, r = sqrt(rng()) * spread, L = rng.r(h0, h1), ln = rng.r(.05, .55), b = rng.r(0, 6.283), d = nrm([cos(b) * ln, 1, sin(b) * ln]), s = nrm(cross(d, [sin(b * 3.1), 0, cos(b * 3.1)])), W = w * rng.r(.7, 1.25);
    m.leaf([cos(a) * r, -.01, sin(a) * r], d, s, L, u => W * (1 - pow(u, 2.2)) * (.65 + .35 * min(1, u * 5)) + 1e-5, { nu: segs, nv: segs > 5 ? 2 : 1, droop: rng.r(.05, .45), fold: .45, twist: rng.r(-1, 1), m: MAT.grass, ao: u => .22 + .78 * smooth(0, .75, u), fx: u => u * L / .5 });
    if (rng() < seedHeads) { const top = [cos(a) * r + d[0] * L * 1.15, L * 1.15, sin(a) * r + d[2] * L * 1.15], P = [0, .5, 1].map(q => [lerp(cos(a) * r, top[0], q), top[1] * q, lerp(sin(a) * r, top[2], q)]); m.tube(P, .0006, 3, { m: MAT.dry, fx: u => u * L / .45 }); for (let k = 0; k < (segs > 5 ? 26 : 9); k++) { const q = k / (segs > 5 ? 26 : 9), y = add(top, [0, -.075 * q, 0]), e = k * 2.4; m.leaf(y, [cos(e) * .35, 1, sin(e) * .35], [-sin(e), 0, cos(e)], .009 + .006 * q, u => .0011 * sin(PI * min(1, .1 + u * .9)) * (segs > 5 ? 1 : 2.4) + 1e-5, { nu: 2, nv: 1, m: MAT.dry, fx: () => L / .45 }); } }
  }
  return m;
}
// scarlet gilia: narrow red trumpet, five pointed lobes, stamens just outside the mouth. Opens towards +z, base at the origin.
const GT = .030;
function giliaFlower(lod) {
  const m = new Mesh(), [ts, tn, ln, lw] = [[22, 26, 18, 10], [9, 9, 6, 4], [5, 4, 3, 2], [3, 2, 1, 2]][lod], R = u => .0009 + .0016 * smooth(0, .7, u) + .0011 * smooth(.75, 1, u);
  m.sheet(tn, ts, (u, v) => { const a = v * 2 * PI, r = R(u); return [cos(a) * r, sin(a) * r + .0025 * u * u * 0, u * GT]; }, { m: MAT.giliaTube, fx: () => 0 });
  if (lod < 2) m.sheet(tn, ts, (u, v) => { const a = v * 2 * PI, r = R(1 - u * .6) * .9; return [cos(a) * r, sin(a) * r, (1 - u * .6) * GT]; }, { m: MAT.giliaTube, ao: u => max(.05, .8 - u * 1.4) });
  for (let k = 0; k < 5; k++) {
    const a0 = k / 5 * 2 * PI + .3, c = cos(a0), s = sin(a0), L = .0112, W = .0026, off = (hash(k, lod * 0 + 3) - .5) * .5;
    m.sheet(ln, lw, (u, v) => { const q = v * 2 - 1, wd = W * (u < .34 ? lerp(.66, 1, smooth(0, .34, u)) : pow(max(0, 1 - pow((u - .34) / .66, 1.5)), 1.05)) + 2e-5, x = R(1) * .96 + L * (u - .16 * u * u), z = GT + .0022 * sin(u * 2.2) - .0062 * u * u * (1 + off) - .0016 * q * q * wd / W * (1 - u * .3) + .0004 * sin(u * 9 + k) * abs(q); const t = q * wd; return [c * x - s * t, s * x + c * t, z]; }, { m: MAT.gilia, uv: (u, v) => [u, v] });
  }
  if (lod < 2) for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + .9, r = .0014, l = .0018 + .0026 * hash(k, 9), P = [[cos(a) * r, sin(a) * r, GT * .7], [cos(a) * r * 1.1, sin(a) * r * 1.1, GT + l * .5], [cos(a) * r * 1.5, sin(a) * r * 1.5 - .0004, GT + l]]; m.tube([P[0], mix3(P[0], P[1], .5), P[1], add(mix3(P[1], P[2], .5), [0, .0001, 0]), P[2]], .00009, lod ? 3 : 8, { m: MAT.filament }); m.ball(P[2], [.00020, .00017, .00036], lod ? 5 : 12, lod ? 3 : 9, { m: MAT.anther }); }
  m.sheet(lod ? 2 : 6, lod ? 5 : 20, (u, v) => { const a = v * 2 * PI, r = .0016 + .0002 * sin(u * 3); return [cos(a) * r, sin(a) * r, u * .006 * (.7 + .3 * abs(cos(a * 2.5)))]; }, { m: MAT.stem });
  return m;
}
function giliaPlant(seed, lod) {
  const rng = Rng(seed), m = new Mesh(), h = rng.r(.5, .72), lx = rng.r(-.06, .06), lz = rng.r(-.06, .06), at = q => [lx * q * q, h * q, lz * q * q], flowers = [];
  m.tube(Array.from({ length: lod > 1 ? 5 : 13 }, (_, i) => at(i / (lod > 1 ? 4 : 12))), u => .0022 * (1 - .65 * u), lod > 1 ? 3 : 7, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * smooth(0, .5, u) });
  const far = lod > 3, F = giliaFlower(min(lod, 3)), side = rng.r(0, 6.283);
  for (let i = 0; i < 22; i++) { // finely divided leaves
    const q = pow(rng(), 1.6) * .72, a = i * 2.4, p = at(q), L = lerp(.075, .028, q), d = nrm([cos(a), .35, sin(a)]), s = [-sin(a), 0, cos(a)]; if (lod > 1 && i % 3 || far) continue;
    m.leaf(p, d, s, L, u => .0011 * (1 - .7 * u) * (lod > 1 ? 3 : 1), { nu: lod > 1 ? 2 : 5, nv: 1, droop: .5, m: MAT.leaf, fx: () => q, ao: () => .35 + .65 * q });
    if (lod < 2) for (let k = 1; k < 5; k++) for (const e of [-1, 1]) { const b = add(p, d, L * k / 5); b[1] -= .5 * L * k * k / 25; m.leaf(b, add(d, s, e * 1.1), d, L * .32, u => .0008 * (1 - .7 * u), { nu: 2, nv: 1, droop: .4, m: MAT.leaf, fx: () => q, ao: () => .35 + .65 * q }); }
  }
  const nf = lod > 2 ? 12 : 19; if (far) { for (let i = 0; i < 9; i++) { const p = at(.5 + i * .055), a = side + i * 2.4; m.leaf(p, [cos(a), -.15, sin(a)], [-sin(a) * .5, 1, cos(a) * .5], .034, u => .001 + .0085 * u, { nu: 1, nv: 1, m: MAT.gilia, fx: () => .8 }); } return { m, flowers, h }; }
  for (let i = 0; i < nf; i++) {
    const q = lerp(.48, .99, (i + .5) / nf), a = side + (rng() - .5) * 3.6 + (i % 3 - 1) * .9, p = at(q), el = rng.r(-.38, .10), d = nrm([cos(a) * cos(el), sin(el), sin(a) * cos(el)]), ped = rng.r(.010, .024), b = add(p, add(d, [0, .25, 0]), ped), roll = rng() * 6, sc = rng.r(.92, 1.12);
    m.tube([p, add(mix3(p, b, .5), [0, .002, 0]), b], .0006, lod > 1 ? 3 : 5, { m: MAT.stem, fx: () => q });
    if (rng() < .13 && i > nf * .6) { m.append(giliaBud(lod), facing(b, d, roll, sc), { fx: q }); continue; }
    m.append(F, facing(b, d, roll, sc), { fx: q }); flowers.push({ p: b, d, s: sc, mouth: add(b, d, GT * sc) });
  }
  return { m, flowers, h };
}
const giliaBud = lod => { const m = new Mesh(); m.sheet(lod ? 3 : 8, lod ? 5 : 10, (u, v) => { const a = v * 6.2832, r = .0011 + .0011 * sin(PI * min(1, .15 + u * .85)) + (u > .97 ? -.001 : 0); return [cos(a) * r, sin(a) * r, u * .021]; }, { m: MAT.giliaTube }); return m; };
// a head of ray flowers around a disc, looking along +z
function daisyHead(rng, o, lod) {
  const m = new Mesh(), rows = lod ? 1 : 2; let k = 0;
  for (let r = 0; r < rows; r++) for (let i = 0; i < o.n; i++) {
    if (lod > 1 && i % 2) continue; const a = (i + r * .5) / o.n * 6.2832 + rng.r(-.06, .06), L = o.L * rng.r(.86, 1.08) * (r ? .92 : 1), W = o.W * rng.r(.85, 1.1) * (lod > 1 ? 1.9 : 1), dr = rng.r(-.05, .30) + r * .1, z0 = -.0008 - r * .0007 + (i % 2) * .0004, c = cos(a), s = sin(a), tw = rng.r(-.25, .25);
    m.sheet([12, 5, 2][lod], [6, 3, 1][lod], (u, v) => { const q = v * 2 - 1, w = W * pow(max(0, sin(PI * min(1, .10 + u * .86))), .55) * (1 - .06 * pow(abs(q), 2) * smooth(.8, 1, u)) + 1e-5, x = o.r * .82 + L * u, t = q * w, z = z0 + L * (.10 * u - dr * u * u) - .10 * W * cos(q * PI * 2) * (1 - u * .4) + tw * t * u; return [c * x - s * t, s * x + c * t, z]; }, { m: o.m, ao: u => .62 + .38 * smooth(0, .25, u) });
  }
  m.sheet(lod > 1 ? 3 : 10, lod > 1 ? 7 : 28, (u, v) => { const a = v * 6.2832, r = o.r * sin(u * 1.55); return [cos(a) * r, -sin(a) * r, o.r * .42 * (cos(u * 1.55)) - .0004]; }, { m: o.dm, uv: u => [1 - u, .5] });
  if (lod < 2) { const N = lod ? 60 : 190; for (let i = 0; i < N; i++) { const q = sqrt((i + .5) / N), a = i * 2.39996, r = o.r * .97 * q, z = o.r * .42 * sqrt(max(0, 1 - q * q)), h = o.r * (.10 + .10 * q), b = o.r * (lod ? .085 : .052); m.sheet(1, lod ? 3 : 5, (u, v) => { const e = v * 6.2832, w = b * (1 - u * .72); return [cos(a) * r + cos(e) * w, sin(a) * r - sin(e) * w, z + h * u]; }, { m: o.dm, uv: u => [.25 + u * .75 * (.4 + .6 * q), i / N], ao: u => .45 + .55 * u }); } }
  if (lod < 2) for (let i = 0; i < 16; i++) { const a = i * 2.4, c = cos(a), s = sin(a), L = o.r * (1.15 + .3 * rng()); m.sheet(3, 1, (u, v) => { const t = (v * 2 - 1) * o.r * .22 * (1 - u) + 0, x = o.r * .5 + L * u * .75; return [c * x - s * t, s * x + c * t, -.0035 - o.r * .30 * (1 - u) - .002 * u]; }, { m: MAT.leaf }); }
  return m;
}
const SUN = { n: 15, L: .031, W: .0056, r: .0135, m: 0, dm: 0 }, FLEA = { n: 44, L: .0125, W: .00075, r: .0062, m: 0, dm: 0 };
function sunflowerPlant(seed, lod) {
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 3; i++) { const a = i * 2.4, q = i / 3, R = 0.1 * sqrt(q), y = lerp(0.55, 0.78, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.062 * .5 * cos(a + e), y, sin(a) * R - 0.062 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.062, () => 0.027, { nu: 1, nv: 1, m: MAT.ray, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh(), heads = [], N = 2 + (seed % 2);
  for (let k = 0; k < N; k++) {
    const h = rng.r(.52, .80), a = rng() * 6.283, lean = rng.r(.03, .13), at = q => [cos(a) * lean * q * q + k * .02, h * q, sin(a) * lean * q * q + k * .015], d = nrm([rng.r(-.35, .35) + .12, rng.r(.15, .6), rng.r(.55, 1)]), top = at(1);
    m.tube([0, .25, .5, .75, .92, 1].map(q => add(at(q), d, q > .93 ? .004 : 0)), u => .0028 - .0009 * u, lod > 1 ? 3 : 8, { m: MAT.stem, fx: u => u * .8, ao: u => .4 + .6 * u });
    for (let i = 0; i < 6; i++) { const q = .04 + i * .15, e = i * 2.6 + k, L = lerp(.24, .07, q), dd = nrm([cos(e), 1.1 - q * .6, sin(e)]); m.leaf(at(q), dd, [-sin(e), 0, cos(e)], L, sinw(L * .13), { nu: lod > 1 ? 3 : 9, nv: lod > 1 ? 1 : 4, droop: .55, fold: .35, m: MAT.leaf, fx: u => q * .8 + u * .2, ao: () => .4 + .6 * q }); }
    const H = daisyHead(rng, { ...SUN, m: MAT.ray, dm: MAT.disc }, lod); m.append(H, facing(top, d, rng() * 6), { fx: .8 }); heads.push({ p: top, d });
  }
  return { m, heads };
}
function fleabanePlant(seed, lod) {
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 5; i++) { const a = i * 2.4, q = i / 5, R = 0.09 * sqrt(q), y = lerp(0.26, 0.42, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.028 * .5 * cos(a + e), y, sin(a) * R - 0.028 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.028, () => 0.012, { nu: 1, nv: 1, m: MAT.daisy, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh();
  for (let k = 0; k < 5; k++) {
    const h = rng.r(.24, .42), a = rng() * 6.283, l = rng.r(.03, .10), top = [cos(a) * l, h, sin(a) * l], d = nrm([rng.r(-.5, .5), 1, rng.r(-.2, .7)]);
    m.tube([[0, 0, 0], [top[0] * .3, h * .5, top[2] * .3], top], .0009, 3, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * u }); m.append(daisyHead(rng, { ...FLEA, n: lod ? 30 : 46, W: lod ? .0012 : .00075, m: MAT.daisy, dm: MAT.eye }, max(lod, k > 2 ? 1 : 0)), facing(top, d), { fx: 1 });
    for (let i = 0; i < 5; i++) { const e = i * 2.4 + k, q = i * .17; m.leaf([top[0] * q * q, h * q, top[2] * q * q], [cos(e), .9, sin(e)], [-sin(e), 0, cos(e)], .05 * (1 - q * .5), sinw(.0045), { nu: 3, nv: 1, droop: .5, m: MAT.leaf, fx: () => q, ao: () => .4 + .5 * q }); }
  }
  return { m };
}
function larkspurPlant(seed, lod) {
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i / 7, R = 0.02 * sqrt(q), y = lerp(0.18, 0.5, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.026 * .5 * cos(a + e), y, sin(a) * R - 0.026 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.026, () => 0.01, { nu: 1, nv: 1, m: MAT.larkspur, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh(), h = rng.r(.34, .55), F = new Mesh();
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832 + PI / 2; F.leaf([cos(a) * .0015, sin(a) * .0015, 0], [cos(a), sin(a), k ? .45 : .7], [-sin(a), cos(a), 0], .0125, u => .0046 * pow(sin(PI * min(1, .12 + .85 * u)), .7) + 1e-5, { nu: lod > 1 ? 2 : 6, nv: lod > 1 ? 1 : 3, cup: -.25, m: MAT.larkspur }); }
  F.tube([[0, .001, 0], [0, .003, -.007], [0, .0065, -.014]], u => .0019 * (1 - u * .8), lod > 1 ? 3 : 6, { m: MAT.larkspur }); if (lod < 2) for (let k = 0; k < 4; k++) F.leaf([0, 0, .001], [(k - 1.5) * .45, k % 2 ? .4 : -.3, 1], [0, 1, 0], .006, () => .0016, { nu: 2, nv: 1, m: k < 2 ? MAT.white : MAT.larkspur });
  m.tube([0, .3, .6, 1].map(q => [.03 * q * q, h * q, 0]), u => .0019 - .001 * u, lod > 1 ? 3 : 5, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * u });
  const N = 13; for (let i = 0; i < N; i++) { const q = lerp(.42, 1, i / (N - 1)), a = i * 2.4, sc = lerp(1.15, .45, pow(i / N, 2)), p = [.03 * q * q, h * q, 0], d = nrm([cos(a), .12, sin(a)]), b = add(p, add(d, [0, .35, 0]), .017 * sc); m.tube([p, b], .0005, 3, { m: MAT.stem, fx: () => q }); m.append(F, facing(b, d, 0, sc), { fx: q }); }
  for (let i = 0; i < 12; i++) { const a = i * 2.4, q = i * .03; for (const e of [-.5, 0, .5]) m.leaf([0, h * q, 0], [cos(a + e), .9, sin(a + e)], [-sin(a + e), 0, cos(a + e)], .055, sinw(.003), { nu: 3, nv: 1, droop: .5, m: MAT.leaf, fx: () => q, ao: () => .5 }); }
  return { m };
}
function paintPlant(seed, lod) {
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 6; i++) { const a = i * 2.4, q = i / 6, R = 0.06 * sqrt(q), y = lerp(0.2, 0.4, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.028 * .5 * cos(a + e), y, sin(a) * R - 0.028 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.028, () => 0.01, { nu: 1, nv: 1, m: MAT.paint, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh();
  for (let k = 0; k < 4; k++) {
    const h = rng.r(.24, .42), a = rng() * 6.283, l = rng.r(.02, .07), at = q => [cos(a) * l * q, h * q, sin(a) * l * q];
    m.tube([at(0), at(.5), at(1)], .0013, 3, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * u });
    for (let i = 0; i < 30; i++) { const q = i / 30, e = i * 2.4, red = q > .42, y = red ? lerp(.72, 1, (q - .42) / .58) : q * 1.6, L = red ? lerp(.024, .013, (q - .42) / .58) : .042, up = red ? lerp(.8, 2.6, q) : .8; if (lod > 1 && i % 2) continue; m.leaf(at(y), [cos(e), up, sin(e)], [-sin(e), 0, cos(e)], L, u => (red ? .0036 : .0032) * (lod > 1 ? 1.5 : 1) * pow(max(0, sin(PI * min(1, .15 + .8 * u))), .6) + 1e-5, { nu: lod > 1 ? 2 : 5, nv: lod > 1 ? 1 : 2, cup: red ? -.2 : 0, fold: .4, droop: red ? 0 : .4, m: red ? MAT.paint : MAT.leaf, fx: () => y, ao: () => .4 + .6 * y }); }
  }
  return { m };
}
function whitePlant(seed, lod) { // yarrow
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 3; i++) { const a = i * 2.4, q = i / 3, R = 0.07 * sqrt(q), y = lerp(0.3, 0.48, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.055 * .5 * cos(a + e), y, sin(a) * R - 0.055 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.055, () => 0.025, { nu: 1, nv: 1, m: MAT.white, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh();
  for (let k = 0; k < 3; k++) { const h = rng.r(.28, .48), a = rng() * 6.283, l = rng.r(.02, .08), top = [cos(a) * l, h, sin(a) * l]; m.tube([[0, 0, 0], [top[0] * .4, h * .5, top[2] * .4], top], .0013, 3, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * u });
    const N = lod > 1 ? 14 : 46; for (let i = 0; i < N; i++) { const q = sqrt((i + .5) / N), e = i * 2.4, r = .034 * q, p = [top[0] + cos(e) * r, h + .016 - .012 * q * q + rng.r(-.002, .002), top[2] + sin(e) * r]; if (lod < 2) m.tube([add(top, [0, -.012, 0]), p], .0004, 3, { m: MAT.stem, fx: () => 1 }); const n = lod > 1 ? 4 : 5, s = lod > 1 ? .0085 : .0034; for (let j = 0; j < n; j++) { const b = j / n * 6.283 + i; m.leaf(p, [cos(b), .15, sin(b)], [-sin(b), 0, cos(b)], s, u => s * .52 * pow(max(0, sin(PI * min(1, .2 + .72 * u))), .5) + 1e-5, { nu: 2, nv: 1, m: MAT.white, fx: () => 1 }); } if (!lod) m.ball(p, .0012, 5, 4, { m: MAT.anther, fx: () => 1 }); }
    for (let i = 0; i < 7; i++) { const e = i * 2.4, q = i * .1; m.leaf([top[0] * q * .6, h * q, top[2] * q * .6], [cos(e), .9, sin(e)], [-sin(e), 0, cos(e)], .075, sinw(.006), { nu: 3, nv: 1, droop: .5, m: MAT.leaf, fx: () => q, ao: () => .45 }); } }
  return { m };
}
function flaxPlant(seed, lod) {
  if (lod > 2) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 5; i++) { const a = i * 2.4, q = i / 5, R = 0.12 * sqrt(q), y = lerp(0.28, 0.46, rng()); for (const e of [0, 1.57]) m.leaf([cos(a) * R - 0.024 * .5 * cos(a + e), y, sin(a) * R - 0.024 * .5 * sin(a + e)], [cos(a + e), .25, sin(a + e)], [-sin(a + e), .45, cos(a + e)], 0.024, () => 0.011, { nu: 1, nv: 1, m: MAT.flax, uv: () => [.8, .5], fx: () => 1 }); } return { m, heads: [] }; }
  const rng = Rng(seed), m = new Mesh();
  for (let k = 0; k < 6; k++) { const h = rng.r(.26, .46), a = rng() * 6.283, l = rng.r(.05, .15), at = q => [cos(a) * l * q * q, h * q, sin(a) * l * q * q], top = at(1), d = nrm([rng.r(-.4, .4), 1, rng.r(-.1, .9)]), M = facing(top, d, rng() * 6), F = new Mesh(); m.tube([0, .4, .7, 1].map(at), .0006, 3, { m: MAT.stem, fx: u => u, ao: u => .4 + .6 * u });
    for (let j = 0; j < 5; j++) { const b = j / 5 * 6.283; F.leaf([cos(b) * .0008, sin(b) * .0008, 0], [cos(b), sin(b), .42], [-sin(b), cos(b), 0], .0145, u => .0072 * pow(sin(PI * min(1, .05 + .80 * u)), .8) + 1e-5, { nu: lod > 1 ? 2 : 6, nv: lod > 1 ? 1 : 4, cup: -.22, m: MAT.flax }); } if (lod < 2) F.ball([0, 0, .003], .0014, 6, 4, { m: MAT.eye }); m.append(F, M, { fx: 1 });
    for (let i = 0; i < 12; i++) { const q = i / 13, e = i * 2.4; m.leaf(at(q), [cos(e) * .6, 1, sin(e) * .6], [-sin(e), 0, cos(e)], .016, sinw(.0011), { nu: 1, nv: 1, m: MAT.leaf, fx: () => q, ao: () => .4 + .6 * q }); } }
  return { m };
}
// broad low leaves that close the ground between the grasses
function herbPlant(seed, lod) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < 11; i++) { const a = rng() * 6.283, L = rng.r(.07, .16), e = rng.r(.5, 1.6); m.leaf([cos(a) * .012, 0, sin(a) * .012], [cos(a), e, sin(a)], [-sin(a), 0, cos(a)], L, sinw(L * rng.r(.11, .2)), { nu: lod ? 3 : 8, nv: lod ? 1 : 4, droop: rng.r(.4, .8), fold: .4, m: MAT.leaf, fx: u => u * .35, ao: u => .25 + .6 * u }); } return { m }; }

// spruce: a branch with side twigs, needles all round. Along +z, up +y.
function spruceBranch(seed, L, lod) {
  const rng = Rng(seed), m = new Mesh(), tw = [], sag = .16, at = q => [0, -sag * L * q * q + .10 * L * smooth(.6, 1, q), L * q];
  m.tube([0, .2, .4, .6, .8, 1].map(at), u => lerp(.010, .0016, u) * min(1.4, L), lod ? 4 : 9, { m: MAT.twig, fx: u => u * .3 }); tw.push([at, L, 1]);
  const n = round(L * (lod > 1 ? 13 : 22)); for (let i = 1; i < n; i++) for (const s of [-1, 1]) { const q = (i + rng.r(-.3, .3)) / n, p = at(q), l = L * .52 * sin(PI * min(1, .12 + q * .85)) * (1 - q * .45) * rng.r(.75, 1.1), a = rng.r(.75, 1.1), dy = rng.r(-.22, .05), T = r => add(p, [s * sin(a) * l * r, dy * l * r - .12 * l * r * r, cos(a) * l * r]); if (l < .02) continue; m.tube([T(0), T(.5), T(1)], u => .0017 * (1 - .5 * u), lod ? 3 : 5, { m: MAT.twig, fx: () => q * .3 }); tw.push([T, l, q]); if (!lod && l > .10) for (const e of [-1, 1]) for (let k = 1; k < 4; k++) { const b = T(k * .24), l2 = l * .32 * (1 - k * .16), D = nrm([s * sin(a + e * .8), dy - .05, cos(a + e * .8)]), T2 = r => add(b, D, l2 * r); m.tube([T2(0), T2(1)], .0009, 4, { m: MAT.twig, fx: () => q * .3 }); tw.push([T2, l2, q]); } }
  const den = [1500, 330, 60][lod], nl = [.0125, .015, .034][lod], nw = [.00055, .0011, .0052][lod];
  for (const [T, l, qf] of tw) { const N = round(l * den); for (let i = 0; i < N; i++) { const r = (i + rng()) / N, p = T(r), f = nrm(sub(T(min(1, r + .05)), T(max(0, r - .05)))), [x, y] = basis(f), a = i * 2.39996 + rng() * .5, o = add(mul(x, cos(a)), y, sin(a)); if (o[1] < -.55 && rng() < .6) continue; const d = nrm(add(add(o, f, .85), [0, .18, 0])); m.leaf(add(p, o, .0008), d, cross(d, o), nl * rng.r(.8, 1.15), u => nw * (1 - .75 * u * u), { nu: lod ? 1 : 2, nv: 1, cup: .12, m: MAT.needle, fx: () => qf * .3, ao: () => .45 + .55 * clamp(.5 + o[1] * .6) }); } }
  return m;
}
// a whole spruce for the middle distance, built from needle clumps
function spruceTree(seed, lod) {
  const rng = Rng(seed), m = new Mesh(), h = 1; m.tube([[0, 0, 0], [0, .5, 0], [0, 1, 0]], u => .014 * (1 - u) + .001, lod ? 4 : 7, { m: MAT.bark });
  const N = lod ? 150 : 620; for (let i = 0; i < N; i++) { const q = pow((i + .5) / N, .82), y = lerp(.06, .985, q), R = .20 * pow(1 - q, .85) * (.8 + .4 * rng()) + .006, a = i * 2.39996 + rng() * .3, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], K = lod ? 1 : 3; for (let k = 0; k < K; k++) { const e = (k - (K - 1) / 2) * .34, D = nrm([cos(a + e), -.30 + .5 * q, sin(a + e)]), S = [-sin(a + e), 0, cos(a + e)]; m.leaf([0, y, 0], D, S, R * (k === 1 || K === 1 ? 1 : .85), u => R * (lod ? .34 : .16) * (.35 + .65 * u) * (1 - pow(u, 3)) + 1e-4, { nu: lod ? 2 : 4, nv: lod ? 1 : 2, droop: .25 * (1 - q), fold: -.7, cup: .1, m: MAT.needle, ao: u => .16 + .84 * u * (.55 + .45 * q) }); } }
  return m;
}
function aspenTrunk(seed) { const rng = Rng(seed), a = rng.r(-.25, .25), b = rng.r(-.25, .25), at = q => [a * q * q + .06 * sin(q * 7 + seed), 9 * q, b * q * q + .06 * cos(q * 6 + seed)], m = new Mesh(); m.tube(Array.from({ length: 28 }, (_, i) => at(i / 27)), u => .105 * (1 - .75 * u) + .05 * exp(-u * 40), 16, { m: MAT.aspen }); for (let i = 0; i < 15; i++) { const q = .34 + i * .043, e = i * 2.4, L = 1.7 * (1.1 - q), p = at(q); m.tube([0, .4, 1].map(r => add(p, [cos(e) * L * r, L * .5 * r + .15 * r * r, sin(e) * L * r])), u => .02 * (1 - q) * (1 - .7 * u) + .003, 5, { m: MAT.aspen }); } return m; }
function aspenSprig(seed, lod) { const rng = Rng(seed), m = new Mesh(); for (let i = 0; i < (lod ? 10 : 13); i++) { const p = [rng.r(-.2, .2), rng.r(-.18, .18), rng.r(-.2, .2)], a = rng() * 6.283, d = nrm([cos(a), rng.r(-1.1, .1), sin(a)]), s = nrm(cross(d, [rng.r(-1, 1), rng.r(-1, 1), rng.r(-1, 1)])), L = .052 * rng.r(.8, 1.15) * (lod ? 1.25 : 1); m.leaf(p, d, s, L, u => L * .5 * pow(max(0, sin(PI * min(1, .10 + .88 * pow(u, .8)))), .6) + 1e-4, { nu: lod ? 2 : 6, nv: lod ? 1 : 3, fold: .15, m: MAT.aspenLeaf, fx: () => .5, ao: () => rng.r(.55, 1) }); if (!lod) m.tube([p, add(p, d, -.03)], .0007, 3, { m: MAT.stem, fx: () => .5 }); } return m; }
