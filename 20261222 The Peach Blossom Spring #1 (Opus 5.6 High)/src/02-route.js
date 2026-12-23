// The world's layout and the single unbroken route through it.
// Outside: the stream runs along z from the river (z = 205) up to its spring at the foot of the mountain (z = 0).
// Inside: the tunnel crosses z = -2 ... -62 and opens above a valley that ends near z = -300. All open water lies at y = 0.
const cx = z => smooth(6, 48, z) * (13 * sin(z / 33 + .9) + 3.2 * sin(z / 12.5 + 2)) * (1 - .75 * smooth(172, 212, z));
const hw = z => 5.2 * smooth(126, 142, z) + 4.3 + .7 * sin(z / 17) + 2.2 * smooth(24, 9, z) * smooth(0, 6, z) + 13 * smooth(168, 205, z);
const PEACH = [118, 13];   // the peach forest covers these z
const peachMask = z => smooth(PEACH[0] + 5, PEACH[0] - 6, z) * smooth(-4, 3, z);

// tunnel: x, floor y, z, half width, height
const TUN = [[0, .85, -1.6, 1.0, 2.35], [.1, .95, -4.5, .78, 2.2], [1.5, 1.25, -9, .56, 2.12], [2.7, 1.8, -14, .52, 2.15], [2.0, 2.5, -20, .54, 2.2], [-.3, 3.4, -26, .56, 2.2], [-2.3, 4.5, -32, .7, 2.4], [-2.5, 5.7, -38, .9, 2.7], [-1.0, 6.9, -44, 1.25, 3.1], [.6, 7.9, -50, 1.7, 3.6], [1.1, 8.6, -56, 2.2, 4.1], [1.0, 9.0, -62, 2.6, 4.4]];
const tunAt = curve(TUN.map(p => [-p[2], p])); // by depth = -z
const TUN0 = 1.6, TUN1 = 62;

// ---- walking route inside the valley (x, z)
const WALK_IN = [[1, -62], [1.1, -66], [1.6, -69.5], [.4, -76], [-4.2, -83], [-5.6, -91], [-3.6, -100], [-.6, -109], [.6, -118], [.2, -126], [2.2, -133], [6.6, -138.5], [11, -141.6], [13.4, -143.4]];
const SEAT = [13.4, -143.4], YARD = [13, -147];
function densify(pts, step = .5) { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], 0, p[1])), false, 'centripetal'), n = max(2, round(c.getLength() / step)); return c.getSpacedPoints(n).map(p => [p.x, p.z]); }
const PATH_IN = densify(WALK_IN, .5);
const pathGrid = new Map(); PATH_IN.forEach((p, i) => { const k = (floor(p[0] / 4)) + ',' + (floor(p[1] / 4)); (pathGrid.get(k) || pathGrid.set(k, []).get(k)).push(p); });
function pathDist(x, z) { let b = 9; const i = floor(x / 4), j = floor(z / 4); for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const l = pathGrid.get((i + a) + ',' + (j + c)); if (l) for (const p of l) { const d = hypot(p[0] - x, p[1] - z); if (d < b) b = d; } } return b; }

// ---- valley floor plan
const POND = { x: -24, z: -141, rx: 13, rz: 8.5 };
const pondD = (x, z) => { const a = (x - POND.x) / POND.rx, b = (z - POND.z) / POND.rz; return hypot(a, b) + .12 * sin(atan2(b, a) * 3 + 1); };
const FIELD = { x0: -64, x1: 66, z0: -128, z1: -88 };
const warpX = (a, b) => a + 3.2 * sin(b * .055 + 1.0) + 1.2 * sin(a * .11 + b * .04), warpZ = (a, b) => b + 3.0 * sin(a * .05) + 1.0 * sin(a * .13 + 2);
const inField = (x, z) => smooth(FIELD.x0 - 3, FIELD.x0 + 1, x) * smooth(FIELD.x1 + 3, FIELD.x1 - 1, x) * smooth(FIELD.z0 - 1.5, FIELD.z0 + 1.5, z - 3.0 * sin(x * .05)) * smooth(FIELD.z1 + 2, FIELD.z1 - 2, z - 3.0 * sin(x * .05));

