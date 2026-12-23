// The film: 17 shots. Each has setup() (ground, ants, props) and frame(t) (camera, light, focus, titles).
// The action is filmed "in slow motion": ants move about four times slower than in life, except in the time-lapse.
const SHOTS = [], TAU = 2 * PI;
const rect = (c, u, v, col, k = 1) => ({ c, u, v, col: mul(col, k) });
const WINDOW = (k = 1, c = [-420, 260, 620], col = [1, .97, .9]) => ({ c, u: [330, 0, 240], v: [0, 330, 0], col: mul(col, 5 * k) });
const hand = (t, s, k = .02) => [k * wob(t * .35, s), k * wob(t * .3, s + 5), k * wob(t * .25, s + 9)];
const mixCam = (a, b, k) => ({ eye: mix3(a.eye, b.eye, k), at: mix3(a.at, b.at, k), fov: lerp(a.fov, b.fov, k), focus: lerp(a.focus, b.focus, k), ap: lerp(a.ap, b.ap, k), roll: lerp(a.roll || 0, b.roll || 0, k) });
const SERIF = '"Constantia","Georgia",serif';
const caption = (t, a, b, s, small) => { const k = gate(t, a, b, .7); return k > .001 ? { text: [...(small ? [[small, 150, 902, 27, { al: 'left', ls: 5, w: 600, c: '#efdfc2' }]] : []), [s, 150, 952, 39, { al: 'left', f: SERIF, w: 400 }]], textA: k } : {}; };
const S1 = 1 / 3;

// a grain or crumb that falls, bounces and rolls: simulated once against the ground, then replayed
function tumble(soil, p, v, t0, r, col, { g = 420, T = 5, v0 = 0, hum = 0, hold = null, damp = .2 } = {}) {
  const P = [], dt = 1 / 240; let q = p.slice(), u = v.slice(), ang = 0; for (let i = 0; i < T * 240; i++) { P.push([...q, ang]); u[1] -= g * dt; q = add(q, u, dt); const d = soil.d([q[0], q[1], min(q[2], -.3)]); if (q[2] > -r) { q[2] = -r; u[2] *= -.3; } if (d < r * .8) { const n = soil.grad(q, .3); q = add(q, n, r * .8 - d); const vn = dot(u, n); if (vn < 0) u = add(u, n, -1.28 * vn); u = mul(u, .955); if (len3(u) < 2.4) u = mul(u, .8); } ang += len3(u) * dt / r * .6; }
  const s = (hash(p[0] * 99 | 0, p[1] * 99 | 0) * 97) % 1; return t => { let c, a = 0; if (t < t0) { if (!hold) { c = p; } else { c = hold(t); if (!c) return; } } else { const k = P[min(P.length - 1, floor((t - t0) * 240))]; c = k.slice(0, 3); a = k[3]; } loose(c, r, [[.3 + s, .5, .8 - s], s * 6 + a], col, { v: v0, seed: s, hum, damp }); };
}
// a grain seized at tg, carried in the jaws, released at tr (then it tumbles)
function carried(soil, ant, tg, tr, r, col, { v0 = 1, seed = .4, out = [0, 0, 0] } = {}) {
  const at = t => { const o = ant.pose(t), h = o.head; return add(M4.pt(h, [ant.G.tip[0] + r * .35, ant.G.tip[1] - r * .1, 0]), [0, 0, 0]); }, p0 = tg > 0 ? at(tg) : null, rot0 = [[.4, .8, .3], seed * 6]; if (p0) soil.carve(p0, r * .95);
  let fall = null; if (tr < 90) { const a = at(tr - .01), b = at(tr + .01); fall = tumble(soil, at(tr), add(mul(sub(b, a), 50), out), tr, r, col, { v0 }); }
  return t => { if (fall && t >= tr) return fall(t); const p = t < tg ? p0 : at(t); loose(p, r, rot0, col, { v: v0, seed, damp: .15 }); };
}
const SAND = { q: [.62, .52, .38], a: [.55, .33, .15], w: [.74, .71, .64], r: [.36, .17, .085], d: [.12, .1, .09], h: [.13, .08, .045] };
// distance keys; equal neighbours mean "standing", and are moved to a phase with all feet down
const go = (a, K) => { const k = K.map(([t, s], i) => [t, (i && abs(K[i - 1][1] - s) < 1e-6) || (i < K.length - 1 && abs(K[i + 1][1] - s) < 1e-6) ? a.rest(s) : s]); a.s = curve(k); return a; };
const sway = (t, f, s = 0) => sin(t * f * TAU + s);

// false if any part of the ant is in the ground or a leg cannot reach, at the given times
const clean = (a, T) => { const so = a.soil, r = a.size, d = (p, q) => q - so.d([p[0], p[1], min(p[2], -q)]); for (const t of T) { const o = a.pose(t), f = a.full ? 1.2 : 1; if (o.stretch > .15 || d(M4.pt(o.head, [.42, 0, 0]), .27 * r) > .12 || d(M4.pos(o.body), .27 * r) > .1 || d(M4.pt(o.gas, [-.7 * f, 0, 0]), .42 * r * f) > .22 || M4.pos(o.body)[2] > -.35 || o.legs.some(l => d(l.kn, .05) > .25)) return false; } return true; };
// stretches of a path on which an ant has room to walk: [from, to] distances
const walks = (soil, path) => { const a = new Ant(soil, { path, size: 1.06, full: 1 }), W = []; let b = -1; for (let s = 1; s < path.len; s += .5) { a.s = () => s; a.steps.clear(); const ok = s < path.len - 1.5 && clean(a, [0]); if (ok && b < 0) b = s; if (!ok && b >= 0) { if (s - b > 5) W.push([b + .6, s - 1.1, path]); b = -1; } } return W; };
// long walks through the finished nest: waypoints of tunnels joined together, standing on whatever lies underneath
const REV = k => TUNNELS[k].p.slice().reverse(), FWD = k => TUNNELS[k].p, CH = k => add(CHAMBERS[k].c, [0, -1, 1.6]);
const ROUTES = { a: () => [...REV('t9'), ...FWD('t1').slice(3), CH('c1')], b: () => [...REV('t8'), ...FWD('t4').slice(1), CH('c4')], c: () => [...FWD('t1'), CH('c1'), ...FWD('t5'), CH('c5')], d: () => [...REV('t2').slice(0, 3), ...FWD('t4').slice(1), CH('c4'), ...FWD('t10')], e: () => [...FWD('t3'), CH('c3'), ...FWD('t6'), CH('c5')], f: () => [CH('c3'), ...FWD('t7'), CH('c6'), ...FWD('t13').slice(1)], g: () => [CH('c1'), ...FWD('t11'), CH('c7'), ...FWD('t14')], h: () => [CH('c2'), ...FWD('t12')], i: () => [...REV('t9').slice(0, 3), ...REV('t1').slice(1), CH('c0'), ...FWD('t2'), CH('c2')], j: () => [...REV('shaft').slice(0, 4), CH('c0')] };
const autoUp = (P, side) => P.map((p, i) => { const T = nrm(sub(P[min(P.length - 1, i + 1)], P[max(0, i - 1)])), u = add([0, 1, 0], T, -T[1]); return nrm(add(u, [side, 0, 0], max(0, .75 - len3(u)) * 1.6)); });
const wallRoute = (soil, k, flip) => { let P = ROUTES[k](); if (flip) P = P.reverse(); return new Path(soil, P, { up: [0, flip ? .35 : -.05, 1] }); };
const route = (soil, k, side = 1, flip = false) => { let P = ROUTES[k](); if (flip) P = P.reverse(); return new Path(soil, P, { up: autoUp(P, side) }); };
// brood pile: eggs, larvae and cocoons heaped on the floor around (x, z)
function pile(soil, x, z, y0, { eggs = 0, larvae = 0, cocoons = 0, r = 2, seed = 1, l = 0, wrig = 1 }) {
  const R = Rng(seed * 313), out = [], put = (name, n, rad, size, k, up) => { for (let i = 0; i < n; i++) { const a = R() * TAU, q = sqrt((i + .5) / n) * rad, X = x + cos(a) * q, Z = min(z + sin(a) * q * .8, -size * .9), g = rest(soil, X, Z, y0), h = up * (1 - q / rad) * sqrt(n) * .55 + size * (name === 'cocoon' ? .92 : name === 'egg' ? .8 : .3), ry = R() * TAU, rz = (R() - .5) * (name === 'cocoon' ? .35 : .9), p = add(g.p, [0, 1, 0], h), sz = name === 'larva' ? R.r(.45, 1) : R.r(.9, 1.1), sd = R(); out.push(t => { const w = name === 'larva' ? wrig * .12 * sin(t * (1.1 + sd) + sd * 20) : 0; prop(name, p, { ry: ry + w * .5, rz: rz + w, rx: name === 'larva' ? 1.2 * (sd - .5) + w : 0, s: sz, k, l, seed: sd }); }); } };
  put('cocoon', cocoons, r, .66, 2, .62); put('larva', larvae, r, .42, 1, .4); put('egg', eggs, r * .7, .175, 1, .16); return t => out.forEach(f => f(t));
}
const garden = (soil, list) => { const L = list.map(([n, x, z, s = 1, ry = 0, rz = 0]) => { const g = rest(soil, x, z, 9, .6); return [n, g.p, s, ry, rz]; }); return t => L.forEach(([n, p, s, ry, rz], i) => prop(n, p, { ry, rz: rz + .012 * wob(t * .5, i * 3.1), s, k: n === 'leaf' ? 5 : n === 'twig' ? 0 : 3, seed: i * .37 % 1 })); };
const scatter = (seed, n, x0, x1, z0, z1, kinds, s0 = .8, s1 = 1.2) => { const R = Rng(seed); return [...Array(n)].map(() => [R.pick(kinds), R.r(x0, x1), R.r(z0, z1), R.r(s0, s1), R() * TAU, (R() - .5) * .3]); };

