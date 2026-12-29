// Small vector helpers and the solved camera. Units are millimetres, y is up, 0 is the rim of the pan.
const { sin, cos, abs, min, max, sqrt, PI, floor, ceil, exp, log, pow, hypot, round } = Math;
const V = (a, b, c) => [a, b, c], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1)), dist = (a, b) => len(sub(a, b));
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Catmull-Rom through equally spaced rows of numbers
const cr = (p, i, t) => { const n = p.length, q = k => p[clamp(k, 0, n - 1)], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
// value of keyed rows [time, ...numbers] at a time; smooth between keys
const keyed = (K, t) => { if (t <= K[0][0]) return K[0].slice(1); for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], u = (t - a[0]) / (b[0] - a[0]), w = u * u * (3 - 2 * u); return a.slice(1).map((v, k) => mix(v, b[k + 1], w)); } return K[K.length - 1].slice(1); };
const CAMT = CAMERA.t, camRow = t => { const k = clamp((t - CAMT[0]) * 6, 0, CAMT.length - 1.001), i = floor(k); return cr(CAMERA.cam, i, k - i); };
function camera(t) {
  const [x, y, z, yaw, pit, rol, f] = camRow(t), F = [sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)], S = [cos(yaw), 0, sin(yaw)], U = cross(S, F), c = cos(rol), s = sin(rol);
  return { p: [x, y, z], r: add(mul(S, c), U, s), u: add(mul(U, c), S, -s), d: F, f };
}
// picture point (1920 x 1080, y down) to a ray, and back
const rayAt = (C, x, y) => norm(add(add(mul(C.d, C.f), C.r, x - 960), C.u, 540 - y));
const project = (C, p) => { const q = sub(p, C.p), z = dot(q, C.d); return [960 + C.f * dot(q, C.r) / z, 540 - C.f * dot(q, C.u) / z, z]; };
