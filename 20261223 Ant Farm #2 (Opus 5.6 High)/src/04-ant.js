// Lasius niger, built part by part. An ant's shell is rigid, so every part is a stiff piece on a joint.
// Part frames: x forwards (or along the limb), y up, z to the ant's right; unit millimetre.
// Material channels: r lightness of the cuticle, g thinness (lets light through), b kind, a occlusion.
const K = { CUT: 0, GAST: .25, EYE: .5, MEMB: .75, HAIR: 1 };
const sph = (p, c, r) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
const cap = (p, a, b, r0, r1) => segD(p, a, b, r0, r1);
const groove = (x, w) => exp(-(x * x) / (w * w));
const profile = keys => { const c = curve(keys); return f => c(f); };

function hairs(m, src, n, { len = .12, r = .0035, tilt = .5, back = [-1, 0, 0], where, seed = 1, light = .9, bend = .35 }) {
  const R = Rng(seed * 7717 + 3), T = src.idx.length / 3, A = new Float32Array(T + 1), P = i => src.p.slice(i * 3, i * 3 + 3);
  for (let t = 0; t < T; t++) { const a = P(src.idx[t * 3]), b = P(src.idx[t * 3 + 1]), c = P(src.idx[t * 3 + 2]); A[t + 1] = A[t] + len3(cross(sub(b, a), sub(c, a))); }
  for (let i = 0, g = 0; i < n && g < n * 12; g++) {
    const x = R() * A[T]; let lo = 0, hi = T; while (hi - lo > 1) { const q = (lo + hi) >> 1; A[q] <= x ? lo = q : hi = q; }
    const k = src.idx.slice(lo * 3, lo * 3 + 3), u = sqrt(R()), v = R(), w = [1 - u, u * (1 - v), u * v]; let p = [0, 0, 0], nn = [0, 0, 0]; k.forEach((q, j) => { p = add(p, P(q), w[j]); nn = add(nn, src.n.slice(q * 3, q * 3 + 3), w[j]); }); nn = nrm(nn);
    const den = where ? where(p, nn) : 1; if (R() > den) continue; i++;
    const L = len * R.r(.65, 1.25), d0 = nrm(add(add(nn, back, tilt * R.r(.6, 1.4)), [R() - .5, R() - .5, R() - .5], .35)), d1 = nrm(add(d0, back, bend)), [s, t] = basis(d0), M = [light, .9, K.HAIR, 1], base = m.count;
    const ring = (c, rad) => { for (let q = 0; q < 3; q++) { const a = q * 2.0944, o = add(mul(s, cos(a)), t, sin(a)); m.v(add(c, o, rad), o, M); } };
    const p1 = add(p, d0, L * .5), p2 = add(p1, d1, L * .5); ring(add(p, nn, -.004), r); ring(p1, r * .75); const tip = m.v(p2, d1, M);
    for (let q = 0; q < 3; q++) { const e = (q + 1) % 3; m.idx.push(base + q, base + e, base + 3 + q, base + e, base + 3 + e, base + 3 + q, base + 3 + q, base + 3 + e, tip); }
  }
}