// the wooden box around the glass, on its table
const wood = () => { prop('beamH', [0, -137.5, -32.4], { k: 4, seed: .2 }); for (const s of [-1, 1]) prop('beamV', [s * 117.4, -57, -32.4], { k: 4, seed: .5 + s * .2, vert: 1 }); prop('back', [0, -62, -63], { k: 0 }); prop('table', [0, -152, 60], { k: 4, seed: .8 }); };
const boxGarden = soil => garden(soil, [...scatter(51, 34, -106, 106, soil.lo[2] + 1, -10, ['grass0', 'grass1', 'grass2'], .7, 1.1), ...scatter(52, 80, -106, 106, soil.lo[2] + 1, -7, ['moss'], .7, 1.3), ['leaf', -78, -16, 1.2, .5, .1], ['leaf', 84, -15, 1, 2.2, .1], ['twig', 18, -17, 1.1, .12, 0]]);

// ---- light: a window to the left of the nest, sometimes the low sun through it
const NEST = (k = 1, warm = 1) => ({ key: { dir: [-.55, .5, .67], col: mul([3.4 * warm, 2.95, 2.3 / warm], k), size: .14 }, rects: [WINDOW(1.0 * k), rect([500, 60, 500], [120, 0, -120], [0, 160, 0], [.8, .55, .3], 1.0 * k)], amb: [mul([.2, .23, .28], k), mul([.12, .115, .11], k), mul([.07, .05, .035], k)] });
const BACK = (k = 1, sun = [5.6, 4.1, 2.5], dir = [.45, .36, -.8]) => ({ key: { dir, col: mul(sun, k), size: .07 }, rects: [rect([260, 190, -640], [300, 0, 60], [0, 230, 0], [1, .8, .54], 4.6 * k), rect([-500, 420, 420], [260, 0, 260], [0, 260, 0], [.62, .78, 1], 1.7 * k)], amb: [mul([.42, .5, .62], k), mul([.4, .33, .23], k), mul([.1, .08, .05], k)] });

// ============ I. The queen
SHOTS.push({ id: '01', dur: 11, shadow: { c: [1, 1, -25], r: 23 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [-34, -5, -62], hi: [36, 15, -4], h: .5, grow: -9, mounds: [], flat: 1.1 }), P = [[24, 4, -34], [14, 4, -31], [5, 4, -27], [-3, 4, -25.5]]; soil.fill({ clear: [[P, 3.6]], fine: [[[-3, 0, -15], 7], [[1, 0, -18], 6]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), act: 1.1 }); go(q, [[0, 6], [2.5, 8], [9.8, 28.4], [11, 28.4]]); q.gaster = () => -.1;
    const w1 = rest(soil, -15, -15.5), w2 = rest(soil, 6.2, -16.6), g = garden(soil, [...scatter(3, 26, -34, 34, -60, -44, ['grass0', 'grass1', 'grass2', 'grass0']), ...scatter(4, 34, -32, 34, -58, -40, ['moss'], .7, 1.3), ['leaf', 25, -50, 1, .5, .1], ['moss', -17, -31, 1], ['moss', -19, -29, .8], ['moss', -15.5, -33, 1.1]]);
    return { soil, noGlass: 1, actors: [q], motes: { c: [0, 6, -26], r: [22, 8, 16], n: 160, size: .04 }, props: t => { g(t); const f = .05 * wob(t * 1.3, 3) + .03 * sin(t * 5) * smooth(-.2, .7, wob(t * .5, 8)); clearThing('wing', M4.mul(M4.t(...add(w1.p, [0, .75, 0])), M4.mul(M4.trs([0, 0, 0], .04, .62 + f, .08 + f * .5), M4.trs([0, 0, 0], 0, 0, 0, .98))), 7); clearThing('wing', M4.mul(M4.t(...add(w2.p, [0, .7, 0])), M4.trs([0, 0, 0], -.5, .16 + f * .6, .04, .8)), 7); } };
  },
  frame(t) { const k = t / 11, r = ease(4.6, 7.4, t), eye = add([lerp(-9.5, 1.8, ease(0, 11, t)), lerp(2.7, 3.3, k), lerp(-3.5, -4.4, k)], hand(t, 1, .03)), at = [lerp(-6.8, .6, ease(0, 11, t)), lerp(1.6, 1.7, k), -21]; return { cam: { eye, at, fov: 33, focus: lerp(12.1, 20.6, r), ap: .62 }, light: BACK(1), backBlur: .4, backMul: .3, exp: 1.05, fade: smooth(.2, 2.6, t), textA: gate(t, 2.6, 6.4, 1), text: [['GRAIN BY GRAIN', 960, 330, 82, { ls: 26, f: SERIF, w: 400 }], ['the life of a garden ant colony', 960, 414, 31, { ls: 6, w: 600, c: '#f1e6d2' }]], grade: { bloom: .03 } }; } });

SHOTS.push({ id: '02', dur: 9, shadow: { c: [2, 1.5, -20], r: 10 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [-24, -5, -48], hi: [24, 14, -6], h: .4, grow: -9, mounds: [], flat: .6 }), P = [[-12, 4, -21], [-4, 4, -20.5], [4, 4, -20], [14, 4, -19.5]]; soil.fill({ clear: [[P, 3.6]], fine: [[[4.5, 0, -19.5], 6]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), act: .9 }); go(q, [[0, 13.2], [6.1, 13.2], [9, 10.6]]);
    const dn = t => ease(1.6, 3.0, t) - ease(4.9, 6.3, t), tug = t => gate(t, 3.5, 4.8, .15) * sway(t, 3.1);
    q.head = t => [.25 * ease(5.4, 7.6, t) + .05 * tug(t), -.36 * dn(t) + .09 * tug(t) + .22 * ease(4.9, 6.2, t), .1 * tug(t)]; q.body = t => ({ f: .35 * dn(t) - .06 * tug(t), pitch: -.17 * dn(t), u: -.22 * dn(t) }); q.jaw = t => .1 + .62 * gate(t, 1.9, 3.1, .5) + .16 * smooth(3.2, 3.5, t); q.ant = (t, s) => ({ y: .3 * dn(t), p: .25 * dn(t), fp: .2 * dn(t) });
    const g = carried(soil, q, 3.45, 99, .62, SAND.a, { v0: 2 }), bits = [0, 1, 2, 3, 4].map(i => { const p = add(q.pose(4.6).tip, [(hash(i) - .5) * .9, .1, (hash(i, 2) - .5) * .9]); return tumble(soil, p, [(hash(i, 5) - .3) * 14, 16 + 14 * hash(i, 6), (hash(i, 7) - .5) * 16], 4.62 + i * .06, .07 + .08 * hash(i, 9), [SAND.h, SAND.q, SAND.r][i % 3], { hold: () => null }); });
    const gr = garden(soil, [...scatter(8, 16, -24, 24, -46, -36, ['grass0', 'grass1', 'grass2']), ...scatter(9, 16, -24, 24, -46, -34, ['moss'])]);
    return { soil, noGlass: 1, actors: [q], motes: { c: [2, 5, -20], r: [14, 6, 9], n: 90, size: .025 }, props: t => { gr(t); g(t); bits.forEach(f => f(t)); } };
  },
  frame(t) { const k = ease(0, 9, t); return { cam: { eye: add([lerp(9.8, 8.2, k), lerp(2.5, 3.0, k), lerp(-9.0, -9.8, k)], hand(t, 2, .025)), at: [3.2, 1.2, -20], fov: 27, focus: lerp(12.1, 11.6, ease(1.4, 3, t)) + .3 * ease(5, 7, t), ap: .4 }, light: BACK(.95, [5.4, 4.2, 2.8], [-.5, .42, -.62]), backBlur: .32, backMul: .5, ...caption(t, 1, 5.4, 'Once in her life, a queen digs.'), grade: { bloom: .025 } }; } });

