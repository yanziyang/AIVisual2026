// Two textures, both made here: a tiling noise set and an atlas of leaves and blossom drawn on a canvas.
const Tex = (() => {
  function noise(n = 512) {
    const lat = (P, s) => { const g = new Float32Array(P * P); for (let i = 0; i < P * P; i++) g[i] = hash(i % P, i / P | 0, s); return g; };
    const layer = (P0, oct, s, out, gain = .5) => {
      let a = .5, tot = 0; for (let o = 0, P = P0; o < oct; o++, P *= 2, a *= gain) { tot += a; const g = lat(P, s + o); for (let y = 0; y < n; y++) { const fy = y * P / n, j = fy | 0; let v = fy - j; v = v * v * (3 - 2 * v); const r0 = j * P, r1 = ((j + 1) % P) * P; for (let x = 0; x < n; x++) { const fx = x * P / n, i = fx | 0; let u = fx - i; u = u * u * (3 - 2 * u); const i1 = (i + 1) % P; out[y * n + x] += a * ((g[r0 + i] * (1 - u) + g[r0 + i1] * u) * (1 - v) + (g[r1 + i] * (1 - u) + g[r1 + i1] * u) * v); } } }
      for (let i = 0; i < out.length; i++) out[i] /= tot;
    };
    const A = new Float32Array(n * n), B = new Float32Array(n * n), D = new Float32Array(n * n), C = new Float32Array(n * n);
    layer(5, 6, 1, A); layer(24, 4, 20, B, .7); layer(128, 2, 40, D);
    const P = 24, pt = []; for (let i = 0; i < P * P; i++) pt.push([(i % P) + .1 + .8 * hash(i, 1, 7), (i / P | 0) + .1 + .8 * hash(i, 2, 7)]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x * P / n, fy = y * P / n, i = fx | 0, j = fy | 0; let d1 = 9, d2 = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = (i + a + P) % P, jj = (j + b + P) % P, q = pt[jj * P + ii], dx = q[0] - ii + i + a - fx, dy = q[1] - jj + j + b - fy, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } C[y * n + x] = clamp(sqrt(d2) - sqrt(d1)); }
    const stretch = a => { let lo = 9, hi = -9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) / (hi - lo); }; [A, B, D].forEach(stretch);
    const px = new Uint8Array(n * n * 4), nx = new Uint8Array(n * n * 4), at = (a, x, y) => a[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, k = i * 4; px[k] = A[i] * 255; px[k + 1] = B[i] * 255; px[k + 2] = C[i] * 255; px[k + 3] = D[i] * 255; nx[k] = 128 + clamp((at(A, x + 1, y) - at(A, x - 1, y)) * 9, -1, 1) * 127; nx[k + 1] = 128 + clamp((at(A, x, y + 1) - at(A, x, y - 1)) * 9, -1, 1) * 127; nx[k + 2] = 128 + clamp((at(B, x + 1, y) - at(B, x - 1, y)) * 4, -1, 1) * 127; nx[k + 3] = 128 + clamp((at(B, x, y + 1) - at(B, x, y - 1)) * 4, -1, 1) * 127; }
    const mk = d => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    U.uNz.value = mk(px); U.uNn.value = mk(nx);
  }
  // atlas: 4 x 2 tiles of 512. 0,1 blossom sprays  2 broad leaves  3 bamboo  4 willow  5 pine  6 mulberry  7 fern
  function atlas() {
    const S = 512, W = S * 4, Hh = S * 2, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d', { willReadFrequently: true }), R = Rng(77);
    const rgb = (a, k = 1, o = 1) => `rgba(${a.map(v => clamp(v * k, 0, 255) | 0).join(',')},${o})`;
    const tile = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S + 3, (i >> 2) * S + 3, S - 6, S - 6); g.clip(); g.translate((i % 4) * S, (i >> 2) * S); f(); g.restore(); };
    const twig = (pts, w, col) => { g.strokeStyle = col; g.lineCap = 'round'; for (let i = 0; i < pts.length - 1; i++) { g.lineWidth = lerp(w, w * .35, i / pts.length); g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); g.stroke(); } };
    const leaf = (x, y, a, l, w, col, k = 1) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, rgb(col, 1.16 * k)); gr.addColorStop(.49, rgb(col, k)); gr.addColorStop(.51, rgb(col, .8 * k)); gr.addColorStop(1, rgb(col, .92 * k)); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w * 1.1, l * .7, -w, l, 0); g.bezierCurveTo(l * .7, w, l * .25, w * 1.1, 0, 0); g.fill(); g.strokeStyle = rgb(col, 1.35 * k, .5); g.lineWidth = max(1, w * .07); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .95, 0); g.stroke(); g.restore(); };
    const flower = (x, y, r, tilt, a, sh) => {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(1, tilt); const deep = [236, 128, 164], pale = [255, 226, 234];
      for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * PI * .4 + R.r(-.09, .09)); const q = r * R.r(.92, 1.08), gr = g.createRadialGradient(0, 0, 0, 0, 0, q); gr.addColorStop(0, rgb([214, 70, 120], sh)); gr.addColorStop(.28, rgb(deep, sh)); gr.addColorStop(.72, rgb([250, 190, 210], sh)); gr.addColorStop(1, rgb(pale, sh)); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(q * .34, -q * .52, q * .95, -q * .55, q, -q * .06); g.quadraticCurveTo(q * .94, 0, q, q * .06); g.bezierCurveTo(q * .95, q * .55, q * .34, q * .52, 0, 0); g.fill(); g.strokeStyle = rgb([225, 120, 158], sh, .35); g.lineWidth = r * .03; g.stroke(); g.restore(); }
      for (let i = 0; i < 13; i++) { const b = R() * 6.28, l = r * R.r(.22, .46); g.strokeStyle = 'rgba(255,214,226,.8)'; g.lineWidth = r * .025; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(b) * l, sin(b) * l); g.stroke(); g.fillStyle = 'rgb(238,190,96)'; g.beginPath(); g.arc(cos(b) * l, sin(b) * l, r * .045, 0, 7); g.fill(); }
      g.restore();
    };
    for (let v = 0; v < 2; v++) tile(v, () => { // peach blossom on the bare twig, with a few first leaves
      const N = v ? 3 : 2, L = []; for (let b = 0; b < N; b++) { const pts = [], y0 = S * (.2 + .6 * (b + .5) / N), sl = R.r(-.35, .35); for (let i = 0; i <= 8; i++) pts.push([S * (.05 + .9 * i / 8), y0 + sl * (i / 8 - .4) * S * .5 + sin(i * 1.3 + b * 2) * 10]); twig(pts, 9, 'rgb(84,58,52)'); pts.forEach(p => { for (let q = 0; q < 2; q++) if (R() < .86) L.push([p[0] + R.r(-26, 26), p[1] + R.r(-30, 30)]); }); }
      for (let i = 0; i < 12; i++) { const p = R.pick(L); leaf(p[0], p[1], R() * 6.3, R.r(40, 66), R.r(6, 10), [132, 168, 78]); }
      L.sort(() => R() - .5).forEach((p, i) => { const x = clamp(p[0], 46, S - 46), y = clamp(p[1], 46, S - 46); if (R() < .16) { g.fillStyle = rgb([232, 104, 150]); g.beginPath(); g.ellipse(x, y, 11, 15, R() * 3, 0, 7); g.fill(); } else flower(x, y, R.r(27, 41), R.r(.5, 1), R() * 6.3, lerp(.78, 1.03, i / L.length)); });
    });
    tile(2, () => { for (let b = 0; b < 5; b++) { const a = -PI / 2 + (b - 2) * .5, pts = []; for (let i = 0; i <= 6; i++) pts.push([S / 2 + cos(a) * i * 36, S * .92 + sin(a) * i * 66]); twig(pts, 8, 'rgb(80,66,46)'); pts.slice(1).forEach(p => { for (let q = 0; q < 5; q++) leaf(clamp(p[0] + R.r(-20, 20), 70, S - 70), clamp(p[1] + R.r(-20, 20), 70, S - 70), R() * 6.3, R.r(54, 84), R.r(17, 25), R.pick([[104, 142, 58], [88, 126, 50], [128, 160, 72]]), R.r(.75, 1.1)); }); } });
    tile(3, () => { for (let b = 0; b < 9; b++) { const x = S * R.r(.2, .8), y = S * R.r(.08, .55); for (let q = 0; q < 6; q++) leaf(x, y, PI / 2 + R.r(-.95, .95), R.r(130, 215), R.r(9, 14), R.pick([[120, 152, 62], [98, 136, 54], [146, 170, 84]]), R.r(.72, 1.1)); } });
    tile(4, () => { for (let b = 0; b < 8; b++) { const x0 = S * (.1 + .8 * b / 7), pts = [], y0 = S * R.r(0, .16), y1 = S * R.r(.62, 1); for (let i = 0; i <= 20; i++) pts.push([x0 + sin(i * .3 + b) * 12, lerp(y0, y1, i / 20)]); twig(pts, 4, 'rgb(128,132,62)'); pts.forEach((p, i) => { for (let q = -1; q <= 1; q += 2) leaf(p[0], p[1], PI / 2 + q * R.r(.25, .7), R.r(36, 58), R.r(4, 6.5), R.pick([[148, 176, 74], [128, 160, 64], [166, 188, 92]]), R.r(.8, 1.1)); }); } });
    tile(5, () => { for (let b = 0; b < 13; b++) { const x = S * R.r(.2, .8), y = S * R.r(.25, .8), base = R.r(-.5, .5) - PI / 2; for (let q = 0; q < 46; q++) { const a = base + R.r(-1.5, 1.5), l = R.r(60, 112); g.strokeStyle = rgb(R.pick([[58, 88, 50], [74, 104, 58], [44, 70, 42]]), R.r(.8, 1.15)); g.lineWidth = R.r(3, 5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } } });
    tile(6, () => { for (let i = 0; i < 46; i++) leaf(S * R.r(.16, .84), S * R.r(.16, .84), R() * 6.3, R.r(70, 108), R.r(28, 42), R.pick([[136, 172, 62], [116, 156, 54], [156, 186, 78]]), R.r(.72, 1.1)); });
    tile(7, () => { for (let b = 0; b < 5; b++) { const a = -PI / 2 + (b - 2) * .42; for (let i = 2; i < 26; i++) { const r = i * 16, x = S / 2 + cos(a) * r, y = S * .97 + sin(a) * r + pow(i / 26, 3) * 50, l = 62 * sin(PI * min(1, i / 26 + .12)) + 6; for (let q = -1; q <= 1; q += 2) leaf(x, y, a + q * 1.15, l, 6.5, R.pick([[92, 132, 56], [110, 148, 64]]), R.r(.75, 1.1)); } } });
    // give clear pixels the tile's mean colour so mipmaps do not darken the edges
    const im = g.getImageData(0, 0, W, Hh), d = im.data, out = new Uint8Array(W * Hh * 4);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 4; tx++) { let s = [0, 0, 0], n = 0; for (let y = 0; y < S; y += 3) for (let x = 0; x < S; x += 3) { const k = ((ty * S + y) * W + tx * S + x) * 4; if (d[k + 3] > 200) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; n++; } } s = s.map(v => v / n); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = ((ty * S + y) * W + tx * S + x) * 4, a = d[k + 3], f = a > 90 ? 1 : 0; for (let q = 0; q < 3; q++) out[k + q] = f ? d[k + q] : s[q]; out[k + 3] = a; } }
    const t = new THREE.DataTexture(out, W, Hh, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uAtlas.value = t;
  }
  return { noise, atlas };
})();
