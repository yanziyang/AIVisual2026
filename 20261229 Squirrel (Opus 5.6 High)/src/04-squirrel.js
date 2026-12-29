// The squirrel: one body carved from a distance field, a skeleton of 34 bones, and hair combed over all of it.
// Rest pose: standing on four legs, x to its left, y up, z forward, centimetres, hips at the origin. About 20 long without the tail.
const BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'earL', 'earR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'lidL', 'lidR', 'jaw', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9'], BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const J = { pelvis: [0, 0, 0], spine: [0, .5, 3.6], chest: [0, .5, 7.2], neck: [0, 1.2, 9.8], head: [0, 2.5, 12.2], ear: [1.22, 4.75, 12.9], arm: [1.45, -1.0, 8.7], fore: [1.85, -3.5, 7.5], hand: [1.75, -5.9, 8.7], thigh: [1.6, -.4, .6], shin: [2.35, -2.7, 3.0], foot: [2.15, -5.2, -.5], lid: [1.42, 3.62, 14.55], jaw: [0, 2.0, 13.6], toe: [2.15, -6.25, 2.6], palm: [1.75, -6.35, 9.8] };
const TAILN = 10, TAIL0 = [0, .9, -3.0], TSEG = 1.85, EYE_R = .80;
const jointOf = b => { if (J[b]) return J[b]; if (b[0] === 't' && b.length === 2) return [0, TAIL0[1], TAIL0[2] - TSEG * +b[1]]; const v = J[b.slice(0, -1)], s = b.endsWith('R') ? -1 : 1; return [v[0] * s, v[1], v[2]]; };
// parts of the flesh, right side mirrored; each belongs to a bone, which also gives the skin its weights
const FLESH = [
  ['pelvis', 'e', [0, .25, .1], [2.55, 2.75, 3.3], 1.0], ['spine', 'e', [0, .15, 4.3], [2.35, 2.55, 3.4], 1.4], ['chest', 'e', [0, .05, 8.0], [2.0, 2.45, 2.7], 1.4], ['neck', 'c', [0, .9, 9.6], [0, 2.2, 12.0], 1.85, 1.65, 1.2],
  ['head', 'e', [0, 3.15, 13.55], [2.02, 1.90, 2.15], .8], ['head', 'e', [.95, 2.42, 14.4], [1.12, 1.02, 1.35], .6], ['head', 'e', [0, 2.58, 15.75], [.92, .82, 1.15], .7], ['jaw', 'e', [0, 1.78, 15.1], [.66, .42, 1.15], .35],
  ['arm', 'c', [1.35, -.7, 8.5], J.fore, 1.05, .68, .7], ['fore', 'c', J.fore, J.hand, .66, .46, .3],
  ['thigh', 'e', [1.75, -1.0, 1.3], [1.35, 2.35, 2.45], .8], ['shin', 'c', J.shin, J.foot, .92, .46, .5], ['foot', 'c', J.foot, [2.15, -5.95, 1.5], .50, .46, .3],
  ['t0', 'c', [0, .8, -2.2], [0, .9, -4.6], .95, .62, .6],
];
const primD = (p, x, y, z) => p[1] === 'e' ? ell3(x - p[2][0], y - p[2][1], z - p[2][2], ...p[3]) : capS(x, y, z, p[2], p[3], p[4], p[5]);
function fleshD(x, y, z) {
  let d = 1e9; for (const p of FLESH) d = d > 1e8 ? primD(p, x, y, z) : smin(d, primD(p, x, y, z), p[p.length - 1]);
  d = smax(d, -(hypot(x - J.lid[0] - .30, y - J.lid[1], z - J.lid[2] - .10) - EYE_R * 1.02), .35);                      // sockets
  d = smax(d, -capS(x, y, z, [0, 2.14, 16.9], [.75, 1.98, 15.9], .05, .05), .16); d = smax(d, -capS(x, y, z, [0, 2.65, 17.0], [0, 2.14, 16.9], .035, .035), .10);   // mouth line
  return d;
}
// ears are thin shells and are made apart
function earSheet(m, s) { m.sheet(16, 12, (u, v) => { const a = (v - .5) * 2, w = .86 * pow(sin(PI * pow(clamp(u * .94 + .06), .62)), .8) * (1 - .15 * u), h = 2.05 * u, back = .42 * (1 - a * a) * sin(PI * min(u * 1.1, 1)) + .12; return { p: [s * (J.ear[0] + a * w * .82 + h * .20), J.ear[1] - .25 + h, J.ear[2] - back + a * .30 + h * -.10], c: [.62, .36, .27, lerp(.45, 1, u)], e: mt('skin', .6, .8) }; }); }
const SQ = {}, NFUR = 170000;
const skinW = (p, only) => { // four strongest bones for a point of the rest pose
  const s = p[0] < 0 ? 'R' : 'L', x = abs(p[0]), W = new Map(), add1 = (b, w) => W.set(b, (W.get(b) || 0) + w); if (only) add1(only, 1);
  else { let dm = 1e9; const D = FLESH.map(q => { const d = primD(q, x, p[1], p[2]); dm = min(dm, d); return d; }); FLESH.forEach((q, i) => { const w = exp(-(D[i] - dm) * 2.6), side = ['arm', 'fore', 'thigh', 'shin', 'foot'].includes(q[0]); if (w > .02) add1(side ? q[0] + s : q[0], w); }); const cv = (W.get('chest') || 0); if (p[2] > 5.4 && p[2] < 8 && cv) { const k = smooth(8, 5.4, p[2]) * .5; add1('spine', cv * k); W.set('chest', cv * (1 - k)); } }
  const L = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.reduce((a, b) => a + b[1], 0); const o = [0, 0, 0, 0, 0, 0, 0, 0]; let left = 255; L.forEach(([b, w], i) => { o[i] = BI[b]; const v = i === L.length - 1 ? left : min(left, round(w / t * 255)); o[4 + i] = v; left -= v; }); o[4] += L.length ? 0 : 255; return o;
};
const FURC = { russet: [.80, .40, .15], deep: [.60, .25, .10], cream: [.93, .885, .80], buff: [.91, .66, .40], dark: [.30, .16, .10], tip: [.96, .58, .25] };
function buildSquirrel() {
  // flesh
  const m = new Mesh(); sdf(m, fleshD, [-4.2, -7.2, -5.4], [4.2, 5.6, 17.6], .155, (p, n) => { const lip = smooth(.30, .08, hypot(p[0] * .3, p[1] - 2.08, max(16 - p[2], 0) * .25)), eye = smooth(1.25, .9, hypot(abs(p[0]) - J.lid[0] - .30, p[1] - J.lid[1], p[2] - J.lid[2] - .1)); return { c: [...mix3(mix3([.56, .30, .15], [.84, .76, .66], smooth(-.2, -.8, n[1]) * (p[1] < 1 ? 1 : .3)), [.10, .06, .05], max(lip, eye)), 1], e: mt('skin', .92, .2) }; });
  const tri = m.idx.slice(), P = m.p.slice(), N = m.n.slice(), A = m.c.slice(); const bodyV = m.count;
  for (const s of [-1, 1]) earSheet(m, s); const earV = m.count, isEar = i => i >= bodyV;
  // lids: caps a little larger than the eyeball, turning about its centre
  const lidV = []; for (const s of [1, -1]) { const v0 = m.count; m.sheet(10, 20, (u, v) => { const a = u * PI * .52, b = v * 2 * PI, r = EYE_R * 1.05, d = [sin(a) * cos(b), cos(a), sin(a) * sin(b)]; return { p: [s * J.lid[0] + d[0] * r, J.lid[1] + d[1] * r, J.lid[2] + d[2] * r], n: d, c: [.30, .17, .11, 1], e: mt('skin', .5, .1) }; }); lidV.push([v0, m.count, s > 0 ? 'lidL' : 'lidR']); }
  const nv = m.count, sk = new Uint8Array(nv * 8); for (let i = 0; i < nv; i++) { const p = [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]], l = lidV.find(q => i >= q[0] && i < q[1]); sk.set(skinW(p, l ? l[2] : isEar(i) ? (p[0] > 0 ? 'earL' : 'earR') : null), i * 8); }
  m.upload(); SQ.body = m; SQ.va = m.vao(null); SQ.sk = gl.createBuffer(); gl.bindVertexArray(SQ.va); gl.bindBuffer(gl.ARRAY_BUFFER, SQ.sk); gl.bufferData(gl.ARRAY_BUFFER, sk, gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 8, 0); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 8, 4); gl.bindVertexArray(null);
  buildFur(tri, P, N, A);
  // small hard parts, in the rest frame of their bone
  let q = new Mesh(); q.ball([0, 0, 0], EYE_R, [1, 1, 1, 1], d => mt('eye', d[0] * .5 + .5, d[1] * .5 + .5, 1), 30); PART.eyeball = q.upload();
  q = new Mesh(); q.ball([0, 0, 0], .3, [.20, .10, .095, 1], mt('nose', .3), 18, d => { const w = 1 - .35 * smooth(.1, -1, d[1]); return [d[0] * .42 * w, d[1] * .31, d[2] * .30 - .07 * smooth(.35, 0, abs(d[0])) * max(d[2], 0)]; }); for (const s of [-1, 1]) q.ball([s * .205, -.07, .215], [.075, .05, .07], [.03, .015, .015, 1], mt('nose', .7), 8); PART.nose = q.upload();
  q = new Mesh(); for (const s of [-1, 1]) q.sheet(8, 10, (u, v) => { const a = v * 2 * PI, w = .125 * (1 - .25 * u * u), d = .09; return { p: [s * .135 + cos(a) * w, -.62 * u, sin(a) * d * (1 - .7 * u) - .16 * u * u], c: [.96, .88, .66, 1], e: mt('horn', .25), wv: 1, o: [s * .135, -.3 * u, 0] }; }, 1); PART.teeth = q.upload();
  // hand and foot: pad, fingers in two joints, claws
  const paw = (n, L, wid, pad) => { const k = new Mesh(), col = [.42, .27, .22, 1]; k.ball([0, -.05, L * .22], pad, [.40, .25, .20, 1], mt('skin', .6, .5), 14); for (let i = 0; i < n; i++) { const f = n === 1 ? 0 : i / (n - 1) * 2 - 1, x = f * wid, a = f * .34, l = L * (.62 - .13 * f * f), z0 = L * .42, P1 = [x + sin(a) * l * .5, .10, z0 + cos(a) * l * .5], P2 = [x + sin(a) * l, -.06, z0 + cos(a) * l]; k.tube([[x * .8, 0, z0 * .6, .20], [...P1, .185], [...P2, .165], [P2[0] + sin(a) * .06, -.09, P2[2] + .08, .10]], col, mt('skin', .6, .5), 10, 9); k.tube([[P2[0], .02, P2[2] + .02, .085], [P2[0] + sin(a) * .22, .03, P2[2] + .24, .055], [P2[0] + sin(a) * .36, -.13, P2[2] + .40, .008]], [.16, .11, .09, 1], mt('horn', .3), 7, 7); } return k.upload(); };
  PART.hand = paw(4, 1.75, .48, [.62, .30, .66]); PART.foot = paw(5, 2.3, .62, [.70, .32, 1.05]);
}
// where hair grows, how long, which way and what colour
function buildFur(tri, P, N, A) {
  const R = Rng(77), nT = tri.length / 3, cum = new Float64Array(nT); let tot = 0; const v3 = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const dens = p => p[2] > 12 ? 3.0 : p[1] < -3 ? 1.3 : 1;
  for (let i = 0; i < nT; i++) { const a = v3(tri[i * 3]), b = v3(tri[i * 3 + 1]), c = v3(tri[i * 3 + 2]); tot += len3(cross(sub(b, a), sub(c, a))) * dens(a); cum[i] = tot; }
  const rec = [], put = (p, n, d, len, col, wid, sk, stiff = 0) => rec.push([p, n, d, len, col, wid, sk, stiff]); const nBody = 112000, jit = (d, k) => nrm([d[0] + R.r(-k, k), d[1] + R.r(-k, k), d[2] + R.r(-k, k)]), C = FURC;
  for (let i = 0; i < nBody; i++) {
    const r = R() * tot; let lo = 0, hi = nT - 1; while (lo < hi) { const q = (lo + hi) >> 1; if (cum[q] < r) lo = q + 1; else hi = q; }
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const ia = tri[lo * 3], ib = tri[lo * 3 + 1], ic = tri[lo * 3 + 2], a = v3(ia), b = v3(ib), c = v3(ic), p = add(add(a, sub(b, a), u), sub(c, a), v), n = nrm([N[ia * 4], N[ia * 4 + 1], N[ia * 4 + 2]]), x = abs(p[0]), sx = sign(p[0]) || 1, z = p[2], y = p[1];
    const eD = hypot(x - J.lid[0] - .22, y - J.lid[1], z - J.lid[2] - .06); if (eD < EYE_R * 1.02) continue; if (hypot(x / .40, (y - 2.86) / .30, (z - 16.9) / .42) < 1) continue; if (hypot(x * .35, y - 2.10) < .10 && z > 15.4) continue;
    let flow = [0, -.12, -1], len = .95, col = C.russet, wid = 1; const head = smooth(11.5, 13, z), legF = x > 1.0 && y < -2.2 && z > 5 && z < 10.4, legH = x > 1.2 && y < -3 && z < 5;
    // combing: back along the body, down the legs, away from the nose on the face
    if (legF) { flow = nrm([.1 * sx, -1, z > 9 ? .4 : -.15]); len = lerp(.62, .30, smooth(-3, -5.8, y)); } else if (legH) { flow = nrm([0, -.8, y < -5 ? 1 : -.6]); len = lerp(.75, .30, smooth(-3, -5.4, y)); }
    else if (z > 11.5) { const away = nrm(sub([p[0], p[1], p[2]], [0, 2.7, 17.6])); flow = nrm(add(away, [0, .10, -.45])); len = lerp(1.25, .15, smooth(12.0, 15.6, z)) * (y < 2.4 && z < 15.2 ? 1.25 : 1); if (eD < 1.25) { len = min(len, .24); flow = nrm(add(flow, nrm([(x - J.lid[0] - .22) * sx, y - J.lid[1], 0]), 1.0)); } }
    else { const low = smooth(.2, -1.8, y); len = lerp(1.35, 1.75, low) * (z < -1 ? 1.15 : 1) * (x > 1.1 && y < -1 && z < 5 ? .55 : 1); flow = nrm([0, -.25 - .3 * low, -1]); if (z > 8.6) { len *= 1.15; } }
    // colours: russet above, cream below, buff between
    const under = clamp(smooth(-.05, -.62, n[1] + (z > 9 && z < 14 ? -.35 * smooth(.6, .1, x / 2) * smooth(3, 1.5, y) : 0)) * (legF || legH ? smooth(1.8, 1.45, x) : 1)); let white = under;
    if (z > 11.5) { white = max(white * .9, smooth(2.35, 1.75, y + .10 * noise3(x * 2, y, z) - .1 * (z - 14))); const ring = smooth(1.28, .98, eD); white = max(white, ring * .75); }
    if (z > 7.6 && z < 12.5 && x < 1.6 && y < .7) white = max(white, smooth(.9, -.2, y));
    const nz = noise3(p[0] * 1.3 + 9, p[1] * 1.3, p[2] * 1.3), back = smooth(.3, 1, n[1]) * (z < 11.5 ? 1 : .6);
    col = mix3(C.russet, C.deep, clamp(back * .55 + nz * .35)); col = mix3(col, C.buff, smooth(.0, .55, under) * (1 - under) * 1.2 + (z > 14 ? .25 * smooth(3.4, 2.4, y) : 0)); col = mix3(col, C.cream, white * (.92 + .08 * R())); if (legF || legH) col = mix3(col, C.tip, .30); if (R() < .16) col = mul(col, R.r(.60, .82)); else col = mul(col, R.r(.90, 1.12));
    len *= R.r(.72, 1.22); const lift = z > 11.5 ? .34 : legF || legH ? .22 : .40, d = jit(nrm(add(mul(sub(flow, mul(n, dot(flow, n))), 1 - lift * .2), n, lift)), .10); put(p, n, d, len, col, wid, skinW(p));
  }
  // ears: fine down on both sides, then the tall tufts of a red squirrel
  for (const s of [-1, 1]) for (let i = 0; i < 5200; i++) { const u = pow(R(), .85), a = R.r(-1, 1), w = .86 * pow(sin(PI * pow(clamp(u * .94 + .06), .62)), .8) * (1 - .15 * u), h = 2.05 * u, back = .42 * (1 - a * a) * sin(PI * min(u * 1.1, 1)) + .12, p = [s * (J.ear[0] + a * w * .82 + h * .20), J.ear[1] - .25 + h, J.ear[2] - back + a * .30 + h * -.10], rear = R() < .68, tuft = u > .60 && R() < .72, n = rear ? nrm([a * .6 * s, .1, -1]) : nrm([-a * .4 * s, .1, 1]), sk = [BI[s > 0 ? 'earL' : 'earR'], 0, 0, 0, 255, 0, 0, 0]; if (!rear && R() < .45 && u < .8) continue; put(p, n, jit(nrm(add([s * (.10 + a * .25), 1.2, -.15], n, tuft ? .12 : .34)), tuft ? .07 : .15), tuft ? R.r(1.1, 2.7) * smooth(.4, 1, u) : R.r(.28, .5), tuft ? mix3(C.dark, C.deep, R() * .7) : rear ? mix3(C.deep, C.russet, R()) : mix3(C.buff, C.cream, R() * .6), tuft ? 1.1 : .75, sk); }
  // lids
  for (const s of [1, -1]) for (let i = 0; i < 1500; i++) { const a = acos2(R.r(-.06, 1)), b = R() * 2 * PI, d = [sin(a) * cos(b), cos(a), sin(a) * sin(b)], p = [s * J.lid[0] + d[0] * EYE_R * 1.05, J.lid[1] + d[1] * EYE_R * 1.05, J.lid[2] + d[2] * EYE_R * 1.05], f = nrm(sub([s * .3, .2, -1], mul(d, dot([s * .3, .2, -1], d)))); put(p, d, jit(nrm(add(f, d, .28)), .1), R.r(.12, .2), mix3(C.buff, C.cream, R() * .7), .8, [BI[s > 0 ? 'lidL' : 'lidR'], 0, 0, 0, 255, 0, 0, 0]); }
  // tail: a feather of long hair, parted to both sides
  for (let i = 0; i < 46000; i++) { const u = pow(R(), .82), g = u * TAILN * 1.0, k = min(floor(g), TAILN - 1), f = g - k, a = R() * 2 * PI, r0 = lerp(.55, .18, u), n = nrm([cos(a) * 1.5, sin(a) * .85, 0]), z = TAIL0[2] - g * TSEG, p = [cos(a) * r0, TAIL0[1] + sin(a) * r0, z], L = lerp(1.7, 4.4, smooth(0, .30, u)) * lerp(1, .82, smooth(.7, 1, u)) * R.r(.62, 1.12), out = lerp(.95, .55, u) * R.r(.55, 1.15), core = 1 - abs(cos(a)); const d = nrm(add([0, 0, -1], n, out)), w1 = clamp(.5 + (f - .5) * .9), nb = f > .5 ? min(k + 1, TAILN - 1) : max(k - 1, 0), wa = round((1 - abs(f - .5) * .9) * 255); put(p, nrm(add(n, [0, .25, 0])), jit(d, .10), L, mul(mix3(mix3(C.russet, C.deep, .25 + .55 * core), C.tip, R() < .3 ? .5 : 0), R.r(.78, 1.12)), 1.15, [BI['t' + k], BI['t' + nb], 0, 0, wa, 255 - wa, 0, 0], .5); }
  // whiskers and brow hairs
  for (const s of [-1, 1]) { for (let i = 0; i < 17; i++) { const r = i % 4, c = i / 17, p = [s * (.62 + .10 * r * .5), 2.30 + r * .13, 16.2 - .20 * floor(i / 4) - r * .05]; put(p, [s, 0, 0], nrm([s * 1, -.22 + r * .16 + R.r(-.05, .05), .20 - .13 * floor(i / 4) + R.r(-.08, .08)]), R.r(3.6, 5.6), [.16, .11, .09], .95, skinW([s * .9, 2.5, 15.6], 'head'), 1); } for (let i = 0; i < 4; i++) put([s * (1.35 + i * .08), 4.55, 14.9 - i * .12], [0, 1, 0], nrm([s * .5, 1, .25 - i * .2]), R.r(1.2, 1.9), [.16, .11, .09], .6, skinW([0, 0, 0], 'head'), 1); }
  // shuffled so that drawing the first n of them thins the coat evenly; whiskers stay in front
  const wh = rec.splice(rec.length - 42, 42); for (let i = rec.length - 1; i > 0; i--) { const j = floor(R() * (i + 1));[rec[i], rec[j]] = [rec[j], rec[i]]; } const all = [...wh, ...rec], n = all.length, S = 56, b = new ArrayBuffer(n * S), f = new Float32Array(b), u8 = new Uint8Array(b), i8 = new Int8Array(b);
  all.forEach(([p, nn, d, len, c, w, s, st], i) => { const o = i * 14; f.set([...p, len, ...d, R()], o); for (let k = 0; k < 3; k++) u8[i * S + 32 + k] = round(clamp(c[k]) * 255); u8[i * S + 35] = round(clamp(w / 2) * 255); for (let k = 0; k < 8; k++) u8[i * S + 36 + k] = s[k]; for (let k = 0; k < 3; k++) i8[i * S + 44 + k] = round(clamp(nn[k], -1, 1) * 127); i8[i * S + 47] = round(st * 127); });
  SQ.n = n; SQ.fv = gl.createVertexArray(); gl.bindVertexArray(SQ.fv); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
  const at = (l, c, t, q, o, int) => { gl.enableVertexAttribArray(l); int ? gl.vertexAttribIPointer(l, c, t, S, o) : gl.vertexAttribPointer(l, c, t, q, S, o); gl.vertexAttribDivisor(l, 1); }; at(0, 4, gl.FLOAT, false, 0); at(1, 4, gl.FLOAT, false, 16); at(2, 4, gl.UNSIGNED_BYTE, true, 32); at(3, 4, gl.UNSIGNED_BYTE, false, 36, 1); at(4, 4, gl.UNSIGNED_BYTE, true, 40); at(5, 4, gl.BYTE, true, 44); gl.bindVertexArray(null);
}
const acos2 = x => Math.acos(clamp(x, -1, 1));