SHOTS.push({ id: '03', dur: 10, shadow: { c: [8, -5, -4], r: 24 }, N: 52,
  setup() {
    const soil = new Soil({ lo: [-20, -27, -22], hi: [36, 13, 1.5], h: .45, grow: -9, skip: [], mounds: [[8, -5, .75, 9]], flat: .7, extra: [{ p: [[8, 3, -2.9], [8.6, -4, -2.9], [9.4, -9, -2.9], [9.2, -13.6, -2.9]], r: 3.9 }] }); soil.fill({ clear: [[[[8, 1, -3], [9, -13, -3]], 4.4]], fine: [[[9, -13, -3], 5]] });
    const path = new Path(soil, [[7.6, 5, -2.9], [8, 0, -2.9], [8.8, -5, -2.9], [9.4, -9, -2.9], [9.4, -11, -2.9]], { up: [1, .12, 0] }), q = new Ant(soil, { kind: 'queen', path, narrow: .72, act: .7, size: .94 }), L = path.len; go(q, [[0, L - 3.4], [4.7, L - 3.4], [10, L - 11.2]]);
    const dig = t => 1 - ease(4.2, 5.2, t); q.head = t => [.16 * sway(t, .9) * dig(t), (.12 * sway(t, 1.7, 1) - .05) * dig(t) + .12 * (1 - dig(t))]; q.body = t => ({ f: .3 * sway(t, .85) * dig(t), pitch: .06 * sway(t, .85, 1) * dig(t) }); q.jaw = t => .16 + .3 * (.5 + .5 * sway(t, 1.7)) * dig(t) + .16 * (1 - dig(t)); q.ant = () => ({ y: .1, p: .12 });
    const g = carried(soil, q, 4.25, 99, .7, SAND.q, { v0: 4 }), R = Rng(4), bits = [...Array(20)].map((_, i) => { const t0 = .3 + i * .2; return tumble(soil, add(q.pose(t0).tip, [R() - .5, R() * .6, (R() - .5) * 1.4]), [(R() - .5) * 26, R() * 22, (R() - .5) * 14], t0, .08 + .17 * R(), R.pick([SAND.q, SAND.a, SAND.h, SAND.r]), { hold: () => null }); });
    const gr = garden(soil, [...scatter(5, 12, -20, 36, -21, -14, ['grass0', 'grass1', 'grass2'], .5, .8), ...scatter(6, 14, -20, 36, -21, -10, ['moss'], .6, .9)]);
    return { soil, inner: .55, paneTop: 60, actors: [q], motes: { c: [8, 2, -4], r: [12, 12, 4], n: 90, size: .035 }, props: t => { gr(t); g(t); bits.forEach(f => f(t)); } };
  },
  frame(t) { const k = ease(-1, 11, t); return { cam: { eye: add([lerp(15, 13, k), lerp(-3.6, -5.0, k), lerp(37, 32, k)], hand(t, 3, .05)), at: [6.6, lerp(-7.0, -3.4, k), -3], fov: 22, focus: [8.6, -7, -2.6], ap: .85 }, light: { ...NEST(1.05), key: { dir: [.5, .55, .66], col: [4.0, 3.2, 2.3], size: .1 } }, pane: .22, backBlur: .4, backMul: .9, air: { c: [8, 2], r: 26, k: .0006, far: 60, near: 24 }, ...caption(t, .9, 5, 'She carries the earth out one grain at a time.', 'DAY 1') }; } });

SHOTS.push({ id: '04', dur: 9.5, shadow: { c: [-5, -36, -4], r: 14 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [-26, -50, -20], hi: [18, -20, 1.5], h: .4, grow: 0, skip: ['shaft'], mounds: [], extra: [] }), P = [[-15, -36, -4.6], [-9, -36, -4.4], [-3, -36, -4], [4, -36, -3.8]]; soil.fill({ clear: [[P, 4]], fine: [[[1, -38, -3], 6]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), narrow: .9, act: .8 }); go(q, [[0, 9.0], [12, 9.0]]); const br = t => .5 + .5 * sway(t, .13);
    q.head = t => [.1 * sway(t, .21), -.1 + .1 * sway(t, .45) - .1 * br(t)]; q.body = t => ({ f: .12 * br(t), pitch: -.05 - .03 * br(t) }); q.jaw = t => .2 + .12 * (.5 + .5 * sway(t, .9)); q.ant = (t, s) => ({ y: -.16, fp: -.05 + .12 * sway(t, .8, s) });
    const tip = q.pose(4).tip, p = pile(soil, tip[0] + .85, tip[2], -34, { eggs: 34, r: 1.9, seed: 5 }); return { soil, actors: [q], props: p, wetAll: .1 };
  },
  frame(t) { const k = ease(-1.5, 11, t); return { cam: { eye: add([lerp(2, 1.4, k), lerp(-34.4, -35.4, k), lerp(27, 17.5, k)], hand(t, 4, .03)), at: [lerp(-4.2, -.6, k), lerp(-36, -36.7, k), -3.6], fov: 28, focus: [-.4, -36.8, -3.4], ap: .55 }, light: { ...NEST(.62, 1.08), key: { dir: [-.35, .4, .85], col: [1.9, 1.55, 1.1], size: .2 } }, pane: .22, exp: 1.05, fade: smooth(0, .8, t), ...caption(t, 1.2, 6.8, 'Sealed in, she will not eat until her daughters are grown.', 'DAY 9'), grade: { vig: .85 } }; } });

SHOTS.push({ id: '05', dur: 8, shadow: { c: [0, -38, -3.5], r: 7 }, N: 60,
  setup() {
    const soil = new Soil({ lo: [-18, -48, -18], hi: [16, -26, 1.5], h: .35, grow: 0, skip: ['shaft'], mounds: [] }), P = [[-15, -36, -4.6], [-9, -36, -4.4], [-3, -36, -4], [4, -36, -3.8]]; soil.fill({ clear: [[P, 4]], fine: [[[1, -39, -3], 6]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), narrow: .9, act: 1 }); go(q, [[0, 7.4], [1, 7.4], [3.2, 8.7], [12, 8.7]]); q.head = t => [.08 * sway(t, .3), -.02 + .07 * sway(t, .5) - .12 * ease(2, 4, t)]; q.jaw = t => .16 + .1 * (.5 + .5 * sway(t, 1.1)); q.ant = (t, s) => ({ y: -.2, fp: .1 * sway(t, 1.2, s * 1.3) });
    const tip = q.pose(5).tip, a = pile(soil, tip[0] + 1.1, tip[2] + .3, -34, { eggs: 20, r: 1.5, seed: 7 }), b = pile(soil, tip[0] + 3.3, tip[2] - .1, -34, { larvae: 11, r: 1.9, seed: 9 }), c = pile(soil, tip[0] + 6.6, tip[2] - 1, -34, { cocoons: 3, larvae: 2, r: 1.6, seed: 4 }); return { soil, actors: [q], props: t => { a(t); b(t); c(t); }, wetAll: .1, tip };
  },
  frame(t) { const k = ease(-1, 9, t), x = S && S.sh.id === '05' ? S.tip : [0, -38, -3.5]; return { cam: { eye: add([x[0] + lerp(5.2, 2.6, k), x[1] + 2.0, lerp(8.2, 7.6, k)], hand(t, 5, .018)), at: [x[0] + lerp(3.2, 1.0, k), x[1] + .5, x[2]], fov: 26, focus: [x[0] + lerp(3.2, .5, ease(2, 5, t)), x[1] + .4, x[2] + .5], ap: .3 }, light: { ...NEST(.72, 1.06), key: { dir: [.5, .55, .62], col: [2.3, 1.9, 1.35], size: .2 } }, pane: .15, ...caption(t, 1, 5.6, 'Eggs, larvae, cocoons.', 'DAY 30'), grade: { vig: .7 } }; } });

