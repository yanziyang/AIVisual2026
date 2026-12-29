// Town plan: terrain, streets, buildings and everything loose. The same data feed the solver (bed elevation), the rigid bodies and the pictures.
const wx = x => x - LX / 2, wz = y => y - WY / 2;           // tank coordinates to scene coordinates
const HEAD = { x: 9.86, y: .82, r: .34, R: 1.02, top: 1.04 };   // rocky headland that carries the lighthouse
const n2 = (() => { const R = rng(11), p = new Float32Array(4096); for (let i = 0; i < 4096; i++) p[i] = R(); const v = (x, y) => p[(x & 63) + ((y & 63) << 6)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; }; })();
const fbm2 = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
function ground(x, y) {                                      // terrain without seawall and buildings
  let z; const t = (x - 5.6) / 4.5;
  if (t <= 0) z = 0; else if (t < 1) z = .70 * (t < .08 ? t * t / .16 : t - .04) / .96; else if (x < 10.33) z = .70; else z = lerp(.70, TOWN0, sstep(10.33, 10.40, x)) + .028 * Math.max(0, x - 10.4) + .021 * Math.pow(Math.max(0, x - 13.4), 1.5) + .018 * (fbm2(x * .7, y * .7, 2) - .37) * sstep(10.9, 12, x);
  if (t > 0 && x < 10.3) z += (fbm2(x * 3, y * 3, 3) - .44) * .022 * sstep(5.6, 6.4, x);
  const d = Math.hypot((x - HEAD.x) * .92, y - HEAD.y); if (d < HEAD.R + .2) { const q = 1 - sstep(HEAD.r, HEAD.R, d), rock = (fbm2(x * 5, y * 5, 4) - .47) * .22 * q * sstep(HEAD.r * .7, HEAD.r + .15, d); z = Math.max(z, lerp(z - .12, HEAD.top, Math.pow(q, .8)) + rock); }
  return z; }
const ROADS = [                                            // x0 y0 x1 y1, direction of travel
  [10.62, 1.44, 10.88, 6, 'y'], [12.76, 0, 12.98, 6, 'y'], [15.0, 0, 15.2, 6, 'y'], [17.0, 0, 17.2, 6, 'y'],
  [10.62, 1.44, 18, 1.66, 'x'], [10.62, 2.94, 18, 3.16, 'x'], [10.62, 4.44, 18, 4.66, 'x']];
const onRoad = (x, y, m = 0) => ROADS.some(r => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m);

// Lateral capacity per metre of width, in N/m at model scale. The numbers match these depths of still water on one side only: 7, 9, 12 and 24 cm (3.5, 4.5, 6 and 12 m in the prototype).
const CLASS = { timber: { cap: 24, n: 'Timber house' }, steel: { cap: 40, n: 'Steel shed' }, masonry: { cap: 70, n: 'Masonry building' }, concrete: { cap: 285, n: 'Reinforced concrete' } };

