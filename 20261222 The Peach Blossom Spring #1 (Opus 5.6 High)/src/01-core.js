// Maths helpers, seeded randomness, noise, and the shared shader uniforms.
const { sin, cos, abs, min, max, floor, sqrt, PI, hypot, pow, atan2, exp, round } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function Rng(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = l => l[f() * l.length | 0]; return f; }
const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise2(x, y) { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
function noise3(x, y, z) { const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const f = q => lerp(lerp(hash(i, j, q), hash(i + 1, j, q), u), lerp(hash(i, j + 1, q), hash(i + 1, j + 1, q), u), v); return lerp(f(k), f(k + 1), w); }
const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };
const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); n += a; a *= .5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / n; };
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
// on between a..b with soft edges of e seconds
const gate = (t, a, b, e = 1) => smooth(a - e, a, t) * (1 - smooth(b, b + e, t));

const U = {
  uT: { value: 0 }, uCam: { value: V3() }, uSun: { value: V3(0, 1, 0) }, uSunC: { value: V3(1, 1, 1) }, uAmbT: { value: V3() }, uAmbB: { value: V3() },
  uFogC: { value: V3() }, uFogS: { value: V3() }, uFog: { value: new THREE.Vector4(.01, .05, 0, 1) }, uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShR: { value: 40 },
  uNz: { value: null }, uNn: { value: null }, uAtlas: { value: null }, uWind: { value: 1 }, uZen: { value: V3() }, uHor: { value: V3() }, uNight: { value: 0 }, uCloud: { value: .4 }, uMoon: { value: V3(0, 1, 0) },
  uSunDisc: { value: V3(0, 1, 0) }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, uPetal: { value: 1 }, uCaveL: { value: new THREE.Vector2(1, 1) }, uPole: { value: new THREE.Vector4() }, uBoat: { value: new THREE.Vector4() }, uSkyT: { value: 0 },
};
