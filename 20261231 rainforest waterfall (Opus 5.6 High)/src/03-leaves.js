// Draws the leaf atlas: twelve layers of 512 x 1024, stem at the bottom, tip at the top.
// Three canvases per layer: colour, height (becomes the normal map) and mask (red = there or not, green = how much light passes through).
const LW = 512, LH = 1024, LEAF = { fern: 0, palm: 1, monstera: 2, banana: 3, heart: 4, twig: 5, twig2: 6, vine: 7, grass: 8, flower: 9, moss: 10, orchid: 11 }, LAYERS = 12;
const css = (c, k = 1) => `rgb(${c.map(x => clamp(round(x * k), 0, 255)).join(',')})`;
class Pen {
  constructor(bg) {
    [this.c, this.h, this.m] = [css(bg), 'rgb(120,120,120)', '#000'].map(f => { const v = document.createElement('canvas'); v.width = LW; v.height = LH; const x = v.getContext('2d', { willReadFrequently: true }); x.fillStyle = f; x.fillRect(0, 0, LW, LH); x.lineCap = 'round'; x.lineJoin = 'round'; return x; });
  }
  // outline: list of [x, y] with y measured upwards from the stem
  fill(pts, col, height, pass = 200) {
    for (const [x, f] of [[this.c, col], [this.h, height], [this.m, `rgb(255,${pass},0)`]]) { if (!f) continue; x.fillStyle = f; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, LH - b) : x.moveTo(a, LH - b)); x.closePath(); x.fill(); if (x === this.m) { x.strokeStyle = f; x.lineWidth = 1; x.stroke(); } }
  }
  line(pts, w0, w1, col, height, pass = null) {
    for (const [x, f] of [[this.c, col], [this.h, height], [this.m, pass == null ? null : `rgb(255,${pass},0)`]]) { if (!f) continue; x.strokeStyle = f; for (let i = 1; i < pts.length; i++) { x.lineWidth = max(.4, lerp(w0, w1, i / pts.length)); x.beginPath(); x.moveTo(pts[i - 1][0], LH - pts[i - 1][1]); x.lineTo(pts[i][0], LH - pts[i][1]); x.stroke(); } }
  }
  grad(which, x0, y0, x1, y1, stops) { const g = this[which].createLinearGradient(x0, LH - y0, x1, LH - y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; }
}
// one blade: base point, angle (0 = up, positive = right), length, width; shape(t) gives the half width along it, bend curves it sideways
function blade(pen, r, x, y, ang, len, wid, col, o = {}) {
  const shape = o.shape || (t => pow(sin(PI * pow(t, .75)), .85) * (1 - .25 * t)), bend = o.bend || 0, n = o.n || 14, mid = [], L = [], R = [];
  let px = x, py = y, a = ang; for (let i = 0; i <= n; i++) { const t = i / n, w = shape(t) * wid / 2; mid.push([px, py]); L.push([px - cos(a) * w, py + sin(a) * w]); R.push([px + cos(a) * w, py - sin(a) * w]); a += bend / n; px += sin(a) * len / n; py += cos(a) * len / n; }
  const k = r.r(.82, 1.18), q = [col[0] * k * r.r(.88, 1.15), col[1] * k, col[2] * k * r.r(.8, 1.2)], g = o.g ?? 200;
  const [tx, ty] = mid[n];
  pen.fill([...mid, ...L.slice().reverse()], pen.grad('c', x, y, tx, ty, [[0, css(q, .80)], [.5, css(q, 1.0)], [1, css(q, 1.10)]]), 'rgb(150,150,150)', g);
  pen.fill([...mid, ...R.slice().reverse()], pen.grad('c', x, y, tx, ty, [[0, css(q, .72)], [.5, css(q, .92)], [1, css(q, 1.04)]]), 'rgb(104,104,104)', g);
  if (o.veins) for (let i = 1; i < o.veins; i++) for (const S of [L, R]) { const t = i / o.veins * n * .92, j = floor(t), f = t - j, p = [lerp(mid[j][0], mid[j + 1][0], f), lerp(mid[j][1], mid[j + 1][1], f)], t2 = min(n - .01, t + n * (o.rake ?? .16)), j2 = floor(t2), f2 = t2 - j2, e = [lerp(S[j2][0], S[j2 + 1][0], f2), lerp(S[j2][1], S[j2 + 1][1], f2)]; pen.line([p, [lerp(p[0], e[0], .5), lerp(p[1], e[1], .42)], e], o.vw || 2, .6, css(q, o.vk || 1.28), 'rgb(84,84,84)'); }
  if (o.rib !== 0) pen.line(mid, o.rib || max(1.2, wid * .06), .8, css([q[0] * 1.5 + 14, q[1] * 1.3 + 10, q[2] * 1.2]), 'rgb(190,190,190)', g * .6);
  return { mid, L, R };
}
function drawLeaves() {
  const out = [], layer = (bg, f) => { const p = new Pen(bg); f(p, Rng(out.length * 77 + 5)); out.push(p); };
  const wave = (y, s) => LW / 2 + 10 * sin(y * .006 + s);
  layer([46, 92, 26], (p, r) => {                       // fern frond: about forty pairs of leaflets, each lobed
    const n = 40; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 30 + t * 960, w = pow(sin(PI * pow(t * .93 + .05, .62)), .8) * 236 + 5; for (const s of [-1, 1]) blade(p, r, wave(y, 1), y + s * 4, s * (1.42 - .62 * t * t) + r.r(-.05, .05), w, 27 * (1 - .55 * t) + 3, lerp3([44, 92, 24], [82, 140, 38], t), { shape: u => (1 - pow(u, 1.7)) * (.74 + .26 * abs(sin(u * 34))) * min(1, u * 14 + .3), bend: -s * .35, n: 22, g: 225, rib: 1.6 }); }
    p.line([...Array(30)].map((_, i) => [wave(i * 34, 1), i * 34.4]), 9, 2, css([88, 84, 38]), 'rgb(220,220,220)', 60);
  });
  layer([50, 92, 32], (p, r) => {                       // palm frond: long narrow leaflets
    const n = 46; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 60 + t * 870, w = (sin(PI * pow(t * .9 + .08, .7)) * .82 + .18) * 268; for (const s of [-1, 1]) blade(p, r, 256, y, s * (1.18 - .85 * t) + r.r(-.07, .07), w, 17 * (1 - .4 * t) + 2, lerp3([48, 88, 30], [84, 128, 42], r()), { shape: u => min(1, u * 9 + .3) * (1 - pow(u, 3)), bend: s * r.r(.05, .4), n: 10, g: 190, rib: 1.8 }); }
    p.line([[256, 0], [256, 400], [256, 940]], 13, 3, css([116, 116, 58]), 'rgb(225,225,225)', 40);
  });
  layer([40, 88, 28], (p, r) => {                       // monstera: a heart with deep cuts and holes
    const c = [38, 92, 30], half = s => { const pts = [[256, 60]]; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * .985, R = 465 * (1 - .10 * cos(a)) * (.60 + .40 * pow(abs(sin(a * .5 + .35)), .8)), cut = pow(abs(sin(i / 90 * PI * 6.5 + .3)), .45), k = i < 8 || i > 80 ? 1 : lerp(.42, 1, smooth(.30, .62, cut)); pts.push([256 + s * sin(PI - a) * R * k * .53, 505 - cos(a) * R * (k * .22 + .78) * .98]); } pts.push([256, 965]); return pts; };
    for (const s of [-1, 1]) { p.fill(half(s), p.grad('c', 256, 100, 256 + s * 240, 700, [[0, css(c, 1.18)], [1, css(c, .86)]]), s < 0 ? 'rgb(146,146,146)' : 'rgb(108,108,108)', 170); for (let i = 1; i < 8; i++) { const y = 120 + i * 98; p.line([[256, y], [256 + s * 110, y + 58 - i * 3], [256 + s * 215, y + 70 - i * 6]], 6, 1.4, css([96, 140, 62]), 'rgb(70,70,70)'); for (let j = 1; j < 6; j++) p.line([[256 + s * 34 * j, y + 17 * j], [256 + s * (34 * j + 24), y + 17 * j + 46]], 1.6, .6, css(c, 1.18), 'rgb(98,98,98)'); if (i > 1 && i < 6) p.fill([...Array(12)].map((_, k) => [256 + s * (58 + cos(k / 6 * PI) * 22), y - 26 + sin(k / 6 * PI) * 8 + s * 0 + cos(k / 6 * PI) * 8]), null, null, 0); } }
    p.m.globalCompositeOperation = 'source-over'; p.m.fillStyle = '#000'; for (const s of [-1, 1]) for (let i = 2; i < 6; i++) { p.m.beginPath(); p.m.ellipse(256 + s * 60, LH - (96 + i * 98), 21, 7, -s * .45, 0, 7); p.m.fill(); }
    p.line([[256, 0], [256, 500], [256, 960]], 13, 3, css([128, 158, 84]), 'rgb(215,215,215)', 80);
  });
  layer([66, 118, 34], (p, r) => {                      // banana: long blade, fine cross veins, torn along them
    blade(p, r, 256, 40, 0, 960, 430, [66, 122, 32], { shape: u => pow(sin(PI * pow(u, .8)), .42) * min(1, .3 + u * 5), veins: 1, n: 60, rib: 17, g: 235 });
    for (let i = 0; i < 230; i++) { const y = 60 + i * 4, s = i & 1 ? 1 : -1; p.line([[256, y], [256 + s * 120, y + 34], [256 + s * 222, y + 84]], 2, 1, css([66, 122, 32], r.r(.84, 1.24)), `rgb(${r.r(96, 156) | 0},${120},${120})`); }
    p.m.fillStyle = '#000'; for (let i = 0; i < 17; i++) { const y = r.r(120, 900), s = r() < .5 ? 1 : -1, d = r.r(20, 200), w = r.r(3, 13); p.m.beginPath(); p.m.moveTo(256 + s * d, LH - (y + d * .33)); p.m.lineTo(256 + s * 260, LH - (y + 100 - w)); p.m.lineTo(256 + s * 260, LH - (y + 100 + w)); p.m.fill(); }
    p.line([[256, 0], [256, 990]], 19, 4, css([150, 172, 84]), 'rgb(230,230,230)', 90);
  });
  layer([44, 96, 30], (p, r) => { blade(p, r, 256, 60, 0, 930, 470, [40, 96, 30], { shape: u => u < .18 ? .55 + 2.5 * u * (1 - u) : pow(cos((u - .18) / .82 * PI / 2), .72), veins: 9, vw: 6, rake: .20, n: 50, rib: 14, vk: 1.5, g: 215 }); p.line([[256, 0], [256, 80]], 13, 12, css([110, 140, 70]), 'rgb(215,215,215)', 90); });
  const twig = (cols, n, len, wid, spread) => (p, r) => {   // a leafy twig: leaves on both sides of a bent stem, older ones behind
    const st = i => [256 + 34 * sin(i * .0045 + 1), i], stem = [...Array(24)].map((_, i) => st(i * 36));
    p.line(stem, 9, 3, css([92, 80, 48]), 'rgb(200,200,200)', 30);
    for (let q = 0; q < n; q++) { const t = (q + .5) / n, s = q & 1 ? 1 : -1, [x, y] = st(50 + t * 800); blade(p, r, x, y, s * r.r(spread * .55, spread) * (1 - .55 * t), len * r.r(.75, 1.1) * (1 - .25 * t), wid * r.r(.8, 1.1), r.pick(cols), { veins: 7, vw: 2, bend: s * r.r(-.5, .3), g: r.r(170, 230) }); }
    blade(p, r, ...st(850), r.r(-.2, .2), 165, wid, cols[0], { veins: 7, vw: 2 });
  };
  layer([36, 76, 24], twig([[34, 80, 24], [42, 92, 28], [30, 70, 24], [62, 112, 32]], 19, 250, 128, 1.35));
  layer([58, 104, 30], twig([[58, 110, 30], [74, 128, 34], [48, 94, 28], [96, 138, 40]], 34, 160, 78, 1.4));
  layer([46, 90, 28], (p, r) => { const st = y => [256 + 18 * sin(y * .012), y]; p.line([...Array(40)].map((_, i) => st(i * 26.4)), 8, 7, css([80, 70, 40]), 'rgb(200,200,200)', 30); for (let i = 0; i < 26; i++) { const [x, y] = st(20 + i * 38), s = i & 1 ? 1 : -1; blade(p, r, x, y, s * r.r(1.3, 2.4), r.r(120, 190), r.r(90, 128), lerp3([40, 86, 26], [78, 128, 38], r()), { shape: u => u < .2 ? .6 + 2 * u : pow(cos((u - .2) / .8 * PI / 2), .8), veins: 5, bend: s * .3 }); } });
  layer([66, 112, 34], (p, r) => { for (let i = 0; i < 19; i++) blade(p, r, 256 + r.r(-34, 34), 0, r.r(-.30, .30), r.r(480, 990), r.r(8, 15), lerp3([52, 98, 28], [104, 140, 50], r()), { shape: u => 1 - pow(u, 2.2), bend: r.r(-.9, .9), n: 18, rib: 2 }); });
  layer([170, 40, 20], (p, r) => { for (let i = 0; i < 9; i++) { const s = i & 1 ? 1 : -1, y = 130 + i * 84; blade(p, r, 256, y, s * (1.12 - i * .05), 235 - i * 11, 84 - i * 3, i % 3 ? [212, 38, 22] : [226, 62, 20], { shape: u => pow(1 - u, .75) * min(1, u * 8 + .4), bend: -s * .8, g: 235, rib: 5 }); blade(p, r, 256 + s * 26, y + 12, s * .95, 150, 24, [246, 186, 32], { bend: -s * .7, g: 250 }); } p.line([[256, 0], [250, 500], [256, 930]], 20, 9, css([186, 40, 24]), 'rgb(210,210,210)', 60); });
  layer([64, 96, 26], (p, r) => { for (let i = 0; i < 70; i++) { const x = r.r(60, 452), y = LH - r.r(0, 90); p.line([[x, y], [x + r.r(-14, 14), y - r.r(120, 300)], [x + r.r(-34, 34), y - r.r(300, 980)]], r.r(3, 6), 1, css(lerp3([40, 66, 20], [86, 108, 40], r())), `rgb(${r.r(80, 180) | 0},0,0)`, 220); } });
  layer([210, 90, 170], (p, r) => { for (let i = 0; i < 5; i++) blade(p, r, 256, 512, i * 1.2566, 400, i === 2 ? 330 : 260, [226, 92, 186], { shape: u => pow(sin(PI * pow(u, .55)), .8), veins: 8, vk: .72, g: 250 }); blade(p, r, 256, 470, PI, 190, 150, [250, 212, 90], { g: 230 }); });
  // pack: colour + mask, then normal + light passing through + shine
  const A = new Uint8Array(LW * LH * 4 * LAYERS), B = new Uint8Array(LW * LH * 4 * LAYERS);
  out.forEach((p, l) => {
    const [c, h, m] = [p.c, p.h, p.m].map(x => x.getImageData(0, 0, LW, LH).data), o = l * LW * LH * 4;
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
      const i = ((LH - 1 - y) * LW + x) * 4, j = o + (y * LW + x) * 4, H = (a, b) => h[((LH - 1 - clamp(y + b, 0, LH - 1)) * LW + clamp(x + a, 0, LW - 1)) * 4];
      A[j] = c[i]; A[j + 1] = c[i + 1]; A[j + 2] = c[i + 2]; A[j + 3] = m[i];
      const dx = (H(-2, 0) - H(2, 0)) / 255 * 1.6, dy = (H(0, -2) - H(0, 2)) / 255 * 1.6, k = 1 / hypot(dx, dy, 1);
      B[j] = (dx * k * .5 + .5) * 255; B[j + 1] = (dy * k * .5 + .5) * 255; B[j + 2] = m[i + 1]; B[j + 3] = 255;
    }
  });
  const ta = tex(LW, LH, 'RGBA8', A, { layers: LAYERS, mip: 1 }), tb = tex(LW, LH, 'RGBA8', B, { layers: LAYERS, mip: 1 }); mipmaps(ta); mipmaps(tb); return [ta, tb];
}
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