function H(x, z) {
  if (z > -1.2) {
    const c = cx(z), w = hw(z), d = abs(x - c), n = fbm(x * .06 + 3, z * .06, 3);
    let h = d < w ? -1.25 * (1 - pow(d / w, 2.4)) - .02 : lerp(0, .62 + n * .35, smooth(0, 2.6, d - w)) + (fbm(x * .3, z * .3, 2) - .5) * .25 * smooth(0, 3, d - w);
    h += smooth(w + 12, w + 95, d) * (24 + 34 * fbm(x * .017 + 9, z * .017, 4)) * (1 - .93 * smooth(140, 185, z)) + smooth(w + 5, w + 25, d) * n * 2.5;
    h = lerp(h, .8 + n * .1, smooth(3.4, 2, z) * smooth(9, 3, abs(x)) * (d > 0 ? 1 : 1) * smooth(4.2, 2.2, z));
    return h;
  }
  if (z > -60) { // the mountain itself
    const e = smooth(-1.2, -9, z) * smooth(-60, -51, z), r = fbm(x * .03 + 40, z * .03, 4);
    const lo = z > -30 ? 1 + smooth(14, 90, abs(x)) * 20 : 9 + smooth(20, 90, abs(x)) * 14;
    return lerp(lo, 30 + 46 * r + 10 * exp(-x * x / 900), e);
  }
  const r = fbm(x * .02 + 11, z * .02 + 5, 4), edge = max(smooth(66, 150, abs(x + 4)), smooth(-215, -300, z));
  let h = .6 + (fbm(x * .09, z * .09, 3) - .5) * .35;
  const f = inField(x, z); h = lerp(h, -.3, f);
  const p = pondD(x, z); if (p < 1.5) h = lerp(-1.1, h, smooth(.72, 1.12, p));
  h += edge * (20 + 75 * r) + smooth(52, 74, abs(x + 4)) * r * 5;
  // the slope below the tunnel mouth
  const slope = smooth(-94, -64, z), tal = 9 * slope + (r - .5) * 6 * slope * smooth(4, 14, abs(x - 1));
  h = max(h * (1 - slope), tal + h * (1 - slope) * .9) + slope * smooth(18, 80, abs(x)) * (16 * r);
  const pd = z < -62 ? pathDist(x, z) : 0; if (pd < 3.2) { const ph = z > -94 ? 9 * smooth(-93, -65, z) + .55 * (1 - slope) : .55; h = lerp(ph, h, smooth(.9, 3.0, pd)); }
  return h;
}
const groundY = (x, z) => z < -62 ? H(x, z) : z > -TUN0 ? H(x, z) : tunAt(-z)[1];

