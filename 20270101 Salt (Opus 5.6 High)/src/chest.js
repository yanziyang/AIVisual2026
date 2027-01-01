// A sailor's sea chest, about 1 m wide, built from code. Metres; y up; the front looks along +z.
// body = canted box of planks, lid = its own group that turns on the hinge line at the back.
import * as THREE from 'three';

export const SIZE = { w: 0.94, d: 0.5, h: 0.37, flare: 0.07, rise: 0.085, t: 0.024 };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), jit = (a) => (rnd() - 0.5) * 2 * a;

const mat = (name, color, roughness, metalness = 0) => Object.assign(new THREE.MeshStandardMaterial({ color, roughness, metalness }), { name });
export const materials = { wood: mat('wood', '#8a5f38', 0.75), iron: mat('iron', '#4a4b4d', 0.6, 0.6), brass: mat('brass', '#a98443', 0.5, 0.6), rope: mat('rope', '#b39b6d', 0.95) };

/** A board w x h x d with rounded edges, centred. */
function board(w, h, d, b = 0.004) {
  const x = w / 2 - b, y = h / 2 - b, s = new THREE.Shape([new THREE.Vector2(-x, -y), new THREE.Vector2(x, -y), new THREE.Vector2(x, y), new THREE.Vector2(-x, y)]);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, steps: 1 }).translate(0, 0, -d / 2 + b);
}
const plate = (points, d, b = 0.0015, holes = []) => { const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes; return new THREE.ExtrudeGeometry(s, { depth: d - b, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 20 }); };
const dome = (r) => new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).rotateX(Math.PI / 2); // a nail head that looks along +z

