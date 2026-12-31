// Maths helpers, seeded randomness and noise.
const { sin, cos, abs, min, max, floor, sqrt, PI, hypot, pow, atan2, exp, round, sign, tan } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const gate = (t, a, b, e = 1) => smooth(a - e, a, t) * (1 - smooth(b, b + e, t));
function Rng(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = l => l[f() * l.length | 0]; return f; }
const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise2(x, y) { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
function noise3(x, y, z) { const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const f = q => lerp(lerp(hash(i, j, q), hash(i + 1, j, q), u), lerp(hash(i, j + 1, q), hash(i + 1, j + 1, q), u), v); return lerp(f(k), f(k + 1), w); }
const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };
const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); n += a; a *= .5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / n; };
const ridge3 = (x, y, z, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - abs(2 * noise3(x, y, z) - 1); s += a * v * v; n += a; a *= .5; x = x * 2.1 + 7.1; y = y * 2.1 + 3.7; z = z * 2.1 + 5.3; } return s / n; };
// monotone cubic through [[t,v],...]; v may be a number or an array
function curve(keys) {
  const n = keys.length, T = keys.map(k => k[0]), arr = Array.isArray(keys[0][1]), Y = keys.map(k => arr ? k[1] : [k[1]]), c = Y[0].length, M = [];
  for (let q = 0; q < c; q++) {
    const d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((Y[i + 1][q] - Y[i][q]) / (T[i + 1] - T[i]));
    for (let i = 0; i < n; i++) { if (i === 0 || i === n - 1) m.push(0); else if (d[i - 1] * d[i] <= 0) m.push(0); else { const a = T[i] - T[i - 1], b = T[i + 1] - T[i]; m.push(3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i])); } }
    M.push(m);
  }
  return t => {
    let i = 0, hi = n - 1; if (t <= T[0]) return arr ? Y[0].slice() : Y[0][0]; if (t >= T[hi]) return arr ? Y[hi].slice() : Y[hi][0];
    while (hi - i > 1) { const m = (hi + i) >> 1; if (T[m] <= t) i = m; else hi = m; }
    const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x, out = [];
    for (let q = 0; q < c; q++) out.push((2 * x3 - 3 * x2 + 1) * Y[i][q] + (x3 - 2 * x2 + x) * h * M[q][i] + (3 * x2 - 2 * x3) * Y[i + 1][q] + (x3 - x2) * h * M[q][i + 1]);
    return arr ? out : out[0];
  };
}
// vectors as plain arrays, matrices column-major
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = a => hypot(a[0], a[1], a[2]), nrm = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; },
  view(eye, r, u, f) { return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]); },
  frustum(l, r, b, t, n, f) { return new Float32Array([2 * n / (r - l), 0, 0, 0, 0, 2 * n / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); },
  ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  inv(m) { const a = Array.from(m), o = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (abs(a[i * 4 + r]) > abs(a[i * 4 + p])) p = r; for (let c = 0; c < 4; c++) { [a[c * 4 + i], a[c * 4 + p]] = [a[c * 4 + p], a[c * 4 + i]]; [o[c * 4 + i], o[c * 4 + p]] = [o[c * 4 + p], o[c * 4 + i]]; } const d = 1 / a[i * 4 + i]; for (let c = 0; c < 4; c++) { a[c * 4 + i] *= d; o[c * 4 + i] *= d; } for (let r = 0; r < 4; r++) if (r !== i) { const k = a[i * 4 + r]; for (let c = 0; c < 4; c++) { a[c * 4 + r] -= k * a[c * 4 + i]; o[c * 4 + r] -= k * o[c * 4 + i]; } } } return new Float32Array(o); },
  // rigid transform: translation, yaw about y, then pitch about x, then roll about z, uniform scale
  trs(p, ry = 0, rx = 0, rz = 0, s = 1) { const a = cos(ry), b = sin(ry), c = cos(rx), d = sin(rx), e = cos(rz), f = sin(rz); return new Float32Array([(a * e + b * d * f) * s, c * f * s, (-b * e + a * d * f) * s, 0, (-a * f + b * d * e) * s, c * e * s, (b * f + a * d * e) * s, 0, b * c * s, -d * s, a * c * s, 0, p[0], p[1], p[2], 1]); },
  pt(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
  dir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
};
const basis = f => { const r = nrm(cross(f, abs(f[1]) > .97 ? [1, 0, 0] : [0, 1, 0])); return [r, cross(r, f)]; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; };
// extra helpers for this film
const V = (x, y, z) => [x, y, z], dist = (a, b) => len3(sub(a, b));
M4.id = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
M4.t = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
M4.basis = (x, y, z, p) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]);
M4.pos = m => [m[12], m[13], m[14]];
M4.look = (p, to, roll = 0) => { const f = nrm(sub(to, p)), [r, u] = basis(f), c = cos(roll), s = sin(roll); return M4.basis(add(mul(r, c), u, s), add(mul(u, c), r, -s), mul(f, -1), p); };
// smooth handheld noise, about -1..1
const wob = (t, s) => (noise2(t, s * 17.3 + 4.1) - .5) * 1.3 + (noise2(t * 2.3 + 9, s * 31.7) - .5) * .7;
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
// smooth path through points: keys [[t, [x, y, z]], ...] in seconds, keeps moving through both ends
function spline(keys) {
  const n = keys.length, T = keys.map(k => k[0]), Y = keys.map(k => [].concat(k[1])), D = Y.map((y, i) => { const a = max(0, i - 1), b = min(n - 1, i + 1); return y.map((_, q) => (Y[b][q] - Y[a][q]) / (T[b] - T[a])); });
  return t => { if (t <= T[0]) return Y[0].map((v, q) => v + D[0][q] * (t - T[0])); if (t >= T[n - 1]) return Y[n - 1].map((v, q) => v + D[n - 1][q] * (t - T[n - 1])); let i = 0; while (T[i + 1] < t) i++; const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x; return Y[i].map((v, q) => (2 * x3 - 3 * x2 + 1) * v + (x3 - 2 * x2 + x) * h * D[i][q] + (3 * x2 - 2 * x3) * Y[i + 1][q] + (x3 - x2) * h * D[i + 1][q]); };
}
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), tint = (c, k) => c.map(v => clamp(v * k)), mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
M4.rx = a => new Float32Array([1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1]);
M4.ry = a => new Float32Array([cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1]);
M4.rz = a => new Float32Array([cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
M4.s = (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
M4.chain = (...m) => m.reduce((a, b) => M4.mul(a, b));
// overshooting ease for things that snap open
const back = (a, b, t, k = 1.7) => { const x = clamp((t - a) / (b - a)) - 1; return 1 + (k + 1) * x * x * x + k * x * x; };
