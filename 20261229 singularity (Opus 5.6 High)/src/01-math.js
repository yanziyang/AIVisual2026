// Maths helpers: scalars, seeded randomness, vectors, cameras.
const { sin, cos, abs, min, max, floor, sqrt, PI, hypot, pow, exp, log, round, sign, tan, atan2, acos } = Math, TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const hash1 = n => { let h = Math.imul(n | 0, 374761393); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const wob = (t, s = 0) => { const i = floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash1(i + s * 977), hash1(i + 1 + s * 977), u) * 2 - 1; };   // smooth random -1..1
const wob3 = (t, s = 0) => [wob(t, s), wob(t, s + 11), wob(t, s + 23)];
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rot = (v, k, a) => { k = nrm(k); const c = cos(a), s = sin(a); return add(add(mul(v, c), cross(k, v), s), k, dot(k, v) * (1 - c)); };
// smooth curve through keys [[time, value|vector], ...]
function key(t, K) { const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, A = Array.isArray(a), g = (p, q, j) => (A ? q[1][j] - p[1][j] : q[1] - p[1]) / (q[0] - p[0]);
  const f = j => { const p = A ? a[j] : a, q = A ? b[j] : b, m0 = i ? g(K[i - 1], K[i + 1], j) : g(K[0], K[1], j) * 0, m1 = i < n - 2 ? g(K[i], K[i + 2], j) : 0, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * m1; };
  return A ? a.map((_, j) => f(j)) : f(0); }
// camera: position, target, horizontal field of view in degrees, roll in radians. m = columns right, up, forward
function cam(p, at, fov = 50, roll = 0, up = [0, 1, 0]) { const f = nrm(sub(at, p)); let r = nrm(cross(f, up)), u = cross(r, f); if (roll) { r = rot(r, f, roll); u = rot(u, f, roll); } return { p, m: [r, u, f], fov: fov * PI / 180 }; }
const mat = (r, u, f) => new Float32Array([...r, ...u, ...f]);
