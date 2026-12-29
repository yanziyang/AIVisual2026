// The bee: body parts, 46,000 hairs, wings with veins, and the pose that ties them together.
// Local space of a bee: x to its right, y up, z forward, centimetres, thorax at the origin, about 1.6 long.
const FUR = {}, NFUR = 46000;
const ABD = curve([[0, .07], [.04, .15], [.14, .245], [.30, .285], [.48, .275], [.64, .225], [.78, .145], [.88, .065], [.93, .015]]);   // abdomen radius by distance behind the waist
const SEG = [.0, .17, .33, .48, .62, .74, .85, .94];                                         // where its plates begin
function headShape(d) { // a rounded heart: wide at the top, narrow at the jaw, flat face
  const [x, y, z] = d, w = lerp(.17, .285, smooth(-1, .25, y)), h = .27, dz = z > 0 ? .185 : .135, p = [x * w, y * h - .01, z * dz + .04 * smooth(.2, -1, y) * max(z, 0)];
  const cl = exp(-((x * 3.2) ** 2 + ((y + .38) * 3.4) ** 2)) * max(z, 0) * .045; p[2] += cl; p[2] -= exp(-((x * 5) ** 2 + ((y - .35) * 3) ** 2)) * max(z, 0) * .012; return p;
}
function buildBee() {
  const chit = (a, b = 0) => mt('chitin', a, b), dark = [.20, .14, .10], leg = [.33, .20, .11], g = [.9, .62, .26];
  let m = new Mesh(); m.ball([0, 0, 0], [.265, .255, .30], [.30, .19, .10, 1], chit(.5), 20); PART.thorax = m.upload();
  // abdomen: overlapping plates, each a little wider at its rear edge
  m = new Mesh(); m.sheet(84, 40, (u, v) => { const s = u * .93, k = SEG.findIndex((q, i) => s < SEG[i + 1]), f = (s - SEG[k]) / (SEG[k + 1] - SEG[k]), r = ABD(s) * (1 + .028 * f * smooth(1, .86, f) - .01), a = v * 2 * PI, fl = sin(a) < 0 ? .94 : 1; return { p: [cos(a) * r * 1.03, sin(a) * r * fl, -s], c: [1, 1, 1, lerp(1, .45, smooth(.12, 0, f)) * smooth(0, .1, u + .02)], e: mt('chitin', .5, 1, u), wv: 1, o: [0, 0, -s] }; }, 0); PART.abdomen = m.upload();
  // head with eyes, jaws, tongue sheath and the three small top eyes
  m = new Mesh(); m.ball([0, 0, 0], .25, [.17, .11, .07, 1], (d, p) => chit(p[1] < -.12 ? .75 : .5), 28, headShape);
  for (const s of [-1, 1]) {
    const T = M4.trs([s * .206, .035, .035], s * .42, .06, s * -.13), e = new Mesh(); e.ball([0, 0, 0], [.092, .185, .142], [1, 1, 1, 1], d => mt('eye', atan2(d[2], abs(d[0]) + .001 * 0 + (s * d[0] > 0 ? 0 : 0)) / PI + .5, asin2(d[1]) / PI + .5, 1), 30); m.add(e, T);
    m.tube([[s * .075, -.225, .10, .032], [s * .070, -.27, .125, .030], [s * .035, -.305, .135, .020], [s * .008, -.315, .135, .008]], [.24, .13, .07, 1], chit(.8), 10, 12);
    const o = new Mesh(); o.ball([s * .045, .243, .055], .020, [.05, .03, .03, 1], mt('eye', .5, .5, 0), 8); m.add(o);
  }
  m.ball([0, .262, .035], .020, [.05, .03, .03, 1], mt('eye', .5, .5, 0), 8); m.tube([[0, -.25, .06, .022], [0, -.33, .05, .016], [0, -.40, .02, .008]], [.50, .26, .12, 1], chit(.6), 8, 10); PART.head = m.upload();
  // limbs are drawn from 0 to 1 along +y and stretched to length
  const limb = (r, col, k = 0) => { const q = new Mesh(); q.tube(r.map((v, i) => [0, i / (r.length - 1), 0, v]), t => [...mul(col, lerp(.8, 1.15, t)), 1], chit(.55), 10, 14); if (k) { const R = Rng(k * 91); for (let i = 0; i < k; i++) { const t = R.r(.05, .98), a = R() * 6.283, d = [cos(a), .5, sin(a)], b = [cos(a) * r[1] * .8, t, sin(a) * r[1] * .8], n = nrm(d), w = nrm(cross(n, [0, 1, 0])), l = R.r(.03, .065), s = q.count; q.v(add(b, w, .003), n, [...g, .7], mt('fluff')); q.v(add(b, w, -.003), n, [...g, .7], mt('fluff')); q.v([b[0] + d[0] * l, b[1] + l * 2.2, b[2] + d[2] * l], n, [...g, 1], mt('fluff')); q.tri(s, s + 1, s + 2); } } return q.upload(); };
  PART.femur = limb([.030, .045, .038, .026], leg, 90); PART.tibia = limb([.024, .032, .040, .036], leg, 110); PART.hind = limb([.026, .040, .062, .058], leg, 130); PART.tarsus = limb([.026, .022, .016, .013, .010], mul(leg, 1.25), 60); PART.scape = limb([.012, .0125, .014], [.30, .19, .11], 40); PART.antseg = limb([.0125, .0155, .0135], [.30, .20, .13]);
  m = new Mesh(); { const R = Rng(4); m.ball([0, 0, 0], .1, [.96, .66, .10, 1], mt('pollen'), 14, d => { const n = .095 * (1 + .16 * (noise3(d[0] * 5 + 9, d[1] * 5, d[2] * 5) - .5)); return [d[0] * n * .8, d[1] * n * 1.35, d[2] * n]; }); for (let i = 0; i < 260; i++) { const a = R() * 6.283, z = R.r(-1, 1), q = sqrt(1 - z * z), d = [q * cos(a) * .078, z * .13, q * sin(a) * .098]; m.ball(d, R.r(.008, .014), [1, R.r(.62, .82), R.r(.08, .25), 1], mt('pollen'), 3); } } PART.pollen = m.upload();
  // wings: a flat sheet inside the outline; the veins come from a drawn texture
  const outline = { wingF: [1.02, curve([[0, .02], [.10, .035], [.6, .075], [.88, .055], [.97, .0], [1, -.08]]), curve([[0, -.03], [.12, -.07], [.45, -.20], [.72, -.30], [.90, -.27], [.97, -.19], [1, -.08]])], wingH: [.70, curve([[0, .015], [.3, .05], [.7, .045], [.93, .0], [1, -.07]]), curve([[0, -.02], [.2, -.10], [.5, -.19], [.78, -.19], [.94, -.13], [1, -.07]])] };
  for (const k in outline) { const [L, a, b] = outline[k]; m = new Mesh(); m.sheet(28, 8, (u, v) => { const c = lerp(b(u), a(u), v); return { p: [u * L, .018 * sin(u * 26 + v * 3) * u * (1 - v) + .03 * u * u - .02 * (v - .5) ** 2, c], n: [0, 1, 0], c: [k === 'wingF' ? 0 : 1, 1, 1, 1], e: [u, v, 0, 0] }; }); PART[k] = m.upload(); }
  buildFur(); veins();
}
const asin2 = x => Math.asin(clamp(x, -1, 1));
function buildFur() {
  const R = Rng(77), L = [], ball = () => { const z = R.r(-1, 1), a = R() * 6.283, q = sqrt(1 - z * z); return [q * cos(a), z, q * sin(a)]; }, jit = (d, k) => nrm(add(d, ball(), k)), gold = [.98, .70, .22], cream = [1, .87, .58], tawny = [.86, .50, .13], dk = [.17, .10, .055];
  while (L.length < NFUR) {
    const w = R();
    if (w < .56) { const d = ball(), n = nrm([d[0] / .265, d[1] / .255, d[2] / .30]), p = [d[0] * .262, d[1] * .252, d[2] * .297], ruff = smooth(.45, .9, d[2]), low = smooth(.1, -.6, d[1]); if (d[2] < -.93) continue; const shade = R() < .16 ? [.42, .34, .30] : [1, 1, 1], l = lerp(.105, .165, R()) * lerp(1, 1.2, ruff) * lerp(1, .8, low); L.push([0, p, jit(add(n, [0, .06, -.30 + ruff * .35]), .26), l, mix3(mix3(gold, tawny, smooth(.15, .95, d[1]) * .45 * R()), cream, clamp(ruff * .7 + low * .55 + (R() - .6) * .5)).map((v, q) => v * shade[q] * lerp(1, [.86, .72, .60][q], smooth(.55, .98, d[1]) * smooth(.75, .1, abs(d[0])))), R()]); }
    else if (w < .70) { const d = ball(), p = headShape(d), ex = abs(p[0]) > .165 && p[2] > -.09 && p[1] > -.16 && p[1] < .21; if (ex || (d[1] < -.72) || (abs(p[0]) < .07 && p[1] < -.06 && d[2] > .3 && R() < .85)) continue; const face = max(d[2], 0), n = nrm([d[0] / .27, d[1] / .27, d[2] / .16]), top = smooth(.4, .9, d[1]); L.push([1, p, jit(add(n, [0, .55 * face + .1, face ? 0 : -.3]), .24), lerp(.05, .085, R()) * lerp(1, 1.45, top) * lerp(1, .8, face * (1 - top)), mix3(cream, gold, clamp(R() * .9 + top * .3)), R()]); }
    else { const s = pow(R(), 1.15) * .90, a = R() * 6.283, r = ABD(s), k = SEG.findIndex((q, i) => s < SEG[i + 1]), f = (s - SEG[k]) / (SEG[k + 1] - SEG[k]), up = sin(a), first = smooth(.20, .06, s), band = f < .38 ? 1 : 0; if (!band && first < .1 && up > -.35 && R() > .30) continue; const n = [cos(a), up, -.15 + (s > .6 ? -.5 : 0)], l = first > .1 ? lerp(.09, .15, R()) * (.6 + .6 * first) : band ? R.r(.045, .075) : R.r(.03, .05); L.push([2, [cos(a) * r * 1.02, up * r * (up < 0 ? .94 : 1), -s], jit(add(n, [0, 0, -1.5 + first]), .2), l, first > .1 ? mix3(gold, cream, R() * .6) : band ? mix3(cream, gold, R() * .7) : up < -.35 ? mix3(cream, dk, R() * .5) : dk, R()]); }
  }
  const d = new Float32Array(NFUR * 12); L.forEach(([k, p, v, l, c, r], i) => d.set([...p, l, ...v, k + r * .98, ...c, R()], i * 12));
  FUR.b = gl.createBuffer(); FUR.v = gl.createVertexArray(); gl.bindVertexArray(FUR.v); gl.bindBuffer(gl.ARRAY_BUFFER, FUR.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); [0, 16, 32].forEach((o, l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
}
function veins() { // fore wing on the upper half, hind wing on the lower: u along the span, v from trailing to leading edge
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const ln = (y0, w, ...P) => { x.lineWidth = w; x.beginPath(); P.forEach(([u, v], i) => { const X = u * 1024, Y = y0 + (1 - v) * 512; if (!i) x.moveTo(X, Y); else { const [a, b] = P[i - 1], A = a * 1024, B = y0 + (1 - b) * 512; x.quadraticCurveTo(A + (X - A) * .5, B + (Y - B) * .35, X, Y); } }); x.stroke(); };
  ln(0, 17, [0, .75], [.2, .93], [.62, .955]); ln(0, 13, [0, .6], [.15, .82], [.44, .86], [.62, .95]); ln(0, 10, [.62, .95], [.80, .82], [.93, .90]); ln(0, 9, [.44, .86], [.52, .74], [.66, .72], [.80, .82]); ln(0, 9, [.30, .84], [.33, .62], [.47, .55], [.52, .74]); ln(0, 8, [.47, .55], [.60, .52], [.66, .72]); ln(0, 8, [.60, .52], [.74, .56], [.72, .76]); ln(0, 9, [0, .5], [.16, .60], [.33, .62]); ln(0, 8, [.16, .60], [.22, .40], [.40, .34], [.47, .55]); ln(0, 7, [.40, .34], [.55, .28], [.60, .52]); ln(0, 6, [.55, .28], [.68, .10]); ln(0, 6, [.74, .56], [.86, .30]); ln(0, 7, [0, .35], [.14, .22], [.30, .05]); ln(0, 7, [.22, .40], [.24, .16]);
  ln(512, 13, [0, .7], [.3, .9], [.55, .93]); ln(512, 9, [.05, .6], [.35, .66], [.52, .92]); ln(512, 7, [.35, .66], [.60, .55], [.88, .60]); ln(512, 7, [.35, .66], [.45, .38], [.62, .06]); ln(512, 6, [.05, .5], [.25, .30], [.33, .04]);
  TX.vein = tex2(1024, 1024, gl.R8, { levels: 8 }); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
}
const TX = {};
// matrix whose y axis runs from a to b
const bone = (a, b, sx = 1, tw) => { const d = sub(b, a), l = len3(d) || 1e-6, y = mul(d, 1 / l), x = nrm(cross(y, tw || [.123, .2, 1])), z = cross(x, y); return M4.basis(mul(x, sx), mul(y, l), mul(z, sx), a); };
function ik(a, t, l1, l2, pole) { let d = sub(t, a), l = len3(d); const L = min(l, (l1 + l2) * .995), u = mul(d, 1 / l), k = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = sqrt(max(l1 * l1 - k * k, 0)), p = nrm(sub(pole, mul(u, dot(pole, u)))); return [add(add(a, u, k), p, h), add(a, u, L)]; }
// Puts one bee into stream S. o: M (root matrix), head [yaw, pitch, roll], curl, land 0..1, ant, flap (phase in turns), fold 0..1, T (seconds), load (pollen), n (hairs)
function poseBee(S, o) {
  const { M, head = [0, 0, 0], curl = .25, land = 0, ant = 0, T = 0, load = 1, seed = 0 } = o, t = T + seed * 7.3, br = 1 + .012 * sin(t * 7), P = (k, m, c, p) => S.put(k, M4.mul(M, m), c, p);
  const MT = M4.id(), MH = M4.trs([0, -.045, .285], head[0], -head[1], head[2]), MHc = M4.mul(MH, M4.t(0, 0, .15)), MA = M4.trs([0, -.02, -.245], 0, 0, 0, 1); MA[0] *= br; MA[5] *= br;
  P('thorax', MT); P('head', MHc); P('abdomen', MA, null, [curl, 0, 0, 1]);
  // feelers: a stiff first joint, then a chain that droops and trembles
  for (const s of [-1, 1]) { let a = [s * .055, .085, .17], d = nrm([s * (.45 + .1 * sin(t * 2.1 + s)), .75 + ant * .5 + .08 * sin(t * 3.3 + s * 2), .55 - ant * .2]), b = add(a, d, .15); P('scape', M4.mul(MHc, bone(a, b))); let e = lerp(-.25, .35, clamp(ant * .5 + .5)) + .07 * sin(t * 4.1 + s * 1.7); for (let i = 0; i < 8; i++) { const v = nrm([s * (.42 + .03 * i), e - i * .055, 1]), c = add(b, v, .047); P('antseg', M4.mul(MHc, bone(b, add(c, v, .004)))); b = c; } }
  // legs: hip, foot in flight, foot when standing
  const LEG = [[[.10, -.19, .16], [.15, -.42, .40], [.38, -.60, .52], [.7, .8, .6]], [[.13, -.20, .0], [.30, -.66, -.14], [.62, -.60, .02], [1, .9, 0]], [[.12, -.19, -.15], [.22, -.56, -.72], [.50, -.60, -.62], [.8, 1, -.5]]];
  for (const s of [-1, 1]) LEG.forEach(([h, f, g, pole], i) => { const w = .02 * (1 - land), X = v => [v[0] * s, v[1], v[2]], hip = X(h), ft = add(mix3(X(f), X((o.feet && o.feet[i]) || g), land), [w * sin(t * 9 + i * 2 + s), w * sin(t * 11 + i + s * 2), w * cos(t * 8 + i * 3)]), back = i === 2 ? -.16 : i ? -.02 : .10, ank = add(ft, [-s * .05, lerp(.15, .16, land), -back * .8]), [kn, an] = ik(hip, ank, .27 + i * .04, .29 + i * .06, X(pole)); P('femur', bone(hip, kn)); P(i === 2 ? 'hind' : 'tibia', bone(kn, an)); P('tarsus', bone(an, ft)); if (i === 2 && load > 0) { const c = mix3(kn, an, .55), d = nrm(sub(an, kn)), x = nrm(cross(d, [0, 0, 1])), sc = load; P('pollen', M4.basis(mul(x, sc), mul(d, sc), mul(cross(x, d), sc), add(c, [s * .035, -.005, 0]))); } });
  return { M, MH: M4.mul(M, MHc), MA: M4.mul(M, MA), curl, n: o.n || 6000, wd: o.wd || 1, wind: o.wind || [0, 0, 0], wings: wingSet(M, o), wa: o.wa, pos: M4.pos(M), sc: hypot(M[0], M[1], M[2]) };
}
// four wings at one or several moments of the stroke; `fold` lays them back over the body
function wingSet(M, o) {
  const out = [], fold = o.fold ?? 0, K = fold > .5 ? 1 : (o.nw || 3), amp = o.amp ?? 1.15; for (let k = 0; k < K; k++) { const ph = ((o.flap || 0) + k / K * (o.spread ?? .33)) * 2 * PI, st = sin(ph) * amp + .20, tw = cos(ph) * .85;
    for (const s of [-1, 1]) for (const [n, r] of [['wingF', [.15, .165, .06]], ['wingH', [.14, .15, -.10]]]) { const hind = n === 'wingH', lag = hind ? -.12 : 0, a = st + lag, fs = [s * cos(a), sin(a), -.18 - (hind ? .28 : 0) + .25 * sin(a)], rs = [s * (hind ? .42 : .30), hind ? .10 : .16, -1], sp = nrm(mix3(fs, rs, ease(0, 1, fold))), up = nrm(mix3([-s * sin(a) * .9, cos(a), 0], [s * .35, 1, .1], fold)); let ch = nrm(cross(up, sp)); if (dot(ch, [s * fold, 0, 1 - fold + .001]) < 0) ch = mul(ch, -1); let nn = nrm(cross(ch, sp)); if (nn[1] < 0) nn = mul(nn, -1); const q = tw * (1 - fold) * (hind ? .8 : 1), c2 = nrm(add(mul(ch, cos(q)), nn, sin(q))), n2 = nrm(cross(sp, c2)); out.push([n, M4.mul(M, M4.basis(sp, n2, c2, [s * r[0], r[1], r[2]])), min(1, 1.7 / K)]); } }
  return out;
}
// root matrix from position, direction of flight, bank and extra pitch
function beeM(p, f, bank = 0, pitch = 0, s = 1) { f = nrm(f); let r = nrm(cross([0, 1, 0], f)), u = cross(f, r); const cp = cos(pitch), sp = sin(pitch), f2 = add(mul(f, cp), u, sp), u2 = add(mul(u, cp), f, -sp), cb = cos(bank), sb = sin(bank), r3 = add(mul(r, cb), u2, sb), u3 = add(mul(u2, cb), r, -sb); return M4.basis(mul(r3, s), mul(u3, s), mul(f2, s), p); }
