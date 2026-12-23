// The parts kit. Each add() is one physical piece: a small mesh plus how and when it flies in.
// All pieces are joined into a few big meshes; the graphics chip moves them using a small table (one row per piece).
const STAGES = [
  { id: 'gear', name: 'Landing gear', color: '#8c9aa3' },
  { id: 'frame', name: 'Airframe', color: '#95a03a' },
  { id: 'cockpit', name: 'Cockpit and avionics', color: '#3c7c9c' },
  { id: 'bays', name: 'Weapons bays', color: '#b9bcb8' },
  { id: 'engines', name: 'Engines and ducts', color: '#a07a50' },
  { id: 'fuel', name: 'Fuel and hydraulics', color: '#d07a26' },
  { id: 'skin', name: 'Skin panels', color: '#566a7a' },
  { id: 'glass', name: 'Cockpit windows', color: '#2a3238' },
];
const LAYER = { gear: 0, lower: 1, frame: 2, systems: 3, upper: 4 };
const PAINT = {                                                         // colour (linear), roughness, metalness
  lime: [[.27, .31, .045], .5, .12], green: [[.075, .125, .055], .5, .12], bronze: [[.215, .165, .118], .5, .3], steel: [[.55, .56, .56], .32, .75],
  white: [[.62, .63, .61], .45, .05], pale: [[.40, .43, .44], .45, .3], black: [[.012, .012, .013], .75, 0], dark: [[.062, .066, .072], .5, .1],
  slate: [[.15, .18, .20], .5, .1], duct: [[.27, .165, .08], .45, .35], titan: [[.30, .27, .24], .34, .8], chrome: [[.75, .76, .77], .12, 1],
  orange: [[.52, .20, .035], .5, .05], copper: [[.55, .24, .10], .3, .9], red: [[.45, .03, .02], .45, .05], yellow: [[.62, .42, .05], .5, .05], rubber: [[.016, .016, .017], .82, 0], hub: [[.42, .43, .44], .35, .7],
  olive: [[.24, .26, .10], .7, .05], cloth: [[.085, .095, .07], .9, 0], burnt: [[.15, .12, .11], .38, .75],
};

class Kit {
  constructor() { this.pieces = []; this.rand = rng(77); this.counts = {}; for (const s of STAGES) this.counts[s.id] = 0; }
  // o: {at: start order 0..1, from:[x,y,z], spin, dur, layer, paint, glow, wheel:[radius,y,z]}
  add(stage, geo, o) { this.pieces.push({ stage, geo, o }); this.counts[stage]++; return this; }
}

// ---------- Mesh makers. All return {p: positions, n: normals, i: indices} as plain arrays. ----------
const mesh = () => ({ p: [], n: [], i: [] });
function fromThree(g, m) {
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, i = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, k) => k);
  const r = { p: Array.from(g.attributes.position.array), n: Array.from(g.attributes.normal.array), i }; g.dispose(); return r;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
const box = (w, h, d, m) => fromThree(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0, r1, h, seg, m, open) => fromThree(new THREE.CylinderGeometry(r0, r1, h, seg, 1, !!open), m);
const lathe = (pts, seg, m) => fromThree(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), m);
const torus = (r, t, a, b, m, arc) => fromThree(new THREE.TorusGeometry(r, t, a, b, arc), m);
function join(...ms) { const r = mesh(); for (const m of ms) { const b = r.p.length / 3; for (const v of m.p) r.p.push(v); for (const v of m.n) r.n.push(v); for (const v of m.i) r.i.push(v + b); } return r; }
function xform(m, mat) {
  const a = new V3(), nm = new THREE.Matrix3().getNormalMatrix(mat), r = { p: m.p.slice(), n: m.n.slice(), i: mat.determinant() < 0 ? m.i.slice().reverse() : m.i.slice() };
  for (let k = 0; k < r.p.length; k += 3) { a.fromArray(m.p, k).applyMatrix4(mat).toArray(r.p, k); a.fromArray(m.n, k).applyMatrix3(nm).normalize().toArray(r.n, k); }
  return r;
}
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
const mirror = m => xform(m, MIRROR);
// Straight bar between two points: w across, h along 'up'.
function bar(a, b, w, h, up = [0, 1, 0]) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
  const s = new V3().crossVectors(new V3(...up), d).normalize(), t = new V3().crossVectors(d, s);
  return box(w, h, L, new THREE.Matrix4().makeBasis(s, t, d).setPosition(A.add(B).multiplyScalar(.5)));
}
function rod(a, b, r, seg = 8, r1 = r) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length();
  return cyl(r1, r, L, seg, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1)));
}
function pipe(pts, r, seg = 6, n) { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'catmullrom', .3); return fromThree(new THREE.TubeGeometry(c, n || pts.length * 4, r, seg)); }