SHOTS.push({ id: '06', dur: 9, shadow: { c: [2, -37.5, -3.5], r: 10 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [-24, -48, -18], hi: [20, -24, 1.5], h: .4, grow: 0, skip: ['shaft'], mounds: [] }), P = [[-14, -36, -7], [-9, -36, -7], [-3, -36, -6.8], [2, -36, -6.6]]; soil.fill({ clear: [[P, 4], [[[-6, -38, -3], [6, -38, -3]], 3]], fine: [[[2, -39, -2.5], 6]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), narrow: .8, act: .8, s: 0 }); go(q, [[0, 5.2], [12, 5.2]]); q.head = t => [-.25 + .1 * sway(t, .2), .05 * sway(t, .33)];
    const w = new Ant(soil, { path: new Path(soil, [[8, -36, -3.7], [5, -36, -3.5], [1, -36, -3.4], [-5, -36, -3.5]]), size: .84, tint: .55, act: 1.2 }); go(w, [[0, 2.2], [1.6, 2.2], [6.2, 6.4], [9, 6.4]]); w.head = t => [.15 * sway(t, .4), .12 * sway(t, .27) + .1 * ease(6, 7.4, t)];
    const w2 = new Ant(soil, { path: new Path(soil, [[8, -36, -4.9], [4.5, -36, -5.4], [0, -36, -5.8]]), size: .82, tint: .3, act: 1 }); go(w2, [[0, 1.6], [12, 1.6]]); w2.head = t => [.1, -.12 + .1 * sway(t, .7)]; w2.jaw = t => .15 + .15 * (.5 + .5 * sway(t, 1.3));
    const c = pile(soil, 5.6, -6.2, -34, { cocoons: 7, r: 2.6, seed: 12 }); return { soil, actors: [q, w, w2], props: c, wetAll: .05 };
  },
  frame(t) { const k = ease(-1, 10, t); return { cam: { eye: add([lerp(6.4, .4, k), lerp(-32.6, -33.4, k), lerp(9.5, 8.6, k)], hand(t, 6, .02)), at: [lerp(4.8, .4, k), -37.6, -4], fov: 30, focus: [lerp(4.8, .4, k), -38, -3.5], ap: .4 }, light: { ...NEST(.8, 1.04), key: { dir: [-.6, .5, .6], col: [2.6, 2.2, 1.6], size: .18 } }, pane: .2, ...caption(t, 1, 5.8, 'The first daughters.', 'DAY 47'), fade: 1 - smooth(8.2, 9, t), grade: { vig: .7 } }; } });

// ============ II. The nest grows
SHOTS.push({ id: '07', dur: 8.5, shadow: { c: [30, -44, -2], r: 8.5 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [8, -56, -14], hi: [46, -30, 1.5], h: .35, grow: -9, mounds: [], extra: [{ p: [[4, -40.5, -1.9], [14, -42, -1.8], [24, -43.6, -1.8], [31.5, -44.4, -1.8]], r: 2.75 }] }), P = [[12, -41.5, -1.9], [18, -42.5, -1.9], [25, -43.6, -1.9], [31, -44.3, -1.9]]; soil.fill({ clear: [[P, 2.6]], fine: [[[32, -45, -2], 5.5]] });
    const path = new Path(soil, P), a = new Ant(soil, { path, act: .8 }), L = path.len; go(a, [[0, L - 1.55], [5.2, L - 1.55], [8.5, L - 6.2]]); const dn = t => gate(t, 1.1, 4.3, .5), tug = t => gate(t, 2.3, 4.1, .2) * sway(t, 2.6);
    a.head = t => [.1 * sway(t, .7) * (1 - dn(t)) + .12 * tug(t), .3 + .1 * dn(t) + .1 * tug(t)]; a.body = t => ({ f: .24 * dn(t) - .06 * tug(t), pitch: .07 * dn(t) }); a.jaw = t => .12 + .55 * gate(t, 1.0, 1.7, .4) + .16 * smooth(1.9, 2.2, t); a.ant = () => ({ y: .22, p: .2 });
    const g = carried(soil, a, 2.15, 99, .4, SAND.q, { v0: 3 }), R = Rng(8), bits = [...Array(13)].map((_, i) => { const t0 = 2.4 + i * .15; return tumble(soil, add(a.pose(2.2).tip, [R() * .3 + .1, .3 + R() * .5, (R() - .5) * .9]), [-R() * 16, R() * 8, (R() - .5) * 9], t0, .035 + .1 * R(), R.pick([SAND.q, SAND.a, SAND.h, SAND.r]), { hold: () => null }); });
    const b = new Ant(soil, { path, act: 1 }); go(b, [[0, L - 13], [3, L - 9.4], [9, L - 9.4]]); return { soil, actors: [a, b], props: t => { g(t); bits.forEach(f => f(t)); } };
  },
  frame(t) { const k = ease(-1, 9.5, t); return { cam: { eye: add([lerp(32.6, 27.6, k), lerp(-44.2, -43.8, k), lerp(7.6, 9.8, k)], hand(t, 7, .018)), at: [lerp(30.5, 27.6, k), -45.9, -2], fov: 28, focus: [lerp(30.4, 27.4, k), -46, -1.75], ap: .3 }, light: NEST(1.25), pane: .22, fade: smooth(0, .7, t), ...caption(t, 1, 4.6, 'Now her daughters dig.', 'DAY 60') }; } });

SHOTS.push({ id: '08', dur: 8.5, shadow: { c: [52, -14, -2.5], r: 20 }, N: 52,
  setup() {
    const soil = new Soil({ lo: [34, -44, -18], hi: [76, 12, 1.5], h: .45, grow: 1, mounds: [[55, -4, 1, 9]] }), P = [[44, -30, -1.8], [47, -25, -1.8], [54, -19, -1.8], [58, -16, -1.9], [57.4, -8, -2], [55.4, -1, -2], [54, 6, -2.2]]; soil.fill({ clear: [[P, 3]], fine: [[[57, -10, -2], 5]] });
    const up = [[-.6, .8, 0], [-.7, .7, 0], [-.6, .8, 0], [-.95, .3, 0], [-1, .1, 0], [-1, 0, 0], [-1, .1, 0]], path = new Path(soil, P, { up }), a = new Ant(soil, { path, act: 1 }); a.s = t => 9.5 + 3.1 * t; a.head = t => [0, .28]; a.jaw = () => .26; const g = carried(soil, a, -1, 99, .46, SAND.a, { v0: 5 });
    const b = new Ant(soil, { path: new Path(soil, P.slice().reverse(), { up: up.slice().reverse().map(u => [-u[0], u[1], 0]) }), act: 1 }); b.s = t => 12 + 3.6 * t; const c = new Ant(soil, { path, act: 1 }); c.s = t => -1 + 3.4 * t; c.head = t => [0, .25]; c.jaw = () => .26; const g2 = carried(soil, c, -1, 99, .4, SAND.q, { v0: 1 });
    return { soil, actors: [a, b, c], P: path, motes: { c: [56, -4, -2.4], r: [7, 14, 2.2], n: 110, size: .028 }, props: t => { g(t); g2(t); }, giCell: 1.2 };
  },
  frame(t) { const s = 9.5 + 3.1 * t, p = S && S.sh.id === '08' ? S.P.at(s + 1).p : [52, -20, -2], q = S && S.sh.id === '08' ? S.P.at(s - 1.6 + .2 * t).p : p; return { cam: { eye: add([q[0] - 3.0, q[1] - 1.2 + .2 * t, 11], hand(t, 8, .03)), at: [q[0] - .4, q[1] + .9, -2], fov: 27, focus: [p[0], p[1], -2], ap: .5, roll: -.05 }, light: { ...NEST(.8), key: { dir: [-.12, .93, .34], col: [6.4, 5.2, 3.7], size: .07 } }, pane: .25, air: { c: [55.5, -2], r: 26, k: .011, far: 40, near: 14 }, grade: { bloom: .035 } }; } });

