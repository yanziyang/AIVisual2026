// Plant and stone meshes. Each vertex: position 3, normal 3, texture 2, layer, sway, shade, spare = 12 floats.
// layer 0-11 = leaf atlas; 20 = bark, 21 = rock, 22 = mossy wood.
class Mesh {
  constructor() { this.v = []; this.i = []; this.flat = false; }
  vert(p, n, u, v, layer, sway = 0, shade = 1, x = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, layer, sway, shade, x); return this.v.length / 12 - 1; }
  // a leaf: strip along a path of points, `side` across; folded a little along the middle
  strip(path, width, layer, o = {}) {
    const n = path.length - 1, fold = o.fold ?? .18, k0 = o.sway0 ?? 0, k1 = o.sway1 ?? 1, rows = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = path[max(0, i - 1)], b = path[min(n, i + 1)], d = nrm(sub(b, a)), s = o.sideAt ? o.sideAt(t) : o.side || nrm(cross(d, [0, 1, 0])), nn = nrm(cross(s, d)), w = width * (o.wAt ? o.wAt(t) : 1) / 2, sw = lerp(k0, k1, t * t), sh = o.shade ?? 1, v = lerp(o.v0 ?? .0, o.v1 ?? 1, t);
      const L = nrm(add(nn, s, -fold)), R = nrm(add(nn, s, fold)), up = mul(nn, fold * w);
      const a0 = this.vert(add(add(path[i], s, -w), up), L, 0, v, layer, sw, sh), a1 = this.flat ? 0 : this.vert(path[i], nn, .5, v, layer, sw, sh), a2 = this.vert(add(add(path[i], s, w), up), R, 1, v, layer, sw, sh);
      rows.push(this.flat ? [a0, a2] : [a0, a1, a2]);
    }
    for (let i = 0; i < n; i++) for (const q of this.flat ? [0] : [0, 1]) { const [a, b, c, d] = [rows[i][q], rows[i][q + 1], rows[i + 1][q], rows[i + 1][q + 1]]; this.i.push(a, b, d, a, d, c); }
  }
  tube(path, radius, sides, layer, o = {}) {
    const n = path.length - 1; let u = null; const rings = []; let len = 0;
    for (let i = 0; i <= n; i++) {
      const d = nrm(sub(path[min(n, i + 1)], path[max(0, i - 1)])); if (!u) u = nrm(cross(abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)); u = nrm(sub(u, mul(d, dot(u, d)))); const w = cross(d, u); if (i) len += dist(path[i], path[i - 1]); const ring = [];
      for (let j = 0; j <= sides; j++) { const a = j / sides * 2 * PI, k = o.bump ? o.bump(i / n, a) : 1, r = radius(i / n) * k, q = add(mul(u, cos(a)), w, sin(a)); ring.push(this.vert(add(path[i], q, r), q, j / sides * (o.ur || 1), len * (o.vr || .5), layer, (o.sway || 0) * pow(i / n, 2), o.shade ?? 1)); }
      rings.push(ring);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j], d = rings[i + 1][j + 1]; this.i.push(a, c, b, b, c, d); }
  }
  upload(name) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(new Float32Array(this.v));
    [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); });
    buffer(new Uint32Array(this.i), gl.ELEMENT_ARRAY_BUFFER); let R = 0; for (let i = 0; i < this.v.length; i += 12) R = max(R, hypot(this.v[i], this.v[i + 1], this.v[i + 2]));
    gl.bindVertexArray(null); return { vao, n: this.i.length, R, tris: this.i.length / 3, name };
  }
}
// an arching leaf stalk: starts along `dir`, falls over under its own weight
const arch = (p, dir, len, droop, n) => { const out = [p]; let d = nrm(dir), q = p; for (let i = 0; i < n; i++) { d = nrm(add(d, [0, -1, 0], droop * (i + .6) / n)); q = add(q, d, len / n); out.push(q); } return out; };
const round3 = (a, e) => [cos(a) * cos(e), sin(e), sin(a) * cos(e)];
const HERO = { at: [-2.6, 4.6, 33] }; HERO.stem = arch([-.75, -.30, .05], [1, 1.15, 0], .62, .35, 8); HERO.path = arch(HERO.stem[8], [1, .05, 0], .44, .62, 16); HERO.tip = add(HERO.at, HERO.path[16]);
const PLANTS = {};
function buildPlants() {
  const def = (name, f, lods = [1]) => { PLANTS[name] = lods.map((k, l) => { const m = new Mesh(), r = Rng(hashText(name)); m.flat = k < .35; f(m, r, k); return m.upload(name + l); }); };
  const fern = (N, len, wid, layer, rise, droop) => (m, r, k) => { const n = round(N * k); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r.r(-.2, .2), t = i / n, e = lerp(rise, .25, t) + r.r(-.1, .1), l = len * r.r(.75, 1.1) * (.65 + .35 * t); m.strip(arch([0, 0, 0], round3(a, e), l, droop * r.r(.8, 1.2), max(k < .3 ? 3 : 4, round(9 * k))), l * wid, layer, { side: [-sin(a), 0, cos(a)], fold: .22, sway1: .55, shade: .8 + .2 * (1 - t) }); } };
  def('fern', fern(17, 1, .44, LEAF.fern, 1.25, .42), [1, .5, .22]); def('fernSmall', fern(9, .55, .46, LEAF.fern, 1.0, .5), [1, .5, .25]);
  const bigLeaf = (N, stalk, len, wid, layer, tilt, o = {}) => (m, r, k) => { const n = round(N * max(k, .7)); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r.r(-.3, .3), e = lerp(1.35, .55, i / n) + r.r(-.12, .12), s = stalk * r.r(.65, 1.1), P = arch([0, 0, 0], round3(a, e), s, .22, 5), end = P[5], d = nrm(sub(end, P[4])), l = len * r.r(.75, 1.15); if (k > .3) m.tube(P, t => .018 * stalk * (1.2 - .6 * t) + .004, k < 1 ? 3 : 5, 23, { sway: .2 }); m.strip(arch(end, add([d[0], 0, d[2]], [0, 1, 0], tilt), l, o.droop ?? .35, k < .3 ? 2 : k < 1 ? 4 : 8), l * wid, layer, { side: [-sin(a), r.r(-.2, .2), cos(a)], fold: o.fold ?? .14, sway0: .2, sway1: .7 }); } };
  def('monstera', bigLeaf(9, .75, .62, .86, LEAF.monstera, -.1), [1, .5, .25]); def('heart', bigLeaf(10, .8, .66, .72, LEAF.heart, -.35), [1, .5, .25]);
  def('banana', bigLeaf(9, 1.2, 2.3, .27, LEAF.banana, 1.3, { droop: .42, fold: .28 }), [1, .5, .25]);
  def('heliconia', (m, r, k) => { bigLeaf(8, .9, 1.15, .28, LEAF.banana, 1.4, { droop: .3, fold: .25 })(m, r, k); for (let i = 0; i < 4; i++) { const a = r.r(0, 6.3), P = arch([0, 0, 0], round3(a, 1.25), r.r(1.1, 1.6), .12, 5); m.tube(P, () => .014, 4, 23, { sway: .2 }); m.strip([P[5], add(P[5], [cos(a) * .10, .28, sin(a) * .10]), add(P[5], [cos(a) * .26, .52, sin(a) * .26])], .34, LEAF.flower, { side: nrm([-sin(a), .1, cos(a)]), fold: .3, sway0: .2, sway1: .3 }); } }, [1, .5, .25]);
  def('grass', (m, r, k) => { for (let i = 0; i < round(6 * k); i++) { const a = r.r(0, 6.3); m.strip(arch([r.r(-.1, .1), 0, r.r(-.1, .1)], round3(a, 1.2), .7, .3, 3), .45, LEAF.grass, { side: [-sin(a), 0, cos(a)], sway1: .7, v0: .02 }); } }, [1, .5, .25]);
  // the leaf of the first shot: its path is known, so drops can sit on it
  def('hero', m => { m.tube(HERO.stem, () => .006, 8, 23, { sway: 0 }); m.strip(HERO.path, .36, LEAF.heart, { side: nrm([.35, .12, -1]), fold: .20, sway0: 0, sway1: 1 }); for (const [y, l, w] of [[-.35, .55, .16], [.28, .62, .18]]) { const P = arch([-.62, y, .1], [1, .6, .2], l, .7, 9); m.strip(P, w, LEAF.fern, { side: nrm([.2, .3, -1]), sway1: 1 }); } });
  // hanging things: origin at the top
  const hang = (layer, w, n) => (m, r, k) => { for (let i = 0; i < round(n * k); i++) { const a = r.r(0, 6.3), x = r.r(-.5, .5), z = r.r(-.18, .18), len = r.r(.45, 1), rep = max(1, round(len * 3)), pts = [...Array(rep * 2 + 1)].map((_, j) => { const t = j / (rep * 2); return [x + .06 * sin(t * 9 + i), .02 - t * len, z + .05 * cos(t * 7 + i * 2)]; }); for (let q = 0; q < rep; q++) m.strip(pts.slice(q * 2, q * 2 + 3).reverse(), w, layer, { side: [cos(a), 0, sin(a)], fold: .15, sway0: pow((q + 1) / rep, 1.5) * .8, sway1: pow(q / rep, 1.5) * .8, shade: .9 }); } };
  def('vines', hang(LEAF.vine, .15, 15), [1, .5, .25]); def('beard', hang(LEAF.moss, .22, 9), [1, .5, .25]);
  def('liana', (m, r) => { for (let i = 0; i < 5; i++) { const x = r.r(-.05, .05), z = r.r(-.05, .05), b = r.r(-.05, .05); m.tube([...Array(31)].map((_, j) => { const t = j / 30; return [x + b * sin(t * PI) + .007 * sin(t * 11 + i) + .003 * sin(t * 27 + i * 2), -t, z + .008 * cos(t * 9 + i) + .003 * cos(t * 23 + i)]; }), () => r.r(.0015, .0028), 5, 20, { sway: .5, vr: 8 }); } });
  // trees: trunk, two orders of boughs, leafy twigs at the ends; built at real size, crown at the top
  const tree = (H, R, layer, o) => (m, r, k) => {
    const lean = [r.r(-1, 1) * o.lean, 0, r.r(-1, 1) * o.lean], at = t => [lean[0] * t * t * H + .25 * sin(t * 5 + 1), t * H, lean[2] * t * t * H + .25 * cos(t * 4)], r0 = o.r, fin = o.fins || 0, wood = k < .3 ? 5 : k < 1 ? 8 : 18;
    m.tube([...Array(15)].map((_, i) => { const p = at(i / 14 * .92); if (!i) p[1] = -1.5; return p; }), t => r0 * (1 - .62 * t) * (1 + 1.1 * exp(-t * 16)), wood, 20, { ur: max(1, round(r0 * 3)), vr: .33, bump: (t, a) => 1 + fin * exp(-t * 11) * pow(abs(cos(a * 2.5 + 1)), 5) + .06 * sin(a * 3 + t * 9) });
    const tips = [], nb = o.boughs; for (let i = 0; i < nb; i++) {
      const t0 = lerp(o.first, .92, pow((i + .5) / nb, .8)), p = at(t0), a = i * 2.39996 + r.r(-.3, .3), l = R * (1.05 - .5 * pow((t0 - o.first) / (1 - o.first), 2)) * r.r(.75, 1.1), P = [p]; let d = round3(a, o.up + r.r(-.15, .2)), q = p; for (let j = 0; j < 7; j++) { d = nrm(add(add(d, [r.r(-.2, .2), 0, r.r(-.2, .2)]), [0, 1, 0], .05)); q = add(q, d, l / 7); P.push(q); }
      if (k > .3 || i % 2) m.tube(P, t => r0 * .30 * (1 - .8 * t), k < 1 ? 4 : 7, 20, { vr: .5, sway: .05 });
      for (let j = 2; j <= 7; j++) for (let s = 0; s < 2; s++) { const b = P[j], a2 = a + (s ? 1 : -1) * r.r(.4, 1.3), l2 = l * r.r(.22, .4), e = add(b, round3(a2, r.r(-.05, .55)), l2); if (k === 1) m.tube([b, add(mix3(b, e, .5), [0, .1, 0]), e], t => r0 * .07 * (1 - .7 * t), 4, 20, { sway: .1 }); tips.push([mix3(b, e, .6), a2], [e, a2]); }
      tips.push([P[7], a]);
    }
    const per = max(2, round(o.per * k)); for (const [p, a] of tips) for (let i = 0; i < per; i++) { const a1 = r.r(0, 6.3), e = r.r(-.35, .75), b = add(p, [r.r(-1, 1) * o.puff, r.r(-.6, .6) * o.puff, r.r(-1, 1) * o.puff]), l = o.leaf * r.r(.8, 1.25) * (k < .3 ? 2.0 : k < 1 ? 1.4 : 1); m.strip(arch(b, round3(a1, e), l, .35, k < .3 ? 1 : 2), l * .52, layer, { side: nrm([-sin(a1), r.r(-.5, .5), cos(a1)]), sway0: .12, sway1: .3, fold: .2, shade: .85 }); }
  };
  def('treeA', tree(24, 8.5, LEAF.twig, { r: .62, lean: .10, fins: 1.5, first: .52, boughs: 11, up: .45, per: 7, puff: .75, leaf: 1.15 }), [1, .45, .18]);
  def('treeB', tree(18, 6.5, LEAF.twig2, { r: .40, lean: .16, fins: .7, first: .42, boughs: 11, up: .35, per: 7, puff: .65, leaf: 1.0 }), [1, .45, .18]);
  def('treeC', tree(33, 11, LEAF.twig2, { r: .85, lean: .05, fins: 2.0, first: .66, boughs: 10, up: .30, per: 8, puff: .9, leaf: 1.3 }), [1, .45, .18]);
  def('bush', (m, r, k) => { for (let i = 0; i < 8; i++) { const a = i * 2.4, P = arch([0, 0, 0], round3(a, r.r(.5, 1.3)), r.r(.8, 1.5), .15, 3); m.tube(P, t => .02 * (1.2 - t), 3, 20, { sway: .1 }); for (let j = 0; j < round(9 * k); j++) { const b = add(P[1 + (j % 3)], [r.r(-.3, .3), r.r(-.1, .4), r.r(-.3, .3)]), a1 = r.r(0, 6.3), l = r.r(.5, .85) * (k < 1 ? 1.35 : 1); m.strip(arch(b, round3(a1, r.r(-.1, .9)), l, .3, 2), l * .5, i & 1 ? LEAF.twig : LEAF.twig2, { side: nrm([-sin(a1), r.r(-.4, .4), cos(a1)]), sway0: .15, sway1: .4 }); } } }, [1, .45, .2]);
  const palm = (H, r0, N, len, wid, layer, droop, rise) => (m, r, k) => { const b = r.r(.5, 1.4), at = t => [b * t * t, t * H - (t ? 0 : .6), .3 * sin(t * 3)]; m.tube([...Array(12)].map((_, i) => at(i / 11)), t => r0 * (1.25 - .35 * t + .6 * exp(-t * 14)), k < 1 ? 6 : 12, layer === LEAF.fern ? 22 : 20, { vr: 1.2, bump: t => 1 + .06 * sin(t * H * 22) }); const top = at(1); for (let i = 0; i < round(N * (k < 1 ? .8 : 1)); i++) { const a = i * 2.39996, t = i / N, e = lerp(1.25, rise, t) + r.r(-.12, .12), l = len * r.r(.85, 1.1); m.strip(arch(top, round3(a, e), l, droop, k < .3 ? 4 : k < 1 ? 6 : 12), l * wid, layer, { side: [-sin(a), 0, cos(a)], fold: layer === LEAF.fern ? .12 : .34, sway0: .1, sway1: .8, shade: .8 + .2 * (1 - t) }); } };
  def('palm', palm(9, .15, 18, 3.4, .42, LEAF.palm, .42, -.15), [1, .5, .25]); def('palmLow', palm(1.2, .10, 13, 2.4, .5, LEAF.palm, .34, .15), [1, .5, .25]); def('treeFern', palm(4.2, .16, 19, 2.6, .46, LEAF.fern, .36, .10), [1, .5, .25]);
  def('bromeliad', (m, r, k) => { for (let i = 0; i < 22 * k; i++) { const a = i * 2.39996, t = i / 22; m.strip(arch([0, 0, 0], round3(a, lerp(1.3, .3, t)), r.r(.32, .46), .4, 4), .055, t < .3 ? LEAF.flower : LEAF.banana, { side: [-sin(a), 0, cos(a)], fold: .4, sway1: .1, v0: t < .3 ? .45 : .2, v1: t < .3 ? .6 : 1, wAt: t => 1 - t * t * .8 }); } });
  for (let q = 0; q < 4; q++) def('rock' + q, (m, r, k) => { const n = round(34 * k), s = q * 9.1; const P = (i, j) => { const a = i / n * 2 * PI, e = (j / n - .5) * PI, d = [cos(a) * cos(e), sin(e), sin(a) * cos(e)]; let R = 1; for (let c = 0; c < 9; c++) { const g = nrm([hash(c, q, 1) - .5, hash(c, q, 2) - .5, hash(c, q, 3) - .5]), h = dot(d, g); R = min(R, (.62 + .25 * hash(c, q, 4)) / max(h, .01)); } R *= .86 + .28 * fbm3(d[0] * 1.6 + s, d[1] * 1.6, d[2] * 1.6, 3) + .10 * (fbm3(d[0] * 6 + s, d[1] * 6, d[2] * 6, 3) - .5); return [d[0] * R * 1.15, d[1] * R * .8, d[2] * R]; }; const id = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = .5, a = P(i - e, j), b = P(i + e, j), c = P(i, max(j - e, .01)), d = P(i, min(j + e, n - .01)); id.push(m.vert(P(i % n, clamp(j, .001, n - .001)), nrm(cross(sub(d, c), sub(b, a))), i / n, j / n, 21)); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = id[j * (n + 1) + i], b = a + 1, c = a + n + 1; m.i.push(a, c, b, b, c, c + 1); } }, [1, .4, .2]);
}
const hashText = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h >>> 0; };
