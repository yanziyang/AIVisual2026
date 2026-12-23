// Her own bill, tongue and wings; the rufous rival; the nest and chicks; a bumblebee. Creatures look along +z, up is +y.
const G = {}; // uploaded meshes
function billMesh() { // seen from her own eyes: it starts below the frame, between the feathers of the face, and its tip lies 24 mm ahead
  const m = new Mesh(), Z0 = .0015, L = .0220, cv = u => -.0060 + .0021 * pow(u, .55), w = u => lerp(.00108, .00018, pow(u, .66)) * (u > .985 ? .7 : 1);
  m.sheet(70, 26, (u, v) => { const a = v * 6.2832, r = w(u), ridge = 1 + .10 * exp(-pow((a - PI / 2) / .35, 2)), side = 1 - .10 * exp(-pow((sin(a) + .15) / .10, 2)); return [cos(a) * r * side, cv(u) + sin(a) * r * .80 * ridge, Z0 + L * u]; }, { m: MAT.bill, uv: u => [u, .5] });
  const rg = Rng(3); for (let i = 0; i < 1500; i++) { const q = sqrt((i + rg()) / 1500), a = rg.r(-.7, PI + .7), u = .01 + .17 * q * (1 - .62 * max(0, sin(a))) * rg.r(.8, 1.1), r = w(u) + .00003, d = nrm([cos(a) * .16 + rg.r(-.14, .14), sin(a) * .12 + .05 + rg.r(-.05, .08), 1]); m.leaf([cos(a) * r, cv(u) + sin(a) * r * .8, Z0 + L * u], d, [-sin(a), cos(a), 0], rg.r(.0009, .0017), t => .000055 * (1 - t * t), { nu: 2, nv: 1, m: rg() < .82 ? MAT.faceDown : MAT.bronze, ao: () => rg.r(.4, 1) }); }
  return m;
}
function tongueMesh() { const m = new Mesh(), L = .02; for (const s of [-1, 1]) m.tube([[0, 0, 0], [0, 0, L * .6], [s * .00025, .0001, L * .8], [s * .0007, .0002, L]], u => .00022 * (1 - .5 * u), 8, { m: MAT.tongue }); return m; }
function wingMesh() { // span along +x, leading edge +z
  const m = new Mesh(), S = .046; for (let i = 0; i < 10; i++) { const q = i / 9, x0 = lerp(.004, .012, q), tip = lerp(.018, S, pow(q, .72)), back = lerp(-.0135, .0012, pow(q, 1.6)); m.leaf([x0, -.0002 * i, .002 * q], [tip - x0, 0, back - .002 * q], [0, 0, 1], hypot(tip - x0, back), u => .0026 * (1 - .15 * q) * (.55 + .45 * u) * (1 - pow(u, 7)) + 1e-5, { nu: 10, nv: 3, m: MAT.wing, uv: (u, v) => [u, (v + i) / 10], cup: -.03 }); }
  m.tube([[0, 0, .001], [.010, 0, .0035], [.026, 0, .0035], [S, 0, .001]], u => .0012 * (1 - .75 * u), 6, { m: MAT.wing }); return m;
}
function rivalMeshes() {
  const body = new Mesh(), R = u => [[0, .0032], [.12, .0058], [.35, .0098], [.6, .0118], [.8, .0098], [1, .0066]].reduce((a, k, i, l) => { if (i && u >= l[i - 1][0] && u <= k[0]) { const q = smooth(l[i - 1][0], k[0], u); return lerp(l[i - 1][1], k[1], q); } return a; }, .0066), cy = u => -.0010 * sin(PI * u);
  // regions around the body: v = 0 at the back; belly is the middle
  const loft = (v0, v1, mt, u0 = 0, u1 = 1) => body.sheet(40, 16, (a, b) => { const u = lerp(u0, u1, a), v = lerp(v0, v1, b), t = v * 6.2832 + PI / 2, r = R(u); return [cos(t) * r, cy(u) + sin(t) * r * .95, lerp(-.034, .022, u)]; }, { m: mt, flip: true, uv: (a, b) => [lerp(u0, u1, a), lerp(v0, v1, b)] });
  loft(-.17, .17, MAT.bronze); loft(.17, .36, MAT.rufous); loft(.64, .83, MAT.rufous); loft(.36, .64, MAT.breast, 0, .82); loft(.36, .64, MAT.gorget, .82, 1);
  for (let i = 0; i < 10; i++) { const a = (i - 4.5) * .115, L = .030 - abs(i - 4.5) * .0010; body.leaf([sin(a) * .003, -.0005 + abs(a) * .001, -.030], [sin(a), -.05, -cos(a)], [cos(a), 0, sin(a)], L, u => .0030 * (1 - pow(u, 5)) + 1e-5, { nu: 10, nv: 2, m: MAT.tail, uv: u => [smooth(.62, .74, u), .5], cup: -.02 }); }
  // plumage: separate small feathers that break up the smooth outline
  const rg = Rng(12); for (let i = 0; i < 3400; i++) { const u = rg.r(.02, .93), v = rg(), t = v * 6.2832 + PI / 2, r = R(u), n = [cos(t), sin(t), 0], back = v < .17 || v > .83, belly = v > .36 && v < .64; if (belly && u > .80) continue; const L = rg.r(.0022, .0040), d = nrm([n[0] * .20 + rg.r(-.15, .15), n[1] * .20 + rg.r(-.15, .15), -1]); body.leaf([n[0] * r, cy(u) + n[1] * r * .95, lerp(-.034, .022, u)], d, [-n[1], n[0], 0], L, q => L * .24 * pow(max(0, 1 - pow(q, 2.5)), .6) + 1e-6, { nu: 4, nv: 2, m: back ? MAT.plumeB : belly ? MAT.plumeW : MAT.plumeR, ao: () => rg.r(.6, 1) }); }
  const head = new Mesh(), hr = .0092, H = (v0, v1, w0, w1, mt) => head.sheet(26, 26, (a, b) => { const el = lerp(w0, w1, b) * PI, az = lerp(v0, v1, a) * 6.2832, x = sin(el) * sin(az), y = cos(el), z = sin(el) * cos(az), k = 1 + .22 * pow(max(0, z), 5); return [x * hr * .92, y * hr * .92 + .001, z * hr * 1.12 * k]; }, { m: mt, uv: (a, b) => [lerp(w0, w1, b), lerp(v0, v1, a)] });
  H(0, 1, 0, .42, MAT.bronze); H(-.30, .30, .42, .56, MAT.rufous); H(.30, .70, .42, 1, MAT.rufous); H(-.30, .30, .56, 1, MAT.gorget);
  for (const s of [-1, 1]) { // gorget corners flare out sideways
    for (let i = 0; i < 9; i++) head.leaf([s * .0062, -.0035 - i * .0004, .0046 - i * .0007], [s * 1, -.42 - i * .09, -.35 - .05 * i], [0, .5, 1], .0085 - i * .0004, u => .0017 * (1 - pow(u, 3)) + 1e-5, { nu: 8, nv: 3, m: MAT.gorget, uv: (u, v) => [u * .25, v * .12 + i * .03] });
    head.ball([s * .0074, .0022, .0046], [.0014, .0019, .0019], 14, 10, { m: MAT.eyeball }); head.ball([s * .0081, .0036, .0024], [.0006, .0009, .0010], 8, 6, { m: MAT.breast });
  }
  for (const dy of [.0002, -.0002]) head.sheet(24, 10, (u, v) => { const a = v * 6.2832, w = lerp(.0014, .00025, pow(u, .7)); return [cos(a) * w, dy + .0012 + sin(a) * w * .8 - .0004 * u * u, .0105 + .0175 * u]; }, { m: MAT.bill });
  return { body, head };
}
function nestMeshes(rng) {
  const nest = new Mesh(), prof = u => u < .55 ? [lerp(.010, .0235, smooth(0, .42, u / .55 * .9)) - .0022 * smooth(.7, 1, u / .55), lerp(-.030, 0, u / .55)] : [lerp(.0213, .0165, smooth(.55, .68, u)) - .0164 * smooth(.72, 1, u), u < .62 ? .0012 * sin((u - .55) / .07 * PI) : -lerp(0, .017, smooth(.60, 1, u))];
  nest.sheet(110, 260, (u, v) => { const a = v * 6.2832, [r, y] = prof(u), n = (fbm3(cos(a) * 3 + 5, y * 160, sin(a) * 3 + 9, 3) - .5) * .004 * (u < .6 ? 1 : .4) + (fbm3(cos(a) * 22 + 5, u * 34, sin(a) * 22 + 9, 3) - .5) * .0016; return [cos(a) * (r + n), y + n * .5, sin(a) * (r + n)]; }, { m: MAT.down, flip: false, ao: u => u < .6 ? .85 : lerp(.8, .22, smooth(.6, .9, u)) });
  for (let i = 0; i < 620; i++) { const u = .04 + .50 * rng(), a = rng() * 6.2832, [r, y] = prof(u), c = cos(a), s = sin(a), p = [c * (r + .0006), y, s * (r + .0006)], n = [c, .1, s], t = nrm(cross([rng() - .5, rng() - .2, rng() - .5], n)), L = rng.r(.002, .0052); nest.leaf(add(p, t, -L * .5), add(t, n, rng.r(.02, .35)), cross(n, t), L, q => L * (.32 + .10 * sin(q * 14 + i)) * pow(sin(PI * min(1, .1 + .85 * q)), .4), { nu: 5, nv: 2, cup: rng.r(-.2, .4), m: MAT.lichen, ao: () => rng.r(.65, 1) }); }
  for (let i = 0; i < 320; i++) { const a = rng() * 6.283, b = a + rng.r(-.9, .9), y0 = rng.r(-.028, -.006), y1 = rng.r(-.028, -.005), R = .0236 + rng() * .0014; nest.tube([0, .33, .67, 1].map(q => { const e = lerp(a, b, q); return [cos(e) * R, lerp(y0, y1, q), sin(e) * R]; }), .00005, 3, { m: MAT.silk }); }
  for (let i = 0; i < 11000; i++) { const a = rng() * 6.283, u = i < 5200 ? rng.r(.42, .86) : rng.r(.50, .67), [r, y] = prof(u), n = u < .55 ? 1 : u < .66 ? .2 : -.8, t = rng.r(-1, 1), L = rng.r(.0015, .0055); nest.leaf([cos(a) * r, y - .0003, sin(a) * r], [cos(a) * n * .5 - sin(a) * t * 1.6, rng.r(-.1, .55), sin(a) * n * .5 + cos(a) * t * 1.6], [cos(a), .3, sin(a)], L, q => .000045 * (1.1 - q), { nu: 4, nv: 1, droop: rng.r(-.4, .7), twist: rng.r(-2, 2), m: i % 4 ? MAT.down : i % 8 ? MAT.silk : MAT.dry, ao: () => u < .66 ? 1 : lerp(.9, .4, (u - .66) / .2) }); }
  // chicks: bodies, then heads with the lower jaw as its own part
  const chick = new Mesh(); chick.ball([0, 0, 0], [.0090, .0085, .0115], 34, 24, { m: MAT.chick }); for (let i = 0; i < 700; i++) { const y = rng.r(-.1, 1), a = rng() * 6.283, r = sqrt(1 - y * y), n = [cos(a) * r, y, sin(a) * r], p = [n[0] * .0089, n[1] * .0084, n[2] * .0114], d = nrm([n[0] * .5, n[1] * .4 + .1, n[2] * .5 - .8]); chick.leaf(p, d, cross(d, n), rng.r(.002, .0042), q => .00022 * (1 - q * .7), { nu: 2, nv: 1, m: i % 3 ? MAT.chick : MAT.rufous }); }
  const head = new Mesh(); head.ball([0, 0, 0], [.0055, .0054, .0063], 30, 22, { m: MAT.chickSkin }); for (let i = 0; i < 260; i++) { const y = rng.r(.1, 1), a = rng() * 6.283, r = sqrt(1 - y * y), n = [cos(a) * r, y, sin(a) * r]; if (n[2] > .75) continue; const d = nrm(add(n, [0, 0, -1.4])); head.leaf([n[0] * .0055, n[1] * .0053, n[2] * .0062], d, cross(d, n), rng.r(.0015, .003), q => .00020 * (1 - q * .7), { nu: 2, nv: 1, m: i % 4 ? MAT.chick : MAT.dry }); }
  for (const s of [-1, 1]) head.ball([s * .0047, .0010, .0022], [.0011, .0016, .0018], 12, 9, { m: MAT.chickSkin });
  const jaw = up => { const m = new Mesh(), L = .0098; m.sheet(16, 12, (u, v) => { const a = v * PI, w = .0031 * (1 - pow(u, 1.5)) + .00035; return [cos(a) * w, up * sin(a) * w * .52, .0035 + L * u]; }, { m: MAT.chickBill, flip: up < 0 }); m.sheet(16, 12, (u, v) => { const a = v * PI, w = (.0031 * (1 - pow(u, 1.5)) + .00035) * .90; return [cos(a) * w, up * sin(a) * w * .36 + up * .00005, .0035 + L * u * .97]; }, { m: MAT.gape, flip: up > 0, ao: u => .30 + .7 * u }); return m; };
  head.append(jaw(1), M4.t(0, .0004, 0)); return { nest, chick, chead: head, cjaw: jaw(-1) };
}
function beeMeshes(rng) {
  const m = new Mesh(), hair = (c, R, n, L, f) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, r = sqrt(1 - y * y), k = [cos(a) * r, y, sin(a) * r], p = [c[0] + k[0] * R[0], c[1] + k[1] * R[1], c[2] + k[2] * R[2]], d = nrm(add(k, [0, 0, -.6])); m.leaf(p, d, cross(d, k), L * (.7 + .6 * hash(i, 3)), q => .00007 * (1 - q * .6), { nu: 1, nv: 1, m: f(k) }); } };
  m.ball([0, 0, .001], [.0036, .0036, .0040], 18, 12, { m: MAT.beeK }); hair([0, 0, .001], [.0036, .0036, .0040], 1500, .0016, k => k[2] > .25 || k[2] < -.55 ? MAT.beeY : MAT.beeK);
  m.ball([0, -.0008, -.0078], [.0042, .0040, .0062], 20, 14, { m: MAT.beeK }); hair([0, -.0008, -.0078], [.0042, .0040, .0062], 2000, .0013, k => k[2] > .35 ? MAT.beeY : k[2] > -.2 ? MAT.beeR : k[2] > -.55 ? MAT.beeK : MAT.beeY);
  m.ball([0, -.0008, .0058], [.0022, .0024, .0017], 14, 10, { m: MAT.beeK }); hair([0, -.0004, .0056], [.0022, .0024, .0015], 300, .0010, () => MAT.beeY);
  for (const s of [-1, 1]) { m.tube([[s * .0008, .001, .0070], [s * .0018, .0022, .0092], [s * .0026, .0010, .0112]], .00016, 5, { m: MAT.beeK }); for (let i = 0; i < 3; i++) { const z = .003 - i * .0025; m.tube([[s * .002, -.0024, z], [s * .0055, -.0018, z + (1 - i) * .003], [s * .0068, -.0052, z + (1 - i) * .0045]], u => .00042 * (1 - u * .5), 5, { m: MAT.beeK }); } }
  const w = new Mesh(); w.leaf([0, 0, 0], [1, 0, .12], [0, 0, 1], .0115, u => .0022 * pow(sin(PI * min(1, .08 + .84 * u)), .6), { nu: 10, nv: 4, m: MAT.wing }); w.leaf([0, 0, -.001], [1, 0, -.35], [0, 0, 1], .008, u => .0016 * pow(sin(PI * min(1, .08 + .84 * u)), .6), { nu: 8, nv: 3, m: MAT.wing }); return { bee: m, beeWing: w };
}
function makeCreatures() {
  const r = rivalMeshes(), n = nestMeshes(Rng(77)), b = beeMeshes(Rng(5)), drop = new Mesh(); drop.ball([0, 0, 0], 1, 14, 9, { m: MAT.water });
  Object.assign(G, { bill: billMesh(), tongue: tongueMesh(), wing: wingMesh(), rBody: r.body, rHead: r.head, ...n, ...b, drop }); for (const k in G) if (G[k].p) G[k].upload();
}
// a wing in a body frame B. side -1/1, beat phase in turns, mode 0 = fast forward flight, 1 = hovering
function wingM(B, sh, side, ph, mode, sc = 1) {
  const w = 6.2832 * ph, f = cos(w), tw = sin(w), a = f * (mode > .5 ? 1.02 : .95) + (mode > .5 ? .10 : .12), up = mode > .5 ? [0, .12, 1] : [0, 1, -.18];
  const X = nrm(add([side * cos(a), 0, 0], up, sin(a))), al = side * (mode > .5 ? tw * .85 : .42 - .45 * tw), C = mode > .5 ? [0, 1, 0] : [0, 0, 1]; let Z = nrm(sub(C, mul(X, dot(C, X)))); const Y0 = cross(Z, X); Z = add(mul(Z, cos(al)), Y0, sin(al)); const Y = cross(Z, X);
  const M = M4.basis(mul(X, sc), mul(Y, sc), mul(Z, sc), [sh[0] * side, sh[1], sh[2]]); return M4.mul(B, M);
}
