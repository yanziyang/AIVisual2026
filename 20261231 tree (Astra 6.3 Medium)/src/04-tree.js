// The tree. Nothing moves when it grows: each point of the wood knows its final place and the age at which the growing tip gets there.
// Age runs from 0 (a stone in the soil) to 1 (a big tree). Wood gets thicker from that moment on.
const CLOSE = [1.7, 2.8, 2.77];                              // the blossom shot looks at the twigs around this point from a hand's width away
// a smooth curve through the points of a thin twig, for twigs seen from close by
const bend = b => b.flatMap((q, i) => { if (i === b.length - 1) return [q, { ...q, p: add(q.p, q.d, q.r * .7), r: q.r * .75 }, { ...q, p: add(q.p, q.d, q.r * 1.1), r: q.r * .02 }]; const a = b[max(0, i - 1)], c = b[i + 1], e = b[min(b.length - 1, i + 2)], at = t => q.p.map((v, k) => .5 * (2 * v + (c.p[k] - a.p[k]) * t + (2 * a.p[k] - 5 * v + 4 * c.p[k] - e.p[k]) * t * t + (3 * v - a.p[k] - 3 * c.p[k] + e.p[k]) * t * t * t)); return Array.from({ length: 6 }, (_, j) => { const t = j / 6; return { ...q, p: at(t), d: nrm(sub(at(t + .05), at(t - .05))), s: lerp(q.s, c.s, t), r: lerp(q.r, c.r, t), b: lerp(q.b, c.b, t), f: lerp(q.f, c.f, t) }; }); });
const TRUNK_H = 7.4, trunkAge = s => 1 - pow(1 - clamp(s / TRUNK_H), 1 / 1.35);
function makeTree(seed, lite = false) {
  const r = Rng(seed), wood = { c: [], o: [], e: [], ix: [], n: 0 }, leaves = [], spurs = [], fruit = [], tips = [], segs = [];
  // turn a line of points into a tube
  const tube = (pts, sides, R0, death) => {
    let [x] = basis(pts[0].d); const base = wood.n;
    pts.forEach((q, i) => { x = nrm(sub(x, mul(q.d, dot(x, q.d)))); const y = cross(q.d, x); for (let k = 0; k <= sides; k++) { const a = k / sides * PI * 2, flare = q.root ? 1 + q.root * (1.1 + .75 * sin(a * 5 + 1) + .4 * sin(a * 3)) : 1, ov = q.trunk ? 1 + .05 * sin(a * 3 + q.s * 1.3) + .035 * sin(a * 7 - q.s * 2.1) : 1, n = add(mul(x, cos(a)), y, sin(a)); wood.c.push(...q.p, q.b); wood.o.push(...mul(n, q.r * flare * ov), q.s); wood.e.push(a, q.f, death, q.r); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const p = base + i * (sides + 1) + k, q = p + sides + 1; wood.ix.push(p, q, q + 1, p, q + 1, p + 1); } wood.n += pts.length * (sides + 1);
  };
  const at = (pts, s) => { let i = 0; while (i < pts.length - 2 && pts[i + 1].s < s) i++; const a = pts[i], b = pts[i + 1], t = clamp((s - a.s) / (b.s - a.s)); return { p: mix3(a.p, b.p, t), d: nrm(mix3(a.d, b.d, t)), r: lerp(a.r, b.r, t), b: lerp(a.b, b.b, t), f: lerp(a.f, b.f, t), s }; };
  const path = o => {                                              // o: p, d, L, R, b0, dur, n, wig, trop, f0, f1
    const pts = []; let p = o.p, d = nrm(o.d), w1 = r() * 9, w2 = r() * 9;
    for (let i = 0; i <= o.n; i++) { const t = i / o.n, s = t * o.L; pts.push({ p, d, s, r: max(o.R * pow(1 - t * .90, .85), .0009), b: o.b0 + o.dur * pow(t, 1.08), f: lerp(o.f0, o.f1, t) }); const k = o.wig; d = nrm([d[0] + k * (noise2(w1 + s * o.wf, 3) - .5) + o.trop[0], d[1] + k * .8 * (noise2(w2 + s * o.wf, 7) - .5) + o.trop[1], d[2] + k * (noise2(w1 + s * o.wf, 11) - .5) + o.trop[2]]); p = add(p, d, o.L / o.n); } return pts;
  };
  const leaf = (p, along, n, size, birth, death, flex, curl = r.r(.5, 1.1)) => { along = nrm(along); n = nrm(sub(n, mul(along, dot(n, along)))); leaves.push([...p, size, ...along, birth, ...n, r(), death, flex, curl, r() * 6.28]); };
  const leavesOn = (pts, gap, s0, sz, death, keep = 1) => {                // leaves alternate along a twig, faces turned to the sky
    const L = pts[pts.length - 1].s; let k = r() * 9 | 0; for (let s = s0; s < L; s += (gap.call ? gap(s) : gap) * r.r(.8, 1.2)) { if (r() > keep) continue; const q = at(pts, s), [x, y] = basis(q.d), a = (k++ % 2 ? 1 : -1) * r.r(.7, 1.2) + r.r(-.3, .3), side = add(mul(x, cos(a) * sign(a)), y, .35 * sin(a)), al = nrm(add(add(mul(side, .9), q.d, .55), [0, 1, 0], r.r(-.55, .05))); leaf(q.p, al, [r.r(-.45, .45), 1, r.r(-.45, .45)], sz * r.r(.75, 1.15), q.b, death(q), q.f + .012); }
    const q = pts[pts.length - 1]; leaf(q.p, add(q.d, [0, -.2, 0]), [r.r(-.4, .4), 1, r.r(-.4, .4)], sz, q.b, death(q), q.f + .012);
  };
  // trunk
  const T = []; let tp = [0, -.05, 0]; const nt = lite ? 50 : 150; const rings = Array.from({ length: nt + 1 }, (_, i) => pow(i / nt, 1.55) * TRUNK_H); if (!lite) rings.splice(0, rings.findIndex(s => s > .2), ...Array.from({ length: 96 }, (_, i) => i < 80 ? i * .0015 : .12 + (i - 80) * .005));   // close rings where the seedling bends
  for (let i = 0; i < rings.length; i++) { const s = rings[i], t = s / TRUNK_H, k = smooth(.15, 2.5, s), x = k * (.26 * sin(s * .75 + .3) - .08), z = k * (.20 * sin(s * .62 + 2.2) - .13), p = [x, s - .03, z], d = i ? nrm(sub(p, tp)) : [0, 1, 0]; T.push({ p, d, s, r: .185 * pow(1 - t * .93, .92), b: trunkAge(s) * .93, f: .02 * t * t, root: 1.0 * exp(-s / .17), trunk: 1 }); tp = p; } T[0].d = [0, 1, 0]; T[1].d = T[2].d;
  tube(T, lite ? 10 : 28, .185, 9); if (!lite) segs.push(T);
  leavesOn(T.filter(q => q.s < 3.4).map(q => ({ ...q, root: 0 })), q => .022 + .02 * min(1, q * 4), .098, .085, q => q.b + .045 + q.b * .22);
  if (!lite) for (const k of [-1, 1]) { const q = at(T, .072 + .003 * k); leaf(q.p, [k * .95, .55, .30], [-k * .55, .75, .8], .050, q.b, .07, 0, .6); }
  for (let i = 0; i < 26; i++) { const s = .16 + 1.75 * pow(i / 25, 1.2), q = at(T, s), a = i * 2.39996, L = r.r(.22, .5) + s * .22, b = path({ p: q.p, d: [cos(a), .75, sin(a)], L, R: .0045, b0: q.b + .012, dur: .07, n: 9, wig: .3, wf: 5, trop: [0, .05, 0], f0: q.f, f1: .05 }), de = q.b + .20 + .1 * r(); tube(b, 5, .004, de); leavesOn(b, .035, .04, .085, () => de); }     // side shoots a young tree drops later
  // limbs, branches, twigs
  const twig = (q, dir, L, death) => { const b = path({ p: q.p, d: dir, L, R: .0026 + L * .004, b0: q.b + .012, dur: .035, n: 4, wig: .5, wf: 9, trop: [0, .045, 0], f0: q.f, f1: q.f + .035 }), close = !lite && hypot(...sub(b[2].p, CLOSE)) < .45; tube(close ? bend(b) : b, lite ? 3 : close ? 12 : 4, 0, death); leavesOn(b, lite ? .085 : .036, .03, lite ? .16 : .098, () => death); b.forEach((w, i) => { if (i) { spurs.push({ p: w.p, d: w.d, b: w.b, f: w.f, death }); if (r() < .10 && death > 2) fruit.push({ p: w.p, b: w.b, f: w.f }); } }); tips.push(b[4]); };
  const nl = lite ? 19 : 31; for (let i = 0; i < nl; i++) {
    const h = i / (nl - 1), s = lerp(1.5, 7.0, pow(h, 1.12)), q = at(T, s), az = i * 2.39996 + 2.2 + r.r(-.25, .25), L = (1.5 + 3.85 * pow(1 - h, .62)) * smooth(-.25, .12, h) * r.r(.88, 1.12), dir = [cos(az), lerp(.29, 1.02, pow(h, 1.2)), sin(az)], b0 = q.b + .03, dur = max(.10, .80 - b0);
    const limb = path({ p: q.p, d: dir, L, R: q.r * lerp(.52, .62, h), b0, dur, n: 26, wig: .42, wf: 1.5, trop: [0, lerp(.008, .005, h), 0], f0: q.f, f1: .05 }); tube(limb, lite ? 6 : 14, 0, 9); if (!lite) segs.push(limb); leavesOn(limb, .06, .3, .09, w => w.b + .05);
    const branch = (w, out, len, f) => {                          // a thin branch with its twigs
      const br = path({ p: w.p, d: out, L: len, R: max(w.r * .5, .0045), b0: w.b + .015, dur: .07, n: 8, wig: .45, wf: 4, trop: [0, .028, 0], f0: w.f, f1: w.f + .03 }); tube(br, lite ? 4 : 6, 0, 9);
      for (let v = .07, j = 0; v < len; v += .078 * r.r(.75, 1.25) * (lite ? 2.2 : 1), j++) { const m = at(br, v), [x2, y2] = basis(m.d), a2 = j * 2.39996 + f, dd = nrm(add(add(mul(x2, cos(a2)), y2, sin(a2) * .8 + .12), m.d, .75)), inner = hypot(m.p[0], m.p[2]) < 1.1 && m.p[1] < 6; twig(m, dd, r.r(.10, .27), inner ? m.b + .22 : 9); } const e = br[br.length - 1]; twig(e, e.d, .2, 9);
    };
    for (let u = lerp(.75, .3, h), k = 0; u < L * .97; u += lerp(.46, .24, u / L) * r.r(.8, 1.2), k++) {
      const w = at(limb, u), [x, y] = basis(w.d), a = k * 2.39996 + r.r(-.3, .3), tail = u / L, len = lerp(1.65, .55, tail) * r.r(.75, 1.2) * lerp(1, .7, h), out = nrm(add(add(mul(x, cos(a)), y, sin(a) * .7 + .1), w.d, .75));
      const sub_ = path({ p: w.p, d: out, L: len, R: max(w.r * .55, .008), b0: w.b + .02, dur: .10, n: 12, wig: .45, wf: 2.8, trop: [0, .016, 0], f0: w.f, f1: w.f + .025 }); tube(sub_, lite ? 4 : 8, 0, 9);
      for (let v = .22, j = 0; v < len; v += .15 * r.r(.8, 1.25) * (lite ? 1.5 : 1), j++) { const m = at(sub_, v), [x2, y2] = basis(m.d), a2 = j * 2.39996 + k; branch(m, nrm(add(add(mul(x2, cos(a2)), y2, sin(a2) * .75 + .1), m.d, .8)), lerp(.62, .26, v / len) * r.r(.75, 1.2), j); }
      const e = sub_[sub_.length - 1]; branch(e, e.d, .3, 1);
    }
    const e = limb[limb.length - 1]; branch(e, e.d, .45, 2);
  }
  const e = T[T.length - 1]; for (let i = 0; i < 6; i++) twig(e, [cos(i), 1.2, sin(i)], .3, 9);
  return { wood, leaves, spurs, fruit, tips, T, segs, leaf, path, tube, at, leavesOn, r };
}
const TREE = {};
function buildTree() {
  const t = Object.assign(TREE, makeTree(73)), { leaf, path, tube, at, r } = t;
  // the twig the film looks at closely: at the edge of the crown, on the side of the camera
  let best = null; for (const q of t.tips) if (q.p[1] > 1.7 && q.p[1] < 2.9 && q.p[2] > .3 && q.p[2] < 3) { const s = -q.p[0] + q.p[2] * .35; if (!best || s > best.s2) best = { ...q, s2: s }; }
  const H = t.hero = { base: best.p }, tw = path({ p: best.p, d: [-.95, .12, .50], L: .36, R: .0030, b0: .90, dur: .06, n: 48, wig: .06, wf: 14, trop: [0, -.0035, 0], f0: best.f, f1: best.f }); tw.forEach((q, i) => { const s = q.s; q.r = .0030 * (1 - .45 * s / .36); for (const n of [.05, .10, .155, .21, .265, .315]) q.r += .0011 * exp(-pow((s - n) / .0042, 2)); }); tube(tw, 18, 0, 9); H.twig = tw; H.f = best.f;
  // drop ordinary leaves that would stand in front of it
  const c = at(tw, .2).p; const keep = t.leaves.filter(l => { const d = [l[0] - c[0], l[1] - c[1], l[2] - c[2]]; return !(d[2] > -.14 && abs(d[0]) < .8 && abs(d[1]) < .7 && l[7] > .3); }); t.leaves.length = 0; for (const l of keep) t.leaves.push(l);
  const L = (s, al, n, size, curl) => { al = [-al[0], al[1], al[2]]; n = [-n[0], n[1], n[2]]; const q = at(tw, s); leaf(q.p, al, n, size, .95, 9, best.f + .003, curl); return t.leaves.length - 1; };
  H.leaves = [L(.052, [-.55, -.85, .25], [-.25, .35, 1], .108, .55), L(.10, [.05, -1, .35], [.15, .3, 1], .118, .5), L(.155, [.35, .92, .30], [.1, -.35, 1], .100, .7), L(.21, [.42, -.95, .20], [.12, .22, 1], .125, .42), L(.265, [1, .55, .3], [-.35, .75, .8], .095, .8), L(.315, [.9, -.65, .5], [.3, .6, .9], .088, .7), L(.36, [1, -.15, .15], [0, .8, .7], .072, .6)];
  H.main = H.leaves[3]; H.node = at(tw, .10).p; H.node2 = at(tw, .265).p;
  const W = t.wood; W.mesh = mesh([[0, 4, new Float32Array(W.c)], [1, 4, new Float32Array(W.o)], [2, 4, new Float32Array(W.e)]], new Uint32Array(W.ix)); W.tris = W.ix.length / 3; W.c = W.o = W.e = W.ix = null;
  t.LV = new Float32Array(t.leaves.length * 16); t.leaves.forEach((l, i) => t.LV.set(l, i * 16)); t.nl = t.leaves.length;
  // flowers sit on short spurs, three or four together
  const F = []; for (const s of t.spurs) { if (s.death < 2) continue; const n = r() < .4 ? 3 : 2, a0 = r() * 6; for (let k = 0; k < n; k++) { const a = a0 + k * 2.1, d = nrm([cos(a) * .9 + r.r(-.4, .4), r.r(-.35, .75), sin(a) * .9 + r.r(-.4, .4)]); F.push(...s.p, .0215 * r.r(.85, 1.15), ...d, r(), s.b, s.f, r.r(.022, .036), r() * 6.28); } }
  t.FL = new Float32Array(F); t.nf = F.length / 12;
  const C = []; for (const s of t.fruit) for (const k of [0, 1]) C.push(...s.p, .0095 * r.r(.9, 1.1), r.r(-.5, .5), -1, r.r(-.5, .5), r(), s.b, s.f, r.r(.030, .045), 0); t.FR = new Float32Array(C); t.nc = C.length / 12;
}
// leaf meshes, coarse to fine: u across (-1..1), v along (0..1), third value 1 marks the stalk
function leafMeshes() {
  const make = (nx, ny, st) => { const g = grid(nx, ny, (u, v) => [u * 2 - 1, v, 0]); if (st) { const b = g.a.length / 3, s = grid(st, st * 2, (u, v) => [u, v, 1]); g.a.push(...s.a); g.ix.push(...s.ix.map(i => i + b)); } return mesh([[0, 3, new Float32Array(g.a)]], new Uint32Array(g.ix)); };
  return [make(1, 2, 0), make(2, 5, 0), make(8, 18, 5), make(110, 220, 12)];
}
// one flower: five petals, stamens, style, cup and stalk. Values: u, v, angle, kind (0 petal, 1 stamen, 2 anther, 3 style, 4 cup, 5 stalk), random
function flowerMesh(lv) {
  const a = [], b = [], ix = [], r = Rng(4), put = (nx, ny, f) => { const g = grid(nx, ny, (u, v) => [u, v]), o = a.length / 4; for (let i = 0; i < g.a.length; i += 2) { const [x, y] = f(g.a[i], g.a[i + 1]); a.push(...x); b.push(y); } ix.push(...g.ix.map(i => i + o)); };
  const [pu, pv] = [[1, 2], [6, 7], [26, 30]][lv]; for (let i = 0; i < 5; i++) { const q = r(); put(pu, pv, (u, v) => [[u * 2 - 1, v, i * PI * .4, 0], q]); }
  if (lv) { const n = lv > 1 ? 26 : 12; for (let i = 0; i < n; i++) { const q = r(), an = i * 2.39996; put(lv > 1 ? 6 : 2, lv > 1 ? 10 : 2, (u, v) => [[u, v, an, 1], q]); put(lv > 1 ? 8 : 3, lv > 1 ? 6 : 2, (u, v) => [[u, v, an, 2], q]); } put(5, 5, (u, v) => [[u, v, 0, 3], 0]); put(10, 5, (u, v) => [[u, v, 0, 4], 0]); }
  if (lv) put(lv > 1 ? 7 : 3, 6, (u, v) => [[u, v, 0, 5], 0]);
  return mesh([[0, 4, new Float32Array(a)], [1, 1, new Float32Array(b)]], new Uint32Array(ix));
}
const sphereMesh = (nx, ny) => { const g = grid(nx, ny, (u, v) => { const a = u * PI * 2, b = v * PI; return [cos(a) * sin(b), cos(b), sin(a) * sin(b)]; }); return mesh([[0, 3, new Float32Array(g.a)]], new Uint32Array(g.ix)); };


