// Procedural material textures: one 512 px array of colour+height and one of normal+roughness, so the whole town can share a material.
const TS = 512;
const L = { plain: 0, wood: 1, brick: 2, plaster: 3, concrete: 4, asphalt: 5, snow: 6, metal: 7, container: 8, fabric: 9, planks: 10, roof: 11, tiles: 12, window: 13, wallpaper: 14, glove: 15 };
const LSCALE = [.5, .5, .5, .4, .33, .22, .25, .7, .5, 3, .4, .4, .5, 1, .6, 5];   // repeats per metre
(function buildTextures() {
  const N = TS, M = N - 1, rng = makeRng(77), noise = (cells) => {
    const g = new Float32Array(cells * cells).map(() => rng()), out = new Float32Array(N * N), k = cells / N;
    for (let y = 0; y < N; y++) { const v = y * k, y0 = v | 0, y1 = (y0 + 1) % cells; let fy = v - y0; fy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < N; x++) { const u = x * k, x0 = u | 0, x1 = (x0 + 1) % cells; let fx = u - x0; fx = fx * fx * (3 - 2 * fx);
        const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1]; out[y * N + x] = a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy; } }
    return out; };
  const n4 = noise(4), n8 = noise(8), n16 = noise(16), n32 = noise(32), n64 = noise(64), n128 = noise(128), n256 = noise(256), nN = new Float32Array(N * N).map(() => rng());
  const F1 = new Float32Array(N * N), F2 = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { F1[i] = n4[i] * .4 + n8[i] * .25 + n16[i] * .16 + n32[i] * .1 + n64[i] * .06 + n128[i] * .03; F2[i] = n32[i] * .4 + n64[i] * .3 + n128[i] * .2 + n256[i] * .1; }
  const at = (a, x, y) => a[((y & M) * N) + (x & M)];
  const cells = 40, cellR = new Float32Array(cells * 64).map(() => rng());
  const sm = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
  // each painter returns [r, g, b, height, roughness], colour around .75 so it multiplies the vertex colour
  const paint = {
    plain: (x, y, i) => { const n = .8 + (F2[i] - .5) * .12 + (F1[i] - .5) * .16; return [n, n, n, F2[i] * .1, .6 + F1[i] * .3]; },
    wood: (x, y, i) => { const w = 32, c = (x / w) | 0, fx = x % w, g = Math.min(fx, w - 1 - fx), gr = at(F2, x * 5 + c * 91, (y >> 3) + c * 57), gap = sm(0, 2.5, g), wear = sm(.52, .7, at(F1, x + c * 31, y * .5 | 0)); const v = (.66 + gr * .3 + (cellR[c] - .5) * .16) * (.35 + .65 * gap); return [v + wear * .12, v + wear * .1, v + wear * .08, gap * .7 + gr * .3, .75]; },
    brick: (x, y, i) => { const h = 32, w = 64, r = (y / h) | 0, xx = (x + (r & 1) * 32) & M, c = (xx / w) | 0, fx = xx % w, fy = y % h, e = Math.min(fx, w - 1 - fx, fy, h - 1 - fy) + (F2[i] - .5) * 3, m = sm(1.5, 4, e), rr = cellR[(r * 8 + c) % cellR.length], v = .58 + rr * .3 + (F2[i] - .5) * .35; return [lerp(.62, v, m), lerp(.6, v * .97, m), lerp(.58, v * .94, m), m * .7 + F2[i] * .3, .9]; },
    plaster: (x, y, i) => { const st = at(F1, x * 3, y >> 2), v = .74 + (F1[i] - .5) * .25 + (F2[i] - .5) * .1 - sm(.55, .75, st) * .16; return [v, v * .99, v * .97, F2[i] * .35, .92]; },
    concrete: (x, y, i) => { const v = .7 + (F1[i] - .5) * .34 + (F2[i] - .5) * .16, e = Math.min(x % 256, y % 256), j = sm(0, 3, e), hole = sm(.80, .86, n64[i]) * .2; return [v * (.6 + .4 * j) - hole, v * (.6 + .4 * j) - hole, v * (.6 + .4 * j) - hole, j * .5 + F2[i] * .3 - hole, .85]; },
    asphalt: (x, y, i) => { const g = nN[i] * .5 + n256[i] * .5, crack = sm(.025, .0, Math.abs(F1[i] - .5)) * sm(.5, .62, n8[i]), v = .5 + g * .38 + (F1[i] - .5) * .3 - crack * .4; return [v, v, v * 1.02, g * .45 - crack, .35 + g * .3 + F1[i] * .35]; },
    snow: (x, y, i) => { const v = .86 + (F1[i] - .5) * .2 + (F2[i] - .5) * .08; return [v * .97, v * .985, v * 1.02, F1[i] * 1.6 + F2[i] * .55, .8]; },
    metal: (x, y, i) => { const br = at(n256, x, 7) * .5 + at(nN, x, y >> 5) * .5, rust = sm(.56, .74, F1[i] * .7 + F2[i] * .3), v = .76 + (br - .5) * .1 + (F1[i] - .5) * .14; return [lerp(v, .62, rust), lerp(v, .38, rust), lerp(v, .25, rust), F2[i] * .15 + rust * .25, lerp(.42, .85, rust)]; },
    container: (x, y, i) => { const p = (x % 64) / 64, rib = sm(.06, .2, p) - sm(.5, .64, p), rust = sm(.58, .74, at(F1, x, y) * .7 + at(F2, x * 2, y >> 2) * .3), v = .62 + rib * .2 + (F1[i] - .5) * .2; return [lerp(v, .5, rust), lerp(v, .3, rust), lerp(v, .2, rust), rib * 2.6 + rust * .15, lerp(.5, .9, rust)]; },
    fabric: (x, y, i) => { const wv = (Math.sin(x * TAU / 8) * Math.sin(y * TAU / 8)) * .5 + .5, v = .68 + wv * .14 + (F1[i] - .5) * .3 + (F2[i] - .5) * .14; return [v, v, v, wv * .4 + F1[i] * 1.2, .95]; },
    planks: (x, y, i) => { const h = 51.2, r = (y / h) | 0, fy = y % h, off = (cellR[r] * N) | 0, xx = (x + off) & M, fx = xx % 256, g = Math.min(fy, h - fy, fx, 256 - fx), gap = sm(0, 2.5, g), gr = at(F2, (x >> 3) + r * 77, y * 4 + r * 31), v = (.6 + gr * .32 + (cellR[r * 3 + ((xx / 256) | 0)] - .5) * .2) * (.25 + .75 * gap); return [v * 1.02, v, v * .96, gap * .8 + gr * .25, .8]; },
    roof: (x, y, i) => { const h = 32, r = (y / h) | 0, fy = (y % h) / h, w = 32, xx = (x + (r & 1) * 16) & M, fx = xx % w, g = Math.min(fx, w - 1 - fx), v = (.55 + cellR[(r * 16 + (xx / w | 0)) % cellR.length] * .3 + fy * .15) * (.4 + .6 * sm(0, 2.5, g)); return [v, v, v * 1.03, fy * 1.4 + F2[i] * .2, .8]; },
    tiles: (x, y, i) => { const w = 64, fx = x % w, fy = y % w, g = sm(0, 2, Math.min(fx, w - 1 - fx, fy, w - 1 - fy)), chk = (((x / w) | 0) + ((y / w) | 0)) & 1, v = (chk ? .84 : .56) + (F1[i] - .5) * .2; return [v * (.5 + .5 * g), v * (.5 + .5 * g), v * (.5 + .5 * g), g * .4, .3 + F1[i] * .35]; },
    window: (x, y, i) => { const u = x / N, v = 1 - y / N, cur = sm(.27, .23, Math.abs(u - .5) < .5 ? Math.min(u, 1 - u) : 0), fold = Math.sin(u * 90) * .12, lamp = Math.exp(-((u - .6) ** 2 * 14 + (v - .45) ** 2 * 8)); const b = (.3 + lamp * .75) * lerp(1, .5 + fold, cur) * (.86 + (F1[i] - .5) * .3) * lerp(.55, 1, sm(1, .7, v)); return [b, b * .94, b * .86, 0, .12]; },
    wallpaper: (x, y, i) => { const s = Math.sin(x * TAU / 64) > .3 ? 1 : 0, d = Math.sin(x * TAU / 64) * Math.sin(y * TAU / 64) > .75 ? .12 : 0, v = .68 + s * .07 + d + (F1[i] - .5) * .26 - sm(.6, .8, at(F1, x * 2, y >> 1)) * .15; return [v, v, v, F2[i] * .1, .85]; },
    glove: (x, y, i) => { const hx = ((x % 32) - 16) / 16, hy = ((y % 32) - 16) / 16, d = Math.sqrt(hx * hx + hy * hy), v = .62 + (1 - d) * .12 + (F2[i] - .5) * .2; return [v, v, v, (1 - d) * .5, .72]; },
  };
  const names = Object.keys(L), nl = names.length, col = new Uint8Array(N * N * 4 * nl), nrm = new Uint8Array(N * N * 4 * nl), H = new Float32Array(N * N), R = new Float32Array(N * N);
  const b8 = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
  names.forEach((nm, l) => {
    const f = paint[nm], o = l * N * N * 4;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const p = f(x, y, i), k = o + i * 4; col[k] = b8(p[0]); col[k + 1] = b8(p[1]); col[k + 2] = b8(p[2]); col[k + 3] = b8(p[3]); H[i] = p[3]; R[i] = p[4]; }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      let dx = (at(H, x - 1, y) - at(H, x + 1, y)) * 2.2, dy = (at(H, x, y - 1) - at(H, x, y + 1)) * 2.2; const il = 1 / Math.sqrt(dx * dx + dy * dy + 1), k = o + i * 4;
      nrm[k] = b8(dx * il * .5 + .5); nrm[k + 1] = b8(dy * il * .5 + .5); nrm[k + 2] = b8(R[i]); nrm[k + 3] = 255;
    }
  });
  const mk = d => { const t = new THREE.DataArrayTexture(d, N, N, nl); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  U.uTex.value = mk(col); U.uNrm.value = mk(nrm);
})();