SHOTS.push({ id: '09', dur: 8, shadow: { c: [6, 2, -21], r: 15 }, N: 56,
  setup() {
    const soil = new Soil({ lo: [-22, -9, -50], hi: [34, 15, -4], h: .42, grow: -9, mounds: [[8, -24, 1.15, 9]], flat: .8, extra: [{ p: [[8, 5, -24], [8, -2, -24], [9, -12, -25]], r: 3.1 }] }), P = [[8.6, -3.2, -26.4], [7.4, .8, -25.6], [5.6, 5.5, -22], [3.8, 6, -18.8], [1.6, 5, -15]]; soil.fill({ clear: [[P, 2.6]], fine: [[[3.4, 3, -18], 6]] });
    const path = new Path(soil, P, { up: [[-.1, .3, .95], [-.1, .7, .7], [0, 1, 0], [0, 1, 0], [0, 1, 0]] }), a = new Ant(soil, { path, act: 1 }), L = path.len; go(a, [[0, L - 7.6], [1.5, L - 5.2], [5.7, L - 5.2], [8, L - 7.0]]); const dr = t => gate(t, 3.3, 3.9, .45); a.head = t => [.1 * sway(t, .4), .26 - .3 * dr(t)]; a.jaw = t => .28 + .5 * gate(t, 3.75, 4.4, .16); a.body = t => ({ pitch: -.08 * dr(t), f: .12 * dr(t) });
    const g = carried(soil, a, -1, 3.78, .5, SAND.q, { v0: 6, out: [-4, 5, 13] }), P2 = [[8.6, -2, -21.6], [10, 2, -20.4], [13, 6, -17], [18, 5, -13]], b = new Ant(soil, { path: new Path(soil, P2, { up: [[.3, .2, -.9], [.3, .8, -.4], [0, 1, 0], [0, 1, 0]] }), act: 1 }); b.s = t => .5 + 1.9 * t; b.head = () => [0, .25]; b.jaw = () => .28; const g2 = carried(soil, b, -1, 99, .42, SAND.r, { v0: 3 });
    const R = Rng(6), heap = t => heapL.forEach(f => f()), heapL = [...Array(70)].map((_, i) => { const x = R.r(-4, 12), z = R.r(-22, -11), g = rest(soil, x, z, 9), r = R.r(.2, .5), c = R.pick([SAND.q, SAND.a, SAND.w, SAND.h, SAND.r]), v = i % 8, a = R() * 6; return () => loose(add(g.p, g.n, r * .45), r, [[a, 1, .3], a], c, { v, seed: a / 7 }); }), gr = garden(soil, [...scatter(15, 18, -22, 34, -49, -40, ['grass0', 'grass1', 'grass2']), ...scatter(16, 18, -22, 34, -48, -38, ['moss'])]);
    return { soil, noGlass: 1, actors: [a, b], motes: { c: [5, 5, -20], r: [16, 7, 10], n: 110, size: .03 }, props: t => { gr(t); heap(t); g(t); g2(t); } };
  },
  frame(t) { const k = ease(-3, 9, t); return { cam: { eye: add([lerp(-2.6, .2, k), lerp(4.2, 4.0, k), lerp(-6.2, -6.6, k)], hand(t, 9, .025)), at: [lerp(4.6, 3.8, k), lerp(3.6, 3.1, k), -20], fov: 32, focus: lerp(15.6, 11.6, ease(-1.5, 2.2, t)) - 1.9 * ease(3.85, 4.7, t) + 1.9 * ease(5.4, 6.4, t), ap: .36 }, light: BACK(1.0, [6, 4.6, 3], [.5, .34, -.76]), backBlur: .35, backMul: .24, grade: { bloom: .028 } }; } });

// one summer in fourteen seconds: the ground is dug away on the nest clock, days and nights pass, ants are never twice in the same place
const DAYS = t => 60 + 140 * clamp(growAt(t)), growAt = curve([[0, .0], [1.2, .02], [12, 1.0], [14.5, 1.01]]);
SHOTS.push({ id: '10', dur: 14.5, liveLight: 1, shadow: { c: [0, -62, -3], r: 126, rc: 126 }, N: 28, timeSteps: 1, shutter: .5,
  setup() {
    const soil = new Soil({ lo: [-112, -132, -22], hi: [112, 9, 1.5], h: .8, grow: 'film', skip: [], mounds: [[8, -4, 1], [55, -4, .9, 10], [-47, -4, .9, 10]] }); soil.fill({ film: 1, size: 1.3 }); const rs = Object.keys(ROUTES).filter(k => k !== 'j').flatMap(k => [...walks(soil, route(soil, k, 1)), ...walks(soil, route(soil, k, -1, true)), ...walks(soil, wallRoute(soil, k)), ...walks(soil, wallRoute(soil, k, true))]), wt = rs.reduce((q, w) => (q.push((q.at(-1) || 0) + w[1] - w[0]), q), []), cr = t => { const f = floor(t * FPS / 2 + .01), R = Rng(f * 77 + 1), g = growAt(t), n = 40 + 240 * g | 0; for (let i = 0; i < n; i++) { const u = R() * wt.at(-1), W = rs[wt.findIndex(v => v >= u)], p = W[2], s = lerp(W[0], W[1], R()), q = p.at(s), T = soil.dug(add(q.p, q.n, 1.2)); if (T > g - .012 && q.p[1] < -3) continue; const a = new Ant(soil, { path: p, s, lod: 2, act: 1, size: .95 }); a.seed = R() * 99; a.draw(t); } };
    const gr = boxGarden(soil); return { soil, props: t => { cr(t); gr(0); wood(); }, grow: growAt, giCell: 1.9, giQ: 1, inner: .5, paneTop: 30 };
  },
  frame(t) { const k = ease(0, 13.5, t), d = growAt(t) * 7 + .28, ph = (d % 1) * TAU, day = .5 - .5 * cos(ph), sun = max(0, sin((d % 1) * PI * 2 - .6)), a = lerp(-.75, .75, d % 1), n = lerp(.62, 1, smooth(.05, .8, day)); return { cam: { eye: [lerp(14, 0, k), lerp(-37, -52, k), lerp(105, 300, k)], at: [lerp(9, 0, k), lerp(-39, -59, k), -2], fov: 31, focus: lerp(107, 302, k), ap: .9 }, light: { key: { dir: [a, .42, .95], col: mul(mix3([2.6, 3.1, 4.0], [4.6, 3.8, 2.7], smooth(.1, .75, day)), .5 + .5 * day), size: .06 }, rects: [WINDOW(n * .85, [-420, 260, 620], mix3([.55, .72, 1], [1, .96, .88], smooth(.1, .7, day)))], amb: [mul([.2, .22, .26], n), mul([.13, .125, .12], n), mul([.07, .055, .04], n)] }, pane: .35, backBlur: .5, fade: smooth(0, .8, t) * (1 - smooth(13.7, 14.5, t)), ...{ text: [[`DAY ${round(DAYS(t))}`, 150, 952, 30, { al: 'left', ls: 6, w: 400, c: '#e6d8bf' }]], textA: gate(t, .8, 13, .5) }, grade: { vig: .5 } }; } });

