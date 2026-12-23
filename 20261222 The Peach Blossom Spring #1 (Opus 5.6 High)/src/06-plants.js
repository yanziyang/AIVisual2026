// Trees are grown branch by branch. Each piece has a rank: far away, high ranks shrink to nothing while the
// remaining leaf cards grow, so detail fades continuously and nothing ever pops during the long take.
const LODK = 9, BLADEK = 6;
const Plants = (() => {
  const V = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function builder() {
    const prim = [];
    return {
      prim,
      tube(path, r0, r1, sides, rank, sway0, sway1, kind = 0, v0 = 0) {
        const c = [], o = [], n = [], uv = [], m = [], idx = []; let L = v0;
        for (let i = 0; i < path.length; i++) { const p = path[i], d = nrm(i < path.length - 1 ? V(path[i + 1], p, -1) : V(p, path[i - 1], -1)), a = nrm(crs(d, abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), b = crs(d, a), f = i / (path.length - 1), r = lerp(r0, r1, f); if (i) L += hypot(...V(p, path[i - 1], -1)); for (let s = 0; s <= sides; s++) { const q = s / sides * PI * 2, x = V([a[0] * cos(q), a[1] * cos(q), a[2] * cos(q)], b, sin(q)); c.push(...p); o.push(x[0] * r, x[1] * r, x[2] * r); n.push(...x); uv.push(s / sides * max(.25, r * 5), L); m.push(rank, lerp(.72, .9, f), kind, lerp(sway0, sway1, f)); } }
        for (let i = 0; i < path.length - 1; i++) for (let s = 0; s < sides; s++) { const k = i * (sides + 1) + s, e = k + sides + 1; idx.push(k, e, k + 1, k + 1, e, e + 1); }
        prim.push({ rank, c, o, n, uv, m, idx });
      },
      card(p, right, up, w, h, tile, rank, ao, nor, sway, kind = 1, ax = 0, ay = 0) { // ax, ay: where the anchor sits on the card
        const u0 = (tile % 4) / 4 + .004, v0 = (tile >> 2) / 2 + .006, du = .242, dv = .488, c = [], o = [], n = [], uv = [], m = [];
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = (x - ax) * w / 2, b = (y - ay) * h / 2; c.push(...p); o.push(right[0] * a + up[0] * b, right[1] * a + up[1] * b, right[2] * a + up[2] * b); n.push(...nor); uv.push(u0 + du * (x + 1) / 2, v0 + dv * (1 - (y + 1) / 2)); m.push(rank, ao, kind, sway); }
        prim.push({ rank, c, o, n, uv, m, idx: [0, 1, 2, 0, 2, 3] });
      },
      done() {
        prim.sort((a, b) => a.rank - b.rank); let nv = 0, ni = 0; prim.forEach(p => { nv += p.c.length / 3; ni += p.idx.length; });
        const g = { position: new Float32Array(nv * 3), aO: new Float32Array(nv * 3), aN: new Float32Array(nv * 3), aUv: new Float32Array(nv * 2), aM: new Float32Array(nv * 4) }, idx = new Uint32Array(ni), cut = []; let v = 0, i = 0;
        for (const p of prim) { g.position.set(p.c, v * 3); g.aO.set(p.o, v * 3); g.aN.set(p.n, v * 3); g.aUv.set(p.uv, v * 2); g.aM.set(p.m, v * 4); for (const k of p.idx) idx[i++] = k + v; v += p.c.length / 3; while (cut.length <= p.rank * 64) cut.push(0); cut[cut.length - 1] = i; }
        const A = {}; for (const k in g) A[k] = new THREE.BufferAttribute(g[k], g[k].length / nv); const upto = r => { let q = floor(r * 64) + 1; return q >= cut.length ? ni : max(cut[max(0, q)] || 0, cut[0]); }; for (let q = 1; q < cut.length; q++) if (!cut[q]) cut[q] = cut[q - 1];
        return { attr: A, index: new THREE.BufferAttribute(idx, 1), upto, tris: ni / 3 };
      },
    };
  }
  const bend = (o, d, len, n, R, up, wob) => { const p = [o]; let q = o, v = d; for (let i = 0; i < n; i++) { v = nrm([v[0] + R.r(-wob, wob), v[1] + up / n + R.r(-wob, wob), v[2] + R.r(-wob, wob)]); q = V(q, v, len / n); p.push(q); } return { p, v }; };
  const around = (d, ang, az) => { const a = nrm(crs(d, abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), b = crs(d, a), s = sin(ang), c = cos(ang); return nrm([d[0] * c + (a[0] * cos(az) + b[0] * sin(az)) * s, d[1] * c + (a[1] * cos(az) + b[1] * sin(az)) * s, d[2] * c + (a[2] * cos(az) + b[2] * sin(az)) * s]); };
  const rnd = R => { const z = R.r(-1, 1), a = R() * 6.283, s = sqrt(1 - z * z); return [cos(a) * s, z, sin(a) * s]; };

  function peach(seed) { // short leaning trunk, wide open crown, blossom along every twig
    const R = Rng(seed), B = builder(), twigs = [], tl = R.r(.75, 1.25), lean = R() * 6.28, t = bend([0, -.25, 0], nrm([cos(lean) * .35, 1, sin(lean) * .35]), tl + .25, 5, R, 0, .16); B.tube(t.p, .17, .115, 8, 0, 0, .02);
    const N = R() < .5 ? 3 : 4, top = t.p[5];
    for (let i = 0; i < N; i++) { const a = bend(top, around(nrm([t.v[0] * .4, 1, t.v[2] * .4]), R.r(.72, 1.05), i / N * 6.283 + R.r(-.4, .4)), R.r(1.5, 2.1), 6, R, .55, .2); B.tube(a.p, .1, .045, 6, .0, .02, .18);
      for (let j = 0; j < 5; j++) { const k = 2 + j * .9, o = a.p[min(6, round(k))], b = bend(o, around(a.v, R.r(.45, 1.1), j * 2.4 + R()), R.r(.8, 1.45), 5, R, .5, .2); B.tube(b.p, .042, .016, 4, .02 + .1 * R(), .18, .5);
        for (let l = 0; l < 6; l++) { const q = b.p[min(5, 1 + round(l * .8))], c = bend(q, around(b.v, R.r(.3, 1.2), l * 2.4 + R()), R.r(.45, .85), 2, R, .35, .18); B.tube(c.p, .014, .005, 3, .5 + .5 * R(), .5, .9); twigs.push(c); } twigs.push(b); } }
    const C = [0, tl + 1.35, 0]; for (const w of twigs) { const L = w.p.length - 1; for (let i = 0; i < 5; i++) { const f = (i + R()) / 5 * L, a = floor(f), p = V(w.p[a].map((v, k) => lerp(v, w.p[min(L, a + 1)][k], f - a)), rnd(R), .04), dir = nrm(V(V(w.p[L], w.p[0], -1), rnd(R), .22)), up = nrm(crs(dir, rnd(R))), out = V(p, C, -1), ro = hypot(out[0] / 2.5, out[1] / 1.7, out[2] / 2.5), s = R.r(.42, .66); B.card(p, dir, up, s * 1.1, s, R() < .5 ? 0 : 1, pow(R(), 1.0), clamp(.45 + .6 * ro + .12 * out[1], .35, 1.08), nrm(V(nrm(out), [0, .55, 0])), .75, 2); } }
    return B.done();
  }
  function broad(seed, o) { // general broadleaf: o.h trunk, o.s spread, tile
    const R = Rng(seed), B = builder(), t = bend([0, -.4, 0], [R.r(-.1, .1), 1, R.r(-.1, .1)], o.h + .4, 6, R, .1, .09); B.tube(t.p, o.r, o.r * .6, 8, 0, 0, .05); const tw = [], C = [t.p[6][0], o.h + o.s * .55, t.p[6][2]];
    for (let i = 0; i < o.n; i++) { const f = 3 + 3 * i / o.n, st = t.p[round(f)], a = bend(st, around([0, 1, 0], R.r(.35, 1.05), i * 2.4 + R() * .5), o.s * R.r(.75, 1.1), 5, R, .5, .15); B.tube(a.p, o.r * .42, o.r * .12, 5, .01, .05, .35); for (let j = 0; j < 5; j++) { const b = bend(a.p[1 + round(j * .8)], around(a.v, R.r(.4, 1.2), j * 2.4 + R()), o.s * R.r(.35, .6), 3, R, .3, .15); B.tube(b.p, o.r * .13, .01, 3, .1 + .3 * R(), .35, .7); tw.push(b); } }
    for (const w of tw) for (let i = 0; i < o.c; i++) { const p = V(w.p[1 + (R() * 3 | 0)], rnd(R), o.s * .16), out = V(p, C, -1), ro = hypot(...out) / o.s, n = nrm(V(nrm(out), [0, .5, 0])), r = nrm(crs(rnd(R), n)), u = nrm(V(crs(n, r), rnd(R), .5)), s = o.k * R.r(.75, 1.25); B.card(p, r, u, s, s, o.tile, R(), clamp(.32 + .55 * ro + .10 * out[1] / o.s, .25, 1.05), n, .6); }
    return B.done();
  }
  function willow(seed) {
    const R = Rng(seed), B = builder(), t = bend([0, -.4, 0], [R.r(-.2, .2), 1, R.r(-.2, .2)], 3.2, 6, R, .1, .12); B.tube(t.p, .3, .19, 8, 0, 0, .05);
    for (let i = 0; i < 7; i++) { const a = bend(t.p[4 + i % 3], around([0, 1, 0], R.r(.3, .85), i * 2.4 + R()), R.r(2.2, 3.2), 6, R, .3, .14); B.tube(a.p, .12, .03, 5, .01, .05, .4); for (let j = 0; j < 11; j++) { const q = a.p[2 + (j % 5)], p = V(q, rnd(R), .55), az = R() * 6.28, r = [cos(az), 0, sin(az)], h = R.r(1.6, 3.3), n = nrm([p[0] * .6 + r[2] * .4, .45, p[2] * .6 - r[0] * .4]); B.card(p, r, [0, 1, 0], h * .42, h, 4, R(), R.r(.6, 1.05), n, 1.5, 1, 0, .92); } }
    return B.done();
  }
  function bamboo(seed) { // a clump of culms
    const R = Rng(seed), B = builder(), N = 11;
    for (let i = 0; i < N; i++) { const a = R() * 6.28, r = sqrt(R()) * 1.15, h = R.r(6.5, 10), o = [cos(a) * r, -.2, sin(a) * r], d = nrm([cos(a) * .10, 1, sin(a) * .10]), p = []; const cu = R.r(.6, 1.7); for (let k = 0; k <= 9; k++) { const f = k / 9; p.push([o[0] + d[0] * h * f + cos(a) * cu * f * f * f, o[1] + h * f - cu * .5 * f * f * f, o[2] + d[2] * h * f + sin(a) * cu * f * f * f]); } const rk = i / N * .5; B.tube(p, .052, .012, 5, rk, 0, 1.5, -1, R()); for (let k = 0; k < 25; k++) { const f = R.r(.28, 1), q = f * 9, m = floor(min(8.99, q)), c = V(p[m].map((v, z) => lerp(v, p[m + 1][z], q - m)), rnd(R), .3), az = R() * 6.28, rr = [cos(az), R.r(-.25, .25), sin(az)], s = R.r(.65, 1.1), n = nrm([cos(az + 1.57) * .5 + cos(a) * .4, .7, sin(az + 1.57) * .5 + sin(a) * .4]); B.card(c, rr, nrm([R.r(-.3, .3), 1, R.r(-.3, .3)]), s, s, 3, R(), .5 + .5 * f, n, .4 + f * 1.4, 1, 0, .7); } }
    return B.done();
  }
  function pine(seed) {
    const R = Rng(seed), B = builder(), h = R.r(5, 7), t = bend([0, -.4, 0], [R.r(-.25, .25), 1, R.r(-.25, .25)], h, 8, R, .1, .13); B.tube(t.p, .22, .06, 7, 0, 0, .15);
    for (let i = 0; i < 13; i++) { const f = .36 + .62 * i / 12, q = f * 8, m = min(7, floor(q)), o = t.p[m].map((v, z) => lerp(v, t.p[m + 1][z], q - m)), L = 2.5 * (1 - f * .72) * R.r(.7, 1.2), a = bend(o, around([0, 1, 0], R.r(1.25, 1.55), i * 2.4), L, 4, R, .35, .12); B.tube(a.p, .06 * (1.2 - f), .014, 4, .04, .1, .3); for (let j = 0; j < 11; j++) { const p = V(a.p[1 + (j % 4)], [R.r(-.4, .4), R.r(-.02, .2), R.r(-.4, .4)]), az = R() * 6.28, s = R.r(.6, .95); B.card(p, [cos(az), 0, sin(az)], nrm([R.r(-.5, .5), .75, R.r(-.5, .5)]), s, s * .8, 5, R(), R.r(.6, 1), nrm([p[0] * .3, 1, p[2] * .3]), .3); } }
    return B.done();
  }
  function fern(seed) { const R = Rng(seed), B = builder(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + R() * .4, r = [-sin(a), 0, cos(a)], u = nrm([cos(a) * .9, .75, sin(a) * .9]); B.card([0, 0, 0], r, u, .8, .8, 7, i / 6, .8, nrm([cos(a) * -.3, 1, sin(a) * -.3]), .25, 1, 0, -.95); } return B.done(); }
  function hang(seed) { const R = Rng(seed), B = builder(); for (let i = 0; i < 7; i++) { const x = R.r(-.7, .7), h = R.r(.4, 1.7); B.card([x, R.r(-.25, .25), R.r(-.05, .12)], nrm([1, 0, R.r(-.4, .4)]), [0, 1, 0], .30 + h * .18, h, 4, i / 7, R.r(.5, .85), [0, .3, 1], .35, 1, 0, .95); } return B.done(); }

  function blades(o) { // grass-like clump of real blades
    const R = Rng(o.seed), P = [], N = [], B = [], C = [], I = [], cut = [], W2 = [];
    for (let i = 0; i < o.n; i++) { const a = R() * 6.28, r = sqrt(R()) * o.rad, x = cos(a) * r, z = sin(a) * r, h = R.r(.55, 1) * o.h, w = R.r(.7, 1.2) * o.w, f = R() * 6.28, dx = cos(f), dz = sin(f), ln = R.r(.05, .5) * h * o.lean, rk = (i + .5) / o.n, k = P.length / 3, fl = o.fl && R() < o.fl, c = R.pick(o.col).map(v => v * R.r(.85, 1.15)); const seg = o.seg || 3;
      for (let s = 0; s <= seg; s++) { const g = s / seg, ww = w * (1 - pow(g, 1.6)) * (g < .1 ? .7 : 1); const px = x + dx * ln * g * g, pz = z + dz * ln * g * g, py = h * (g - .18 * o.lean * g * g); for (const q of s === seg ? [0] : [-1, 1]) { P.push(px - dz * ww * q, py - .03, pz + dx * ww * q); W2.push(-dz * ww * q, dx * ww * q); N.push(dx * .4 - dz * q * .5, .5, dz * .4 + dx * q * .5); B.push(g, rk, g, 0); C.push(...c.map((v, j) => v * lerp(.75, o.tip ? o.tip[j] : 1.2, g))); } }
      for (let s = 0; s < seg - 1; s++) { const q = k + s * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } I.push(k + seg * 2 - 2, k + seg * 2 - 1, k + seg * 2);
      if (fl) { const e = P.length / 3, y = h * (1 - .18 * o.lean) + .005, fx = x + dx * ln, fz = z + dz * ln, fc = R.pick(o.fc), s = R.r(.016, .028); for (let q = 0; q < 5; q++) { const b = q * 1.2566; P.push(fx, y, fz, fx + cos(b - .5) * s, y + s * .35, fz + sin(b - .5) * s, fx + cos(b + .5) * s, y + s * .35, fz + sin(b + .5) * s); for (let u = 0; u < 3; u++) { W2.push(0, 0); N.push(0, 1, 0); B.push(1, rk, 1, 1); C.push(...(u ? fc : [.75, .55, .12])); } I.push(e + q * 3, e + q * 3 + 1, e + q * 3 + 2); } } cut.push(I.length); }
    const A = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); return { attr: { position: A(P, 3), normal: A(N, 3), aB: A(B, 4), aC: A(C, 3), aW2: A(W2, 2) }, index: new THREE.BufferAttribute(new Uint16Array(I), 1), tris: I.length / 3, cut: k => cut[clamp(Math.ceil(k * o.n), 1, o.n) - 1] };
  }

  const S = {}, items = new Map(), meshes = [];
  function grow() {
    S.peach = [11, 23, 37].map(peach); S.broad = [broad(3, { h: 3.4, s: 2.9, r: .2, n: 8, c: 9, k: 1.0, tile: 2 }), broad(9, { h: 4.6, s: 3.3, r: .24, n: 8, c: 9, k: 1.1, tile: 2 })]; S.shrub = [broad(5, { h: .35, s: 1.1, r: .05, n: 7, c: 4, k: .6, tile: 2 })]; S.mulberry = [broad(14, { h: 1.0, s: 1.25, r: .11, n: 7, c: 6, k: .56, tile: 6 })];
    S.willow = [willow(4), willow(8)]; S.bamboo = [bamboo(6), bamboo(12)]; S.pine = [pine(2), pine(7)]; S.fern = [fern(3)]; S.hang = [hang(5)];
    const G = [[.085, .16, .03], [.11, .19, .035], [.135, .215, .05], [.07, .135, .03]];
    S.grass = [blades({ seed: 1, n: 44, rad: .42, h: .27, w: .0085, lean: 1.1, col: G }), blades({ seed: 2, n: 40, rad: .42, h: .24, w: .0085, lean: 1.2, col: G, fl: .10, fc: [[.85, .84, .80], [.80, .66, .10], [.42, .30, .66], [.85, .52, .62]] })];
    S.reed = [blades({ seed: 3, n: 18, rad: .5, h: 1.7, w: .014, lean: .7, col: [[.16, .20, .06], [.20, .22, .08], [.12, .17, .05]], seg: 4, tip: [1.7, 1.45, 1.3] })];
    S.rice = [blades({ seed: 4, n: 11, rad: .06, h: .34, w: .007, lean: .8, col: [[.16, .30, .05], [.20, .34, .06]] })]; S.wheat = [blades({ seed: 5, n: 24, rad: .34, h: .62, w: .008, lean: .5, col: [[.15, .25, .05], [.19, .28, .07], [.12, .21, .05]], tip: [1.6, 1.3, 1.0] })];
    S.veg = [blades({ seed: 6, n: 16, rad: .17, h: .24, w: .035, lean: 1.6, col: [[.12, .24, .05], [.16, .28, .07]] })];
  }
  const cellOf = { grass: 9, rice: 14, wheat: 14, veg: 14, reed: 20 };
  function add(sp, x, y, z, s, R, far = 55, tint, yaw) { const l = S[sp], v = R() * l.length | 0, c = cellOf[sp] || (far === 48 || far === 60 ? far : 21), k = sp + v + ',' + floor(x / c) + ',' + floor(z / c); let e = items.get(k); if (!e) items.set(k, e = { sp, g: l[v], a: [], r: [] }); e.a.push(x, y, z, s); e.r.push(yaw ?? R() * 6.283, R(), tint ?? R(), far); }
  function build(scene) {
    for (const e of items.values()) {
      const g = new THREE.InstancedBufferGeometry(); for (const k in e.g.attr) g.setAttribute(k, e.g.attr[k]); g.setIndex(e.g.index); const n = e.a.length / 4; g.instanceCount = n;
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(e.a), 4)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(e.r), 4));
      const bb = new THREE.Box3(), hgt = e.g.upto ? 10 : 1.5; let ms = 0, mn = 9; for (let i = 0; i < n; i++) { const p = e.a.slice(i * 4, i * 4 + 4), s = p[3]; ms = max(ms, s); mn = min(mn, s); bb.expandByPoint(V3(p[0], p[1], p[2])); } const flat = bb.clone(), w = e.g.upto ? 4 * ms : .6; bb.min.addScalar(-w); bb.max.add(V3(w, hgt * ms, w)); const sph = bb.getBoundingSphere(new THREE.Sphere()), mid = sph.center.clone(); sph.center.set(0, 0, 0); g.boundingSphere = sph;
      const m = new THREE.Mesh(g, e.g.upto ? Mats.tree : Mats.blade); m.position.copy(mid); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData = { plant: 1, tree: !!e.g.upto, sp: e.sp, g: e.g, box: flat, ms, far: e.r[3], z: (flat.min.z + flat.max.z) / 2 }; scene.add(m); meshes.push(m);
    }
  }
  const q = V3();
  function lod(cam, keepK) { for (const m of meshes) { const u = m.userData; const d = u.box.distanceToPoint(q.set(cam.x, clamp(cam.y, u.box.min.y, u.box.max.y), cam.z)); u.d = d; if (u.tree) m.geometry.setDrawRange(0, u.g.upto(clamp(LODK / max(1, d) * u.ms, .03, 1) * keepK)); else m.geometry.setDrawRange(0, u.g.cut(clamp(BLADEK / max(1, d), .10, 1))); u.near = u.tree ? d < 6.5 / U.uFog.value.x : d < u.far; } }
  return { grow, add, build, lod, meshes, S };
})();