// ---- posing ----
const F3 = (d, pole) => { const y = nrm(d), x = nrm(cross(pole, y)); return M4.basis(x, y, cross(x, y), [0, 0, 0]); };
const T3 = m => new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]);
const turn = (d0, p0, d1, p1) => M4.mul(F3(d1, p1), T3(F3(d0, p0)));                     // rotation that takes direction d0 with pole p0 to d1 with p1
function ik2(a, t, l1, l2, pole) { const d = sub(t, a), l = len3(d) || 1e-6, L = clamp(l, abs(l1 - l2) * 1.05, (l1 + l2) * .997), u = mul(d, 1 / l), k = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = sqrt(max(l1 * l1 - k * k, 0)); let p = sub(pole, mul(u, dot(pole, u))); p = nrm(p); return [add(add(a, u, k), p, h), add(a, u, L)]; }
// o: M root matrix of the hips (unit scale), s size, flex [spine, chest] pitch, bend yaw of the spine, neck [yaw, pitch, roll], look (world point) with lookK, feet {hl, hr, fl, fr}: {p world point, n up, f forward, curl}
// tail (i -> [pitch, yaw]), ears [forward, out], blink 0..1, jaw 0..1, n hairs, wd hair width, headS head size, hold: acorn between the hands
function poseSq(D, o) {
  const s = o.s || 1, W = {}, Q = (b, par, R, sc = 1) => { const p = M4.pt(W[par], mul(sub(jointOf(b), jointOf(par)), ['spine', 'chest', 'neck'].includes(b) ? o.short || 1 : b === 'head' && o.short ? (1 + o.short) / 2 : 1)), m = M4.mul(W[par], R || M4.id()); if (sc !== 1) for (let i = 0; i < 12; i++) m[i] *= sc; W[b] = M4.at(m, p); };
  const [f1, f2] = o.flex || [0, 0], bend = o.bend || 0, br = o.breath ?? .5; W.pelvis = M4.mul(o.M, M4.sc(s));
  const fat = o.fat || 1; if (fat !== 1) for (let i = 0; i < 12; i++) W.pelvis[i] *= fat; Q('spine', 'pelvis', M4.mul(M4.ry(bend * .5), M4.rx(f1)), 1 / sqrt(fat)); Q('chest', 'spine', M4.mul(M4.ry(bend * .5), M4.rx(f2)), (1 + .012 * br) / sqrt(fat)); const nk = o.neck || [0, 0, 0]; Q('neck', 'chest', M4.all(M4.ry(nk[0] * .45), M4.rx(nk[1] * .45), M4.rz(nk[2] * .4))); Q('head', 'neck', M4.all(M4.ry(nk[0] * .55), M4.rx(nk[1] * .55), M4.rz(nk[2] * .6)), o.headS || 1.14);
  if (o.look) { const h = W.head, sc = len3([h[0], h[1], h[2]]), p = M4.pos(h), K = o.lookK ?? 1, f0 = nrm([h[8], h[9], h[10]]), u0 = nrm([h[4], h[5], h[6]]), f = nrm(mix3(f0, nrm(sub(o.look, add(p, u0, sc))), K)), up = nrm(mix3(u0, o.lookUp || [0, 1, 0], K)), x0 = nrm(cross(up, f)), y0 = cross(f, x0), ro = o.lookRoll || 0, x = add(mul(x0, cos(ro)), y0, sin(ro)), y = add(mul(y0, cos(ro)), x0, -sin(ro)); W.head = M4.basis(mul(x, sc), mul(y, sc), mul(f, sc), p); }
  const er = o.ears || [0, 0]; for (const [b, k] of [['earL', 1], ['earR', -1]]) Q(b, 'head', M4.all(M4.rz(-k * (er[1] + (o.earT || 0) * k * .3)), M4.rx(-er[0]))); Q('jaw', 'head', M4.rx((o.jaw || 0) * .42));
  const bl = Array.isArray(o.blink) ? o.blink : [o.blink ?? .10, o.blink ?? .10]; Q('lidL', 'head', M4.rx(lerp(-1.12, 1.18, bl[0]))); Q('lidR', 'head', M4.rx(lerp(-1.12, 1.18, bl[1])));
  // tail
  for (let i = 0; i < TAILN; i++) { const [p, y] = (o.tail || (() => [.12, 0]))(i); Q('t' + i, i ? 't' + (i - 1) : 'pelvis', M4.mul(M4.ry(y), M4.rx(p))); }
  // limbs: two-bone reach for a point, then the paw is laid on its surface
  const ft = o.feet || {}, limb = (key, up, lo, end, par, tip, poleL, sd) => {
    const S = sd > 0 ? 'L' : 'R', a = jointOf(up + S), b = jointOf(lo + S), c = jointOf(end + S), e = [J[tip][0] * sd, J[tip][1], J[tip][2]], w = W[par], hip = M4.pt(w, sub(a, jointOf(par))), l1 = dist(a, b) * s, l2 = dist(b, c) * s, dn = v => nrm(M4.dir(w, v)), T = ft[key] || {}, n = nrm(T.n || dn([0, 1, 0])), f = nrm(T.f || dn([0, 0, 1])), hind = end === 'foot';
    const tgt = T.p || M4.pt(W.pelvis, e), ff = nrm(sub(f, mul(n, dot(f, n)))), tl = T.tilt || 0, fd = nrm(add(mul(ff, cos(tl)), n, -sin(tl))), un = nrm(cross(cross(fd, n), fd)), dl = dist(c, e) * s, ank = hind ? add(add(tgt, fd, -dl * .93), un, dl * .33) : add(add(tgt, fd, -dl * .80), un, dl * .42), pole = dn([poleL[0] * sd, poleL[1], poleL[2]]);
    const [k, q] = ik2(hip, ank, l1, l2, pole), R1 = turn(sub(b, a), [0, 0, 1], sub(k, hip), hind ? pole : mul(pole, -1)), R2 = turn(sub(c, b), [0, 0, 1], sub(q, k), hind ? pole : mul(pole, -1)), sc = m => { const r = m.slice(); for (let i = 0; i < 12; i++) r[i] *= s; return r; };
    W[up + S] = M4.at(sc(R1), hip); W[lo + S] = M4.at(sc(R2), k); const R3 = turn(sub(e, c), [0, 1, 0], sub(add(q, sub(tgt, ank)), q), un); W[end + S] = M4.at(sc(R3), q);
    const X = nrm(cross(un, fd)), base = add(q, sub(tgt, ank), hind ? .40 : .20); D && !(hind && o.pov) && D.put(hind ? 'foot' : 'hand', M4.basis(mul(X, s), mul(un, s), mul(fd, s), add(base, un, .12 * s)), null, [T.curl || 0, 0, 0, 5]);
  };
  for (const sd of [1, -1]) { const k = sd > 0 ? 'l' : 'r'; limb('h' + k, 'thigh', 'shin', 'foot', 'pelvis', 'toe', [.45, .25, 1], sd); limb('f' + k, 'arm', 'fore', 'hand', 'chest', 'palm', [.55, -.1, -1], sd); }
  const B = new Float32Array(BONES.length * 12); BONES.forEach((b, i) => { const m = M4.mul(W[b], M4.t(...mul(jointOf(b), -1))); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) B[i * 12 + r * 4 + c] = m[c * 4 + r]; });
  if (D && !o.pov) { const h = W.head, at = (p, m) => M4.mul(h, m ? M4.mul(M4.t(...sub(p, J.head)), m) : M4.t(...sub(p, J.head))), g = o.gaze || [0, 0]; for (const sd of [1, -1]) D.put('eyeball', at([sd * J.lid[0], J.lid[1], J.lid[2]], M4.mul(M4.ry(sd * .62 + g[0]), M4.rx(-.05 - g[1]))), null, [o.pupil ?? .72, o.gleam ?? 1, 0, 0]); D.put('nose', at([0, 2.86, 16.82])); D.put('teeth', at([0, 2.22, 16.32], M4.rx(.12))); }
  return { B, n: o.n || 60000, wd: o.wd || 1, air: o.air || [0, 0, 0], W, pov: o.pov ? 1 : 0, s, pos: M4.pos(W.chest), head: M4.pt(W.head, [0, .9, 2.2]), eye: M4.pt(W.head, [0, 1.3, 3.6]), wet: o.wet || 0 };
}
const upM = (p, f, n) => { n = nrm(n); const x = nrm(cross(n, f)); return M4.basis(x, n, cross(x, n), p); };          // root frame on a surface: position, forward, up