SHOTS.push({ id: '11', dur: 8.5, shadow: { c: [-38, -45, -2.5], r: 13 }, N: 54,
  setup() {
    const soil = new Soil({ lo: [-66, -62, -16], hi: [-10, -28, 1.5], h: .4, grow: 2, skip: ['t4', 't8'] }), F = [[-14, -38.5, -2], [-22, -41.5, -1.9], [-30, -44, -1.9], [-37, -45.4, -1.9], [-44, -46, -1.9], [-52, -51, -1.9], [-60, -57, -1.9]]; soil.fill({ clear: [[F, 2.7]], fine: [[[-37, -47, -2], 6.5]] });
    const lane = z => F.map(p => [p[0], p[1], z]), fl = new Path(soil, lane(-3.05)), rv = new Path(soil, lane(-1.4).reverse()), up = new Path(soil, F.slice().reverse(), { up: [0, -.72, .55] }), bk = new Path(soil, F, { up: [0, .1, 1] });
    const A = [], mk = (path, s, o = {}) => { const a = new Ant(soil, { path, act: 1, ...o }); if (typeof s === 'function') a.s = s; else go(a, s); A.push(a); return a; }, x0 = 24.3, y0 = rv.len - 24.3;
    const m1 = mk(fl, [[0, 13.6], [2.6, x0 - 2.45], [5.0, x0 - 2.45], [6.6, x0 - .4], [8.5, x0 + 4.5]]), m2 = mk(rv, [[0, y0 - 14.5], [2.5, y0 - 2.45], [5.2, y0 - 2.45], [8.5, y0 - 2.2]]); for (const m of [m1, m2]) { m.act = 1.5; const e = t => gate(t, 2.6, 4.9, .35); m.head = t => [.1 * sway(t, .8) * e(t), .16 * e(t)]; m.ant = (t, s) => ({ y: -.25 * e(t), p: .1 * e(t), fp: e(t) * (.42 + .24 * sway(t, 3.1, s * 1.4 + m.seed)) }); } m2.head = t => [0, .16 * gate(t, 2.6, 4.9, .35)]; m1.body = t => ({ u: .0, s: 0 });
    mk(up, t => 9 + 4.6 * t); mk(up, t => -4 + 4.9 * t); mk(bk, t => 3 + 4.2 * t, { size: .95 }); mk(bk, t => 19 + 3.3 * t); return { soil, actors: A.slice(0, 1).concat(A.slice(1)), motes: { c: [-38, -45, -2.4], r: [11, 5, 2], n: 40, size: .022 } };
  },
  frame(t) { const k = ease(-1, 10, t); return { cam: { eye: add([lerp(-34.4, -38.6, k), lerp(-43.4, -43.9, k), lerp(13.6, 12.6, k)], hand(t, 11, .022)), at: [lerp(-36, -37.4, k), -45.9, -2], fov: 31, focus: [-37, -46, -1.8], ap: .34 }, light: NEST(1.35), pane: .22, fade: smooth(0, .7, t), ...caption(t, 1.2, 5.6, 'Every meeting is a message.') }; } });

// ============ III. The trail
SHOTS.push({ id: '12', dur: 9.5, shadow: { c: [0, 1, -20], r: 9.5 }, N: 60,
  setup() {
    const soil = new Soil({ lo: [-26, -5, -50], hi: [26, 13, -5], h: .4, grow: -9, mounds: [], flat: .5, seed: 3 }), P = [[15, 4, -23.5], [9, 4, -21.5], [4, 4, -20.2], [-2, 4, -19.6]]; soil.fill({ clear: [[P, 2.6], [[[-1, 0, -19.7], [-1, 0, -19.6]], 4]], fine: [[[1.4, 0, -19.5], 5.5]] });
    const path = new Path(soil, P), a = new Ant(soil, { path, act: 1.1 }), D = rest(soil, -1.7, -19.7, 6, .3), sz = 2.7; let s0 = 0; for (let s = 0; s < path.len; s += .05) { if (path.at(s).p[0] < D.p[0] + sz + 1.62) { s0 = s; break; } } go(a, [[0, s0 - 9.4], [3.6, s0], [12, s0]]); const dr = t => ease(4.1, 5.2, t); a.head = t => [.08 * sway(t, .5) * (1 - dr(t)), .34 * dr(t) + .015 * sway(t, 1.6) * dr(t)]; a.body = t => ({ f: .2 * dr(t), pitch: -.02 * dr(t) }); a.jaw = t => .12 + .26 * dr(t) + .05 * sway(t, 2.2) * dr(t); a.ant = (t, s) => ({ y: .3 * dr(t), p: .14 * dr(t), fp: .3 * dr(t) });
    const gr = garden(soil, [...scatter(21, 18, -26, 26, -49, -38, ['grass0', 'grass1', 'grass2']), ...scatter(22, 20, -26, 26, -49, -35, ['moss']), ['leaf', -16, -31, .9, .9, .12]]);
    return { soil, noGlass: 1, actors: [a], motes: { c: [0, 5, -20], r: [15, 6, 10], n: 80, size: .025 }, props: t => { gr(t); const w = 1 + .008 * sin(t * 7) * gate(t, 5, 9, .4); clearThing('drop', M4.basis([sz * w, 0, 0], [0, sz * 1.02 / w, 0], [0, 0, sz * w], D.p), 6, sz, 1.1); } };
  },
  frame(t) { const k = ease(-1, 10, t); return { cam: { eye: add([lerp(2.6, 1.3, k), lerp(2.6, 2.2, k), lerp(-6.4, -8.4, k)], hand(t, 12, .02)), at: [lerp(1.6, .6, k), 1.0, -19.8], fov: 29, focus: lerp(13.1, 11.4, k), ap: .36 }, light: BACK(1.02, [5.8, 4.5, 3], [-.42, .4, -.72]), backBlur: .32, backMul: .3, fade: smooth(0, .6, t), ...caption(t, 5.2, 8.6, 'Sugar.'), grade: { bloom: .03 } }; } });

SHOTS.push({ id: '13', dur: 7.5, shadow: { c: [0, 1, -20], r: 13 }, N: 54,
  setup() {
    const soil = new Soil({ lo: [-28, -5, -50], hi: [30, 13, -5], h: .42, grow: -9, mounds: [], flat: .7, seed: 4 }), P = [[-20, 4, -17.5], [-10, 4, -19], [0, 4, -20], [10, 4, -21], [22, 4, -23]]; soil.fill({ clear: [[P, 2.8]], fine: [[[-2, 0, -19], 6], [[6, 0, -20], 6]] });
    const path = new Path(soil, P), a = new Ant(soil, { path, act: .8, full: 1 }); a.s = t => 9.5 + 2.9 * t; const dab = t => pow(max(0, sway(t, .72)), .7), T = path; a.gaster = t => .06 + .3 * dab(t); a.body = t => ({ pitch: .05 * dab(t), u: -.1 * dab(t) });
    // the scent marks: tiny drops of hindgut fluid, visible only as a glint while they dry
    const marks = []; for (let t = -2; t < 7.5; t += 1 / 240) if (sway(t, .72) > .97 && (!marks.length || t - marks[marks.length - 1][0] > .5)) { const o = a.pose(t), tip = M4.pt(o.gas, [-1.66, -.05, 0]), [p, n] = soil.foot(add(tip, [0, .4, 0]), [0, -1, 0], 3); marks.push([t, p, n]); }
    const gr = garden(soil, [...scatter(31, 20, -28, 30, -49, -39, ['grass0', 'grass1', 'grass2']), ...scatter(32, 22, -28, 30, -49, -36, ['moss']), ['twig', 2, -31, .7, .4, 0]]);
    return { soil, noGlass: 1, actors: [a], motes: { c: [0, 5, -20], r: [17, 6, 10], n: 80, size: .025 }, props: t => { gr(t); for (const [t0, p, n] of marks) { const q = smooth(t0, t0 + .12, t) * (1 - .55 * smooth(t0 + .5, t0 + 5, t)); if (q > .02) clearThing('drop', M4.basis(mul(basis(n)[0], .2 * q), mul(n, .16 * q), mul(basis(n)[1], .2 * q), add(p, n, -.02)), 6, .17 * q, .2); } } };
  },
  frame(t) { const x = -10.4 + 2.86 * t; return { cam: { eye: add([x - 7.4, 2.5, -10.6 - .32 * t], hand(t, 13, .025)), at: [x + 1.2, .9, -19.6 - .26 * t], fov: 28, focus: [x - .4, .8, -19.2 - .27 * t], ap: .34 }, light: BACK(1, [6, 4.6, 3], [.52, .36, -.74]), backBlur: .32, backMul: .34, ...caption(t, 1, 5.6, 'She marks the way home with scent.'), grade: { bloom: .028 } }; } });

