// Cutting rules: what is sky, what is building, what is the emperor.
import { scene } from './scene.mjs';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function inside(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; }
const edgeDist = (P, x, y) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j], L = (d - a) ** 2 + (e - b) ** 2 || 1, k = clamp(((x - a) * (d - a) + (y - b) * (e - b)) / L); m = Math.min(m, Math.hypot(x - a - k * (d - a), y - b - k * (e - b))); } return m; };

// Lifts a figure off its plain light background: the backdrop is flooded from the border, so light details inside stay solid.
export function lift({ w, h, d }, floor) {
  const n = w * h, light = new Float32Array(n), a = new Float32Array(n), back = new Float32Array(n * 3);
  for (let y = 0; y < h; y++) { const e = [0, 1, 2].map(c => { let l = 0, r = 0; for (let k = 2; k < 10; k++) { l += d[(y * w + k) * 4 + c]; r += d[(y * w + w - 1 - k) * 4 + c]; } return [l / 8, r / 8]; }); if (Math.min(e[0][1], e[1][1]) < 170) for (const q of e) q[1] = q[0]; for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) back[(y * w + x) * 3 + c] = e[c][0] + (e[c][1] - e[c][0]) * x / w; }
  for (let i = 0; i < n; i++) { let m = 0; for (let c = 0; c < 3; c++) m = Math.max(m, (back[i * 3 + c] - d[i * 4 + c]) / back[i * 3 + c]); light[i] = clamp((m - .06) / .5); }
  const out = new Uint8Array(n), q = []; const push = i => { if (!out[i] && light[i] < .55) { out[i] = 1; q.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let i = 250 * w; i < n; i++) if (light[i] < .04) push(i);            // backdrop showing between sleeve and waist
  while (q.length) { const i = q.pop(), x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < n - w) push(i + w); }
  const res = { w, h, d: new Uint8ClampedArray(n * 4) };
  for (let i = 0; i < n; i++) { let v = out[i] ? light[i] : 1; if (out[i] && v < .1) v = 0; const y = i / w | 0; if (y > floor) v = 0; for (let c = 0; c < 3; c++) res.d[i * 4 + c] = v > .02 ? clamp((d[i * 4 + c] - (1 - v) * back[i * 3 + c]) / v, 0, 255) : 0; res.d[i * 4 + 3] = v * 255; }
  // give the see-through rim the colour of the cloth beside it, so no white fringe is left
  for (let pass = 0; pass < 4; pass++) { const s = res.d.slice(); for (let i = w; i < n - w; i++) if (s[i * 4 + 3] < 235) { let R = 0, G = 0, B = 0, W = 0; for (const o of [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1]) { const k = (i + o) * 4, z = s[k + 3] ** 2; R += s[k] * z; G += s[k + 1] * z; B += s[k + 2] * z; W += z; } if (W > 0) { res.d[i * 4] = R / W; res.d[i * 4 + 1] = G / W; res.d[i * 4 + 2] = B / W; } } }
  return res;
}
// Repaints the top of the hat as a Ming winged crown (yishan guan): a rounded raised back and two narrow upright wings, close together.
function crown(p, C) {
  const shapes = [{ x: C.x, y: C.y - 1, a: 33, b: 8, r: 0, l: 1.3 }, { x: C.x, y: C.y, a: 27, b: 18, r: 0, l: 1.3 }, { x: C.x - 10, y: C.y - 17, a: 8.5, b: 13, r: -.1, l: 1.0 }, { x: C.x + 10, y: C.y - 17, a: 8.5, b: 13, r: .1, l: 1.0 }];
  for (let y = 0; y < C.y + 4; y++) for (let x = 0; x < p.w; x++) {
    const i = (y * p.w + x) * 4; if (y < C.y) p.d[i + 3] = 0;
    for (const e of [shapes[2], shapes[3], shapes[1], shapes[0]]) { const c = Math.cos(e.r), s = Math.sin(e.r), u = ((x - e.x) * c + (y - e.y) * s) / e.a, v = (-(x - e.x) * s + (y - e.y) * c) / e.b, q = Math.hypot(u, v), k = clamp((1 - q) * Math.min(e.a, e.b) + .5); if (k <= 0) continue; const m = e.l * (.75 + .55 * clamp(-u * .5 - v * .6)), o = p.d[i + 3] / 255, n = k + o * (1 - k); [19, 26, 30].forEach((b, j) => { p.d[i + j] = (b * m * 1.25 * k + p.d[i + j] * o * (1 - k)) / n; }); p.d[i + 3] = n * 255; }
  }
}
export function cutFigure(load, save) {
  const F = scene.figure, body = lift(load(F.body.file, F.body.w, F.body.h), F.body.floor), src = lift(load(F.panel.file, F.panel.w, F.panel.h), F.body.floor);
  crown(body, F.body.crown);
  const P = F.panel.cut; for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = (y * src.w + x) * 4 + 3; src.d[i] *= inside(P, x, y) ? clamp(edgeDist(P, x, y) / 5) : 0; }
  save('body.png', body); save('panel.png', src);
}
// Adds the fine detail of the sharpened pieces to the first still. Light and colour stay those of the first still:
// each piece is divided by its own blurred copy, and only that ratio is used. Blurring ignores the sky, so roof edges get no halo.
function blur(a, w, h, R) { let s = a, t = new Float32Array(a.length); for (let p = 0; p < 3; p++) { for (let y = 0; y < h; y++) { let q = 0; for (let x = -R; x <= R; x++) q += s[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[y * w + x] = q / (2 * R + 1); q += s[y * w + Math.min(w - 1, x + R + 1)] - s[y * w + Math.max(0, x - R)]; } } const u = p ? s : new Float32Array(a.length); for (let x = 0; x < w; x++) { let q = 0; for (let y = -R; y <= R; y++) q += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { u[y * w + x] = q / (2 * R + 1); q += t[Math.min(h - 1, y + R + 1) * w + x] - t[Math.max(0, y - R) * w + x]; } } s = u; } return s; }
function addDetail(p, isSky, load) {
  const W = p.w, base = p.d.slice(), sum = new Float32Array(W * p.h * 3), wt = new Float32Array(W * p.h);
  for (const T of scene.palace.pieces) {
    const q = load(T.file, T.w, T.h), n = T.w * T.h, solid = new Float32Array(n); for (let i = 0; i < n; i++) solid[i] = isSky[(T.y + (i / T.w | 0)) * W + T.x + i % T.w] > .01 ? .0005 : 1;
    const norm = blur(solid, T.w, T.h, T.r), F = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i % T.w, y = i / T.w | 0; F[i] = Math.min(T.x ? (x + 1) / 150 : 1, T.x + T.w < W ? (T.w - x) / 150 : 1, (y + 1) / 50, T.y + T.h < p.h ? (T.h - y) / 50 : 1, 1); if (T.ground) F[i] *= clamp(((T.x + x < 186 || T.x + x > 1576 ? 606 : 662) - T.y - y) / 8) * .85 + 1e-6; wt[(T.y + y) * W + T.x + x] += F[i]; }
    for (let c = 0; c < 3; c++) { const S = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) { S[i] = q.d[i * 4 + c] * solid[i]; B[i] = base[((T.y + (i / T.w | 0)) * W + T.x + i % T.w) * 4 + c] * solid[i]; } const s = blur(S, T.w, T.h, T.r), b = blur(B, T.w, T.h, T.r); for (let i = 0; i < n; i++) sum[((T.y + (i / T.w | 0)) * W + T.x + i % T.w) * 3 + c] += F[i] * b[i] / norm[i] * clamp((q.d[i * 4 + c] + 9) / (s[i] / norm[i] + 9), .22, 2.6); }
  }
  for (let i = 0; i < W * p.h; i++) if (wt[i] > 0) { const k = Math.min(1, wt[i]) * (1 - isSky[i]); for (let c = 0; c < 3; c++) p.d[i * 4 + c] = base[i * 4 + c] * (1 - k) + sum[i * 3 + c] / wt[i] * k; }
}
export function cutPalace(load, save) {
  const W = 1920, H = 1080, p = load(scene.palace.file, W, H), n = W * H, L = new Float32Array(n), roof = scene.palace.roofline;
  for (let i = 0; i < n; i++) L[i] = .2126 * p.d[i * 4] + .7152 * p.d[i * 4 + 1] + .0722 * p.d[i * 4 + 2];
  // the hand-placed roofline says roughly where the sky ends. From just above it, walk down while the picture still looks like the sky above.
  const line = new Float32Array(W); for (let x = 0; x < W; x++) {
    let i = 0; while (i < roof.length - 2 && roof[i + 1][0] <= x) i++; const [a, b, up = 26] = roof[i], [c, d] = roof[i + 1], y0 = Math.round(b + (d - b) * clamp((x - a) / (c - a || 1))); let ref = 0; for (let k = 0; k < 8; k++) ref += L[(y0 - up - k) * W + x] / 8;
    let y = y0 - up; for (; y < y0 + 26; y++) { const v = L[y * W + x]; if (Math.abs(v - ref) > scene.palace.step) break; ref += (v - ref) * .22; } line[x] = y;
  }
  const med = line.map((_, x) => { const a = []; for (let k = -2; k <= 2; k++) a.push(line[clamp(x + k, 0, W - 1)]); return a.sort((a, b) => a - b)[2]; });
  const mask = { w: W, h: H, d: new Uint8ClampedArray(n * 4) }, sky = { w: W, h: H, d: new Uint8ClampedArray(p.d) };
  const isSky = new Float32Array(n); for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) isSky[y * W + x] = clamp(med[x] - y + .2);
  // slivers of sky under the upturned eaves: spread sideways from the sky, inside hand-placed boxes only
  for (const [x0, y0, x1, y1] of scene.palace.eaves) for (let go = true, k = 0; go && k < 200; k++) { go = false; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * W + x; if (isSky[i] > .9) continue; for (const o of [-1, 1, -W, W]) if (isSky[i + o] > .9 && Math.abs(L[i] - L[i + o]) < 7 && Math.abs(L[i] - scene.palace.eaveSky) < 30) { isSky[i] = 1; go = true; break; } } }
  // drop hair-thin leaks along roof edges
  for (const [x0, y0, x1, y1] of scene.palace.eaves) for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) if (isSky[y * W + x] > .5) { let e = y; while (e < y1 && isSky[e * W + x] > .5) e++; if (e - y < 5 && y > y0) for (let k = y; k < e; k++) isSky[k * W + x] = 0; y = e; }
  for (let i = 0; i < n; i++) { const x = i % W; let v = isSky[i]; if (x && x < W - 1 && i > W && i < n - W) v = .5 * v + .125 * (isSky[i - 1] + isSky[i + 1] + isSky[i - W] + isSky[i + W]); mask.d[i * 4] = mask.d[i * 4 + 1] = mask.d[i * 4 + 2] = v * 255; mask.d[i * 4 + 3] = 255; }
  // carry the sky down behind the buildings by mirroring it, then soften, so the drifting cloud never drags in a piece of roof
  const top = med.map((_, x) => { let m = H; for (let k = -16; k <= 16; k++) m = Math.min(m, med[clamp(x + k, 0, W - 1)]); return m - 5; });
  for (let x = 0; x < W; x++) { const e = Math.floor(top[x]); for (let y = e; y < H; y++) { const m = Math.max(0, e - 1 - (y - e) % Math.max(1, e - 1)), a = (y * W + x) * 4, b = (m * W + x) * 4; for (let c = 0; c < 3; c++) sky.d[a + c] = p.d[b + c]; } }
  for (let pass = 0; pass < 3; pass++) { const s = sky.d.slice(), R = 12; for (let c = 0; c < 3; c++) for (let y = 0; y < H; y++) { let sum = 0; const at = x => s[(y * W + clamp(x, 0, W - 1)) * 4 + c]; for (let x = -R; x <= R; x++) sum += at(x); for (let x = 0; x < W; x++) { if (y > top[x]) sky.d[(y * W + x) * 4 + c] = sum / (2 * R + 1); sum += at(x + R + 1) - at(x - R); } } }
  addDetail(p, isSky, load);
  // paint out unwanted marks in the snow with the snow beside them: [x0, y0, x1, y1, radius, sideways reach]
  for (const [x0, y0, x1, y1, r, o] of scene.palace.erase) { const s = p.d.slice(), len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len; for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y < Math.min(H, Math.max(y0, y1) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x < Math.min(W, Math.max(x0, x1) + r); x++) { const k = clamp((r - edgeDist([[x0, y0], [x1, y1]], x, y)) / (r * .4)); if (!k) continue; const side = (x - x0) * nx + (y - y0) * ny, low = y + ny * (o - side) > H - 2, w = low ? 0 : clamp(.5 + side / (2 * r)), at = q => { const X = clamp(Math.round(x + nx * (q - side)), 0, W - 1), Y = clamp(Math.round(y + ny * (q - side)), 0, H - 1); return (Y * W + X) * 4; }, a = at(-o), b = at(o); for (let c = 0; c < 3; c++) { const i = (y * W + x) * 4 + c; p.d[i] = s[i] * (1 - k) + (s[a + c] * (1 - w) + s[b + c] * w) * k; } } }
  save('palace.png', p); save('mask.png', mask); save('sky.png', sky);
}
export function cut(load, save) { cutPalace(load, save); cutFigure(load, save); }
