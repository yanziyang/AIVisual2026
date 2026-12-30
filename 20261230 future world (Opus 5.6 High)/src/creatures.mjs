// The two cats. Real one: metres, sitting, facing +z, paws on y = 0; its head is a separate mesh about the neck joint. Hologram: about 20 units high.
import { abs, min, max, hypot, sqrt, clamp, mix, ss, blend, ell, caps, smax, smin, sin, cos, PI } from './sdf.mjs';
const rotX = (y, z, a) => [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];
// ---- real cat
const TAIL = [[0, .055, -.135], [.045, .035, -.165], [.105, .024, -.15], [.145, .022, -.09], [.150, .022, -.02], [.128, .022, .045], [.095, .022, .085]];
function body(x, y, z) { const X = abs(x);
  let d = ell(x, y - .125, z + .035, .098, .125, .118); d = blend(d, ell(x, y - .215, z - .012, .074, .125, .080), .06); d = blend(d, ell(x, y - .245, z - .050, .058, .075, .050), .04); d = blend(d, caps(x, y, z, [0, .27, .03], [0, .335, .045], .052, .044), .035);
  d = blend(d, ell(X - .072, y - .085, z + .012, .045, .080, .088), .025); d = blend(d, ell(X - .078, y - .018, z - .062, .024, .018, .046), .016);   // thighs, hind paws
  d = blend(d, caps(X, y, z, [.036, .20, .072], [.031, .035, .098], .029, .0185), .022); d = blend(d, ell(X - .031, y - .016, z - .113, .022, .0165, .029), .012);
  for (let i = 0; i < TAIL.length - 1; i++) d = blend(d, caps(x, y, z, TAIL[i], TAIL[i + 1], .021 - i * .0008, .0205 - i * .0008), .010); return d; }
// head: origin at the neck joint
export function head(x, y, z) { const X = abs(x); let d = ell(x, y - .050, z - .022, .0565, .050, .054);
  d = blend(d, ell(X - .026, y - .034, z - .040, .031, .027, .031), .018); d = blend(d, ell(x, y - .036, z - .066, .0235, .0175, .020), .013); d = blend(d, ell(X - .0095, y - .0325, z - .0765, .0125, .0100, .0100), .006); d = blend(d, ell(x, y - .0225, z - .066, .0145, .0095, .014), .008); d = blend(d, ell(x, y - .058, z - .062, .011, .020, .016), .014);   // cheeks, muzzle, chin, bridge
  d = -blend(-d, ell(X - .0235, y - .0545, z - .0725, .0125, .0110, .0120), .004);                          // eye sockets
  { const ax = X - .036, ay = y - .088, az = z - .010, u = ax * .93 - ay * .30, v = ax * .36 + ay * .93, w = az + (v) * .10; const t = clamp((v + .02) / .068), wd = mix(.030, .0045, t); let e = max(abs(u) - wd, abs(w) - mix(.014, .003, t), v - .048, -v - .03) * .8; const inn = max(abs(u) - wd * .72, abs(w - .010) - .010 * (1 - t * .7), v - .042, -v - .004) * .8; e = smax(e, -inn, .003); d = blend(d, e, .010); }
  return d; }
const headAttr = (x, y, z) => { const X = abs(x); const eye = hypot(X - .0235, y - .0545, z - .0725) - .014, nose = hypot(x, y - .0415, z - .0850) - .0062; const u = (X - .036) * .93 - (y - .088) * .30, v = (X - .036) * .36 + (y - .088) * .93, ear = v > .0 && z > .010 - v * .1 ? clamp(1 - abs(u) / .020) * ss(0, .012, v) : 0; return [1 - ss(-.001, .006, eye), 1 - ss(-.0012, .0012, nose), ear, clamp(max(ss(.03, .085, z) * .8, ss(.004, .03, y - .085) * .6))]; };   // bare eye rim, nose, inner ear, short fur
// ---- hologram pilot cat
function hbody(x, y, z) { const X = abs(x); let d = ell(x, y - 4.2, z, 5.6, 4.6, 4.6); d = blend(d, ell(X - 3.2, y - 1.1, z - 3.6, 1.9, 1.25, 2.2), .6); for (let i = 0; i < 8; i++) { const a = i / 7, b = (i + 1) / 7, p = t => [5.2 + 4.2 * sin(t * 2.2), 1.6 + 7.5 * t * t, -2.8 - 1.2 * sin(t * 3)]; d = blend(d, caps(x, y, z, p(a), p(b), 1.05, 1.0), .5); }
  let h = ell(x, y - 13.2, z - .4, 8.2, 6.7, 6.6); h = blend(h, ell(X - 4.4, y - 11.4, z - 1.6, 3.6, 3.3, 4), 1.6); { const ax = X - 5.0, ay = y - 18.6, u = ax * .92 - ay * .38, v = ax * .38 + ay * .92, t = clamp((v + 1.5) / 6), w = mix(3.1, .25, t); h = blend(h, max(abs(u) - w, abs(z + .1) - mix(1.5, .3, t), v - 4.2, -v - 2.4) * .8, .9); }
  d = min(d, h); d = min(d, max(abs(hypot(X - 2.75, y - 18.35, z - 4.35) - 1.9) - .32, 0) + max(0, abs((z - 4.35) * .82 + (y - 18.35) * .57) - .55)); return d; }   // flying goggles pushed up on the forehead
const hpaw = (x, y, z) => { let d = caps(x, y, z, [0, 0, 0], [0, 6.4, .6], 1.75, 1.6); d = blend(d, ell(x, y - 7.4, z - .7, 2.5, 2.2, 1.9), .7); for (const [a, b] of [[-1.5, 8.7], [-.52, 9.3], [.52, 9.3], [1.5, 8.7]]) d = blend(d, ell(x - a, y - b, z - .8, .85, .95, .9), .35); return d; };
export const SHAPES = {
  cat: { f: body, lo: [-.16, -.01, -.2], hi: [.19, .36, .18] }, cathead: { f: head, lo: [-.08, -.03, -.05], hi: [.08, .16, .11], attr: headAttr, mirror: true },
  holo: { f: hbody, lo: [-10, -.6, -9], hi: [12, 24, 9] }, holopaw: { f: hpaw, lo: [-3.4, -2, -2.4], hi: [3.4, 11, 3.4] },
};