SHOTS.push({ id: '14', dur: 9, shadow: { c: [2, 1, -22], r: 24 }, N: 54,
  setup() {
    const soil = new Soil({ lo: [-34, -6, -64], hi: [38, 14, -5], h: .5, grow: -9, mounds: [], flat: 1.2, seed: 5 }), P = [[-27, 5, -9.5], [-14, 5, -14], [-4, 5, -17.6], [6, 5, -22], [15, 5, -31], [21, 5, -43], [27, 5, -57]]; soil.fill({ clear: [[P, 4]], fine: [[[-3, 0, -17], 7]] });
    const off = d => P.map((p, i) => { const T = nrm(sub(P[min(6, i + 1)], P[max(0, i - 1)])); return add(p, [T[2], 0, -T[0]], d); }), out = new Path(soil, off(1.35)), back = new Path(soil, off(-1.35).reverse()), A = [], R = Rng(3); for (let i = 0; i < 13; i++) { const a = new Ant(soil, { path: out, act: 1, size: R.r(.9, 1.06), lod: i > 6 ? 1 : 0 }), s0 = -19 + i * 7.1 + R.r(-1.3, 1.3), v = R.r(4.5, 5.0); a.s = t => clamp(s0 + v * t, 0, out.len); a.show = t => s0 + v * t > .5 && s0 + v * t < out.len - .5; A.push(a); const b = new Ant(soil, { path: back, act: .8, size: R.r(.92, 1.06), full: 1, lod: i < 5 ? 1 : 0 }), s1 = -14 + i * 8.3 + R.r(-1.5, 1.5), u = R.r(3.9, 4.4); b.s = t => clamp(s1 + u * t, 0, back.len); b.show = t => s1 + u * t > .5 && s1 + u * t < back.len - .5; const h = R() * 6; b.gaster = t => .05 + .24 * pow(max(0, sway(t, .7, h)), .7); A.push(b); }
    const gr = garden(soil, [...scatter(41, 26, -34, 14, -63, -46, ['grass0', 'grass1', 'grass2']), ...scatter(42, 30, -34, 12, -62, -38, ['moss']), ...scatter(43, 8, 28, 38, -60, -30, ['grass0', 'grass1']), ['leaf', -18, -42, 1.1, .4, .1], ['twig', -30, -33, .8, -.25, 0]]);
    return { soil, noGlass: 1, actors: A, motes: { c: [0, 6, -24], r: [26, 8, 18], n: 150, size: .04 }, props: gr, giCell: 1.3 };
  },
  frame(t) { const k = ease(-1.5, 10.5, t); return { cam: { eye: add([lerp(-8, -3.4, k), lerp(2.7, 4.6, k), lerp(-3.6, -4.4, k)], hand(t, 14, .035)), at: [lerp(-1.6, 3.6, k), lerp(1.0, .7, k), lerp(-17.5, -21, k)], fov: 34, focus: lerp(14.2, 17.4, k), ap: .45 }, light: BACK(1.05, [6.4, 4.6, 2.8], [.3, .3, -.88]), backBlur: .32, backMul: .36, ...caption(t, 1.1, 5.4, 'The others follow.'), fade: 1 - smooth(8.3, 9, t), grade: { bloom: .035 } }; } });

// ============ IV. The colony
SHOTS.push({ id: '15', dur: 9, shadow: { c: [60, -57.6, -2.5], r: 8 }, N: 60,
  setup() {
    const soil = new Soil({ lo: [42, -68, -16], hi: [80, -44, 1.5], h: .38, grow: 2, skip: ['t5'] }), P = [[50, -56.5, -2.3], [55, -57, -2.3], [60, -57, -2.3], [65, -57, -2.3], [71, -57, -2.3]]; soil.fill({ clear: [[P, 3]], fine: [[[60, -59.5, -2.3], 5.5]] });
    const fw = new Path(soil, P), rv = new Path(soil, P.slice().reverse()), a = new Ant(soil, { path: fw, act: .7, full: 1 }), b = new Ant(soil, { path: rv, act: .9 }), X = 60, find = (p, x, sg) => { for (let s = 0; s < p.len; s += .04) if ((p.at(s).p[0] - x) * sg > 0) return s; return p.len / 2; }; go(a, [[0, find(fw, X - 1.86, 1)], [12, find(fw, X - 1.86, 1)]]); const sb = find(rv, X + 1.9, -1); go(b, [[0, sb - 2.6], [1.7, sb], [12, sb]]);
    const m = t => ease(1.6, 2.7, t); a.head = t => [.02 * sway(t, .4), .40 + .02 * sway(t, .7)]; b.head = t => [.03 * sway(t, .5), .1 + .31 * m(t) + .02 * sway(t, .9)]; a.jaw = t => .3 + .1 * m(t); b.jaw = t => .18 + .1 * m(t); for (const q of [a, b]) q.ant = (t, s) => ({ y: -.12 + .1 * m(t), p: .2 * m(t), fp: m(t) * (.42 + .3 * sway(t, q === b ? 3.4 : 1.4, s + (q === b ? 0 : 2))) }); a.body = t => ({ f: 0 }); b.body = t => ({ f: 0 });
    const off = t => { const u = a.pose(t).tip, v = b.pose(t).tip; return sub(u, v); }, d0 = off(6); b.body = t => ({ f: clamp(-d0[0] - .2, -1, 1) * m(t), u: clamp(d0[1], -.3, .3) * m(t) });
    const c = new Ant(soil, { path: new Path(soil, [[53, -57, -6], [58, -57, -6.4], [63, -57, -6], [69, -57, -5.4]]), act: 1, lod: 1 }); c.s = t => 1 + 1.5 * t; const pl = pile(soil, 67.5, -5.2, -55, { cocoons: 8, r: 2.6, seed: 21, l: 1 });
    return { soil, actors: [a, b, c], ab: [a, b], props: t => { pl(t); const u = a.pose(t).tip, v = b.pose(t).tip, k = m(t) * (.9 + .1 * sway(t, 1.1)); if (k > .05) { const p = add(mix3(u, v, .5), [0, .02, 0]), r = .165 * k; clearThing('drop', M4.basis([r * 1.25, 0, 0], [0, r * 1.9, 0], [0, 0, r * 1.2], add(p, [0, -r * .9, 0])), 6, r * 1.3, 2.2); } } };
  },
  frame(t) { const k = ease(-1, 10, t); return { cam: { eye: add([lerp(61.6, 60.5, k), lerp(-56.9, -57.4, k), lerp(8.6, 5.2, k)], hand(t, 15, .015)), at: [60, lerp(-58.5, -58.8, k), -2.3], fov: 27, focus: [60, -58.8, -2.0], ap: .24 }, light: { ...NEST(.9, 1.05), key: { dir: [.45, .5, .72], col: [3, 2.5, 1.8], size: .16 } }, pane: .16, fade: smooth(0, .7, t), ...caption(t, 2.6, 7, 'What one ant finds, all of them eat.'), grade: { vig: .65 } }; } });