export function makeChest() {
  seed = 7;
  const { w, d, h, flare, rise, t } = SIZE, M = materials, chest = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(); chest.name = 'sea chest'; body.name = 'body'; lid.name = 'lid';
  // the body is made straight, then every corner is pushed outwards towards the floor
  const cant = (g) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = flare * (1 - P.getY(i) / h); P.setX(i, P.getX(i) * (1 + k)); P.setZ(i, P.getZ(i) * (1 + k * 1.5)); } g.computeVertexNormals(); return g; };
  const put = (to, name, material, g) => { const m = new THREE.Mesh(g, material); m.name = name; to.add(m); return m; }, add = (name, material, g) => put(body, name, material, cant(g));
  const facing = (g, side) => side === 'front' ? g : side === 'back' ? g.rotateY(Math.PI) : g.rotateY(side === 'right' ? Math.PI / 2 : -Math.PI / 2);

  // ---- planks: three per wall, never quite the same height
  const wall = (side, long, off) => { let y = 0; [0.35, 0.31, 0.34].forEach((share, i) => { const ph = share * h; add(`${side} plank ${i + 1}`, M.wood, facing(board(long, ph - 0.003, t, 0.0035).translate(jit(0.0012), y + ph / 2, off + jit(0.0008)), side)); y += ph; }); };
  wall('front', w, d / 2 - t / 2); wall('back', w, d / 2 - t / 2); wall('right', d - 2 * t, w / 2 - t / 2); wall('left', d - 2 * t, w / 2 - t / 2);
  add('floor', M.wood, board(w - 2 * t, t, d - 2 * t).translate(0, t / 2 + 0.004, 0));
  for (const [s, long, off] of [['front', w + 0.036, d / 2], ['back', w + 0.036, d / 2], ['right', d, w / 2], ['left', d, w / 2]]) add(`skirting ${s}`, M.wood, facing(board(long, 0.062, 0.018, 0.005).translate(0, 0.031, off + 0.009), s));

  // ---- iron: two straps, corner brackets, nails
  const nails = { body: [], lid: [] }, nail = (to, r, x, y, z, side = 'front') => nails[to].push(facing(dome(r).translate(x, y, z), side));
  const strapX = [-0.29, 0.29], sw = 0.042, st = 0.004;
  for (const x of strapX) for (const s of ['front', 'back']) {
    add(`strap ${s}`, M.iron, facing(board(sw, h - 0.075, st, 0.0012).translate(x, 0.066 + (h - 0.075) / 2, d / 2 + st / 2), s));
    for (const y of [0.09, 0.2, 0.31]) nail('body', 0.0075, x + jit(0.002), y, d / 2 + st, s);
  }
  const corner = [[0, 0], [0.1, 0], [0.088, 0.02], [0.034, 0.034], [0.02, 0.088], [0, 0.1]];
  for (const s of ['front', 'back', 'right', 'left']) { const half = (s === 'front' || s === 'back' ? w : d) / 2, off = (s === 'front' || s === 'back' ? d : w) / 2;
    for (const k of [-1, 1]) {
      const pts = corner.map(([x, y]) => [k * (half - x), h - 0.004 - y]); add(`corner ${s}`, M.iron, facing(plate(k > 0 ? pts : pts.reverse(), st).translate(0, 0, off), s));
      for (const [x, y] of [[0.016, 0.016], [0.075, 0.011], [0.011, 0.075]]) nail('body', 0.0055, k * (half - x), h - 0.004 - y, off + st, s);
    } }

  // ---- lock plate, hasp staple and the eight-pointed star, all brass
  const px = 0.058, py = 0.086, cy = 0.218, arc = (cx, cy0, r, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const q = a + ((b - a) * i) / n; return [cx + r * Math.cos(q), cy0 + r * Math.sin(q)]; });
  const outline = [...arc(-px, py, 0.02, 0, -Math.PI / 2, 5), ...arc(-px, -py + 0.018, 0.018, Math.PI / 2, 0, 5), ...arc(0, -py, px - 0.022, Math.PI, 2 * Math.PI, 14), ...arc(px, -py + 0.018, 0.018, Math.PI, Math.PI / 2, 5), ...arc(px, py, 0.02, -Math.PI / 2, -Math.PI, 5)].map(([x, y]) => [x, y + cy]);
  const key = new THREE.Path(); key.absarc(0, cy + 0.006, 0.0075, -Math.PI * 0.32, Math.PI * 1.32, false); key.lineTo(-0.0065, cy - 0.022); key.lineTo(0.0065, cy - 0.022);
  add('lock plate', M.brass, plate(outline, 0.005, 0.0015, [key]).translate(0, 0, d / 2));
  add('lock well', M.iron, board(0.022, 0.05, 0.002, 0.0005).translate(0, cy - 0.006, d / 2 + 0.0006));
  const star = Array.from({ length: 16 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 8, r = i % 2 ? 0.0095 : i % 4 ? 0.019 : 0.031; return [r * Math.cos(a), cy - 0.066 + r * Math.sin(a)]; });
  add('lock star', M.brass, plate(star, 0.004, 0.0016).translate(0, 0, d / 2 + 0.005));
  const pins = [[-0.047, 0.055], [0.047, 0.055], [-0.047, -0.05], [0.047, -0.05]].map(([x, y]) => cant(dome(0.005).translate(x, cy + y, d / 2 + 0.005))); pins.forEach((g, i) => put(body, `lock pin ${i + 1}`, M.brass, g));

  // ---- rope handles: a cleat with a hanging loop of three twisted strands at each end
  for (const s of ['right', 'left']) {
    const off = w / 2, y0 = 0.255; add(`cleat ${s}`, M.wood, facing(board(0.2, 0.05, 0.034, 0.008).translate(0, y0, off + 0.017), s));
    const path = new THREE.CatmullRomCurve3([[-0.066, y0 + 0.03, off + 0.02], [-0.069, y0 + 0.004, off + 0.046], [-0.064, y0 - 0.05, off + 0.05], [-0.036, y0 - 0.093, off + 0.046], [0, y0 - 0.106, off + 0.044], [0.036, y0 - 0.093, off + 0.046], [0.064, y0 - 0.05, off + 0.05], [0.069, y0 + 0.004, off + 0.046], [0.066, y0 + 0.03, off + 0.02]].map((p) => new THREE.Vector3(...p)));
    const n = 84, fr = path.computeFrenetFrames(n), X = new THREE.Vector3(0, 0, 1);
    for (let k = 0; k < 3; k++) {
      const pts = Array.from({ length: n + 1 }, (_, i) => { const p = path.getPointAt(i / n), T = fr.tangents[i], A = X.clone().addScaledVector(T, -X.dot(T)).normalize(), B = T.clone().cross(A), a = (i / n) * 2 * Math.PI * 11 + (k * 2 * Math.PI) / 3; return p.addScaledVector(A, 0.0062 * Math.cos(a)).addScaledVector(B, 0.0062 * Math.sin(a)); });
      add(`rope ${s}`, M.rope, facing(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.0068, 7), s));
    }
  }

  // ---- the lid: rim boards, a gently arched top of five staves, straps that run over it. Made in place, then hung on the hinge line
  const y0 = h + 0.003, rim = 0.046, W = w + 0.05, D = d + 0.05, hd = D / 2, R = (hd * hd + rise * rise) / (2 * rise), cyl = y0 + rim + rise - R, A = Math.asin(hd / R), L = (name, m, g) => put(lid, name, m, g);
  for (const s of ['front', 'back']) L(`lid rim ${s}`, M.wood, facing(board(W, rim, t, 0.005).translate(0, y0 + rim / 2, hd - t / 2), s));
  for (const s of ['right', 'left']) {
    const seg = [[-hd + t, y0], [hd - t, y0], ...Array.from({ length: 21 }, (_, i) => { const a = Math.asin((hd - t) / R) * (1 - i / 10); return [(R - t) * Math.sin(a), cyl + (R - t) * Math.cos(a)]; })];
    L(`lid end ${s}`, M.wood, facing(plate(seg, t, 0.002).translate(0, 0, W / 2 - t), s));
  }
  const sector = (a, b, r0, r1, x0, x1, bev) => { // an arched strip; in the shape plane x = -z, so that the extrusion runs along +x
    const n = 14, e = bev / r1, out = []; for (let i = 0; i <= n; i++) { const q = a + e + ((b - a - 2 * e) * i) / n; out.push([-(r1 - bev) * Math.sin(q), cyl + (r1 - bev) * Math.cos(q)]); } for (let i = n; i >= 0; i--) { const q = a + e + ((b - a - 2 * e) * i) / n; out.push([-(r0 + bev) * Math.sin(q), cyl + (r0 + bev) * Math.cos(q)]); }
    const s = new THREE.Shape(out.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 }).translate(0, 0, x0 + bev).rotateY(Math.PI / 2);
  };
  const cuts = [-1, -0.62, -0.2, 0.19, 0.6, 1].map((q) => q * A * 1.035), gap = 0.0016 / R;
  for (let i = 0; i < 5; i++) L(`lid stave ${i + 1}`, M.wood, sector(cuts[i] + gap, cuts[i + 1] - gap, R - t, R + jit(0.0008), -W / 2 - 0.006 + jit(0.001), W / 2 + 0.006 + jit(0.001), 0.0035));
  for (const x of strapX) {
    L('lid strap', M.iron, sector(-A * 1.045, A * 1.045, R + 0.0005, R + 0.0005 + st, x - sw / 2, x + sw / 2, 0.0012));
    for (const q of [-0.8, -0.42, 0, 0.42, 0.8]) nails.lid.push(dome(0.0075).rotateX(-Math.PI / 2).translate(x, R + st, 0).rotateX(q * A).translate(0, cyl, 0));
    for (const s of ['front', 'back']) { L(`lid strap end ${s}`, M.iron, facing(board(sw, rim + 0.012, st, 0.0012).translate(x, y0 + rim / 2 + 0.004, hd + st / 2), s)); nail('lid', 0.0065, x, y0 + rim / 2, hd + st, s); }
    L('hinge', M.iron, new THREE.CylinderGeometry(0.0085, 0.0085, sw + 0.02, 14).rotateZ(Math.PI / 2).translate(x, y0 - 0.002, -hd - 0.004));
  }
  const hasp = [[-0.021, 0.05], [-0.021, -0.016], ...arc(0, -0.016, 0.021, Math.PI, 2 * Math.PI, 12), [0.021, 0.05]].map(([x, y]) => [x, y + y0]);
  L('lock hasp', M.brass, plate(hasp, 0.005).translate(0, 0, hd)); L('lock hasp knob', M.brass, new THREE.SphereGeometry(0.0085, 14, 10).translate(0, y0 - 0.014, hd + 0.009)); L('lock hasp pin', M.brass, dome(0.005).translate(0, y0 + 0.033, hd + 0.005));

  nails.body.forEach((g) => add('nail', M.iron, g)); nails.lid.forEach((g) => L('nail', M.iron, g));
  const hinge = new THREE.Vector3(0, y0, -hd); lid.children.forEach((m) => m.geometry.translate(-hinge.x, -hinge.y, -hinge.z)); lid.position.copy(hinge); // open it with lid.rotation.x = -angle
  chest.add(body, lid); return chest;
}
