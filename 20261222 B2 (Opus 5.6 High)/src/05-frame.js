// Airframe: keels, bulkheads, wing spars, ribs, stringers, caps and clips. Everything is cut from the outer shape.
const BULK = [4.9, 6.75, 8.35, 9.6, 11.0, 12.6, 14.05, 14.95];
const RIBX = [7.4]; while (RIBX[RIBX.length - 1] < 24.2) RIBX.push(RIBX[RIBX.length - 1] + (RIBX.length < 6 ? .94 : .9));
const SPART = [.11, .36, .62, .85];
const uAt = (x, t) => lerp(LE(x), TE(x), t);
function buildFrame(kit) {
  const R = kit.rand, L = LAYER.frame;
  const P = (m, paint, at, from, o = {}) => kit.add('frame', m, { paint, at: clamp(at + R() * .03), from, layer: L, dur: 1.0, spin: [(R() - .5) * .22, (R() - .5) * .22, (R() - .5) * .22], ...o });
  // A web with its two caps.
  const beam = (ax, au, bx, bu, o, paint, at, from, cap = .15, capPaint = paint) => {
    const w = web(ax, au, bx, bu, o); P(w.plate, paint, at, from);
    if (cap) { P(flange(w, 'T', cap), capPaint, at + .02, [from[0] * .7, 2 + R(), from[2] * .7]); P(flange(w, 'B', cap), capPaint, at + .02, [from[0] * .7, -.5, from[2] * .7]); }
    return w;
  };
  const stiff = (x, u, side, paint, at) => { const t = topIn(x, u) - .1, b = bot(x, u) + .1; if (t - b > .3) P(box(.05, t - b, .035, M(x + side * .04, (t + b) / 2, Z(u))), paint, at, [side * 1.2, .5, 0]); };
  // Keels: long webs front to back
  const keel = (x, us, o, paint, at) => { for (let k = 0; k < us.length - 1; k++) { const g = Math.abs(us[k] - 9) / 18; beam(x, us[k], x, us[k + 1], { th: .055, ...o }, paint, at + g * .5, [x * .25, 2.6 + R() * 1.5, (us[k] > 9 ? -1 : 1) * 1.5], .2); if (o.hi === undefined) { stiff(x, us[k] + .05, 1, paint, at + .1 + g * .5); stiff(x, us[k] + .05, -1, paint, at + .1 + g * .5); } } };
  keel(0, [1.35, 2.6, 3.9, 5.3, 6.75], { hi: .4 }, 'bronze', 0);
  keel(0, [6.75, 8.35, 9.6, 11, 12.6, 14.05, 15.4, 17.3], {}, 'bronze', 0);
  for (const s of [-1, 1]) {
    keel(s * 1.42, [2.1, 3.4, 4.9, 6.75], { hi: .56 }, 'bronze', .06);
    keel(s * 2.55, [2.8, 4.9, 6.75, 8.35, 9.6, 11, 12.6, 14.05, 15.6], {}, 'bronze', .04);
    keel(s * 5.98, [5.3, 6.75, 8.35, 9.6, 11, 12.6, 14.05, 16.6], {}, 'bronze', .08);
    keel(s * 7.4, [6.2, 8.35, 9.6, 11, 12.6, 14.05, 16.1], {}, 'bronze', .12);
    // Bulkheads: cross-wise. They arch over the bays and ring the engines.
    BULK.forEach((u, k) => {
      const at = .1 + k * .02, f = [0, 3 + R(), 0], xs = [[0, 2.55], [2.55, 5.98], [5.98, 7.4]];
      xs.forEach(([a, b], j) => {
        const lim = (u - 1.0) / SWEEP; if (a > lim - .3) return; b = Math.min(b, lim); if (u > TE(b) - .4) return;
        const bay = j === 0 && u > 7 && u < 14, eng = j === 1 && u > 7 && u < 14.5, front = j === 0 && u < 5;
        beam(s * a, u, s * b, u, { th: .05, big: j === 1 && u > 6.5 ? 1 : 0, lo: bay ? .66 : 0, hi: front ? .5 : 1, n: 12 }, eng || !bay ? (j === 0 ? 'bronze' : 'lime') : 'lime', at + j * .02, [s * j * .6, f[1], 0], .16);
      });
    });
    // Light hoops over the bays between the bulkheads
    for (const u of [7.5, 8.95, 10.3, 11.8, 13.3]) beam(0, u, s * 2.55, u, { th: .04, lo: .8, n: 10, holes: 1 }, 'lime', .24, [0, 2.6, 0], .1);
    for (const u of [2.75, 3.6, 4.3]) beam(s * 1.42, u, s * Math.min(2.55, (u - .9) / SWEEP), u, { th: .035 }, 'lime', .22, [s, 2, 0], .08);
    // Front spar of the centre section, along the leading edge
    const fx = [.12, 1.3, 2.55, 3.7, 4.85, 5.98, 7.4];
    for (let k = 0; k < 6; k++) beam(s * fx[k], LE(fx[k]) + 1.0, s * fx[k + 1], LE(fx[k + 1]) + (k === 5 ? 1.3 : 1.0), { th: .05 }, 'bronze', .16 + k * .02, [s * 1.5, 1.2, 2.5], .18);
    for (const x of [3.4, 4.25, 5.1, 6.7]) beam(s * x, LE(x) + 1.0, s * x, Math.max(6.75, LE(x) + 2.2), { th: .035 }, 'lime', .22, [0, 2.4, 1], .1);
    for (let x = .7; x < 7.4; x += .62) beam(s * x, LE(x) + .16, s * x, LE(x) + .97, { th: .03, inset: .045 }, 'lime', .26 + x * .01, [0, .8, 2.6], .06);
    for (const x of [.9, 1.75, 3.1, 3.7, 4.5, 5.2, 6.7]) { const a = 14.95, b = TE(x) - .42; if (b > a + .4) beam(s * x, a, s * x, b, { th: .035 }, 'lime', .28, [0, 1.8, -2], .09); }
    // White box around the main wheel bay
    for (const u of [9.62, 12.95]) P(web(s * 6.0, u, s * 7.38, u, { th: .07, inset: .16, seg: 18 }).plate, 'white', .3, [s * 2.5, 1.2, 0]);
    P(web(s * 7.33, 9.62, s * 7.33, 12.95, { th: .06, inset: .16, seg: 18 }).plate, 'white', .32, [s * 3, 1, 0]);
    P(rod([s * 6.05, .1, Z(11.3)], [s * 7.35, .1, Z(11.3)], .1, 14), 'white', .34, [0, 2.5, 0]);
    // Edge members that tie the rib ends together along the leading and trailing edges
    const edge = (x, x2, at) => { for (const [f, w] of [[x => LE(x) + .13, .1], [x => TE(x) - Math.min(.45, (TE(x) - LE(x)) * .055), .07]]) { const y = (x, u) => (topIn(x, u) + bot(x, u)) / 2, a = f(x), b = f(x2); P(bar([s * x, y(x, a), Z(a)], [s * x2, y(x2, b), Z(b)], w, .1), 'bronze', at, [s * 2, 1, a < 9 ? 1.5 : -1.5]); } };
    const ex = [.02, .7, 1.32, 1.94, 2.56, 3.18, K3, 4.42, 5.04, 5.66, K2, 6.9, 7.4]; for (let k = 0; k < ex.length - 1; k++) edge(ex[k], ex[k + 1], .34 + k * .01);
    for (let i = 0; i < RIBX.length - 1; i++) { const a = RIBX[i], b = RIBX[i + 1]; if (a < K1 && b > K1) { edge(a, K1, .4 + i * .02); edge(K1, b, .4 + i * .02); } else edge(a, b, .4 + i * .02); }
    // Wings: spars, then ribs from root to tip
    const n = RIBX.length;
    for (let i = 0; i < n; i++) {
      const x = RIBX[i], q = i / n, x2 = RIBX[i + 1];
      if (x2) for (let j = 0; j < 4; j++) {
        beam(s * x, uAt(x, SPART[j]), s * x2, uAt(x2, SPART[j]), { th: .045, n: 4 }, j === 0 || j === 3 ? 'bronze' : j === 1 ? 'bronze' : 'green', .18 + q * .42, [s * (3 + R() * 2), .8 + R() * 2, (1.5 - j) * .8], .14);
        const mx = (x + x2) / 2, mu = uAt(mx, SPART[j]), t = topIn(mx, mu) - .1, b = bot(mx, mu) + .1; P(box(.03, t - b, .06, M(s * mx, (t + b) / 2, Z(mu) + .045, 0, 0, 0)), 'pale', .5 + q * .4, [0, 1.6, .6]);
      }
      const ts = [.022, ...SPART, .945];
      for (let j = 0; j < 5; j++) {
        beam(s * x, uAt(x, ts[j]), s * x, uAt(x, ts[j + 1]), { th: .032, inset: .06 }, (i * 5 + j * 3) % 7 === 0 ? 'green' : 'lime', .3 + q * .48, [s * R(), 2.2 + R() * 2.4, (R() - .5) * 2], .085);
        if (j && j < 5) for (const e of [-1, 1]) for (const ud of [-1, 1]) { const u = uAt(x, ts[j]) + ud * .06, y = e > 0 ? topIn(x, u) - .13 : bot(x, u) + .13; P(box(.09, .06, .05, M(s * x + s * .05, y, Z(u))), 'steel', .46 + q * .48, [s * .8, e * .9, 0]); }
      }
      if (x2) for (let j = 0; j < 9; j++) for (const e of [0, 1]) {
        const t = [.06, .17, .235, .3, .42, .49, .55, .69, .77][j], u = uAt(x, t), v = uAt(x2, t), f = e ? bot : topIn, d = e ? .05 : -.05, w = TE(x) - LE(x) > 5.6 || j % 2 === 0; if (!w) continue;
        P(bar([s * x, f(x, u) + d, Z(u)], [s * x2, f(x2, v) + d, Z(v)], .035, .045), 'lime', .42 + q * .5, [s * 1.5, e ? -.6 : 2, 0]);
      }
    }
  }
}