// ---- the route, as legs of ground points; every leg starts where the previous one ended
const BOAT_EYE = 1.62, WALK_EYE = 1.6, SEAT_EYE = 1.02;
const Route = (() => {
  const pts = [], mark = {}; let len = 0;
  const add = (x, y, z) => { const p = pts[pts.length - 1]; if (p) len += hypot(x - p[0], y - p[1], z - p[2]); if (p && hypot(x - p[0], y - p[1], z - p[2]) < 1e-4) return; pts.push([x, y, z, len]); };
  const name = n => mark[n] = len, water = (z, off = 0) => add(cx(z) + off, BOAT_EYE, z);
  for (let z = 166; z > 10.4; z -= .5) { water(z); if (abs(z - PEACH[0]) < .26) name('peach'); if (abs(z - 60) < .26) name('mid'); if (abs(z - 26) < .26) name('end'); if (abs(z - 146) < .26) name('bend'); }
  water(10.4); name('moor');
  const shore = [[cx(10.4), 10.4], [.1, 7], [.25, 4.2], [.1, 1.5], [0, -1.6]], sh = densify(shore, .3);
  const shoreY = (x, z) => { const boat = .32 + .02, b = smooth(5.6, 4.0, z); return lerp(BOAT_EYE, max(H(x, max(z, -1.1)), .12 + .70 * smooth(4.7, 2.4, z)) + WALK_EYE, b) + .28 * exp(-pow((z - 5.4) / .8, 2)); };
  const mouthY = tunAt(TUN0)[1] + WALK_EYE;
  const shorePts = sh.map(p => [p[0], lerp(mouthY, shoreY(p[0], p[1]), smooth(-1.4, 2, p[1])), p[1]]);
  shorePts.forEach(p => add(...p)); name('mouth');
  const cave = []; for (let d = TUN0; d <= TUN1; d += .25) { const q = tunAt(d); cave.push([q[0], q[1] + WALK_EYE - .06 * smooth(4, 9, d) * smooth(34, 26, d), -d]); }
  cave.forEach((p, i) => { add(...p); if (abs(p[2] + 9) < .13) name('narrow'); if (abs(p[2] + 30) < .13) name('wider'); if (abs(p[2] + 48) < .13) name('light'); });
  name('exit');
  const walk = PATH_IN.map(p => [p[0], H(p[0], p[1]) + WALK_EYE, p[1]]);
  walk.forEach((p, i) => { add(...p); if (!mark.view && p[1] && p[2] < -66.5) name('view'); if (!mark.foot && p[2] < -92) name('foot'); if (!mark.field && p[2] < -110) name('field'); if (!mark.meet && p[2] < -124) name('meet'); if (!mark.gate && p[2] < -137) name('gate'); });
  name('yard'); const sy = walk[walk.length - 1]; add(sy[0], sy[1] - WALK_EYE + SEAT_EYE, sy[2] - .02); name('seat'); add(sy[0], sy[1], sy[2]); name('rise');
  for (let i = walk.length - 1; i >= 0; i--) { add(...walk[i]); if (!mark.gate2 && walk[i][2] > -134) name('gate2'); if (!mark.foot2 && walk[i][2] > -92) name('foot2'); if (!mark.view2 && walk[i][2] > -66.5) name('view2'); }
  name('exit2'); for (let i = cave.length - 1; i >= 0; i--) add(...cave[i]); name('mouth2');
  for (let i = shorePts.length - 1; i >= 0; i--) add(...shorePts[i]); name('moor2');
  for (let z = 10.4; z < 186; z += .5) { water(z); if (abs(z - 40) < .26 && !mark.tie1) name('tie1'); if (abs(z - PEACH[0]) < .26 && !mark.peach2) name('peach2'); if (abs(z - 150) < .26 && !mark.open) name('open'); }
  // river: moor below the commandery wall, then swing round
  const c0 = cx(185.5), loop = densify([[c0, 185.5], [c0 + .6, 189], [c0 + 2.5, 194], [c0 + 5.5, 199], [c0 + 6, 204], [c0 + 1.5, 207.5], [c0 - 4.5, 205], [c0 - 5.6, 199], [c0 - 3.6, 193], [c0 - 1, 187.5], [cx(182), 182]], .3);
  loop.forEach(p => { add(p[0], BOAT_EYE, p[1]); if (!mark.wharf && p[1] > 198.6) name('wharf'); if (mark.wharf && !mark.turned && p[0] < c0 - 4.6) name('turned'); });
  for (let z = 181.5; z > 108; z -= .5) { water(z); if (abs(z - 128) < .26) name('last'); if (abs(z - 160) < .26) name('seek'); if (abs(z - 146) < .26) name('lost'); }

  const at = d => { d = clamp(d, 0, len); let a = 0, b = pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][3] <= d) a = m; else b = m; } const p = pts[a], q = pts[b], f = q[3] > p[3] ? (d - p[3]) / (q[3] - p[3]) : 0; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; };
  return { mark, len, at };
})();
