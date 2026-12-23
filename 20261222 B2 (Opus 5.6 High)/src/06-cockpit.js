// Cockpit, avionics racks and radar. Plain, illustrative shapes; the layout is not a real one.
function buildCockpit(kit) {
  const R = kit.rand, L = LAYER.systems;
  const P = (m, paint, at, from, o = {}) => kit.add('cockpit', m, { paint, at: clamp(at + R() * .02), from, layer: L, dur: .9, spin: [(R() - .5) * .6, (R() - .5) * .6, (R() - .5) * .6], ...o });
  const FY = .12, scr = [[.10, .55, .28], [.10, .42, .6], [.6, .3, .06], [.12, .5, .45]];
  // Pressure tub
  P(box(2.5, .06, 3.1, M(0, FY, Z(4.4))), 'slate', 0, [0, 2.5, 2]);
  P(box(2.5, .95, .06, M(0, FY + .45, Z(5.95))), 'slate', .03, [0, 2.5, -1]);
  P(loft([[[-1.25, FY, Z(2.95)], [-1.1, .62, Z(2.9)], [0, .72, Z(2.75)], [1.1, .62, Z(2.9)], [1.25, FY, Z(2.95)]], [[-1.0, FY - .1, Z(2.1)], [-.8, .35, Z(2.1)], [0, .45, Z(2.0)], [.8, .35, Z(2.1)], [1.0, FY - .1, Z(2.1)]]], false), 'slate', .05, [0, 1, 3]);
  for (const s of [-1, 1]) {
    P(box(.05, .62, 3.1, M(s * 1.25, FY + .3, Z(4.4))), 'slate', .04, [s * 2, 1, 0]);
    for (let k = 0; k < 6; k++) P(box(.05, .6, .06, M(s * 1.29, FY + .3, Z(3.1 + k * .5))), 'pale', .06, [s * 1.5, .3, 0]);
    // Side console with rows of switches
    P(box(.36, .42, 1.5, M(s * 1.02, FY + .24, Z(4.25))), 'dark', .12, [s * 1.6, .6, 0]);
    for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) { const c = hash1(i * 7 + j * 3 + s); P(c > .4 ? box(.04, .03, .05, M(s * 1.02 + (j - 1.5) * .075, FY + .465, Z(3.62 + i * .105))) : cyl(.017, .02, .045, 7, M(s * 1.02 + (j - 1.5) * .075, FY + .47, Z(3.62 + i * .105))), c > .93 ? 'red' : c > .8 ? 'yellow' : c > .3 ? 'white' : 'steel', .5 + i * .01, [0, .9 + R() * .5, 0], { dur: .6 }); }
    // Seat
    const x = s * .5, z = Z(4.55), q = .2 + (s > 0 ? .03 : 0), S = (m, p, k, f = [0, 2, -.8]) => P(m, p, q + k * .012, f);
    S(box(.06, 1.25, .08, M(x - .17, FY + .68, z - .3, -.2)), 'steel', 0); S(box(.06, 1.25, .08, M(x + .17, FY + .68, z - .3, -.2)), 'steel', 0);
    S(box(.5, .16, .5, M(x, FY + .28, z)), 'dark', 1); S(box(.44, .09, .46, M(x, FY + .4, z + .01, -.08)), 'cloth', 2); S(box(.44, .68, .1, M(x, FY + .78, z - .27, -.2)), 'cloth', 3);
    S(box(.34, .24, .13, M(x, FY + 1.24, z - .37, -.2)), 'dark', 4); S(box(.24, .15, .05, M(x, FY + 1.25, z - .29, -.2)), 'olive', 5);
    for (const e of [-1, 1]) { S(box(.05, .3, .5, M(x + e * .26, FY + .42, z)), 'dark', 6, [e, .5, 0]); S(box(.055, .7, .02, M(x + e * .1, FY + .78, z - .205, -.2)), 'olive', 7, [0, .6, 1]); S(torus(.05, .012, 5, 10, M(x + e * .2, FY + .55, z + .2, 0, Math.PI / 2)), 'yellow', 8, [e, .6, .5]); S(cyl(.035, .035, .8, 8, M(x + e * .23, FY + .72, z - .37, -.2)), 'white', 5); S(box(.08, .06, .02, M(x + e * .05, FY + .52, z - .05)), 'steel', 9); }
    for (let k = 0; k < 3; k++) S(box(.4, .02, .02, M(x, FY + .6 + k * .2, z - .215 - k * .04, -.2)), 'dark', 9);
    // Control column and pedals
    S(cyl(.02, .03, .42, 8, M(x, FY + .28, Z(3.72))), 'steel', 10, [0, .4, 1.2]); S(torus(.12, .018, 6, 16, M(x, FY + .52, Z(3.7), -.4), Math.PI * 1.2), 'dark', 11, [0, .4, 1.2]); for (const e of [-1, 1]) S(box(.12, .16, .03, M(x + e * .1, FY + .14, Z(3.2), -.5)), 'steel', 12, [0, 0, 1.4]);
  }
  // Centre console
  P(box(.3, .4, 1.3, M(0, FY + .22, Z(4.0))), 'dark', .14, [0, 1.6, 0]);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) { const c = hash1(i * 5 + j * 11); P(box(.045, .03, .05, M((j - 1) * .085, FY + .435, Z(3.75 + i * .1))), c > .9 ? 'red' : c > .55 ? 'white' : 'pale', .52 + i * .01, [0, 1 + R() * .5, 0], { dur: .6, glow: c > .8 ? .8 : 0 }); }
  for (let k = 0; k < 4; k++) { P(box(.035, .16, .03, M(-.09 + k * .06, FY + .5, Z(3.6), .3)), 'steel', .6, [0, 1, 0]); P(box(.05, .035, .05, M(-.09 + k * .06, FY + .59, Z(3.62), .3)), 'black', .62, [0, 1, 0]); }
  // Main panel, screens and the shade above it
  const pm = (x, y, w, h, d, z = 0) => box(w, h, d, M(0, FY + .72, Z(3.12), -.32).multiply(M(x, y, z)));
  P(pm(0, 0, 2.3, .52, .07), 'dark', .3, [0, 1.4, 1.6]);
  [[-.92, .02], [-.62, .02], [-.32, .02], [.32, .02], [.62, .02], [.92, .02], [0, .08], [-.62, -.17], [.62, -.17]].forEach(([x, y], k) => { const w = k > 6 ? .3 : .24, h = k > 6 ? .12 : .24; P(pm(x, y, w + .035, h + .035, .03, -.045), 'black', .4 + k * .02, [0, .5, -1.2]); P(pm(x, y, w, h, .012, -.064), 'black', .42 + k * .02, [0, .5, -1.2], { tint: scr[k % 4], glow: 1.5, screen: 1 }); });
  for (let k = 0; k < 40; k++) { const x = -1.05 + (k % 20) * .11, y = k < 20 ? .215 : -.235; P(pm(x, y, .035, .025, .03, -.045), hash1(k) > .8 ? 'yellow' : 'pale', .6 + k * .003, [0, .6, -1], { dur: .6 }); }
  P(loft([[[-1.15, .92, Z(3.36)], [-.7, 1.08, Z(3.4)], [0, 1.12, Z(3.42)], [.7, 1.08, Z(3.4)], [1.15, .92, Z(3.36)]], [[-1.0, .8, Z(2.85)], [-.6, .98, Z(2.8)], [0, 1.02, Z(2.78)], [.6, .98, Z(2.8)], [1.0, .8, Z(2.85)]]], false), 'cloth', .72, [0, 1.6, 1.4]);
  // Avionics racks behind and beside the crew
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const x = s * (1.72 + (r > 1 ? .02 : 0)), y = -.42 + r * .36, z = Z(5.15 + c * .37), q = .66 + (r * 4 + c) * .012;
    P(box(.5, .29, .3, M(x, y, z)), c % 2 ? 'dark' : 'slate', q, [s * 2.2, .5, 0]);
    P(torus(.05, .009, 5, 8, M(x + s * .255, y, z - .06, 0, Math.PI / 2), Math.PI), 'steel', q + .03, [s, 0, 0]); P(box(.02, .05, .09, M(x + s * .255, y + .07, z + .07)), hash1(r * 4 + c) > .5 ? 'orange' : 'white', q + .04, [s, 0, 0]);
    P(cyl(.018, .018, .05, 7, M(x + s * .27, y - .08, z + .08, 0, 0, Math.PI / 2)), 'copper', q + .05, [s, 0, 0]);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) P(pipe([[s * (1.98 + k * .012), .5 - k * .05, Z(5.0)], [s * 2.05, .3 - k * .06, Z(4.4)], [s * (1.75 - k * .05), .05 - k * .03, Z(3.6)], [s * (1.2 - k * .05), -.1, Z(2.9)]], .013, 5), k % 3 === 0 ? 'copper' : k % 3 === 1 ? 'black' : 'orange', .84 + k * .01, [s * 1.6, .4, .8]);
    // Radar panel in the leading edge
    const m = M(s * 2.75, -.12, Z(3.25), 0, s * .61, 0);
    P(box(1.05, .5, .06, m), 'pale', .78, [s * 1, 0, 2.6]); P(box(1.15, .06, .12, m.clone().multiply(M(0, .28, -.03))), 'steel', .8, [s, 0, 2.2]); P(box(1.15, .06, .12, m.clone().multiply(M(0, -.28, -.03))), 'steel', .8, [s, 0, 2.2]);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) P(box(.065, .09, .02, m.clone().multiply(M(-.46 + i * .0836, -.18 + j * .12, .045))), 'yellow', .82 + i * .006, [s * .4, 0, 1.6], { dur: .6, tint: [.30, .22, .10] });
  }
}
