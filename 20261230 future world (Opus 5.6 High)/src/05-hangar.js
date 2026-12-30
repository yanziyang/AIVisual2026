// The garage where the film starts: a wet concrete bay high above the street, open at one end.
const HANGAR = {};
function buildHangar() {
  if (HANGAR.b) return HANGAR; const m = new Mesh(), con = mt(MAT.WALL, [.55, .56, .56], .8), st = mt(MAT.METAL, [.34, .38, .40], .4, .7), yel = mt(MAT.METAL, [.85, .55, .08], .4, .3), dk = mt(MAT.METAL, [.16, .18, .20], .45, .6), lamp = mt(MAT.LAMP, [.86, .95, 1], .3, 0, .42), warm = mt(MAT.LAMP, [1, .66, .34], .3, 0, .35), W = 9, H = 7.2, Z0 = -16, Z1 = 24, rnd = Rng(5);
  m.box([-W - .5, 0, Z0], [-W, H, Z1], con); m.box([W, 0, Z0], [W + .5, H, Z1], con); m.box([-W, H, Z0], [W, H + .6, Z1], con); m.box([-W, 0, Z0 - .5], [W, H, Z0], con);
  for (let z = Z0 + 2; z < Z1; z += 5) { for (const s of [-1, 1]) { m.box([s * (W - .35) - .35, 0, z - .3], [s * (W - .35) + .35, H, z + .3], st); m.box([s * (W - .72) - .03, .1, z - .36], [s * (W - .72) + .03, 1.3, z + .36], yel); m.box([s * (W - .78) - .04, 2.2, z + 1.2], [s * (W - .78) + .04, 2.32, z + 3.8], warm); } m.box([-W, H - .55, z - .16], [W, H - .15, z + .16], st); m.box([-W, H - .62, z - .26], [W, H - .55, z + .26], st);
    for (const x of [-4.6, 4.6]) { m.box([x - .16, H - .92, z + .5], [x + .16, H - .84, z + 4.4], lamp); m.box([x - .22, H - .84, z + .4], [x + .22, H - .70, z + 4.5], dk); } }
  for (let k = 0; k < 7; k++) { const x = -W + 1 + k * 2.6, y = H - .4 - rnd() * .25; m.tube([[x, y, Z0], [x, y, Z1]], .05 + rnd() * .12, k % 2 ? st : dk, 10); } for (let k = 0; k < 4; k++) m.tube([[-W + .25, 3.4 + k * .28, Z0], [-W + .25, 3.4 + k * .28, Z1]], .07, k % 2 ? yel : st, 8); for (let k = 0; k < 3; k++) m.tube([[W - .25, 4 + k * .3, Z0], [W - .25, 4 + k * .3, Z1]], .09, st, 8);
  // tool cabinets, crates, hoses, a rack of tyres turned turbines
  for (let k = 0; k < 16; k++) { const s = rnd() < .5 ? -1 : 1, z = Z0 + 1 + rnd() * 34, w = .6 + rnd() * .9, h = .6 + rnd() * 1.3, d = .5 + rnd() * .5, x = s * (W - 1.2 - rnd() * .5), c = rnd.pick([[.46, .11, .07], [.10, .22, .24], [.32, .33, .32], [.42, .27, .06]]); m.bevel([x - d / 2, 0, z], [x + d / 2, h, z + w], .03, mt(MAT.METAL, c, .4, .3)); for (let q = 1; q < 4; q++) m.box([x - s * d / 2 - .012, h * q / 4 - .012, z + .06], [x - s * d / 2 + .012, h * q / 4 + .012, z + w - .06], dk); }
  for (let k = 0; k < 5; k++) { const z = Z0 + 3 + k * 6.3, P = []; for (let i = 0; i <= 14; i++) { const t = i / 14; P.push([-W + .3 + t * 3.4, H - 1 - 2.6 * sin(t * PI) * .7, z + sin(t * 5) * .4]); } m.tube(P, .035, dk, 6); }
  // door frame with warning stripes and lamps
  m.box([-W, 0, Z1 - .4], [-W + .9, H, Z1 + .5], yel); m.box([W - .9, 0, Z1 - .4], [W, H, Z1 + .5], yel); m.box([-W, H - .9, Z1 - .4], [W, H, Z1 + .5], yel); for (const s of [-1, 1]) m.box([s * (W - 1) - .05, .4, Z1 - .2], [s * (W - 1) + .05, H - 1.2, Z1 - .1], mt(MAT.LAMP, [1, .5, .16], .3, 0, .5));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.box([s * 3.2 - .09, .0, Z0 + 3 + i * 4], [s * 3.2 + .09, .045, Z0 + 4.6 + i * 4], mt(MAT.LAMP, [.45, .95, 1], .3, 0, .10));
  const f = new Mesh(); f.quad([-W, 0, Z1 + .5], [W, 0, Z1 + .5], [W, 0, Z0], [-W, 0, Z0], mt(MAT.FLOOR, .5, .3)); const hz = mt(MAT.FLOOR, .5, .3, 0, 0, 1); f.quad([-W, .004, Z1 + .5], [W, .004, Z1 + .5], [W, .004, Z1 - 1], [-W, .004, Z1 - 1], hz);
  // the city beyond the door
  const far = []; const box = new Mesh(); box.box([-.5, 0, -.5], [.5, 1, .5], mt(MAT.FAR, .3, .7)); HANGAR.box = box.upload();
  HANGAR.b = [new Batch([[m.upload(), 1e9]], [rows(M4.id(), [.37, 0, 1, 0])]), new Batch([[f.upload(), 1e9]], [rows(M4.id(), [0, 0, 1, 0])], { floor: true, cast: false })];
  HANGAR.lights = []; for (let z = Z0 + 2; z < Z1; z += 5) for (const x of [-4.6, 4.6]) HANGAR.lights.push({ p: [x, H - 1.1, z + 2.5], c: [15, 17.5, 19], r: 17, d: [0, -1, 0], co: -.1, ci: .8 }); for (let z = Z0 + 2; z < Z1; z += 5) for (const s of [-1, 1]) HANGAR.lights.push({ p: [s * (W - 1.1), 2.3, z + 2.5], c: [6, 3.3, 1.4], r: 9 }); HANGAR.lights.push({ p: [0, 4, Z1 - .5], c: [16, 7, 2], r: 14 });
  return HANGAR;
}
