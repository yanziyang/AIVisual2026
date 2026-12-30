// The drone as formulas. Forward is +z, up is +y, metres. Three rigid parts: body, one ducted fan (used twice, mirrored) and its rotor.
import { abs, min, max, hypot, sqrt, sin, cos, atan2, PI, clamp, mix, ss, smax, smin, box, caps } from './sdf.mjs';
export const M = { paint: 0, black: 1, metal: 2, visor: 3, led: 4, cell: 5, rubber: 6, white: 7 };
const rbox2 = (x, y, a, b, r) => hypot(max(abs(x) - a + r, 0), max(abs(y) - b + r, 0)) + min(max(abs(x) - a + r, abs(y) - b + r), 0) - r;
const cylZ = (x, y, z, R, h, r = .004) => smax(hypot(x, y) - R, abs(z) - h, r), cylY = (x, y, z, R, h, r = .004) => smax(hypot(x, z) - R, abs(y) - h, r), cylX = (x, y, z, R, h, r = .004) => smax(hypot(y, z) - R, abs(x) - h, r);
export const CELL = { y: -.178, z: -.005, R: .047, L: .118 };
export function bodyParts(x, y, z) {
  const X = abs(x), out = [], low = y < -.03, top = y > .03;
  // shell: a pillow with a flat face; narrower towards the tail
  const tz = 1 - .16 * ss(.02, -.24, z) , ty = 1 - .10 * ss(.0, -.24, z);
  let shell = box(x / tz, (y - .004) / ty, z + .005, .232, .128, .205, .082) * .86;
  shell = smax(shell, -(z + .204) - .0, .02);
  const belt = abs(y + .012) - .0215, seamTop = abs(z + .055) - .0014, seamX = abs(X - .128) - .0014;
  // face opening
  const f2 = rbox2(x, y - .012, .172, .076, .066), face = smax(f2, -(z - .150), .006);
  let orange = smax(shell, -belt, .004); orange = smax(orange, -face, .005);
  if (y > .02) orange = smax(orange, -max(min(seamTop, max(seamX, abs(z + .055) - .16)), -(shell + .004)), .0012);
  // rear hatch groove, side grilles, bolts
  const hatch = abs(rbox2(x, y - .058, .10, .034, .014)) - .0014; if (z < -.1) orange = smax(orange, -max(hatch, -(shell + .004)), .001);
  if (y < -.03) for (let i = -2; i <= 2; i++) orange = smax(orange, -max(box(X - .2, y + .078, z + .02 + i * .022, .06, .012, .0045, .003), -(shell + .010)), .002);
  out.push([orange, M.paint]);
  // four bolted armour plates standing proud on the top
  if (y > .05) { let pl = smax(smax(abs(shell + .0) - .0055, rbox2(X - .185, z - .03, .034, .062, .012), .003), .05 - y, .002); out.push([pl, M.white]); }
  if (top) for (const [bx, bz] of [[.105, .10], [.105, -.03], [.105, -.085], [.105, -.165]]) out.push([hypot(X - bx, z - bz, max(0, 0)) < .02 ? smax(hypot(X - bx, z - bz) - .0065, abs(shell - .001) - .0028, .001) : 9, M.metal]);
  out.push([smax(smax(shell + .010, abs(y + .012) - .05, .004), -smax(f2 + .004, -(z - .150), .004), .004), M.black]);
  // bezel ring and glass
  const bez = smax(abs(f2 + .006) - .0085, abs(z - .186) - .024, .005); out.push([bez, M.black]);
  const gl = smax(f2 + .012, z - (.196 - .55 * x * x - .9 * (y - .012) * (y - .012)), .008); out.push([smax(gl, .12 - z, .004), M.visor]);
  // brow: a small orange hood over the visor
  out.push([smax(smax(abs(rbox2(x, y - .012, .172, .076, .066) - .008) - .006, abs(z - .190) - .024, .004), .055 - y, .004), M.paint]);
  // arms to the fans
  out.push([smin(caps(X, y, z, [.19, -.012, -.012], [.315, .0, -.012], .034, .024), cylX(X - .262, y + .006, z + .012, .038, .012), .008), M.black]);
  out.push([cylX(X - .292, y + .002, z + .012, .030, .010), M.metal]);
  out.push([caps(X, y, z, [.20, -.045, -.06], [.31, -.022, -.05], .007, .006), M.rubber]); out.push([caps(X, y, z, [.20, .03, .045], [.31, .018, .035], .005, .005), M.rubber]);
  // cradle and power cell under the belly; the feet
  if (low) {
  const cy = y - CELL.y, cz = z - CELL.z, cr = hypot(x, cy);
  out.push([smax(cr - CELL.R, abs(cz) - CELL.L - .012, .006), M.cell]);
  for (const s of [-1, 1]) { out.push([smax(cr - CELL.R - .010, abs(cz - s * .108) - .017, .004), M.metal]); out.push([smax(smax(abs(cr - CELL.R - .009) - .005, abs(cz - s * .052) - .008, .002), -(cy + .012), .002), M.black]); }
  out.push([box(X - .036, y + .128, z + .005, .010, .024, .085, .004), M.black]);
  // feet
  for (const s of [-1, 1]) { out.push([caps(X, y, z, [.13, -.11, .11 * s], [.165, -.205, .125 * s], .012, .009), M.black]); out.push([caps(X, y, z, [.165, -.213, .125 * s - .025], [.165, -.213, .125 * s + .025], .011, .011), M.rubber]); }
  }
  // tail lamps, antenna socket, chin sensor
  out.push([box(X - .125, y + .072, z + .200, .026, .008, .008, .004), M.led]);
  out.push([cylY(x + .115, y - .135, z + .11, .016, .014, .003), M.metal]); out.push([cylY(x + .115, y - .15, z + .11, .009, .012, .003), M.rubber]);
  out.push([smax(hypot(x, y + .098, z - .168) - .020, 0 - 1, .001), M.metal]); out.push([hypot(x, y + .100, z - .184) - .011, M.visor]);
  return out;
}
export const DUCT = { R: .152, r: .126, h: .044 };
export function ductParts(x, y, z) {          // centre of the fan at the origin, the body is towards -x
  const r = hypot(x, z), a = atan2(z, x), out = [];
  const lip = .006 * ss(.018, .044, y), prof = smax(abs(r - (DUCT.R + DUCT.r) / 2 - lip * .5) - (DUCT.R - DUCT.r) / 2 - lip * .4, abs(y) - DUCT.h, .010);
  const band = abs(y + .004) - .017; out.push([smax(prof, -(max(band, -(r - DUCT.R + .004))), .003), M.black]);
  // orange segments sunk into the band, with gaps
  const n = 10, s = ((a / (2 * PI) * n + 100) % 1 - .5) * 2 * PI * DUCT.R / n; out.push([smax(smax(abs(r - DUCT.R + .004) - .007, band + .0025, .002), abs(s) - .040, .002), M.paint]);
  out.push([hypot(((a / (2 * PI) * n + 100.5) % 1 - .5) * 2 * PI * DUCT.R / n, y + .004, r - DUCT.R) - .0052, M.metal]);
  // three guide vanes and the motor
  const k = 2 * PI / 3, q = a - Math.round(a / k) * k, vx = r * cos(q), vz = r * sin(q); out.push([box(vx - .075, y + .026, vz, .062, .010, .0034, .002), M.black]);
  out.push([cylY(x, y + .020, z, .030, .024, .006), M.black]); out.push([cylY(x, y + .046, z, .020, .005, .003), M.led]);
  out.push([smax(cylY(x, y - .002, z, .0335, .004, .001), 0 - 1, .001), M.metal]);
  // pivot towards the body
  out.push([caps(x, y, z, [-.185, 0, 0], [-.148, 0, 0], .020, .024), M.metal]);
  return out;
}
export function rotorParts(x, y, z) {
  const r = hypot(x, z), n = 5, k = 2 * PI / n, a = atan2(z, x), q = a - Math.round(a / k) * k, u = r * cos(q), v = r * sin(q) - .012 * sin(u * 18), out = [];
  const pit = (.55 - 2.2 * u) , yy = y * cos(pit) - v * sin(pit), vv = v * cos(pit) + y * sin(pit), ch = .020 + .010 * ss(.02, .09, u) - .012 * ss(.09, .122, u);
  out.push([smax(smax(abs(yy) - .0022, abs(vv) - ch, .0018), max(u - .1215, .015 - u), .002) * .9, u > .104 ? M.white : M.black]);
  out.push([smax(hypot(x, (y - .002) * .8, z) - .024, -y - .010, .003), M.paint]); return out;
}
const dist = P => (x, y, z) => { let d = 9; for (const p of P(x, y, z)) if (p[0] < d) d = p[0]; return d; };
const attr = (P, e) => { const f = dist(P); return (x, y, z, n) => { let d = 9, m = 0; for (const p of P(x, y, z)) if (p[0] < d) { d = p[0]; m = p[1]; }
  // convexity: how fast the surface falls away around the point, for chipped edges; cavity: nearby walls, for dirt
  const h = .007, l = f(x + h, y, z) + f(x - h, y, z) + f(x, y + h, z) + f(x, y - h, z) + f(x, y, z + h) + f(x, y, z - h) - 6 * f(x, y, z);
  let ao = 0; for (const s of [.006, .014, .03, .06]) ao += clamp(1 - f(x + n[0] * s, y + n[1] * s, z + n[2] * s) / s) * .25; return [(m + .5) / 8, clamp(l / h * .22 + .25), 1 - ao, 0]; }; };
export const PARTS = {
  body: { f: dist(bodyParts), a: attr(bodyParts), P: bodyParts, lo: [-.34, -.24, -.24], hi: [.34, .18, .24], h: .0021 },
  duct: { f: dist(ductParts), a: attr(ductParts), P: ductParts, lo: [-.20, -.07, -.18], hi: [.18, .07, .18], h: .0019 },
  rotor: { f: dist(rotorParts), a: attr(rotorParts), P: rotorParts, lo: [-.13, -.03, -.13], hi: [.13, .03, .13], h: .0016 } };