// ---- heads
const headSdf = Q => p => {
  const z = abs(p[2]), q = [p[0], p[1], z]; let d;
  if (!Q) {
    d = ellD(q, [.42, 0, 0], [.45, .3, .42]); d = smin(d, ellD(q, [.19, .05, .2], [.24, .23, .23]), .12); d = smin(d, ellD(q, [.6, -.04, .19], [.29, .19, .2]), .12); d = smin(d, ellD(q, [.82, -.03, 0], [.15, .12, .23]), .07); d = smin(d, ellD(q, [.86, -.09, .2], [.09, .08, .09]), .05); d = smin(d, ellD(q, [.68, .205, .12], [.09, .06, .05]), .05);
    d = -smin(-d, sph(q, [.745, .215, .17], .05), .03); d += .012 * groove(p[2], .012) * smooth(.75, .45, p[0]) * smooth(.05, .2, p[1]); d += .012 * groove(p[0] - .735 + .35 * z * z, .014) * smooth(-.05, .1, p[1]);
  } else {
    d = ellD(q, [.62, 0, 0], [.64, .46, .72]); d = smin(d, ellD(q, [.27, .06, .36], [.34, .35, .36]), .16); d = smin(d, ellD(q, [.88, -.06, .34], [.4, .28, .32]), .16); d = smin(d, ellD(q, [1.18, -.05, 0], [.2, .17, .36]), .1); d = smin(d, ellD(q, [1.22, -.13, .33], [.13, .12, .14]), .08); d = smin(d, ellD(q, [.98, .32, .2], [.13, .09, .08]), .07);
    d = -smin(-d, sph(q, [1.07, .33, .28], .075), .04); d += .016 * groove(p[2], .016) * smooth(1.1, .6, p[0]) * smooth(.1, .3, p[1]); d += .016 * groove(p[0] - 1.06 + .25 * z * z, .018) * smooth(-.05, .15, p[1]);
  }
  return d;
};
const thoraxSdf = Q => p => {
  const z = abs(p[2]), q = [p[0], p[1], z]; let d;
  if (!Q) {
    d = ellD(q, [.33, .07, 0], [.3, .26, .28]); d = smin(d, ellD(q, [.05, .11, 0], [.27, .23, .21]), .07); d = smin(d, ellD(q, [-.34, .02, 0], [.27, .23, .2]), .05); d = smin(d, ellD(q, [-.02, -.13, 0], [.54, .17, .19]), .1); d = smin(d, cap(q, [.48, .04, 0], [.7, .07, 0], .12, .075), .08); d = smin(d, cap(q, [-.5, -.05, 0], [-.66, -.05, 0], .1, .06), .06);
    for (const x of [.36, .05, -.22]) d = smin(d, sph(q, [x, -.2, .13], .1), .06);
    d += .013 * groove(p[0] - .17 - .35 * p[1], .013); d += .016 * groove(p[0] + .16 + .1 * p[1], .02); d += .01 * groove(p[1] + .03 + .25 * p[0], .012) * smooth(.12, .2, z);
  } else {
    d = ellD(q, [.4, .32, 0], [1.02, .74, .78]); d = smin(d, ellD(q, [-.66, .42, 0], [.4, .42, .5]), .1); d = smin(d, ellD(q, [1.02, .02, 0], [.42, .5, .62]), .14); d = smin(d, ellD(q, [0, -.32, 0], [1.2, .5, .6]), .2); d = smin(d, ellD(q, [-1.0, -.08, 0], [.42, .52, .5]), .12); d = smin(d, cap(q, [1.2, .02, 0], [1.55, .08, 0], .26, .15), .14); d = smin(d, cap(q, [-1.25, -.2, 0], [-1.5, -.2, 0], .2, .12), .1);
    for (const x of [.85, .1, -.55]) d = smin(d, sph(q, [x, -.62, .34], .24), .12);
    d += .03 * groove(p[0] - 1.02 + .55 * p[1] - .3 * z * z, .03); d += .034 * groove(p[0] + .38 - .12 * z, .03) * smooth(.1, .4, p[1]); d += .03 * groove(p[0] + .98 - .1 * p[1], .032); d += .02 * groove(p[1] - .1 + .12 * p[0], .026) * smooth(.45, .65, z) * smooth(1, .8, p[0]); d += .014 * groove(z - .34, .02) * smooth(.5, .8, p[1]) * smooth(-.3, 0, p[0]);
    for (const x of [.28, -.32]) d += .05 * groove(hypot(p[0] - x, p[1] - .3) / 1.0, .1) * smooth(.4, .6, z);
  }
  return d;
};
const petioleSdf = Q => p => Q ? smin(cap(p, [0, 0, 0], [-.5, 0, 0], .13, .13), ellD(p, [-.27, .24, 0], [.13, .36, .34]), .1) : smin(cap(p, [0, 0, 0], [-.24, 0, 0], .065, .065), ellD(p, [-.13, .13, 0], [.062, .2, .16]), .05);
const aoOf = fn => (p, n, s) => clamp(.35 + .65 * fn(add(p, n, s)) / s);

