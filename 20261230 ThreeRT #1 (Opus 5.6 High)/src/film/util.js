// Small maths shared by everything: seeded randomness, noise, easing.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (a, b) => a + (b - a) * f(); f.sign = () => (f() < .5 ? -1 : 1); return f; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, 0..1. */
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h0 = hash(i, j), h1 = hash(i + 1, j), h2 = hash(i, j + 1), h3 = hash(i + 1, j + 1); return h0 + (h1 - h0) * a + (h2 - h0) * b + (h0 - h1 - h2 + h3) * a * b; }
/** Fractal noise about 0, roughly -1..1. */
export function fbm(x, y, n = 4) { let s = 0, a = .5; for (let k = 0; k < n; k++) { s += a * (noise(x, y) * 2 - 1); const t = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 + 5.1; x = t; a *= .5; } return s; }
/** Smooth curve through keys [t, value...]: Catmull-Rom with the keys' own times. */
export function curve(keys, t) { const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1); let k = 0; while (t > keys[k + 1][0]) k++; const p1 = keys[k], p2 = keys[k + 1], p0 = keys[k - 1], p3 = keys[k + 2], h = p2[0] - p1[0], u = (t - p1[0]) / h, u2 = u * u, u3 = u2 * u, out = [];
  for (let c = 1; c < p1.length; c++) { const m1 = p0 ? (p2[c] - p0[c]) / (p2[0] - p0[0]) * h : 0, m2 = p3 ? (p3[c] - p1[c]) / (p3[0] - p1[0]) * h : 0; out.push((2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2); } return out; }