// Bounding run. track(s) -> {p, n} is any line over ground, bark or branch; s is the distance along it.
function runPose(track, s, t, o = {}) {
  const L = o.stride || 82, z = o.s || 1, q = s / L, f = q - floor(q), k = o.k ?? 1, wrap = x => x - floor(x), fr = x => { const a = track(x), b = track(x + 1.5), c = track(x - 1.5), fw = nrm(sub(b.p, c.p)); return { p: a.p, n: a.n, f: fw }; }, B = fr(s);
  const c1 = ph => cos(2 * PI * (f - ph)), hop = (o.hop ?? 3.4) * z, y = (5.0 + .35 * c1(.32)) * z + hop * (.5 + .5 * c1(.36)) * .85 + hop * .32 * (.5 + .5 * cos(4 * PI * (f - .36))), pit = (-.30 * c1(.13)) * k, flex = .46 * c1(.94) * k + .06;
  const root = add(B.p, B.n, y), f0 = B.f, M = M4.mul(upM(root, f0, B.n), M4.all(M4.ry(o.yaw || 0), M4.rz(o.roll || 0), M4.rx(pit - flex * .55 + (o.pitch || 0))));
  const foot = (ph, duty, from, to, side, lift, front) => { const g = wrap(f - ph), st = g < duty, u = st ? g / duty : (g - duty) / (1 - duty), over = front ? 0 : 5 * sin(PI * min(u * 2.2, 1)), rel = st ? lerp(from, to, u) : lerp(to, from, ease(.12, .92, u)) - over * (u < .45 ? 1 : 0), h = st ? 0 : sin(PI * pow(u, .8)) * lift + (front ? 0 : 0), c = fr(s + rel * z), x = nrm(cross(c.n, c.f)); return { p: add(add(c.p, x, side * z), c.n, (h + .25) * z), n: c.n, f: c.f, tilt: st ? smooth(.6, 1, u) * .5 : (1 - ease(0, .8, u)) * 1.1, curl: st ? 0 : .35 * sin(PI * u) }; };
  const feet = { hl: foot(.93, .25, 13, -9, 2.3, 4.6), hr: foot(.95, .25, 12, -10, -2.3, 4.6), fl: foot(.55, .20, 19, 4, 1.5, 5.2, 1), fr: foot(.61, .20, 21, 5, -1.5, 5.2, 1) };
  const lag = (i, w) => cos(2 * PI * (f - .30 - i * .055)) * w, tail = o.tail || (i => [i === 0 ? .42 + lag(0, .20) : lag(i, .115) * (1 + i * .05) - (i > 5 ? .02 : 0) + (i < 4 ? .02 : -.05), .06 * sin(t * 5 - i * .5) + (o.tailY || 0)]);
  return { M, s: z, flex: [flex, flex * .75], neck: [o.hyaw || 0, -pit * .8 - flex * .85 + (o.hp ?? -.05), 0], feet, tail, ears: [-.55, .10], breath: 0, air: mul(B.f, -(o.airK ?? .35)), root, f: B.f, up: B.n, phase: f, ...o.pose };
}
// Sitting upright: hips on the ground, back curved, hands free. p is the ground point between the hind feet.
function sitPose(p, f, n, t, o = {}) {
  const z = o.s || 1, lean = o.lean ?? .62, fat = o.fat ?? 1.20, X = nrm(cross(n, f)), M = M4.mul(upM(add(add(p, n, 3.55 * z), f, -1.6 * z), f, n), M4.all(M4.ry(o.yaw || 0), M4.rz(o.roll || 0), M4.rx(-lean))), br = sin(t * (o.br || 9));
  const ft = s => ({ p: add(add(add(p, X, s * 2.5 * z), f, 1.6 * z), n, .28 * z), n, f: nrm(add(f, X, s * .22)) }), hands = o.hands || [1.0, 7.6, 5.2], hd = s => ({ p: add(add(add(p, X, s * hands[0] * z), n, hands[1] * z), f, hands[2] * z), n: nrm(add(mul(X, s * .9), add(mul(f, .35), n, .4))), f: nrm(add(add(mul(f, .65), n, .75), X, -s * .55)), curl: o.grip ?? .7 });
  const T = o.tailUp ?? 1, tail = i => [([.50, .48, .36, .20, .02, -.16, -.34, -.46, -.50, -.42][i]) * T + .025 * sin(t * 2.2 - i * .6) + (o.flick || 0) * sin(i * .9 - t * 16) * .16, .03 * sin(t * 1.7 - i * .5) + (o.tailY || 0)];
  return { M, s: z, flex: [-.42 + .015 * br, .30 + .02 * br], breath: br, fat, short: o.short ?? .74, neck: [0, .52, 0], feet: { hl: ft(1), hr: ft(-1), fl: hd(1), fr: hd(-1) }, tail, ears: [.10, .08], ...o.pose };
}
