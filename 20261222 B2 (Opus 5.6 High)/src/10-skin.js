// Outer skin: panels cut from the shape functions, engine covers, windows, and the drawn panel-line textures.
const SKX = [0, 2.55, 6.0, 7.4, 9.9, 12, 14.6, 17.2, 19.8, 22.35, 26.2], SKT = [0, .075, .36, .62, .875, 1];
const PANES = [[[.045, 2.62], [.88, 3.0], [.80, 3.92], [.045, 3.66]], [[.99, 3.07], [1.62, 3.98], [1.42, 4.98], [.91, 3.98]]];
const SKIN_W = 26.4, SKIN_U = 21.4;
function surf(fn, x, u, e = .012) {                                    // point and normal on a surface
  const l = LE(x), r = TE(x), q = r - l < .1 ? (l + r) / 2 : clamp(u, l + .03, r - .03), sg = fn === bot ? -1 : 1;
  const dx = (fn(x + e, q) - fn(x - e, q)) / (2 * e), du = (fn(x, q + e) - fn(x, q - e)) / (2 * e), k = sg / Math.hypot(dx, 1, du);
  return [x, fn(x, u), Z(u), -dx * k, k, du * k];
}
function patch(fn, xs, uAtX, nt, bias = 1, off = 0) {
  const r = mesh(), w = nt + 1;
  for (const x of xs) for (let j = 0; j <= nt; j++) { const s = surf(fn, x, uAtX(x, Math.pow(j / nt, bias))); r.p.push(s[0], s[1] + off, s[2]); r.n.push(s[3], s[4], s[5]); }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nt; j++) { const a = i * w + j; r.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  return r;
}
function buildSkin(kit) {
  const R = kit.rand;
  const P = (m, at, from, layer, skin, o = {}) => kit.add('skin', m, { paint: 'slate', at: clamp(at), from, layer, skin, dur: 1.3, spin: [(R() - .5) * .5, (R() - .5) * .4, (R() - .5) * .6], ...o });
  for (const [fn, layer, skin, dir, base] of [[bot, LAYER.lower, 2, -1, 0], [topBase, LAYER.upper, 0, 1, .34]]) for (let j = 0; j < 5; j++) {
    const nt = [12, 26, 20, 20, 8][j], T = (x, s) => uAt(x, lerp(SKT[j], SKT[j + 1], s)), late = j === 0 ? .3 : j === 4 ? .34 : 0;
    P(patch(fn, linspace(-2.55, 2.55, 49), T, nt, j ? 1 : 1.7), base + j * .02 + late * .7, [0, dir * 5, j === 0 ? 3 : -1], layer, skin);
    for (const s of [-1, 1]) for (let i = 1; i < SKX.length - 1; i++) {
      const x0 = SKX[i], x1 = SKX[i + 1], q = i / 10;
      P(patch(fn, linspace(s * x0, s * x1, i < 3 ? 26 : 8), T, nt, j ? 1 : 1.7), base + .06 + q * .22 + j * .012 + late, [s * (j === 0 || j === 4 ? 1.2 : 2 + R() * 2), dir * (j === 0 || j === 4 ? 1.2 : 3 + R() * 2), j === 0 ? 3.4 : j === 4 ? -3.4 : (R() - .5) * 2], layer, skin);
    }
  }
  // Engine covers: front, middle and rear shells on each side, with a thick jagged lip
  for (const s of [-1, 1]) {
    const c = [-1.75, -.875, 0, .875, 1.75, -1.6, 1.6], xs = [...new Set([...linspace(-NAC_W, NAC_W, 41), ...c])].sort((a, b) => a - b).map(v => s * (NAC_X + v));
    const cut = (x, k) => k === 0 ? inletU(Math.abs(x)) : k === 3 ? outletU(Math.abs(x)) : [0, 9.2, 11.8][k];
    for (let k = 0; k < 3; k++) {
      const ms = [patch(topFull, xs, (x, t) => lerp(cut(x, k), cut(x, k + 1), t), 16, 1, .006)];
      for (const [e, on] of [[0, k === 0], [3, k === 2]]) if (on) {     // lip: folds down and back inside
        const r0 = xs.map(x => { const u = cut(x, e), b = topBase(x, u), t = topFull(x, u) + .006; return [x, t, Z(u)]; });
        const dn = (d, back) => xs.map((x, i) => { const u = cut(x, e), b = topBase(x, u) + .01; return [x * 1 + (s * NAC_X - x) * d * .35, Math.max(b, r0[i][1] - d), Z(u + (e ? -back : back))]; });
        ms.push(loft([r0, dn(.1, .02), dn(.13, .5)], false));
      }
      P(join(...ms), .55 + k * .03 + (s > 0 ? .02 : 0), [s * 1.5, 5, k === 0 ? 2 : -2], LAYER.upper, 1);
    }
  }
  // Windows
  for (const s of [-1, 1]) for (const q of PANES) {
    const [a, b, c, d] = q, r = mesh(), n = 10;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const f = i / n, g = j / n, x = lerp(lerp(a[0], b[0], f), lerp(d[0], c[0], f), g), u = lerp(lerp(a[1], b[1], f), lerp(d[1], c[1], f), g), v = surf(topBase, s * x, u); r.p.push(v[0], v[1] - .008, v[2]); r.n.push(v[3], v[4], v[5]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; r.i.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    kit.add('glass', r, { paint: 'black', at: (q === PANES[0] ? 0 : .5) + (s > 0 ? .2 : 0), from: [s * 1.5, 1.6, 2.6], layer: LAYER.upper, dur: 1.1, spin: [.4, s * .4, 0], glass: 1 });
  }
}

// Red channel: panel lines and rivets. Green: 0 where there is an opening. Blue: streaks and stains.
function skinTexture(lower) {
  const W = 3072, H = Math.round(W * SKIN_U / SKIN_W), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), k = W / SKIN_W, X = x => x * k, Y = u => u * k, r = rng(lower ? 5 : 9);
  g.fillStyle = 'rgb(0,255,0)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1500; i++) {                                     // stains drawn along the airflow
    const x = X(r() * SKIN_W), y = Y(r() * SKIN_U), l = 20 + r() * 260, w = 2 + r() * 16, a = .03 + r() * .10, q = g.createLinearGradient(0, y, 0, y + l);
    q.addColorStop(0, `rgba(0,0,255,${a})`); q.addColorStop(1, 'rgba(0,0,255,0)'); g.fillStyle = q; g.fillRect(x, y, w, l);
  }
  const line = (pts, w, a, dash = []) => { g.setLineDash(dash); g.lineWidth = w; g.strokeStyle = `rgba(255,0,0,${a})`; g.beginPath(); pts.forEach(([x, u], i) => i ? g.lineTo(X(x), Y(u)) : g.moveTo(X(x), Y(u))); g.stroke(); };
  const tl = (t, x0, x1) => { const p = []; for (let x = x0; x <= x1 + 1e-6; x += .1) p.push([x, uAt(x, t)]); return p; };
  for (const x of SKX.slice(1, -1)) { line([[x, uAt(x, 0)], [x, uAt(x, 1)]], 2.6, .85); line([[x + .05, uAt(x, .02)], [x + .05, uAt(x, .97)]], 2, .30, [2, 9]); line([[x - .05, uAt(x, .02)], [x - .05, uAt(x, .97)]], 2, .30, [2, 9]); }
  for (const t of SKT.slice(1, -1)) { line(tl(t, 0, 26), t > .8 ? 4 : 2.6, .9); line(tl(t + .008, 0, 26), 2, .30, [2, 9]); }
  for (let i = 1; i < SKX.length - 1; i++) for (let j = 1; j < 4; j++) { // small access panels with saw-tooth ends
    const a = SKX[i], b = SKX[i + 1], n = 1 + Math.floor(r() * 3);
    for (let q = 0; q < n; q++) { const x = lerp(a, b, .15 + r() * .6), t = lerp(SKT[j], SKT[j + 1], .15 + r() * .6), u = uAt(x, t), w = .25 + r() * .5, h = .2 + r() * .5; line([[x, u], [x + w / 2, u - .12], [x + w, u], [x + w, u + h], [x + w / 2, u + h + .12], [x, u + h], [x, u]], 1.8, .55); }
  }
  const poly = pts => { g.beginPath(); pts.forEach(([x, u], i) => i ? g.lineTo(X(x), Y(u)) : g.moveTo(X(x), Y(u))); g.closePath(); };
  const cut = pts => { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgb(255,0,0)'; poly(pts); g.fill(); g.globalCompositeOperation = 'lighter'; };
  const zig = (x0, x1, u, n, h) => Array.from({ length: n * 2 + 1 }, (_, i) => [lerp(x0, x1, i / (n * 2)), u + (i % 2 ? h : 0)]);
  if (lower) {
    line([...zig(.04, 2.5, 7.1, 2, -.3), ...zig(.04, 2.5, 13.9, 2, .3).reverse(), [.04, 7.1]], 5, 1); line([[1.27, 7.1], [1.27, 13.9]], 3, .8);
    line([...zig(2.8, 5.8, 9.2, 2, -.3), ...zig(2.8, 5.8, 12.8, 2, .3).reverse(), [2.8, 9.2]], 4, .9);
    cut([[0, 2.95], [.40, 2.95], [.40, 4.55], [0, 4.55]]); cut([[6.04, 9.75], [7.34, 9.75], [7.34, 12.85], [6.04, 12.85]]);
  } else {
    const xs = linspace(NAC_X - NAC_W + .14, NAC_X + NAC_W - .14, 60); cut([...xs.map(x => [x, inletU(x) + .42]), ...xs.slice().reverse().map(x => [x, outletU(x) - .3])]);
    for (const q of PANES) { cut(q); line([...q, q[0]], 7, 1); }
    line([[0, 6.0], [1.1, 6.0], [1.1, 7.2], [0, 7.2]], 2.4, .8);       // hatch
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const x = X(NAC_X + (r() - .5) * 3), y = Y(14.3), q = g.createLinearGradient(0, y, 0, y + 260); q.addColorStop(0, 'rgba(0,0,255,.16)'); q.addColorStop(1, 'rgba(0,0,255,0)'); g.fillStyle = q; g.fillRect(x, y, 5 + r() * 26, 260); }
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
