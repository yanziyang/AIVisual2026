// Four turbofans, their S-shaped intake ducts and flat exhausts.
const ENG = { u: 9.75, y: .28, r: .53, xs: [3.72, 4.92] };
const superRing = (cx, cy, z, w, h, pow, n = 24) => Array.from({ length: n }, (_, k) => { const a = -k / n * TAU, c = Math.cos(a), s = Math.sin(a); return [cx + w * Math.sign(c) * Math.pow(Math.abs(c), pow), cy + h * Math.sign(s) * Math.pow(Math.abs(s), pow), z]; });
function buildEngines(kit) {
  const R = kit.rand, L = LAYER.systems;
  const P = (m, paint, at, from, o = {}) => kit.add('engines', m, { paint, at: clamp(at + R() * .015), from, layer: L, dur: 1.0, spin: [(R() - .5) * .5, (R() - .5) * .5, (R() - .5) * .5], ...o });
  let e = 0;
  // Dark face plates that close the gap between each pair of ducts and the engine cover
  for (const s of [-1, 1]) for (const [u, w, y, hw, hh] of [[7.7, 1.8, .37, .65, .28], [14.2, 1.66, .13, .77, .105]]) {
    const N = 25, top = [], low = []; for (let i = 0; i < N; i++) { const q = -w + 2 * w * i / (N - 1), x = s * (NAC_X + q); top.push(v2(q + w, Math.max(topFull(x, u) - .04, topBase(x, u) + .01))); low.push(v2(q + w, topBase(x, u) - .1)); }
    const cy = topBase(NAC_X, u) + y; if (u > 10) { P(plate([...low, ...top.slice().reverse()], [], s * (NAC_X - w), u, s * (NAC_X + w), u, .03), 'black', .97, [0, 1.6, -2]); continue; }
    P(plate([...low, ...top.slice().reverse()], [-.72, .72].map(d => ringHole(w + d, cy, hw, hh, 24, .45)), s * (NAC_X - w), u, s * (NAC_X + w), u, .04), 'black', .3, [0, 2, 2]);
  }
  for (const s of [-1, 1]) for (const x0 of ENG.xs) {
    const X = s * x0, { u, y, r } = ENG, z = Z(u), o = .04 * e++, T = M(X, y, z, Math.PI / 2, 0, 0);   // lathe axis +y -> +z (forward)
    const D = -(x0 - NAC_X) / .6;                                              // which way is 'inner'
    // --- intake duct, mouth to fan
    const ring = t => {
      const q = sstep(0, 1, t), uu = lerp(7.72, 9.6, t), mx = s * (x0 > NAC_X ? 5.02 : 3.58), my = topBase(NAC_X, 7.7) + .37;
      return superRing(lerp(mx, X, q), lerp(my, y, q), Z(uu), lerp(.66, .55, q), lerp(.30, .55, q), lerp(.45, 1, q));
    };
    for (let k = 0; k < 7; k++) {
      P(loft([0, .33, .66, 1].map(f => ring((k + f) / 7))), 'duct', .02 + o + k * .018, [s * .8, 2 + R(), 2.2], { inside: 1 });
      const a = ring((k + .5) / 7), c = [0, 0, 0]; a.forEach(p => p.forEach((v, i) => c[i] += v / a.length));
      const g = (f, dz) => a.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f, p[2] + dz]); P(loft([g(1.0, .02), g(1.06, .02), g(1.06, -.02), g(1.0, -.02)]), 'bronze', .06 + o + k * .018, [s * .8, 1.6, 0]);
    }
    // --- engine body, drawn front to back as turned rings
    const S = (a, b, r0, r1, paint, at, seg = 28) => P(lathe([[r0 - .03, -a], [r0, -a], [r1, -b], [r1 - .03, -b]], seg, T), paint, at + o, [0, 2.6, 0], { dur: 1.2, spin: [0, 0, 0] });
    S(.0, .34, r, r, 'pale', .16); S(.34, .62, r, r * .93, 'steel', .165); S(.62, .92, r * .93, r * .8, 'titan', .17); S(.92, 1.22, r * .8, r * .77, 'steel', .175); S(1.22, 1.52, r * .77, r * .83, 'titan', .18); S(1.52, 1.86, r * .83, r * .86, 'burnt', .185); S(1.86, 2.2, r * .86, r * .84, 'titan', .19); S(2.2, 2.62, r * .84, r * .8, 'steel', .195);
    const FL = [[0, r], [.34, r], [.62, r * .93], [.92, r * .8], [1.22, r * .77], [1.52, r * .83], [1.86, r * .86], [2.2, r * .84], [2.62, r * .8]];
    FL.forEach(([a, q], k) => { P(lathe([[q - .01, -a + .02], [q + .035, -a + .02], [q + .035, -a - .02], [q - .01, -a - .02]], 28, T), 'steel', .24 + k * .008 + o, [0, 2.2, 0]); for (let j = 0; j < 18; j++) { const b = j / 18 * TAU; P(cyl(.0095, .0095, .055, 5, M(X + Math.cos(b) * (q + .02), y + Math.sin(b) * (q + .02), z - a, Math.PI / 2)), 'dark', .32 + k * .012 + j * .001 + o, [Math.cos(b) * .9, .5 + Math.abs(Math.sin(b)) * .6, 0], { dur: .5 }); } });
    // fan
    P(lathe([[0, .1], [.05, .08], [.1, 0], [.13, -.12], [.13, -.2]], 16, T), 'dark', .22 + o, [0, .3, 2]);
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; P(box(.012, r - .16, .13, T.clone().multiply(M(0, -.13, 0, 0, a, 0)).multiply(M((r - .16) / 2 + .13, 0, 0, 0, 0, Math.PI / 2)).multiply(M(0, 0, 0, 0, .6, 0))), 'steel', .2 + k * .003 + o, [0, .3, 1.8], { dur: .7 }); }
    // plumbing, gearbox and brackets
    for (let k = 0; k < 9; k++) { const a = .5 + k * .62, q = r * .93, a2 = a + (hash1(k + e) - .5) * .9, z0 = z - .45 - hash1(k) * .4, z1 = z - 1.7 - hash1(k + 9) * .8, C = (b, w, zz) => [X + Math.cos(b) * w, y + Math.sin(b) * w, zz]; P(pipe([C(a, q - .06, z0 + .05), C(a, q + .02, z0 - .1), C(lerp(a, a2, .5), q - .02, (z0 + z1) / 2), C(a2, q - .01, z1 + .1), C(a2, q - .1, z1)], .014 + hash1(k * 3) * .012, 6), ['copper', 'steel', 'titan', 'black'][k % 4], .5 + k * .008 + o, [Math.cos(a) * 1.2, 1, 0]); }
    [[.95, .3, .2, .42, 'dark'], [1.35, .26, .17, .3, 'pale'], [.72, .16, .16, .2, 'steel']].forEach(([a, w, h, d, c], k) => P(box(w, h, d, M(X + D * .16 * (k - 1), y - r * .8 - h * .4, z - a)), c, .58 + k * .01 + o, [0, -.8, 0]));
    [[.5, 1.1], [1.1, .7], [1.7, 1.9], [2.4, 1.3]].forEach(([a, b], k) => P(box(.12, .06, .16, M(X + Math.cos(b) * r * .97, y + Math.sin(b) * r * .97, z - a, 0, 0, b - Math.PI / 2)), k % 2 ? 'dark' : 'orange', .6 + k * .01 + o, [0, 1.3, 0]));
    // --- exhaust: round behind the engine, wide and flat at the outlet
    const ex = t => { const q = sstep(0, 1, t), uu = lerp(12.4, 14.75, t), xx = s * (x0 > NAC_X ? 5.12 : 3.48); return superRing(lerp(X, xx, q), lerp(y, topBase(NAC_X, 14.75) + .13, q), Z(uu), lerp(r * .84, .78, q), lerp(r * .84, .11, q), lerp(1, .4, q)); };
    for (let k = 0; k < 8; k++) {
      P(loft([0, .33, .66, 1].map(f => ex((k + f) / 8))), k > 4 ? 'burnt' : 'titan', .64 + k * .012 + o, [0, 1.6, -2.6], { inside: 1 });
      const a = ex((k + .5) / 8), c = [0, 0, 0]; a.forEach(p => p.forEach((v, i) => c[i] += v / a.length)); const g = (f, dz) => a.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f, p[2] + dz]); P(loft([g(1, .02), g(1.05, .02), g(1.05, -.02), g(1, -.02)]), 'bronze', .68 + k * .012 + o, [0, 1.4, -1]);
    }
  }
}
