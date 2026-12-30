// The hero car as one formula. Forward is +z, up is +y, metres, wheels' lowest point near y = 0.
import { abs, min, max, hypot, sqrt, clamp, mix, ss, gauss, smax, smin, box, curve } from './sdf.mjs';
const hood = curve([[2.5, .37], [2.25, .45], [1.7, .585], [1.1, .70], [.6, .755], [0, .785], [-.8, .82], [-1.5, .865], [-2.1, .90], [-2.5, .905]], .10);
const plan = curve([[2.5, .66], [2.25, .80], [1.8, .905], [1.38, .955], [.7, .915], [0, .90], [-.7, .94], [-1.42, 1.0], [-2.0, .975], [-2.5, .90]], .14);
const roof = curve([[1.45, .56], [1.1, .70], [.55, .955], [.12, 1.105], [-.22, 1.15], [-.6, 1.14], [-1.2, 1.045], [-1.8, .93], [-2.3, .84]], .10);
const cab = curve([[1.45, .50], [.8, .705], [.2, .765], [-.5, .76], [-1.2, .69], [-1.8, .60], [-2.4, .52]], .12);
const crease = z => .615 - z * .022;
export const WHEELS = [[1.40, .375], [-1.42, .395]], WR = [.385, .405];
export function parts(x, y, z) {
  const X = abs(x);
  const fen = .095 * gauss((X - .76) / .19) * gauss((z - 1.40) / .50) + .075 * gauss((X - .82) / .22) * gauss((z + 1.42) / .62);
  const top = (y - (hood(z) - .055 * x * x + fen)) * .95;
  const yc = crease(z), dy = y - yc, side = (X - (plan(z) - (dy > 0 ? .34 * dy + .55 * dy * dy : .09 * -dy + .62 * dy * dy) - .012 * (1 - Math.exp(-abs(dy) / .03)))) * .93;
  const tip = .41, front = (z - (2.44 - .30 * x * x - .10 * x * x * x * x - (y < tip ? .85 * (tip - y) : .3 * (y - tip)))) * .8;
  const rear = (-z - (2.36 - .10 * x * x - .34 * max(0, .84 - y) - .5 * max(0, y - .84))) * .9;
  const bot = -(y - (.165 + .11 * ss(1.7, 2.4, z) + .20 * ss(-1.75, -2.4, z)));
  let tub = smax(smax(top, side, .035), smax(smax(front, rear, .02), bot, .03), .03);
  const gs = (X - (cab(z) - .44 * (y - .78) - .25 * (y - .78) * (y - .78))) * .9, gr = (y - (roof(z) - .11 * x * x)) * .88;
  const gh = smax(smax(gr, gs, .05), max(.55 - y, z - 1.5, -2.32 - z), .02);
  let d = smin(tub, gh, .03), cut = 9;
  // wheel openings with a raised lip
  for (let i = 0; i < 2; i++) { const r = hypot(z - WHEELS[i][0], y - WHEELS[i][1]) , R = WR[i] + .02; d = smin(d, max(abs(r - R - .015) - .016, X - plan(z) - .012, .60 - X, .2 - y), .018); cut = min(cut, max(r - R, .50 - X)); }
  // side intake behind the door
  { const u = z + .74, v = y - .565, a = u * .94 + v * .34, b = v * .94 - u * .34; cut = min(cut, smax(smax(abs(a) - .23, abs(b) - .125 + .16 * (a + .23), .03), .80 - X, .02)); }
  // lower side channel
  cut = min(cut, smax(smax(abs(z + .02) - .86, abs(y - .285 - .02 * z) - .035, .02), .845 - X, .015));
  // nose: lamp slot and air intake
  cut = min(cut, smax(abs(y - .435 + .05 * x * x) - .017, front + .045 < 0 ? -(front + .045) : -.02, .004) + (z < 1.6 ? 1 : 0));
  cut = min(cut, smax(smax(abs(y - .305) - .038, X - .60, .02), 2.10 - .25 * x * x - z, .02));
  // tail recess for the light bar, deck recess for the louvres, two bonnet vents
  cut = min(cut, smax(smax(abs(y - .705) - .095, X - .90, .03), rear + .045 < 0 ? -(rear + .045) : -.02, .01) + (z > -1.7 ? 1 : 0));
  cut = min(cut, smax(smax(abs(z + 1.46) - .52, X - .46 + .10 * (z + 1.46) * -1, .04), -(gr + .055), .02));
  cut = min(cut, max(hypot(X - .43, y - .475) - .185, -(rear + .07)) + (z > -1.7 ? 1 : 0));
  { const u = z - .98; cut = min(cut, smax(smax(abs(u) - .17 + .5 * abs(X - .36), abs(X - .36) - .15, .02), -(top + .035), .01) + (gh < .03 ? 1 : 0)); }
  return { d, cut, gh, tub };
}
export const car = (x, y, z) => { const p = parts(x, y, z); return smax(p.d, -p.cut, .009); };
export const carAttr = (x, y, z) => { const p = parts(x, y, z); return [clamp(.5 + (-p.cut - p.d) / .012), clamp(.5 + (p.tub - p.gh) / .02), 0, 0]; };
export const CAR = { lo: [-1.06, .1, -2.5], hi: [1.06, 1.22, 2.55] };