// A flat plate with round holes, given its outline in (s, y), stood up along a line in plan.
// at(s) -> [x, u]; the plate is 'th' thick. This one routine makes every rib, spar, keel and bulkhead.
function plate(outline, holes, ax, au, bx, bu, th) {
  const L = Math.hypot(bx - ax, bu - au), dx = (bx - ax) / L, dz = -(bu - au) / L, nx = -dz, nz = dx, r = mesh();
  if (THREE.ShapeUtils.isClockWise(outline)) outline.reverse();
  for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
  const tris = THREE.ShapeUtils.triangulateShape(outline, holes), all = [...outline, ...holes.flat()], n = all.length;
  const put = (p, side, N) => { r.p.push(ax + dx * p.x + nx * side, p.y, Z(au) + dz * p.x + nz * side); r.n.push(...N); };
  for (const p of all) put(p, th / 2, [nx, 0, nz]);
  for (const p of all) put(p, -th / 2, [-nx, 0, -nz]);
  // (dx,0,dz) x (0,1,0) = (-dz,0,dx) = +n, so counter-clockwise outlines face +n
  for (const [a, b, c] of tris) r.i.push(a, b, c); r.shadow = r.i.slice();
  for (const [a, b, c] of tris) r.i.push(n + a, n + c, n + b);
  const wall = (ring, smooth) => {
    const m = ring.length, base = r.p.length / 3;
    const en = ring.map((p, k) => { const q = ring[(k + 1) % m], ex = q.x - p.x, ey = q.y - p.y, l = Math.hypot(ex, ey) || 1; return [ey / l, -ex / l]; });
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % m, a = smooth ? en[(k + m - 1) % m] : en[k], b = smooth ? en[q] : en[k];
      const n0 = smooth ? [a[0] + en[k][0], a[1] + en[k][1]] : en[k], n1 = smooth ? [b[0] + en[k][0], b[1] + en[k][1]] : en[k];
      const N = v => { const l = Math.hypot(...v) || 1; return [dx * v[0] / l, v[1] / l, dz * v[0] / l]; }, o = base + k * 4;
      put(ring[k], th / 2, N(n0)); put(ring[q], th / 2, N(n1)); put(ring[k], -th / 2, N(n0)); put(ring[q], -th / 2, N(n1));
      r.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  };
  wall(outline, false); for (const h of holes) wall(h, true);
  return r;
}
const v2 = (x, y) => new THREE.Vector2(x, y);
const ringHole = (cx, cy, rx, ry, n = 14, pow = 1) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a); return v2(cx + rx * Math.sign(c) * Math.pow(Math.abs(c), pow), cy + ry * Math.sign(s) * Math.pow(Math.abs(s), pow)); });
// A web that fills the wing depth between two plan points. Returns the plate plus its edges for the caps.
function web(ax, au, bx, bu, { th = .035, inset = .07, holes = 1, big = 0, lo = 0, hi = 1, top = topIn, gap = .55, n = 0, seg = 14 } = {}) {
  const L = Math.hypot(bx - ax, bu - au), N = n || Math.max(2, Math.ceil(L / .4) + 1), T = [], B = [];
  const at = s => [ax + (bx - ax) * s / L, au + (bu - au) * s / L];
  for (let k = 0; k < N; k++) { const s = L * k / (N - 1), [x, u] = at(s), t = top(x, u) - inset, b = bot(x, u) + inset; T.push(v2(s, Math.max(lerp(b, t, hi), b + .02))); B.push(v2(s, Math.min(lerp(b, t, lo), t - .02))); }
  const hs = [], yAt = (arr, s) => { const f = clamp(s / L) * (N - 1), i = Math.min(N - 2, Math.floor(f)); return lerp(arr[i].y, arr[i + 1].y, f - i); };
  if (big) { const t = Math.min(yAt(T, L * .2), yAt(T, L * .5), yAt(T, L * .8)), b = Math.max(yAt(B, L * .2), yAt(B, L * .5), yAt(B, L * .8)); if (t - b > .3) hs.push(ringHole(L / 2, (t + b) / 2, L * .5 - .14, (t - b) * .5 - .13, 26, .72)); }
  else if (holes) {
    let s = .1;
    while (s < L - .12) {
      const h = yAt(T, s + .15) - yAt(B, s + .15), r0 = clamp(h * .33, .035, .30), c = s + r0;
      if (c + r0 > L - .06) break;
      const t = Math.min(yAt(T, c - r0), yAt(T, c), yAt(T, c + r0)), b = Math.max(yAt(B, c - r0), yAt(B, c), yAt(B, c + r0)), hh = t - b, r = Math.min(r0, hh / 2 - .035);
      if (r > .03) { if (hh > 1.25) { const q = Math.min(r0, hh / 4 - .06); hs.push(ringHole(c, b + hh * .27, q, q, seg), ringHole(c, b + hh * .73, q, q, seg)); } else hs.push(ringHole(c, (t + b) / 2, r, r, seg)); }
      s = c + r0 + r0 * gap;
    }
  }
  return { plate: plate([...B, ...T.slice().reverse()], hs, ax, au, bx, bu, th), T, B, L, at };
}
// Flat strip lying along the top (or bottom) edge of a web, like an I-beam flange.
function flange(w, edge, width, th = .022) {
  const r = mesh(), [x0, u0] = w.at(0), [x1, u1] = w.at(w.L), l = Math.hypot(x1 - x0, u1 - u0), nx = (u1 - u0) / l, nz = (x1 - x0) / l, E = w[edge], n = E.length;
  for (const [sd, ny] of [[1, 1], [-1, -1]]) {
    const b = r.p.length / 3;
    for (const p of E) { const [x, u] = w.at(p.x); for (const q of [-1, 1]) { r.p.push(x + nx * q * width / 2, p.y + sd * th / 2, Z(u) + nz * q * width / 2); r.n.push(0, ny, 0); } }
    for (let k = 0; k < n - 1; k++) { const a = b + k * 2; r.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    r.shadow ||= r.i.slice();
  }
  for (const q of [-1, 1]) {
    const b = r.p.length / 3;
    for (const p of E) { const [x, u] = w.at(p.x); for (const s of [1, -1]) { r.p.push(x + nx * q * width / 2, p.y + s * th / 2, Z(u) + nz * q * width / 2); r.n.push(nx * q, 0, nz * q); } }
    for (let k = 0; k < n - 1; k++) { const a = b + k * 2; r.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return r;
}
// Tube that changes cross-section along its length. rings: arrays of points with equal length.
function loft(rings, closed = true) {
  const r = mesh(), m = rings[0].length, n = rings.length, g = (i, j) => rings[i][closed ? (j + m) % m : clamp(j, 0, m - 1)], a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < n; i++) for (let j = 0; j <= (closed ? m : m - 1); j++) {
    const p = g(i, j); a.fromArray(g(Math.min(i + 1, n - 1), j)).sub(b.fromArray(g(Math.max(i - 1, 0), j))); b.fromArray(g(i, j + 1)).sub(c.fromArray(g(i, j - 1)));
    c.crossVectors(b, a).normalize(); r.p.push(...p); r.n.push(c.x, c.y, c.z);
  }
  const w = closed ? m + 1 : m;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const k = i * w + j; r.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  return r;
}
