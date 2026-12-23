// Landing gear: ten wheels on three legs.
function buildGear(kit) {
  const R = kit.rand, L = LAYER.gear;
  const P = (m, paint, at, from, o = {}) => kit.add('gear', m, { paint, at, from, layer: L, dur: 1.1, spin: [R() - .5, R() - .5, R() - .5], ...o });
  // One wheel, axle along x. sg = which side is outboard.
  const wheel = (x, y, u, r, w, sg, at, main) => {
    const z = Z(u), T = M(x, y, z, 0, 0, -Math.PI / 2 * sg), wh = { wheel: [r, y, z], dur: 1.0 }, f = [sg * (2.2 + R()), .3, 0];
    const h = w / 2, tyre = [[r * .56, -h * .8], [r * .7, -h], [r * .86, -h * .98], [r * .96, -h * .74], [r, -h * .4]];
    for (const g of [-.45, 0, .45]) tyre.push([r, h * g - .012], [r * .975, h * g - .008], [r * .975, h * g + .008], [r, h * g + .012]);
    tyre.push([r, h * .4], [r * .96, h * .74], [r * .86, h * .98], [r * .7, h], [r * .56, h * .8]);
    P(lathe(tyre, 30, T), 'rubber', at, f, wh);
    P(lathe([[r * .57, -h * .8], [r * .5, -h * .7], [r * .47, -h * .1], [r * .15, 0]], 22, T), 'hub', at + .02, [-f[0], .2, 0], wh);
    P(lathe([[r * .13, h * .45], [r * .3, h * .3], [r * .42, h * .36], [r * .5, h * .72], [r * .57, h * .8]], 22, T), 'hub', at + .04, f, wh);
    P(cyl(r * .1, r * .13, .05, 12, T.clone().multiply(M(0, h * .55, 0))), 'chrome', at + .08, f, wh);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; P(cyl(.013, .013, .03, 6, T.clone().multiply(M(Math.cos(a) * r * .36, h * .38, Math.sin(a) * r * .36))), 'steel', at + .06 + k * .003, [sg * 1.4, 0, 0], wh); }
    for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU; P(cyl(r * .055, r * .055, .02, 9, T.clone().multiply(M(Math.cos(a) * r * .47, h * .62, Math.sin(a) * r * .47))), 'black', at + .07 + k * .003, [sg * 1.4, 0, 0], wh); }
    if (main) for (let k = 0; k < 4; k++) P(cyl(r * .4, r * .4, .018, 20, T.clone().multiply(M(0, -h * .65 + k * .035, 0))), k % 2 ? 'steel' : 'burnt', at - .02 + k * .004, [-sg * 1.2, 0, 0], wh);
  };
  const bolts = (x, y, z, n, rad, ax, at) => { for (let k = 0; k < n; k++) { const a = k / n * TAU; P(cyl(.014, .014, .035, 6, ax === 'y' ? M(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad) : M(x, y + Math.cos(a) * rad, z + Math.sin(a) * rad, 0, 0, Math.PI / 2)), 'steel', at + k * .004, [0, 1.2, 0]); } };
  // Nose leg
  {
    const u = 3.7, z = Z(u), r = .46, y = GROUND + r;
    P(cyl(.125, .125, 1.25, 18, M(0, -.95, z)), 'white', .02, [0, 3, 0]); P(cyl(.085, .085, .75, 16, M(0, -1.85, z)), 'chrome', .05, [0, -.8, 1.5]);
    P(cyl(.15, .15, .1, 18, M(0, -1.55, z)), 'steel', .07, [0, 2, 0]); P(cyl(.15, .15, .08, 18, M(0, -.38, z)), 'steel', .08, [0, 2, 0]);
    P(cyl(.055, .055, .62, 12, M(0, y, z, 0, 0, Math.PI / 2)), 'steel', .09, [1.5, 0, 0]); P(box(.2, .22, .2, M(0, y + .05, z)), 'pale', .1, [0, 0, 1.5]);
    P(rod([-.13, -.75, z], [-.42, -.22, z - 1.15], .045), 'white', .12, [-1, 1, -1]); P(rod([.13, -.75, z], [.42, -.22, z - 1.15], .045), 'white', .13, [1, 1, -1]);
    P(bar([0, -1.5, z + .13], [0, -1.78, z + .36], .13, .04), 'pale', .15, [0, 0, 1.4]); P(bar([0, -2.3, z + .12], [0, -1.78, z + .36], .13, .04), 'pale', .16, [0, 0, 1.4]);
    P(rod([.14, -1.35, z], [.14, -.5, z + .16], .03), 'chrome', .17, [1.4, 0, 0]); P(rod([-.14, -1.35, z], [-.14, -.5, z + .16], .03), 'chrome', .17, [-1.4, 0, 0]);
    bolts(0, -1.49, z, 8, .13, 'y', .18); bolts(0, -.33, z, 8, .13, 'y', .2);
    P(pipe([[.1, -.5, z + .1], [.17, -1.2, z + .1], [.2, -1.75, z + .22], [.08, -2.35, z + .05]], .014), 'black', .22, [1, 0, 1]); P(pipe([[-.1, -.5, z + .1], [-.17, -1.2, z + .1], [-.2, -1.75, z + .22], [-.08, -2.35, z + .05]], .014), 'black', .22, [-1, 0, 1]);
    P(cyl(.11, .085, .1, 16, M(0, -1.22, z + .19, Math.PI / 2)), 'steel', .24, [0, 0, 1.4]); P(cyl(.095, .095, .02, 16, M(0, -1.22, z + .245, Math.PI / 2)), 'white', .25, [0, 0, 1.4], { glow: 2 });
    P(box(.5, .03, .06, M(0, -1.05, z + .14)), 'steel', .26, [0, 0, 1]);
    wheel(.24, y, u, r, .27, 1, .28); wheel(-.24, y, u, r, .27, -1, .28);
    // Door behind the leg
    P(join(box(.72, .95, .035, M(0, -.98, z - .42, .1)), box(.5, .05, .06, M(0, -.75, z - .4, .1)), box(.5, .05, .06, M(0, -1.2, z - .43, .1))), 'slate', .9, [0, -.4, -2.4]);
    for (const s of [-1, 1]) P(rod([s * .2, -.9, z - .4], [s * .12, -.75, z - .08], .02), 'steel', .93, [s, 0, 0]);
  }
  // Main legs, four wheels each
  for (const s of [-1, 1]) {
    const x = s * 6.62, u = 11.3, z = Z(u), r = .56, y = GROUND + r, b = .64, o = s > 0 ? .02 : 0;
    P(cyl(.2, .2, 1.55, 20, M(x, -.75, z)), 'white', .04 + o, [0, 3.2, 0]); P(cyl(.135, .135, .95, 18, M(x, -1.85, z)), 'chrome', .1 + o, [0, -.7, 1.6]);
    P(cyl(.235, .235, .13, 20, M(x, -1.5, z)), 'steel', .12 + o, [0, 2, 0]); P(cyl(.235, .235, .1, 20, M(x, -.1, z)), 'steel', .13 + o, [0, 2, 0]);
    P(box(.22, .24, b * 2 + .3, M(x, y, z)), 'pale', .14 + o, [0, 0, 2.4]); P(cyl(.14, .14, .36, 14, M(x, y, z, 0, 0, Math.PI / 2)), 'steel', .16 + o, [2 * s, 0, 0]);
    for (const q of [-1, 1]) P(cyl(.07, .07, 1.02, 14, M(x, y, z + q * b, 0, 0, Math.PI / 2)), 'steel', .18 + o, [2.2 * s, 0, 0]);
    P(rod([x, -1.15, z + .1], [x, .05, z + 1.75], .075), 'white', .2 + o, [0, 1, 2]); P(rod([x, -1.15, z - .1], [x, -.1, z - 1.5], .06), 'white', .21 + o, [0, 1, -2]);
    P(rod([x - s * .1, -1, z], [x - s * .62, .0, z], .06), 'white', .22 + o, [-s * 2, .5, 0]);
    P(bar([x, -1.5, z - .22], [x, -1.86, z - .5], .2, .055), 'pale', .24 + o, [0, 0, -1.6]); P(bar([x, -2.2, z - .16], [x, -1.86, z - .5], .2, .055), 'pale', .25 + o, [0, 0, -1.6]);
    P(rod([x + s * .1, y + .1, z + .5], [x + s * .1, -1.45, z + .2], .035), 'chrome', .26 + o, [0, 0, 1.6]);
    bolts(x, -1.42, z, 10, .2, 'y', .28 + o); bolts(x, -.04, z, 10, .2, 'y', .3 + o); bolts(x + s * .19, y, z, 6, .1, 'x', .31 + o);
    for (const q of [-1, 1]) { P(pipe([[x + q * .12, -.2, z + .16], [x + q * .24, -1.3, z + .14], [x + q * .26, -1.9, z + .3], [x + q * .12, y + .14, z + .55]], .017), 'black', .33 + o, [q, 0, 1.4]); P(pipe([[x + q * .12, -.2, z - .16], [x + q * .24, -1.3, z - .16], [x + q * .27, -2, z - .3], [x + q * .12, y + .14, z - .55]], .017), 'copper', .33 + o, [q, 0, -1.4]); }
    for (let k = 0; k < 4; k++) P(torus(.21, .018, 5, 18, M(x, -.35 - k * .3, z, Math.PI / 2)), 'steel', .34 + o + k * .01, [0, 1.6, 0]);
    let w = 0; for (const q of [1, -1]) for (const p of [1, -1]) wheel(x + p * .37, y, u - q * b, r, .36, p, .4 + o + .09 * w++, true);
    // Large outboard door hanging beside the leg
    const X = x + s * .78, dz = [[z + 1.75, -.55], [z - 1.75, -.55], [z - 1.25, -2.12], [z + 1.35, -2.12]];
    const dm = plate(dz.map(p => v2(z + 2 - p[0], p[1])), [], X, NOSE_Z - (z + 2), X, NOSE_Z - (z - 2), .045);
    P(dm, 'slate', .9 + o, [s * 3, -.4, 0], { dur: 1.3 });
    for (let k = 0; k < 4; k++) P(box(.07, 1.35 - (k % 3 ? 0 : .12), .05, M(X - s * .05, -1.3, z + 1.2 - k * .8)), 'pale', .92 + o + k * .01, [-s * 1.2, 0, 0]);
    for (const y0 of [-.8, -1.4, -1.95]) P(box(.06, .05, 2.6, M(X - s * .05, y0, z + .02)), 'pale', .94 + o, [-s * 1.2, 0, 0]);
    for (const q of [-1, 1]) P(rod([X - s * .06, -1.05, z + q * .5], [x + s * .2, -.6, z + q * .12], .03), 'steel', .96 + o, [0, 1, q]);
  }
}