function makeTown() {
  const R = rng(20261229), B = [], bodies = [], pick = a => a[Math.floor(R() * a.length)], rr = (a, b) => a + R() * (b - a);
  const wallC = ['#e9e2d3', '#d8c7a6', '#c9d3d2', '#e4cfc0', '#b9c4b4', '#d9d9d6', '#c98f72', '#a9b8c6', '#e8dcb8', '#cfa38b'], roofC = ['#8f4a37', '#7a3f33', '#5a5f66', '#4a4f57', '#9a5a3c', '#6b4a3c', '#3f4a52'];
  const add = o => { o.id = B.length; o.rot = o.rot || 0; o.z = ground(o.x, o.y); o.roofH = o.roofH ?? (o.roof === 'flat' ? .012 : Math.min(o.w, o.d) * .36); B.push(o); return o; };
  const house = (x, y, w, d) => { const two = R() < .4; add({ x, y, w, d, h: two ? .145 : .095, floors: two ? 2 : 1, roof: R() < .72 ? 'gable' : 'hip', axis: w > d ? 'x' : 'y', cls: 'timber', wall: pick(wallC), top: pick(roofC), rot: R() < .16 ? rr(-.16, .16) : 0 }); };
  const shop = (x, y, w, d) => add({ x, y, w, d, h: pick([.15, .2, .2, .25]), floors: 0, roof: R() < .6 ? 'flat' : 'hip', axis: 'x', cls: 'masonry', wall: pick(wallC), top: pick(['#77736c', '#6b6e70', '#8a7f70']) });
  const flat = (x, y, w, d, h) => add({ x, y, w, d, h, floors: 0, roof: 'flat', cls: 'concrete', wall: pick(['#dcdad4', '#cfd4d6', '#e6dfd0', '#c7bfb2']), top: '#8b8d8c' });
  const shed = (x, y, w, d, c) => add({ x, y, w, d, h: .15, floors: 1, roof: 'gable', axis: w > d ? 'x' : 'y', roofH: .05, cls: 'steel', wall: c, top: '#8f979b' });
  const cols = [[10.98, 12.68], [13.06, 14.92], [15.28, 16.92], [17.28, 17.92]], rows = [[.1, 1.36], [1.76, 2.84], [3.26, 4.34], [4.76, 5.9]];
  const special = {
    '0,2'() { shed(11.30, 3.57, .46, .34, '#7d97a5'); shed(11.30, 4.05, .46, .34, '#b06a4c'); shop(12.42, 3.52, .34, .32); shop(12.42, 4.05, .34, .36); },
    '0,3'() { flat(11.36, 5.05, .40, .34, .62); shop(12.42, 5.04, .34, .34); house(12.40, 5.60, .30, .30); },
    '1,2'() { },                                             // the park
    '1,3'() { shop(13.36, 5.42, .42, .62); house(14.68, 5.02, .28, .28); house(14.68, 5.55, .28, .3); },
    '2,1'() { flat(15.56, 2.05, .34, .36, .55); flat(16.08, 2.52, .42, .30, .42); flat(16.62, 2.05, .34, .36, .66); shop(15.55, 2.58, .30, .28); shop(16.62, 2.6, .3, .28); },
    '0,0'() { house(11.55, .42, .30, .28); house(12.02, .40, .28, .30); house(12.46, .44, .28, .30); house(11.62, 1.06, .30, .28); house(12.05, 1.05, .28, .30); shop(12.47, 1.06, .30, .34); },
    '1,1'() { add({ x: 13.78, y: 2.3, w: .56, d: .28, h: .17, floors: 1, roof: 'gable', axis: 'x', roofH: .15, cls: 'masonry', wall: '#e8e3d8', top: '#5a5f66', church: 1 }); house(14.62, 2.03, .3, .28); house(14.62, 2.58, .3, .28); house(13.22, 2.02, .22, .26); }
  };
  cols.forEach((c, i) => rows.forEach((r, j) => { const s = special[i + ',' + j]; if (s) return s(); const n = Math.max(1, Math.round((c[1] - c[0]) / .40)), lw = (c[1] - c[0]) / n; for (let a = 0; a < n; a++) for (let b = 0; b < 2; b++) { if (R() < .07) continue; const x = c[0] + lw * (a + .5) + rr(-.025, .025), y = r[0] + (r[1] - r[0]) * (b ? .75 : .25) + rr(-.03, .03); if (i === 0 && R() < .35 || R() < .1) shop(x, y, rr(.27, .33), rr(.26, .36)); else house(x, y, rr(.23, .32), rr(.23, .33)); } }));
  add({ x: HEAD.x, y: HEAD.y, w: .17, d: .17, h: .62, floors: 0, roof: 'none', roofH: 0, cls: 'concrete', lighthouse: 1, wall: '#f2efe8', top: '#a8322a' });
  B.forEach(b => { b.cap = CLASS[b.cls].cap; b.c = Math.cos(b.rot); b.s = Math.sin(b.rot); });
  const inB = (x, y, m) => B.some(b => { const dx = x - b.x, dy = y - b.y; return Math.abs(dx * b.c + dy * b.s) < b.w / 2 + m && Math.abs(-dx * b.s + dy * b.c) < b.d / 2 + m; });

  // Loose objects. L length, H height, D width, rho mean density (closed volume), heading in the plan
  const taken = [], free = (x, y, r) => !inB(x, y, r) && x > 10.5 && x < 17.9 && y > .06 && y < 5.94 && taken.every(t => Math.hypot(t[0] - x, t[1] - y) > r + t[2]);
  const put = (kind, x, y, a, o) => { taken.push([x, y, Math.min(o.L, o.D) * .6]); bodies.push({ kind, x, y, a, tint: '#ffffff', mu: .5, lift: 0, ...o }); };
  const paint = ['#b8bcc0', '#2b2f36', '#e8e8e4', '#7d1f22', '#1f3b63', '#55606a', '#8c8f8a', '#c7a23c', '#2f5a4a', '#a34a2a', '#d9d4c8'];
  const car = (x, y, a) => R() < .8 ? put('car', x, y, a, { L: .088, H: .029, D: .036, rho: 300, tint: pick(paint), mu: .65, leak: 1 }) : put('van', x, y, a, { L: .108, H: .046, D: .040, rho: 270, tint: pick(['#eceae4', '#d9dcdf', '#c94f2c', '#35506b']), mu: .65, leak: 1 });
  for (const r of ROADS) { const len = r[4] === 'x' ? r[2] - r[0] : r[3] - r[1]; for (let s = .2; s < len - .15; s += rr(.16, .52)) for (const side of [0, 1]) { if (R() > .36) continue; const [x, y] = r[4] === 'x' ? [r[0] + s, side ? r[3] - .032 : r[1] + .032] : [side ? r[2] - .032 : r[0] + .032, r[1] + s]; if (ROADS.some(q => q[4] !== r[4] && x > q[0] - .07 && x < q[2] + .07 && y > q[1] - .07 && y < q[3] + .07) || !free(x, y, .02)) continue; car(x, y, (r[4] === 'x' ? 0 : Math.PI / 2) + (side ? Math.PI : 0) + rr(-.03, .03)); } }
  for (let i = 0; i < 9; i++) for (const y of [4.88, 5.08]) if (R() < .72) car(13.74 + i * .064, y, Math.PI / 2 + (R() < .5 ? Math.PI : 0) + rr(-.04, .04));        // car park
  for (const [x, y, a] of [[11.95, 3.0, 0], [15.1, 3.9, 1.571]]) put('bus', x, y + (a ? 0 : -.0), a, { L: .23, H: .062, D: .05, rho: 250, tint: pick(['#d8d4c4', '#3f7f8c']), mu: .65, leak: 1 });
  const cc = ['#a5462f', '#2f5f86', '#3d6f52', '#b8862f', '#7f8a92', '#8a3a3a', '#d8d6cf'];
  for (const [x, y] of [[10.99, 3.42], [10.99, 3.60], [10.99, 4.02], [10.99, 4.20], [11.72, 3.42], [11.72, 3.58], [11.72, 3.98], [11.72, 4.16], [11.92, 3.50]]) { const n = R() < .55 ? 2 : 1; for (let k = 0; k < n; k++) put('container', x, y, Math.PI / 2, { L: .122, H: .052, D: .049, rho: rr(170, 330), tint: pick(cc), mu: .4, lift: k * .0525, leak: .5 }); taken.push([x, y, .07]); }
  for (const [cx, cy, n] of [[12.02, 3.9, 9], [11.62, 5.55, 8], [12.0, 5.3, 6], [11.9, 2.5, 5], [12.1, 3.62, 6]]) for (let k = 0; k < n; k++) { const x = cx + rr(-.16, .16), y = cy + rr(-.16, .16); if (!free(x, y, .03)) continue; const s = rr(.022, .036); R() < .72 ? put('crate', x, y, rr(0, 3), { L: s * 1.2, H: s, D: s, rho: rr(260, 520), tint: pick(['#b98d57', '#a57a49', '#c79d68', '#94714a']) }) : put('barrel', x, y, 0, { L: .022, H: .032, D: .022, rho: rr(200, 700), tint: pick(['#2f5f86', '#a5462f', '#3d6f52', '#c7a23c']) }); }
  for (let k = 0; k < 16; k++) { const x = rr(11.95, 12.12), y = rr(4.1, 4.28); put('plank', 12.03 + rr(-.02, .02), 4.18 + (k % 4) * .017 - .026, rr(-.03, .03), { L: rr(.14, .17), H: .007, D: .015, rho: 480, tint: pick(['#c79d68', '#b98d57', '#d3ae7c']), lift: Math.floor(k / 4) * .0074 }); }
  for (const [x, y, a] of [[8.95, 2.55, .25], [9.15, 3.35, -.15], [8.75, 4.2, .1], [9.1, 5.05, -.3], [8.3, 3.05, .5], [8.35, 5.4, 0]]) put('boat', x, y, a + Math.PI, { L: rr(.2, .26), H: .062, D: .078, rho: 330, tint: pick(['#e9e7e0', '#2f5f86', '#a5462f', '#e2d9bd']), mu: .3, moor: rr(3.5, 7) });
  // Trees. root = overturning moment at which the roots let go, N m at model scale
  const tree = (x, y, big = 1) => { if (!free(x, y, .035) || onRoad(x, y, .02)) return; const pine = R() < .3, H = (pine ? rr(.17, .29) : rr(.14, .24)) * big; put(pine ? 'pine' : 'tree', x, y, rr(0, 6.28), { L: .03, H, D: .03, rho: 560, mu: .55, crown: H * (pine ? .34 : .62), trunk: .006 + H * .022, root: .05 * Math.pow(H / .2, 2.4) * rr(.6, 1.7), tint: pine ? pick(['#3d5a3a', '#345238', '#486641']) : pick(['#6f8a45', '#5f7f3e', '#7f9450', '#8a9a4a', '#58763c']) }); };
  for (let y = 1.8; y < 5.9; y += .3) tree(10.95, y + rr(-.03, .03), .9);
  for (let k = 0; k < 95; k++) { const x = rr(13.1, 14.9), y = rr(3.28, 4.32); if (Math.abs(x - 14) * .6 + Math.abs(y - 3.8) > .22) k % 2 ? tree(x, y, 1.1) : 0; }
  for (let k = 0; k < 420 && bodies.filter(b => b.root).length < 120; k++) tree(rr(11.0, 17.85), rr(.08, 5.92));
  return { B, bodies }; }

function bedOf(town, nx, ny, dx, wallH) {                    // elevation seen by the water: terrain, seawall, standing buildings
  const b = new Float32Array(nx * ny), own = new Int16Array(nx * ny).fill(-1), base = new Float32Array(nx * ny), top = TOWN0 + wallH;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) * dx, y = (j + .5) * dx; let z = ground(x, y); if (Math.abs(x - XWALL) < WALL_T / 2) z = Math.max(z, top); base[j * nx + i] = z; }
  b.set(base); for (const o of town.B) for (let j = Math.max(0, Math.floor((o.y - .4) / dx)); j < Math.min(ny, (o.y + .4) / dx); j++) for (let i = Math.max(0, Math.floor((o.x - .4) / dx)); i < Math.min(nx, (o.x + .4) / dx); i++) { const X = (i + .5) * dx - o.x, Y = (j + .5) * dx - o.y; if (o.lighthouse ? Math.hypot(X, Y) < o.w / 2 : Math.abs(X * o.c + Y * o.s) < o.w / 2 && Math.abs(-X * o.s + Y * o.c) < o.d / 2) { b[j * nx + i] = o.z + o.h + .5 * o.roofH; own[j * nx + i] = o.id; } }
  return { bed: b, base, own }; }
