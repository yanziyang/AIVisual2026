// The leap, shared by the fluid solver and the film: where the fish's spine is at a given real second. Centimetres.
// The middle of the fish leaves the water at t = 0 at x = -X0 and comes back at t = AIR at x = +X0, on a thrown-stone arc.
export const X0 = 12.5, AIR = .40, G = 981, Zp = 3, LEN = 11.5, V0 = [2 * X0 / AIR, G * AIR / 2];
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function track(t) {
  const [vx, vy] = V0;
  if (t < 0) { const T = .15, e = 1 - Math.exp(t / T); return [-X0 - vx * T * 1.7 * (1 - Math.exp(t / (T * 1.7))), Math.max(-7, -vy * T * e * .22 + vy * .58 * t * Math.exp(t / .04)), Zp]; }
  if (t <= AIR) return [-X0 + vx * t, vy * t - .5 * G * t * t, Zp];
  const s = t - AIR, T = .022; return [X0 + vx * .2 * (1 - Math.exp(-s / .2)), -vy * T * (1 - Math.exp(-s / T)), Zp + 0 * s];
}
// which way the nose points (radians above the horizon) and how far the body is bent sideways
export function pose(t) {
  const [vx, vy] = V0, up = Math.atan2(vy, vx); let a, b;
  if (t < 0) { a = up * sm(-.30, -.03, t); b = .75 * Math.sin(t * 62) * sm(-.4, -.05, t) + .2 * Math.sin(t * 62); }
  else { a = up + (-.30 - up) * sm(0, AIR, t) ; b = .75 * Math.sin(t * 62) * Math.exp(-t / .05) + .95 * Math.sin(Math.PI * Math.min(1, t / AIR)) * Math.sin(t * 17 + .4); if (t > AIR) { const s = t - AIR; a = -.30 - .12 * sm(0, .10, s) + .30 * sm(.10, .3, s); b = .6 * Math.sin(s * 40) * sm(.03, .1, s); } }
  return [a, b];
}
// n points from nose (0) to tail root (n-1)
export function spine(t, n = 9) {
  const c = track(t), [a, b] = pose(t), f = [Math.cos(a), Math.sin(a)], P = [], m = 40, L = LEN * .92, Q = []; let x = 0, z = 0;
  for (let i = 0; i <= m; i++) { const s = i / m, w = s < .25 ? 0 : (s - .25) / .75; const th = b * w * w * 1.6; if (i) { x -= Math.cos(th) * L / m; z += Math.sin(th) * L / m; } Q.push([x, z]); }
  const mid = Q[m * .42 | 0]; for (let i = 0; i < n; i++) { const u = i / (n - 1) * m, k = Math.min(m - 1, u | 0), g = u - k, lx = Q[k][0] * (1 - g) + Q[k + 1][0] * g - mid[0], lz = Q[k][1] * (1 - g) + Q[k + 1][1] * g - mid[1] * .6; P.push([c[0] + f[0] * lx, c[1] + f[1] * lx, c[2] + lz]); }
  return P;
}
