// Paths, cameras and bodies. A body is a chain of NB stations laid along its path, so it bends the way it swims.
const NB = 44, UP = [0, 1, 0];
const camAt = (p, to, fov, roll = 0) => { const f = nrm(sub(to, p)), [r, u] = basis(f), c = cos(roll), s = sin(roll); return { p, m: [add(mul(r, c), u, s), add(mul(u, c), r, -s), f], fov: fov * PI / 180 }; };
const camUp = (p, to, up, fov) => { const f = nrm(sub(to, p)), r = nrm(cross(f, up)); return { p, m: [r, cross(r, f), f], fov: fov * PI / 180 }; };
const shake = (p, t, a, s = 1, f = 3) => [p[0] + a * wob(t * f, s), p[1] + a * wob(t * f, s + 1), p[2] + a * wob(t * f, s + 2)];
const rotA = (v, a, t) => { const c = cos(t), s = sin(t), d = dot(a, v) * (1 - c), x = cross(a, v); return [v[0] * c + x[0] * s + a[0] * d, v[1] * c + x[1] * s + a[1] * d, v[2] * c + x[2] * s + a[2] * d]; };
// smooth curve through [[t, point], ...]; keeps its speed at the ends
function track(K) {
  const n = K.length, T = K.map(k => k[0]), P = K.map(k => k[1]), c = P[0].length, M = P.map((p, i) => p.map((_, q) => i === 0 ? (P[1][q] - P[0][q]) / (T[1] - T[0]) : i === n - 1 ? (P[i][q] - P[i - 1][q]) / (T[i] - T[i - 1]) : ((P[i][q] - P[i - 1][q]) / (T[i] - T[i - 1]) * (T[i + 1] - T[i]) + (P[i + 1][q] - P[i][q]) / (T[i + 1] - T[i]) * (T[i] - T[i - 1])) / (T[i + 1] - T[i - 1])));
  return t => { if (t <= T[0]) return P[0].map((v, q) => v + M[0][q] * (t - T[0])); if (t >= T[n - 1]) return P[n - 1].map((v, q) => v + M[n - 1][q] * (t - T[n - 1])); let i = 0; while (T[i + 1] < t) i++; const h = T[i + 1] - T[i], x = (t - T[i]) / h, a = x * x, b = a * x; return P[i].map((v, q) => (2 * b - 3 * a + 1) * v + (b - 2 * a + x) * h * M[i][q] + (3 * a - 2 * b) * P[i + 1][q] + (b - a) * h * M[i + 1][q]); };
}
const KIND = { oph: { id: 0, ref: 2.3 }, lio: { id: 1, ref: 3.6 }, cry: { id: 2, ref: 1.9 }, lee: { id: 3, ref: 9 } };
// dir(t) keeps the body straight along a given direction, for animals in the air
// o: { kind, path (function of time), t0, t1, scale, roll(t), up(t), bend(x 0..1, t) -> [yaw, pitch], fins(t), jaw(t) }
function swimmer(o) {
  const m = MODEL[o.kind].meta, k = KIND[o.kind], sc = o.scale || 1, dt = 1 / 48, a = o.t0 - 6, b = o.t1 + 6, n = ceil_((b - a) / dt), P = [], S = [0]; for (let i = 0; i <= n; i++) { P.push(o.path(a + i * dt)); if (i) S.push(S[i - 1] + dist(P[i], P[i - 1])); }
  const sAt = t => { const u = clamp((t - a) / dt, 0, n - .001), i = u | 0; return lerp(S[i], S[i + 1], u - i); }, find = s => { if (s <= 0) return [0, s / max(S[1], 1e-6)]; if (s >= S[n]) return [n - 1, 1 + (s - S[n]) / max(S[n] - S[n - 1], 1e-6)]; let lo = 0, hi = n; while (hi - lo > 1) { const q = (lo + hi) >> 1; S[q] <= s ? lo = q : hi = q; } return [lo, (s - S[lo]) / max(S[lo + 1] - S[lo], 1e-9)]; }, at = s => { const [i, f] = find(s); return mix3(P[i], P[i + 1], f); };
  const st = o.stiff || .5 * sc, tan_ = s => nrm(sub(at(s + st), at(s - st)));
  const ref = k.ref / m.L;
  return { kind: o.kind, o, sc, at: t => {
    const s0 = sAt(t), B = new Float32Array(NB * 12), h = m.L * sc / (NB - 1), i0 = round(ref * (NB - 1)), F = new Array(NB), pos = new Array(NB), u0 = o.up ? o.up(t) : UP, rl = o.roll ? o.roll(t) : 0, dr = o.dir ? nrm(o.dir(t)) : null;
    for (let i = 0; i < NB; i++) { const x = i / (NB - 1); let T = o.dir ? dr : tan_(s0 + (i - i0) * h), Z = nrm(cross(T, u0)), U = cross(Z, T); if (rl) { U = rotA(U, T, rl); Z = cross(T, U); } const [y, p] = o.bend ? o.bend(x, t) : [0, 0]; T = rotA(T, U, y); Z = rotA(Z, U, y); T = rotA(T, Z, p); U = cross(Z, T); F[i] = [T, U]; }
    pos[i0] = o.dir ? o.path(t) : at(s0); for (let i = i0 + 1; i < NB; i++) pos[i] = add(pos[i - 1], add(F[i - 1][0], F[i][0]), h / 2); for (let i = i0 - 1; i >= 0; i--) pos[i] = add(pos[i + 1], add(F[i + 1][0], F[i][0]), -h / 2);
    for (let i = 0; i < NB; i++) { B.set(pos[i], i * 12); B.set(F[i][0], i * 12 + 4); B.set(F[i][1], i * 12 + 8); }
    const body = { kind: o.kind, sc, B, pos, F, jaw: o.jaw ? o.jaw(t) : 0, fl: o.fins ? o.fins(t) : new Float32Array(16), pupil: o.pupil ? o.pupil(t) : .5, look: o.look || 0,
      // world position of a point given in the animal's own metres
      pt(p) { const x = clamp(p[0] / m.L) * (NB - 1), i = min(x | 0, NB - 2), f = x - i, T = mix3(F[i][0], F[i + 1][0], f), U = mix3(F[i][1], F[i + 1][1], f), Z = cross(T, U); return add(add(add(mix3(pos[i], pos[i + 1], f), T, (p[0] - clamp(p[0], 0, m.L)) * sc), U, p[1] * sc), Z, p[2] * sc); },
      dir(p, x) { const i = clamp(round(x / m.L * (NB - 1)), 0, NB - 1), [T, U] = F[i], Z = cross(T, U); return add(add(mul(T, p[0]), U, p[1]), Z, p[2]); } };
    return body; } };
}
const ceil_ = Math.ceil;
// ways of moving. w = beats per second (radians), returned as bend(x,t) and fins(t)
const tailBeat = (w, amp, o = {}) => (x, t) => { const e = 1 - x, A = amp * (.04 + e ** 1.7), ph = typeof w === 'function' ? w(t) : w * t; const hd = o.head ? o.head(t) : [0, 0], k = smooth(.62, 1, x); return [A * sin(ph + x * 5.2) + hd[0] * k + (o.curl ? o.curl(t) * (x - .5) : 0), hd[1] * k + (o.arch ? o.arch(t) * (x - .5) : 0)]; };
// fins: per flipper [rest angle, beat, phase, twist]; order front right, front left, hind right, hind left
const finSet = (f, h) => new Float32Array([...f(1), ...f(-1), ...h(1), ...h(-1)]);
const flight = (w, amp = .62, o = {}) => t => { const p = typeof w === 'function' ? w(t) : w * t, s = o.steer ? o.steer(t) : 0; return finSet(q => [-.06 + q * s * .35, amp, p, .42 + q * s * .3], q => [-.10, amp * .85, p - 1.9, .38]); };
const steer = (t, d = 0, spread = .25) => finSet(q => [-spread + .10 * sin(t * 2.1 + q) + q * d * .5, .06, t * 5, .10 + q * d * .4], q => [-spread * .8, .05, t * 5 + 1, .1]);
const neckSway = (w, amp, o = {}) => (x, t) => { const k = smooth(.55, .95, x), hd = o.head ? o.head(t) : [0, 0]; return [k * (amp * sin(w * t + x * 4) + hd[0]) + .05 * (1 - x) * sin(w * 1.7 * t - x * 5), k * (amp * .5 * sin(w * .7 * t + 1.7 + x * 3) + hd[1])]; };
