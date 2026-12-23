// Two weapons bays, shown empty: white liners and a plain rotating launcher in each.
function buildBays(kit) {
  const R = kit.rand, L = LAYER.systems, A = 7.1, B = 13.85;
  const P = (m, paint, at, from, o = {}) => kit.add('bays', m, { paint, at: clamp(at + R() * .02), from, layer: L, dur: .9, spin: [(R() - .5) * .5, (R() - .5) * .5, (R() - .5) * .5], ...o });
  for (const s of [-1, 1]) {
    const X = s * 1.3, y = -.08, zc = Z((A + B) / 2), o = s > 0 ? .06 : 0;
    // Launcher
    P(cyl(.2, .2, 5.3, 20, M(X, y, zc, Math.PI / 2)), 'steel', .02 + o, [0, 3, 0], { dur: 1.3, spin: [0, 0, 1.5] });
    for (const e of [-1, 1]) { P(cyl(.52, .52, .07, 24, M(X, y, zc + e * 2.7, Math.PI / 2)), 'pale', .08 + o, [0, 2.5, e * 1.2]); P(cyl(.3, .3, .2, 18, M(X, y, zc + e * 2.86, Math.PI / 2)), 'dark', .1 + o, [0, 2.5, e]); P(box(1.7, .12, .16, M(X, y + .0, zc + e * 3.05)), 'white', .12 + o, [0, 2.5, e]); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; P(cyl(.02, .02, .05, 6, M(X + Math.cos(a) * .42, y + Math.sin(a) * .42, zc + e * 2.75, Math.PI / 2)), 'steel', .14 + o, [0, .8, e]); } }
    for (let k = 0; k < 8; k++) {
      const a = (k + .5) / 8 * TAU, c = Math.cos(a), d = Math.sin(a), T = M(X + c * .36, y + d * .36, zc, 0, 0, a - Math.PI / 2);
      P(box(.16, .1, 4.7, T), 'white', .2 + k * .02 + o, [c * 2, Math.abs(d) * 1.6 + .6, 0]);
      for (let j = 0; j < 6; j++) P(box(.1, .06, .14, T.clone().multiply(M(0, .07, -2 + j * .8))), j % 3 ? 'dark' : 'steel', .34 + k * .012 + j * .004 + o, [c * 1.2, .8, 0], { dur: .6 });
      P(rod([X + c * .1, y + d * .1, zc + 1.2], [X + c * .34, y + d * .34, zc + 1.2], .03, 6), 'pale', .26 + o, [0, 1, 0]); P(rod([X + c * .1, y + d * .1, zc - 1.2], [X + c * .34, y + d * .34, zc - 1.2], .03, 6), 'pale', .26 + o, [0, 1, 0]);
    }
    // Side liners, end walls, then the tiled roof
    for (const e of [0, 1]) for (let k = 0; k < 11; k++) { const x = s * (e ? 2.46 : .09), z = Z(A + .3 + k * .612); P(box(.03, 1.2, .58, M(x, -.02, z)), 'pale', .48 + k * .008 + o, [0, 2.2, 0]); }
    for (const e of [-1, 1]) P(box(2.35, 1.2, .04, M(s * 1.27, -.02, zc + e * 3.33)), 'white', .56 + o, [0, 2, e]);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const x = .39 + j * .59, u = A + .3 + i * .56, y = Math.min(.64, topBase(x + .3, u + .3) - .17, topBase(x + .3, u - .3) - .17); P(box(.555, .035, .525, M(s * x, y, Z(u))), 'white', .66 + i * .018 + j * .008 + o * .5, [0, 1.8 + R(), 0], { dur: .7 }); }
    for (let k = 0; k < 4; k++) P(rod([s * 2.38, .5 - .1 * (k % 2), Z(8 + k * 1.6)], [s * 2.3, -.45, Z(8 + k * 1.6)], .03, 8), 'chrome', .62 + o, [s, .6, 0]);
    for (let k = 0; k < 3; k++) P(rod([s * (.2 + k * .06), .56, Z(A + .2)], [s * (.2 + k * .06), .56, Z(B - .2)], .018, 6), k ? 'copper' : 'orange', .64 + o, [0, 1.5, 0]);
  }
}