function mandible(s) {
  const poly = [[-.03, -.06], [-.03, .07], [.12, .1], [.27, .06], [.36, -.02], [.43, -.15], [.385, -.115], [.365, -.165], [.33, -.125], [.305, -.175], [.27, -.135], [.245, -.18], [.21, -.14], [.18, -.17], [.12, -.1]];
  const d2 = (x, z) => { let d = 1e9, s = 1; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = z - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = min(d, hypot(wx - ex * t, wy - ey * t)); const c1 = z >= a[1], c2 = z < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * d; };
  return p => { const x = p[0], th = lerp(.05, .016, clamp(x / .42)) , y = p[1] + .35 * x * x; return (max(d2(x, p[2]) - .004, abs(y) - th) ) * .8; };
}
// gaster: overlapping plates; gap > 0 shows the pale skin between them when the crop or the ovaries are full
function gaster(L, prof, gap, nx, sides, ry = .95, off = -.02) {
  const cuts = [0, .33, .55, .74, .88, 1.001], seg = f => { let i = 0; while (f >= cuts[i + 1]) i++; const q = (f - cuts[i]) / (cuts[i + 1] - cuts[i]); return [i, q]; }, m = new Mesh();
  m.spin(0, -L, nx, sides, f => { const [i, q] = seg(f), r = prof(f), g = gap / (cuts[i + 1] - cuts[i]), last = i === 4; const step = last ? 1 : (1 + .02 * q) * (1 - (.045 + gap * .2) * smooth(1 - g - .05, 1 - g, q)) , a = last ? 1 : step; const rr = r * lerp(a, i > 0 ? .955 - gap * .2 : 1, i > 0 ? 1 - smooth(0, .05, q) : 0); return [rr * ry, rr, off * r]; },
    (f, a) => { const [i, q] = seg(f), g = gap / (cuts[i + 1] - cuts[i]), mem = i < 4 ? smooth(1 - g - .02, 1 - g, q) : 0; if (gap > 0 && mem > .5) return [1, .9, K.MEMB, 1]; return [i < 4 ? .05 + .5 * smooth(1 - g - .14, 1 - g - .03, q) : .15 * f, .15, K.GAST, .85 + .15 * q]; });
  m.sheet(1, 1, (u, v) => [-L * .995 - u * .02, (v - .5) * .02, 0]); return m;
}
const limb = (R, nx, sides, light, thin, mats) => { const m = new Mesh(); m.spin(0, 1, nx, sides, f => { const r = R(f); return [r, r * .92, 0]; }, mats || (f => [light, thin, K.CUT, 1])); return m; };