SHOTS.push({ id: '16', dur: 11, shadow: { c: [-8, -85, -6], r: 18 }, N: 54,
  setup() {
    const soil = new Soil({ lo: [-36, -102, -24], hi: [22, -66, 1.5], h: .5, grow: 2, skip: ['t3', 't6', 't7'] }), P = [[-20, -84, -7], [-14, -84, -6.6], [-8, -84, -6], [-1, -84, -5.6]]; soil.fill({ clear: [[P, 5], [[[-20, -88, -4], [4, -88, -4]], 4]], fine: [[[-6, -88, -3], 7]] });
    const q = new Ant(soil, { kind: 'queen', path: new Path(soil, P), act: .7, full: 1, low: 1.12 }); go(q, [[0, 11.4], [14, 11.4]]); q.head = t => [.12 * sway(t, .16), .03 * sway(t, .3)]; q.gaster = t => .1 + .02 * sway(t, .2); const A = [q], mk = (pts, K, o = {}) => { const a = new Ant(soil, { path: new Path(soil, pts), act: 1, ...o }); typeof K === 'function' ? a.s = K : go(a, K); A.push(a); return a; };
    const groom = (a, f) => { a.head = t => [.12 * sway(t, f), .22 + .12 * sway(t, f * 1.7, 1)]; a.jaw = t => .14 + .1 * (.5 + .5 * sway(t, f * 3)); };
    groom(mk([[-19, -84, -1.6], [-16, -84, -2.4], [-13.6, -84, -3.6]], [[0, 3.6], [14, 3.6]]), .5); groom(mk([[-24, -84, -5], [-21.4, -84, -5.6], [-19, -84, -6.2]], [[0, 2.4], [14, 2.4]]), .4); groom(mk([[2, -84, -1.9], [-.6, -84, -2.4], [-3, -84, -3.2]], [[0, 0], [3, 2.6], [14, 2.6]]), .6); groom(mk([[-9, -84, -1.4], [-9.4, -84, -2.4], [-9.8, -84, -3.4]], [[0, .7], [14, .7]]), .45);
    mk([[-22, -84, -2], [-14, -84, -1.7], [-6, -84, -1.7], [3, -84, -1.9]], t => .8 + 1.75 * t); mk([[6, -84, -3.2], [2, -84, -4], [0, -84, -7], [-4, -84, -11], [-12, -84, -12]], t => 1 + 1.6 * t, { lod: 1 }); mk([[-23, -84, -9], [-16, -84, -11.5], [-8, -84, -12], [2, -84, -9]], t => 2 + 1.5 * t, { lod: 1 }); const w = mk([[5.4, -84, -1.6], [3, -84, -1.9], [1, -84, -2.6]], [[0, 1.2], [14, 1.2]]); groom(w, .7);
    const b1 = pile(soil, 3.4, -5.4, -82, { cocoons: 13, r: 3.4, seed: 31 }), b2 = pile(soil, -1.6, -2.0, -82, { eggs: 40, larvae: 3, r: 1.7, seed: 33 }), b3 = pile(soil, -20.5, -9.5, -82, { cocoons: 8, larvae: 6, r: 3, seed: 34, l: 1 }), b4 = pile(soil, -5, -11.5, -82, { larvae: 16, r: 2.8, seed: 35, l: 1 });
    return { soil, actors: A, props: t => { b1(t); b2(t); b3(t); b4(t); }, motes: { c: [-8, -82, -5], r: [14, 6, 5], n: 60, size: .03 }, wetAll: .1 };
  },
  frame(t) { const k = ease(-1.5, 12.5, t); return { cam: { eye: add([lerp(4.5, -9.5, k), lerp(-82, -82.8, k), lerp(24, 19.5, k)], hand(t, 16, .035)), at: [lerp(-4, -7.6, k), lerp(-85.4, -85.9, k), -5], fov: 33, focus: [-6, -86, lerp(-4.2, -4.8, k)], ap: .5 }, light: { ...NEST(.95, 1.05), key: { dir: [-.5, .5, .7], col: [3.4, 2.8, 2.0], size: .14 } }, pane: .22, ...caption(t, 1.2, 6.6, 'She has not left this room since the first spring.', 'DAY 400'), fade: 1 - smooth(10.2, 11, t), grade: { vig: .65 } }; } });

SHOTS.push({ id: '17', dur: 21, shadow: { c: [0, -62, -8], r: 142, rc: 142 }, N: 36, timeSteps: 9,
  setup() {
    const soil = new Soil({ lo: [-112, -132, -34], hi: [112, 13, 1.5], h: .8, grow: 2, mounds: [[8, -4, 1], [55, -4, .9, 10], [-47, -4, .9, 10]] }); soil.fill({ size: 1.12 }); const ks = Object.keys(ROUTES), R = Rng(5), A = []; const rs = ks.filter(k => k !== 'j').flatMap(k => [[1, false], [-1, true]].flatMap(([sd, fl]) => [...walks(soil, route(soil, k, sd, fl)), ...walks(soil, wallRoute(soil, k, fl))])), wt = rs.reduce((q, w) => (q.push((q.at(-1) || 0) + w[1] - w[0]), q), []);
    const seen = [], near = q => seen.some(o => o.some((p, j) => dist(p, q[j]) < 2.6)) || q.some(p => segD(p, [-15.5, -84.6, -6.6], [-6, -84.6, -6], 0, 0) < 3.6 || segD(p, [-6, -86, -2], [-6, -86, -8], 0, 0) < 1); let got = 0; for (let i = 0; i < 1500 && got < 190; i++) { const u = R() * wt.at(-1), W = rs[wt.findIndex(v => v >= u)], v = R.r(1.9, 3.8), s0 = R.r(W[0], lerp(W[0], W[1], .75)), s1 = min(W[1], s0 + v * R.r(4, 24)), T0 = R.r(-14, 9), a = new Ant(soil, { path: W[2], lod: 1, act: 1, size: R.r(.9, 1.06), full: R() < .25 ? 1 : 0 }); a.s = t => { const x = clamp((s0 + v * (t - T0) - s0) / (s1 - s0)); return lerp(s0, s1, x); }; const q = [...Array(43)].map((_, j) => a.path.at(a.s(j * .5)).p); if (near(q)) continue; seen.push(q); A.push(a); got++; }
    const top = []; for (let i = 0; i < 40; i++) { const x = R.r(-90, 90), z = R.r(-28, -4), an = R() * TAU, p = new Path(soil, [[x, 9, z], [x + 18 * cos(an), 9, clamp(z + 9 * sin(an), -32, -3)], [x + 36 * cos(an + .3), 9, clamp(z + 14 * sin(an), -32, -3)]].map(q => [clamp(q[0], -108, 108), q[1], q[2]])), a = new Ant(soil, { path: p, lod: 1 }), v = R.r(1.2, 1.7); a.s = t => clamp(2 + v * t, 0, p.len - .5); if (clean(a, [0, 5, 10, 13, 15, 17, 19, 21])) A.push(a); }
    const qn = new Ant(soil, { kind: 'queen', lod: 1, full: 1, path: new Path(soil, [[-20, -84, -7], [-14, -84, -6.6], [-8, -84, -6], [-1, -84, -5.6]]), act: .7 }); go(qn, [[0, 11.4], [30, 11.4]]); A.push(qn);
    const piles = [pile(soil, 4, -5.4, -82, { cocoons: 12, r: 3.4, seed: 31, l: 1 }), pile(soil, -20.5, -8, -82, { cocoons: 8, larvae: 6, r: 3, seed: 34, l: 1 }), pile(soil, 60, -5, -55, { cocoons: 14, r: 4, seed: 41, l: 1 }), pile(soil, -66, -5, -57, { larvae: 18, r: 3.4, seed: 42, l: 1 }), pile(soil, 50, -4.6, -105, { cocoons: 12, larvae: 5, r: 3.6, seed: 43, l: 1 }), pile(soil, -62, -4, -87, { cocoons: 9, r: 3, seed: 44, l: 1 }), pile(soil, 87, -4, -82, { larvae: 9, r: 2.4, seed: 45, l: 1 }), pile(soil, -28, -4.4, -114, { cocoons: 8, r: 3, seed: 46, l: 1 }), pile(soil, -3, -5, -35, { larvae: 8, eggs: 10, r: 2.6, seed: 47, l: 1 })];
    const gr = boxGarden(soil);
    return { soil, actors: A, props: t => { piles.forEach(p => p(t)); gr(t); wood(); }, giCell: 1.9, giQ: 4, inner: .5, paneTop: 28 };
  },
  frame(t) { const k = ease(.4, 15.5, t), z = exp(lerp(Math.log(36), Math.log(520), k)), c = ease(1, 13, t); return { cam: { eye: add([lerp(-4, 34, c), lerp(-82, -14, k), z], hand(t, 17, .0012 * z)), at: [lerp(-7, 0, c), lerp(-85.5, -31, k), -5], fov: 31, focus: z + 2.5, ap: lerp(.5, 1.5, k) }, light: { key: { dir: [-.42, .34, .84], col: [4.6, 3.6, 2.5], size: .06 }, rects: [WINDOW(1.25), rect([560, 130, -900], [170, 0, 60], [0, 230, 0], [1, .72, .42], 1.0), rect([-620, 40, -950], [150, 0, -40], [0, 300, 0], [.5, .62, .8], .7)], amb: [[.2, .21, .24], [.13, .115, .1], [.07, .05, .035]] }, pane: .3, backBlur: .16, backMul: .55, fade: smooth(0, .9, t) * (1 - smooth(19.4, 20.8, t)), text: t < 14 ? null : [['GRAIN BY GRAIN', 960, 150, 74, { ls: 26, f: SERIF, w: 400 }], ['Lasius niger, the black garden ant', 960, 226, 29, { ls: 5, w: 400, c: '#e6d8bf' }]], textA: smooth(15, 16.6, t), grade: { vig: .6 } }; } });