const ANTS = {};
function makeAnts() { ANTS.worker = species(false); ANTS.queen = species(true); }
function species(Q) {
  const T = Q ? 1.72 : 1, P = {}, up = l => l.map(m => m.upload());
  const field = (fn, lo, hi, h, light, thin, dress) => up([0, 1, 2].map(l => { const m = new Mesh(), hh = h * [1, 2.1, 4.5][l], ao = aoOf(fn); meshField(fn, lo, hi, hh, null, m); for (let i = 0; i < m.count; i++) { const p = m.p.slice(i * 3, i * 3 + 3), n = m.n.slice(i * 3, i * 3 + 3), L = typeof light === 'function' ? light(p) : light; m.c[i * 4] = L; m.c[i * 4 + 1] = thin; m.c[i * 4 + 2] = K.CUT; m.c[i * 4 + 3] = ao(p, n, .09 * T); } if (dress) dress(m, l); return m; }));
  const N = (a, b, c) => l => [a, b, c][l];
  // head with eyes, ocelli, palps and hairs
  const hf = headSdf(Q), eye = Q ? { c: [.72, .14, .66], r: [.2, .17, .085] } : { c: [.47, .085, .388], r: [.125, .105, .055] }, HL = Q ? 1.35 : 1;
  P.head = field(hf, Q ? [-.12, -.6, -.95] : [-.1, -.42, -.55], Q ? [1.5, .65, .95] : [1.08, .42, .55], .019 * (Q ? 1.45 : 1), p => .12 + .5 * smooth(.8 * HL, 1.0 * HL, p[0]), .12, (m, l) => {
    const src = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }, sN = [24, 12, 6][l];
    for (const s of [-1, 1]) { m.sheet(sN, sN, (u, v) => { const a = u * 2 * PI, b = v * PI, o = [cos(a) * sin(b) * eye.r[0], cos(b) * eye.r[1], sin(a) * sin(b) * eye.r[2]], y = s * .28; return [eye.c[0] + o[0] * cos(y) + o[2] * sin(y) * s * s, eye.c[1] + o[1], s * eye.c[2] + o[2] * cos(y) - o[0] * sin(y), [0, 0, K.EYE, 1]]; }); }
    if (l < 2) for (const o of Q ? [[.5, .47, 0], [.38, .465, .13], [.38, .465, -.13]] : [[.31, .29, 0], [.235, .285, .08], [.235, .285, -.08]]) { const r = Q ? .05 : .02; m.sheet(8, 6, (u, v) => { const a = u * 2 * PI, b = v * PI; return [o[0] + cos(a) * sin(b) * r, o[1] + cos(b) * r, o[2] + sin(a) * sin(b) * r, [0, 0, K.EYE, 1]]; }); }
    if (l < 2) for (const s of [-1, 1]) for (const [ln, z, y] of [[.4, .1, -.2], [.26, .05, -.17]]) m.sheet(l ? 6 : 14, l ? 5 : 8, (u, v) => { const a = v * 2 * PI, c = [(.86 - ln * u * .75) * HL, (y - .16 * sin(u * 2.4) * ln * 2) * HL, s * (z + .08 * u) * HL], r = .014 * T * (1 - .35 * u) * (.8 + .3 * abs(sin(u * 5 * PI))); return [c[0], c[1] + cos(a) * r, c[2] + sin(a) * r, [.75, .9, K.CUT, 1]]; });
    if (l === 0) { hairs(m, src, 330, { len: .11 * T, r: .0023 * T, tilt: .5, seed: 3, back: [.3, 0, 0], where: p => p[0] > .8 * HL ? 1 : .55 }); hairs(m, src, 2600, { len: .045 * T, r: .0014 * T, tilt: 2.2, seed: 4, back: [1, 0, 0], light: .3, bend: .1 }); }
  });
  P.mand = field((f => p => f(mul(p, 1 / HL / (Q ? 1.12 : 1))) * HL)(mandible()), Q ? [-.1, -.22, -.32] : [-.06, -.13, -.21], Q ? [.72, .12, .22] : [.47, .08, .13], .0125 * (Q ? 1.5 : 1), p => .8 - .65 * smooth(.2 * HL, .42 * HL, p[0]), .5, (m, l) => { if (!l) { const s = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }; hairs(m, s, 60, { len: .08 * T, r: .0028 * T, tilt: .8, back: [1, 0, 0], where: (p, n) => abs(n[1]) > .5 || p[2] > 0 ? 1 : 0, seed: 9 }); } });
  P.thorax = field(thoraxSdf(Q), Q ? [-1.7, -1, -1] : [-.76, -.36, -.4], Q ? [1.75, 1.2, 1] : [.8, .42, .4], .02 * (Q ? 1.9 : 1), .14, .1, (m, l) => { if (!l) { const s = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }; hairs(m, s, 240, { len: .13 * T, r: .0024 * T, tilt: .35, where: (p, n) => n[1] > .1 ? 1 : .12, seed: 11 }); hairs(m, s, 2400, { len: .045 * T, r: .0014 * T, tilt: 2.2, seed: 12, light: .3, bend: .1 }); } });
  P.petiole = field(petioleSdf(Q), Q ? [-.7, -.3, -.5] : [-.34, -.12, -.22], Q ? [.2, .75, .5] : [.1, .4, .22], .014 * (Q ? 1.9 : 1), .2, .35, (m, l) => { if (!l) { const s = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }; hairs(m, s, 40, { len: .1 * T, r: .0032 * T, where: (p, n) => n[1] > .3 ? 1 : 0, seed: 13 }); } });
  const gp = profile([[0, .13], [.03, .24], [.1, .355], [.2, .435], [.33, .478], [.46, .485], [.6, .455], [.74, .365], [.86, .235], [.94, .13], [1, .03]]);
  const G = (L, k, gap) => up([0, 1, 2].map(l => { const m = gaster(L, f => gp(f) * k, gap, [190, 60, 16][l], [72, 28, 10][l]); if (!l) { const s = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }, R = k; hairs(m, s, 420, { len: .13 * T, r: .0025 * T, tilt: .7, seed: 15, where: p => { const f = -p[0] / L; return [.31, .53, .72, .86].some(c => f > c - .05 && f < c + .01) || f > .88 ? 1 : .22; } }); hairs(m, s, Q ? 11000 : 7500, { len: .055 * T, r: .0013 * T, tilt: 2.6, seed: 16, light: .35, bend: .1 }); } return m; }));
  if (Q) { P.gaster = G(4.0, 2.55, 0); P.gasterF = G(5.4, 3.3, .034); } else { P.gaster = G(1.45, 1, 0); P.gasterF = G(1.68, 1.2, .026); }
  // limbs, unit length along x (scaled by the pose)
  const LD = [[34, 16], [12, 9], [4, 5]], mk = (R, light, thin, hn, ho, mats, extra) => up(LD.map(([a, b], l) => { const m = limb(f => R(f) * T, a, b, light, thin, mats); if (extra) extra(m, l); if (!l && hn) { const s = { p: m.p.slice(), n: m.n.slice(), idx: m.idx.slice() }; hairs(m, s, hn, { back: [1, 0, 0], r: .0019 * T, ...ho }); } return m; }));
  const col = (a, b) => f => [lerp(a, b, f), .55, K.CUT, 1];
  P.coxa = mk(profile([[0, .06], [.12, .105], [.4, .115], [.8, .085], [1, .055]]), .3, .3, 50, { len: .08 * T, tilt: 1, seed: 21 });
  P.femur = mk(profile([[0, .035], [.05, .058], [.1, .042], [.16, .058], [.35, .082], [.6, .074], [.9, .046], [.97, .048], [1, .03]]), .3, .45, 130, { len: .07 * T, tilt: 1.6, seed: 22 }, col(.42, .55));
  P.tibia = mk(profile([[0, .03], [.04, .044], [.12, .034], [.45, .046], [.8, .047], [.95, .043], [1, .024]]), .5, .55, 190, { len: .075 * T, tilt: 1.5, seed: 23 }, col(.55, .65), (m, l) => { if (l < 2) m.append(new Mesh().spin(0, 1, 5, 6, f => .016 * T * (1 - f), () => [.8, .9, K.CUT, 1]), M4.mul(M4.t(.93, -.03 * T, 0), M4.trs([0, 0, 0], 0, 0, -.5, .16))); });
  P.tarsus = mk(profile([[0, .014], [.12, .022], [.7, .025], [.92, .031], [1, .018]]), .8, .8, 46, { len: .055 * T, tilt: 1.4, seed: 24 });
  P.claw = mk(profile([[0, .014], [.1, .02], [.5, .023], [.75, .03], [.9, .022], [1, .01]]), .8, .8, 16, { len: .05 * T, tilt: 1.2, seed: 25 }, null, (m, l) => { if (l < 2) for (const s of [-1, 1]) m.sheet(l ? 5 : 10, 6, (u, v) => { const a = v * 2 * PI, x = .85 + .5 * sin(u * 1.6), y = -.45 * (1 - cos(u * 1.75)) * .6 * T * .25, z = s * (.018 + .05 * sin(u * 1.4)) * T, r = .0125 * T * (1 - u * .85); return [x + 0 * cos(a), y + r * cos(a), z + r * sin(a), [.5, .7, K.CUT, 1]]; }, true); });
  P.scape = mk(profile([[0, .03], [.03, .046], [.07, .024], [.3, .034], [.7, .043], [.95, .046], [1, .026]]), .55, .6, 120, { len: .07 * T, tilt: 1.7, seed: 26 });
  P.fun = mk(profile([[0, .016], [.14, .03], [.5, .036], [.85, .037], [1, .019]]), .6, .65, 60, { len: .04 * T, r: .002 * T, tilt: 1.7, seed: 27 });
  P.funT = mk(profile([[0, .016], [.1, .034], [.4, .04], [.7, .034], [.92, .018], [1, .004]]), .62, .65, 70, { len: .045 * T, r: .002 * T, tilt: 1.7, seed: 28 });
  const mul3 = (v, k) => v.map(a => a.map(b => b * k));
  const G0 = Q ? { H: 1.62, stride: 3.9, coxa: [[.85, -.6, .42], [.1, -.62, .44], [-.55, -.56, .42]], home: [[2.45, 1.55], [.15, 2.35], [-2.2, 1.95]], Lc: [.72, .6, .66], Lf: [1.5, 1.55, 1.85], Lt: [1.25, 1.4, 1.75], La: [1.35, 1.5, 1.85], neck: [1.5, .1, 0], pet: [-1.45, -.2, 0], gas: [-.5, .02, 0], mand: [1.17, -.13, .33], ant: [1.07, .31, .27], tip: [1.72, -.24, 0], Ls: 1.35, Lu: 2.1 }
    : { H: .8, stride: 2.1, coxa: [[.36, -.2, .15], [.05, -.22, .16], [-.22, -.19, .15]], home: [[1.18, .78], [.06, 1.2], [-1.2, .98]], Lc: [.36, .3, .33], Lf: [.8, .84, 1.02], Lt: [.68, .74, .98], La: [.76, .84, 1.08], neck: [.66, .07, 0], pet: [-.62, -.05, 0], gas: [-.24, .01, 0], mand: [.86, -.1, .2], ant: [.745, .205, .165], tip: [1.22, -.2, 0], Ls: .92, Lu: 1.3 };
  return { P, G: G0, Q, T };
}
