// Helper for three.js (r151 or newer, WebGLRenderer). One file, no imports: pass your own THREE.
//
//   import { capture, download, apply } from './three-capture.js';
//   window.measureShots = () => capture(THREE, model, { unit: 1000 });   // then: node shoot.mjs http://localhost:5173 --out shots
//   download(await capture(THREE, model));                               // or: one zip from the running page
//   apply(THREE, model, { color: 'color.webp', rough: 'rough.webp', height: 'height.webp' });
//   const skin = await apply(THREE, model, maps, { looks: { old: mapsOld } }); skin.mix('old', 0.4);   // 0 = first look, 1 = old
//
// Your object is not changed by capture(). apply() swaps its geometry for one with an extra uv set (uv1) and clones its materials.

/** Default cameras: yaw (degrees, + = the camera walks to its right), pitch (+ = from above). Most useful first. */
export const VIEWS = [['right', 32, 14], ['left', -38, 14], ['back', 148, 14], ['back_left', -142, 14], ['top', 8, 62], ['low', -20, -24]];

// ---------------------------------------------------------------- one flat atlas for the whole object, true to scale

function meshes(object) {
  const list = [];
  object.traverse((m) => {
    if (!m.isMesh || !m.visible || !m.geometry?.attributes.position) return;
    if (m.isInstancedMesh || m.isSkinnedMesh) console.warn(`three-capture: "${m.name}" is ${m.type}; turn it into plain meshes first. Skipped.`);
    else list.push(m);
  });
  return list;
}

/** Share of the used uv area that is used twice. */
function overlap(list) {
  const N = 256, hit = new Uint16Array(N * N);
  for (const m of list) {
    const g = m.geometry, uv = g.attributes.uv, ix = g.index;
    if (!uv) return 1;
    for (let i = 0, n = ix ? ix.count : uv.count; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const j = ix ? ix.getX(i + k) : i + k; return [uv.getX(j) * N, uv.getY(j) * N]; });
      if ([a, b, c].some((p) => p[0] < -1 || p[1] < -1 || p[0] > N + 1 || p[1] > N + 1)) return 1;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y < Math.min(N, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x < Math.min(N, Math.max(a[0], b[0], c[0])); x++) {
        const w = (p, q) => ((q[0] - p[0]) * (y + 0.5 - p[1]) - (x + 0.5 - p[0]) * (q[1] - p[1])) / area;
        if (w(a, b) > 1e-3 && w(b, c) > 1e-3 && w(c, a) > 1e-3) hit[y * N + x]++;
      }
    }
  }
  let used = 0, twice = 0; for (const h of hit) { used += h > 0; twice += h > 1; }
  return used ? twice / used : 1;
}

/** Does a ray hit this mesh? Its triangles lie in boxes within boxes, so a ray looks at a few of them and not at all. */
function boxes(THREE, m) {
  const P = m.geometry.attributes.position, n = P.count / 3, low = new Float32Array(3 * n), high = new Float32Array(3 * n), order = Uint32Array.from({ length: n }, (_, i) => i), back = m.matrixWorld.clone().invert(), V = [0, 1, 2, 3].map(() => new THREE.Vector3()), R = new THREE.Ray();
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const q = [0, 1, 2].map((i) => P.getComponent(3 * t + i, k)); low[3 * t + k] = Math.min(...q); high[3 * t + k] = Math.max(...q); }
  const node = (from, to) => {
    const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0]; for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], low[3 * order[i] + k]); hi[k] = Math.max(hi[k], high[3 * order[i] + k]); }
    const wide = hi.map((v, k) => v - lo[k]), k = wide.indexOf(Math.max(...wide)), pad = 1e-6 * (Math.hypot(...wide) + Math.hypot(...lo)), o = { from, to, lo: lo.map((v) => v - pad), hi: hi.map((v) => v + pad) }, mid = (from + to) >> 1;
    if (to - from > 6) { order.subarray(from, to).sort((a, b) => low[3 * a + k] + high[3 * a + k] - low[3 * b + k] - high[3 * b + k]); o.parts = [node(from, mid), node(mid, to)]; }
    return o;
  }, root = node(0, n);
  return (ray) => {
    R.copy(ray).applyMatrix4(back); const o = R.origin.toArray(), d = R.direction.toArray(), stack = [root];
    while (stack.length) {
      const q = stack.pop(); let a = 0, b = 1 / 0;
      for (let k = 0; k < 3 && a <= b; k++) if (Math.abs(d[k]) < 1e-12) { if (o[k] < q.lo[k] || o[k] > q.hi[k]) b = -1; } else { const x = (q.lo[k] - o[k]) / d[k], y = (q.hi[k] - o[k]) / d[k]; a = Math.max(a, Math.min(x, y)); b = Math.min(b, Math.max(x, y)); }
      if (a > b) continue;
      if (q.parts) stack.push(...q.parts); else for (let i = q.from; i < q.to; i++) { for (let k = 0; k < 3; k++) V[k].fromBufferAttribute(P, 3 * order[i] + k); if (R.intersectTriangle(V[0], V[1], V[2], false, V[3])) return true; }
    }
    return false;
  };
}

/** Faces that look into the inside of the object (behind a door, between two boards) get little room in the atlas. */
function hide(THREE, object, list, charts) {
  for (const c of charts) c.scale = 1;
  if (list.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0) > 30000) return;
  const box = new THREE.Box3().setFromObject(object), size = box.getSize(new THREE.Vector3()).length(), trees = list.map((m) => boxes(THREE, m));
  const dirs = Array.from({ length: 32 }, (_, i) => { const z = 1 - (i + 0.5) / 32, r = Math.sqrt(1 - z * z); return new THREE.Vector3(r * Math.cos(i * 2.39996), r * Math.sin(i * 2.39996), z); }), Z = new THREE.Vector3(0, 0, 1), ray = new THREE.Ray();
  for (const c of charts) {
    const P = c.m.geometry.attributes.position, v = [0, 1, 2].map(() => new THREE.Vector3()), step = Math.max(1, Math.floor(c.tris.length / 6)), enough = 0.06 * Math.ceil(c.tris.length / step) * 4 * dirs.length; let free = 0, all = 0;
    for (let t = 0; t < c.tris.length && free < enough; t += step) { // enough: the rest cannot change the answer any more
      v.forEach((p, k) => p.fromBufferAttribute(P, 3 * c.tris[t] + k).applyMatrix4(c.m.matrixWorld)); const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); if (n.lengthSq() < 1e-20) continue; n.normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(Z, n);
      for (const [a, b] of [[0.2, 0.6], [0.6, 0.2], [0.2, 0.2], [0.34, 0.33]]) {
        const p = v[0].clone().multiplyScalar(1 - a - b).addScaledVector(v[1], a).addScaledVector(v[2], b).addScaledVector(n, size * 1e-4);
        for (const d of dirs) { ray.origin.copy(p); ray.direction.copy(d).applyQuaternion(turn); all++; free += !trees.some((hit) => hit(ray)); }
      }
    }
    if (all && free / all < 0.06) c.scale = 0.15;
  }
  for (const c of charts) { c.w *= c.scale; c.h *= c.scale; }
}

/** Small parts that deserve a camera of their own. closeups: 'auto', or a list of words from mesh or material names; a word may be a
 *  group, ['corner', 'lock'] = a corner together with the lock next to it. Equal parts (two buckles, eight corners) share one camera.
 *  -> [{ sets: [[mesh, ...], ...] }], the first set is only the first one found */
export function smallParts(THREE, object, closeups) {
  if (!closeups || !closeups.length) return [];
  object.updateWorldMatrix(true, true);
  const list = meshes(object), box = new Map(list.map((m) => [m, new THREE.Box3().setFromObject(m)])), all = new THREE.Box3(); for (const b of box.values()) all.union(b);
  const size = all.getSize(new THREE.Vector3()).length(), span = (m) => box.get(m).getSize(new THREE.Vector3()).length(), auto = closeups === 'auto';
  const named = (m, w) => [m.name, ...[m.material].flat().map((a) => a.name)].some((n) => n && n.toLowerCase().includes(w.toLowerCase()));
  const touch = (ms) => { // meshes that touch belong together
    const left = [...ms], out = []; while (left.length) { const set = [left.shift()]; for (let i = 0; i < set.length; i++) { const b = box.get(set[i]).clone().expandByScalar(size * 0.002); for (let j = left.length - 1; j >= 0; j--) if (b.intersectsBox(box.get(left[j]))) set.push(...left.splice(j, 1)); } out.push(set.sort((a, b) => list.indexOf(a) - list.indexOf(b))); } return out; };
  const mid = (set) => { const b = new THREE.Box3(); for (const m of set) b.union(box.get(m)); return b.getCenter(new THREE.Vector3()); };
  const shape = new Map(), edges = (m) => { // edge lengths of all triangles: equal for equal parts, however they are turned
    if (shape.has(m)) return shape.get(m); const g = m.geometry, P = g.attributes.position, ix = g.index, n = ix ? ix.count : P.count, p = [0, 1, 2].map(() => new THREE.Vector3()), o = [];
    for (let i = 0; i < n; i += 3) { p.forEach((v, k) => v.fromBufferAttribute(P, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld)); o.push(p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0])); } shape.set(m, o); return o; };
  const equal = (a, b) => a.length === b.length && a.every((m, i) => { const p = edges(m), q = edges(b[i]); return m.material === b[i].material && p.length === q.length && p.every((v, k) => Math.abs(v - q[k]) < size * 2e-4); });
  const around = (a, b) => { // whatever stands next to twin b just as it stands next to a: the strap behind each buckle
    const d = mid(b).sub(mid(a)), at = new Map(list.map((m) => [m, box.get(m).getCenter(new THREE.Vector3())])); if (a.length !== b.length || d.length() < size * 1e-3) return [];
    return list.filter((m) => !a.includes(m) && !b.includes(m)).flatMap((m) => { const q = list.find((o) => o !== m && !a.includes(o) && at.get(o).distanceTo(at.get(m).clone().add(d)) < size * 1e-3 && equal([m], [o])); return q ? [[m, q]] : []; });
  };
  const kinds = (sets) => { const out = []; for (const s of sets) { const k = out.find((o) => equal(o.sets[0], s)); if (k) k.sets.push(s); else out.push({ sets: [s] }); } return out; };
  if (auto) { // small, made of its own material, and with some shape to it
    const bulk = new Map(); for (const m of list) for (const a of [m.material].flat()) bulk.set(a, Math.max(bulk.get(a) ?? 0, span(m)));
    const sets = touch(list.filter((m) => [m.material].flat().every((a) => bulk.get(a) < 0.25 * size)));
    return kinds(sets.filter((s) => s.length < 40)).sort((a, b) => b.sets.length * b.sets[0].length - a.sets.length * a.sets[0].length).slice(0, 3).map((k) => ({ ...k, around }));
  }
  return closeups.flatMap((w) => {
    if (!Array.isArray(w)) { const k = kinds(touch(list.filter((m) => named(m, w)))); if (!k.length) console.warn(`closeups: no part called "${w}"`); return k.slice(0, 4).map((q) => ({ ...q, around })); }
    const [first, ...rest] = w.map((x) => touch(list.filter((m) => named(m, x)))); if (!first.length || rest.some((r) => !r.length)) { console.warn(`closeups: no part called one of "${w.join(', ')}"`); return []; }
    const far = (a, b) => mid(a).distanceTo(mid(b)), pairs = first.map((s) => { const near = rest.map((r) => r.reduce((a, b) => (far(s, b) < far(s, a) ? b : a))); return { set: [...s, ...near.flat()], d: near.reduce((q, n) => q + far(s, n), 0) }; }).sort((a, b) => a.d - b.d);
    return kinds(pairs.filter((q) => q.d < 1.05 * pairs[0].d + size * 1e-3).map((q) => q.set)).slice(0, 1).map((k) => ({ sets: k.sets, also: first, around })); // far away ones have no partner; they only share the first part
  });
}

/** Give every mesh a second uv set (uv1) in one shared atlas. Same object and options in, same atlas out. */
export function prepare(THREE, object, { unit = 1000, uv = 'auto', gutter = 0.004, closeups = null } = {}) {
  object.updateWorldMatrix(true, true);
  const list = meshes(object), own = uv === 'keep' || (uv === 'auto' && overlap(list) < 0.02), charts = [], S = new THREE.Vector3(), root = new THREE.Vector3();
  if (!list.length) throw new Error('three-capture: no plain meshes in this object');
  object.getWorldScale(root);
  let area3 = 0, area2 = 0;
  for (const m of list) {
    const g = (m.geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()), P = g.attributes.position, n = P.count, out = new Float32Array(2 * n);
    if (!g.attributes.normal) g.computeVertexNormals();
    m.getWorldScale(S); S.multiplyScalar(unit);
    const at = (i) => [P.getX(i) * S.x, P.getY(i) * S.y, P.getZ(i) * S.z], sub = (p, q) => p.map((v, k) => v - q[k]);
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    if (own) {
      for (let i = 0; i < n; i++) { out[2 * i] = g.attributes.uv.getX(i); out[2 * i + 1] = g.attributes.uv.getY(i); }
      for (let i = 0; i < n; i += 3) {
        area3 += Math.hypot(...cross(sub(at(i + 1), at(i)), sub(at(i + 2), at(i)))) / 2;
        area2 += Math.abs((out[2 * i + 2] - out[2 * i]) * (out[2 * i + 5] - out[2 * i + 1]) - (out[2 * i + 4] - out[2 * i]) * (out[2 * i + 3] - out[2 * i + 1])) / 2;
      }
      g.setAttribute('uv1', new THREE.BufferAttribute(out, 2)); continue;
    }
    // box unwrap: triangles facing the same way and touching each other make one flat piece
    const parent = [...Array(n / 3).keys()], face = [], seen = new Map(), find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const group = new Int32Array(n / 3); (g.groups.length && Array.isArray(m.material) ? g.groups : []).forEach((q) => group.fill(q.materialIndex, q.start / 3, (q.start + q.count) / 3));
    for (let t = 0; t < n / 3; t++) {
      const [a, b, c] = [at(3 * t), at(3 * t + 1), at(3 * t + 2)], nn = cross(sub(b, a), sub(c, a)), k = [0, 1, 2].reduce((p, q) => (Math.abs(nn[q]) > Math.abs(nn[p]) + 1e-9 ? q : p), 0);
      face[t] = 2 * k + (nn[k] < 0);
      for (const p of [a, b, c]) { const key = `${face[t]},${group[t]},${p.map((v) => Math.round(v * 100)).join()}`, o = seen.get(key); if (o === undefined) seen.set(key, t); else parent[find(t)] = find(o); }
    }
    const pieces = new Map(); for (let t = 0; t < n / 3; t++) { const r = find(t); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(t); }
    for (const [r, tris] of pieces) {
      const k = face[r] >> 1, flip = face[r] & 1 ? -1 : 1, [i, j, s] = [[2, 1, -flip], [0, 2, 1], [0, 1, flip]][k]; // looking at the face from outside, y up where possible
      const lo = [1e9, 1e9], hi = [-1e9, -1e9], q = tris.flatMap((t) => [0, 1, 2].map((v) => { const p = at(3 * t + v), z = [p[i] * s, k === 1 ? -p[j] * flip : p[j]]; for (const d of [0, 1]) { lo[d] = Math.min(lo[d], z[d]); hi[d] = Math.max(hi[d], z[d]); } return z; }));
      const w = hi[0] - lo[0], h = hi[1] - lo[1], turn = h > w * 1.001; // the long side lies along u, so wood grain and the like agree between pieces
      charts.push({ m, out, tris, q: q.map(([x, y]) => (turn ? [y - lo[1], hi[0] - x] : [x - lo[0], y - lo[1]])), w: turn ? h : w, h: turn ? w : h, turn });
    }
    g.setAttribute('uv1', new THREE.BufferAttribute(out, 2));
  }
  if (!own) hide(THREE, object, list, charts);
  const small = smallParts(THREE, object, closeups), chosen = new Set(small.flatMap((k) => [...k.sets, ...(k.also ?? [])].flat()));
  if (!own && chosen.size) { // parts with their own camera get finer texels, up to a third of the atlas
    const area = (f) => charts.filter((c) => c.scale === 1 && f(chosen.has(c.m))).reduce((s, c) => s + c.w * c.h, 0), zoom = Math.max(1, Math.min(4, Math.sqrt((0.5 * area((q) => !q)) / Math.max(1e-9, area((q) => q)))));
    for (const c of charts) if (c.scale === 1 && chosen.has(c.m)) { c.scale = zoom; c.w *= zoom; c.h *= zoom; }
  }
  let mm = own ? Math.sqrt(area3 / Math.max(area2, 1e-9)) : 0;
  if (!own) {
    const order = charts.map((c, i) => i).sort((a, b) => charts[b].h - charts[a].h || charts[b].w - charts[a].w || a - b);
    const pack = (W) => { const pad = W * gutter; let x = pad, y = pad, row = 0; for (const i of order) { const c = charts[i]; if (x + c.w + pad > W) { x = pad; y += row + pad; row = 0; } if (x + c.w + pad > W) return 0; c.x = x; c.y = y; x += c.w + pad; row = Math.max(row, c.h); } return y + row + pad <= W; };
    let lo = 0, hi = Math.sqrt(charts.reduce((s, c) => s + c.w * c.h, 0)) + Math.max(...charts.map((c) => c.w)); while (!pack(hi)) hi *= 1.3;
    for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; if (pack(c)) hi = c; else lo = c; }
    pack(hi); mm = hi;
    for (const c of charts) c.tris.forEach((t, n) => { for (let v = 0; v < 3; v++) { const [x, y] = c.q[3 * n + v].map((z) => z * c.scale); c.out[6 * t + 2 * v] = (c.x + x) / mm; c.out[6 * t + 2 * v + 1] = (c.y + y) / mm; } });
  }
  const faces = new Map(own ? [] : list.map((m) => [m, new Int32Array(m.geometry.attributes.position.count / 3)])); // which piece a triangle belongs to
  charts.forEach((c, i) => c.tris.forEach((k) => { faces.get(c.m)[k] = i; }));
  return { mm, own, small, faces, charts: charts.map(({ x, y, w, h, turn, scale }) => ({ x: x / mm, y: y / mm, w: w / mm, h: h / mm, turn, scale })) };
}

/** Position (mm) and direction of every vertex as seen from the object itself, whatever its place in the scene: attributes rest_p and rest_n. -> the box they lie in */
export function rest(THREE, object, list, unit = 1000) {
  object.updateWorldMatrix(true, true);
  const home = object.matrixWorld.clone().invert(), size = object.getWorldScale(new THREE.Vector3()).multiplyScalar(unit), v = new THREE.Vector3(), M = new THREE.Matrix4(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const m of list) {
    const g = m.geometry, P = g.attributes.position, D = g.attributes.normal, p = new Float32Array(3 * P.count), d = new Float32Array(3 * P.count), N = new THREE.Matrix3().getNormalMatrix(M.multiplyMatrices(home, m.matrixWorld));
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).multiply(size).toArray(p, 3 * i); v.fromBufferAttribute(D, i).applyMatrix3(N).normalize().toArray(d, 3 * i); for (const k of [0, 1, 2]) { lo[k] = Math.min(lo[k], p[3 * i + k]); hi[k] = Math.max(hi[k], p[3 * i + k]); } }
    g.setAttribute('rest_p', new THREE.BufferAttribute(p, 3)); g.setAttribute('rest_n', new THREE.BufferAttribute(d, 3));
  }
  return [lo, hi];
}

/** One entry per material. "clear" and "mirror" parts have no surface pattern to measure. */
function partsOf(THREE, list, object) {
  const map = new Map();
  for (const m of list) for (const a of [m.material].flat()) {
    if (map.has(a)) { map.get(a).meshes.push(m.name || m.parent?.name || ''); continue; }
    const clear = a.transmission > 0.3 || (a.transparent && a.opacity < 0.9), mirror = a.metalness > 0.7 && (a.roughness ?? 1) < 0.25;
    map.set(a, { id: map.size + 1, name: a.name || m.name || `part ${map.size + 1}`, meshes: [m.name || m.parent?.name || ''], color: a.color ? `#${a.color.getHexString()}` : null, roughness: a.roughness ?? 1, metalness: a.metalness ?? 0, kind: clear ? 'clear' : mirror ? 'mirror' : 'solid' });
  }
  for (const p of map.values()) p.meshes = [...new Set(p.meshes.filter(Boolean))].slice(0, 12);
  return map;
}

// ---------------------------------------------------------------- the frames

/** Draw the object from several cameras. -> { files: { name: Uint8Array }, shots } */
export async function capture(THREE, source, { views = VIEWS, count = views.length, size = 1024, atlas = 2048, unit = 1000, fov = 24, front = 0, lamps = 64, uv = 'auto', beautyOnly = false, closeups = null } = {}) {
  source.updateWorldMatrix(true, true);
  const object = source.clone(true); source.matrixWorld.decompose(object.position, object.quaternion, object.scale);
  const pack = prepare(THREE, object, { unit, uv, closeups }), list = meshes(object), parts = partsOf(THREE, list, object), mine = new Map(list.map((m) => [m, m.material]));
  const scene = new THREE.Scene(); scene.add(object); scene.updateMatrixWorld(true);
  const ball = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere()), files = {}, side = 2 * size;
  const renderer = new THREE.WebGLRenderer({ antialias: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const target = (n) => new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const wear = (f) => { for (const m of list) { const a = mine.get(m); m.material = Array.isArray(a) ? a.map(f) : f(a); } };
  const code = (a, vs, fs, uniforms = {}) => new THREE.ShaderMaterial({ side: a?.side ?? THREE.DoubleSide, uniforms, vertexShader: `attribute vec2 uv1; varying vec2 q; varying vec3 n; ${vs}`, fragmentShader: `varying vec2 q; varying vec3 n; uniform float id; ${fs}` });
  const VS = 'void main(){ q = uv1; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', once = (f) => { const c = new Map(); return (a) => c.get(a) ?? (c.set(a, f(a)), c.get(a)); };
  const read = (t) => { const b = new Float32Array(t.width * t.height * 4); renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, b); return b; };
  const flat = (mat, cam, n, clear = 0) => { wear(mat); const t = target(n); renderer.setRenderTarget(t); renderer.setClearColor(clear, 0); renderer.clear(); renderer.render(scene, cam); const b = read(t); t.dispose(); return b; };
  // the lamps: a wide soft light up and to the left of the camera, and a weak glow from all around; each one casts a shadow
  const dirs = Array.from({ length: lamps }, (_, i) => { const a = i * 2.39996, key = i % 4 !== 0, z = key ? 1 - 0.55 * ((i + 0.5) / lamps) : 1 - (2 * (i + 0.5)) / lamps, r = Math.sqrt(1 - z * z), v = new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z); if (key) v.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.42, 0.62, 0.66).normalize())); return [v, key ? 1 : 1.1]; });
  const lamp = new THREE.DirectionalLight(0xffffff, 3); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.normalBias = ball.radius * 0.004; lamp.shadow.bias = -0.0004; const c = lamp.shadow.camera; c.left = c.bottom = -ball.radius; c.right = c.top = ball.radius; c.near = ball.radius; c.far = 5 * ball.radius;
  const aimAt = ball.center.clone(); lamp.target.position.copy(aimAt); scene.add(lamp, lamp.target); for (const m of list) { const s = [mine.get(m)].flat()[0]; m.castShadow = !(s.transmission > 0.3); m.receiveShadow = true; }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = texture2D(a, q) + k * texture2D(b, q); }', depthTest: false })), page = new THREE.Scene(); quad.frustumCulled = false; page.add(quad);
  const lit = (mat, cam) => { // sum of all lamps, 2x2 samples per pixel
    wear(mat); let sum = target(side), next = target(side); const one = target(side), total = dirs.reduce((s, d) => s + d[1], 0); renderer.setClearColor(0, 0); renderer.setRenderTarget(sum); renderer.clear();
    for (const [d, k] of dirs) { lamp.position.copy(d).applyQuaternion(cam.quaternion).multiplyScalar(3 * ball.radius).add(aimAt); renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, cam); Object.assign(quad.material.uniforms, { a: { value: sum.texture }, b: { value: one.texture }, k: { value: k / total } }); renderer.setRenderTarget(next); renderer.render(page, cam); [sum, next] = [next, sum]; }
    const b = read(sum), o = new Float32Array(size * size * 4); [sum, next, one].forEach((t) => t.dispose());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let k = 0; k < 4; k++) { const i = 4 * (2 * y * side + 2 * x) + k; o[4 * (y * size + x) + k] = (b[i] + b[i + 4] + b[i + 4 * side] + b[i + 4 * side + 4]) / 4; }
    return o;
  };
  const srgb = (v) => (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v), shots = { version: 1, unit_mm: unit, size, atlas: { size: atlas, mm: +pack.mm.toFixed(2), own_uv: pack.own, charts: pack.charts }, ...(closeups ? { closeups } : {}), parts: [...parts.values()], views: [] };
  const write = async (name, b, n, bits, f) => { files[name] = await png(n, n, bits, (x, y) => f(b, 4 * ((n - 1 - y) * n + x))); };
  let gain = 0, grey = 0.5; const points = (ms) => { const outer = []; for (const m of ms) { const P = m.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 3000)); for (let i = 0; i < P.count; i += step) outer.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); } return outer; };
  const half = Math.tan((fov * Math.PI) / 360), aimed = (yaw, pitch, outer, share) => {
    const cam = new THREE.PerspectiveCamera(fov, 1, ball.radius / 10, 60 * ball.radius), a = ((yaw + front) * Math.PI) / 180, e = (pitch * Math.PI) / 180;
    const own = new THREE.Box3().setFromPoints(outer).getBoundingSphere(new THREE.Sphere()), dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), aim = own.center.clone(); let dist = (1.1 * own.radius) / Math.sin((fov * Math.PI) / 360) * (0.86 / share);
    for (let i = 0; i < 6; i++) { // centre the object (or the small part) and let it fill this share of the frame
      cam.position.copy(dir).multiplyScalar(dist).add(aim); cam.lookAt(aim); cam.updateMatrixWorld(true); const b = new THREE.Box2(), p = new THREE.Vector3();
      for (const q of outer) { p.copy(q).project(cam); b.expandByPoint(p); }
      const mid = b.getCenter(new THREE.Vector2()), w = b.getSize(new THREE.Vector2()); aim.addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), mid.x * half * dist).addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), mid.y * half * dist); dist *= Math.max(w.x, w.y) / 2 / share;
    }
    cam.near = Math.min(cam.near, dist / 20); cam.updateProjectionMatrix(); cam.position.copy(dir).multiplyScalar(dist).add(aim); cam.lookAt(aim); cam.updateMatrixWorld(true); return { cam, deep: cam.position.distanceTo(own.center), center: own.center };
  };
  const everything = points(list), stops = views.slice(0, count).map(([name, yaw, pitch]) => ({ name, yaw, pitch, outer: everything, share: 0.86 }));
  const only = (set) => (m) => code(m, VS, `void main(){ gl_FragColor = vec4(${set ? 'n' : 'vec3(0.)'}, 1.); }`), masked = (set, cam, n) => { const on = only(true)({}), off = only(false)({}); for (const m of list) m.material = set.includes(m) ? on : off; const t = target(n); renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); const b = read(t); t.dispose(); return b; };
  pack.small.forEach((k, i) => { // the camera that sees most of the part, not too slanted, rather from the front
    let best = null;
    for (const set of k.sets.slice(0, 4)) for (const pitch of [-35, 0, 18, 38, 62]) for (let yaw = -180; yaw < 180; yaw += 30) {
      const outer = points(set), n = 96, at = aimed(yaw, pitch, outer, 0.86), b = masked(set, at.cam, n); const faces = new Float64Array(6), v = new THREE.Vector3(); let s = 0;
      for (let q = 0; q < b.length; q += 4) if (b[q + 2] > 0.3) { v.set(b[q], b[q + 1], b[q + 2]).applyQuaternion(at.cam.quaternion); const e = v.toArray(), k = [0, 1, 2].reduce((x, y) => (Math.abs(e[y]) > Math.abs(e[x]) ? y : x), 0); faces[2 * k + (e[k] < 0)] += (Math.min(1, (b[q + 2] - 0.3) / 0.4) / b[q + 2]) * at.deep ** 2; }
      for (const f of faces) s += f ** 0.6; // several faces are worth more than one face seen well
      if (pitch > 0 && pitch < 40) s *= 1.1; s *= 1 + 0.08 * Math.cos((yaw * Math.PI) / 180); if (!best || s > best.s) best = { s, set, yaw, pitch, outer };
    }
    stops.push({ name: `close_${i + 1}`, yaw: best.yaw, pitch: best.pitch, outer: best.outer, share: 0.52, close: best.set, around: k.around, twins: k.sets.filter((s) => s !== best.set).concat((k.also ?? []).filter((s) => !k.sets.some((q) => s.every((m) => q.includes(m))))) });
  });
  for (const { name, yaw, pitch, outer, share, close, twins, around } of stops) {
    const { cam, deep, center } = aimed(yaw, pitch, outer, share), wide = close ? Math.min(ball.radius, 3 * deep * half) : ball.radius; // a close shadow camera keeps shadows crisp
    lamp.target.position.copy(center); lamp.target.updateMatrixWorld(); c.left = c.bottom = -wide; c.right = c.top = wide; c.updateProjectionMatrix(); lamp.shadow.normalBias = wide * 0.004; aimAt.copy(center);
    const white = once((m) => new THREE.MeshLambertMaterial({ side: m.side, flatShading: !!m.flatShading })), dull = once((m) => { const k = m.clone(); if ('envMap' in k) k.envMap = null; if ('roughness' in k) k.roughness = Math.max(k.roughness, 0.4); return k; });
    const light = lit(white, cam), beauty = lit(dull, cam), U = flat(once((m) => code(m, VS, 'void main(){ gl_FragColor = vec4(q, id / 255., 1.); }', { id: { value: parts.get(m).id } })), cam, size);
    if (!gain) { // exposure from the first white frame, and a backdrop that differs from the object
      const v = [], was = new Map([...parts].map(([m, p]) => [p.id, m.userData.plain])); let lum = 0, n = 0; // a model that apply() has dressed keeps the backdrop of the plain one
      for (let i = 0; i < light.length; i += 4) if (light[i + 3] > 0.99) { const g = was.get(Math.round(U[i + 2] * 255)); v.push(light[i + 1]); lum += g === undefined ? beauty[i + 1] : g * light[i + 1]; n++; } v.sort((p, q) => p - q); gain = 0.86 / v[Math.floor(v.length * 0.98)]; grey = (lum / n) * gain > 0.2 ? 0.055 : 0.5;
    }
    const over = (b, i, bg) => [0, 1, 2].map((k) => srgb(Math.min(1, Math.max(0, b[i + k] * gain + (1 - b[i + 3]) * bg))));
    await write(`${name}_beauty.png`, beauty, size, 8, (b, i) => over(b, i, grey));
    const view = { name, yaw, pitch, mm_per_px: +((2 * deep * half * unit) / size).toFixed(5), beauty: `${name}_beauty.png` }; if (close) Object.assign(view, { close: true, shows: [...new Set(close.map((m) => m.name || [m.material].flat()[0].name))] }); shots.views.push(view);
    if (beautyOnly) continue;
    await write(`${name}_light.png`, light, size, 8, (b, i) => over(b, i, 1));
    await write(`${name}_uv.png`, U, size, 16, (b, i) => (b[i + 3] ? [b[i], b[i + 1], 1] : [0, 0, 0]));
    await write(`${name}_part.png`, U, size, 8, (b, i) => [b[i + 2], b[i + 2], b[i + 2]]);
    await write(`${name}_mask.png`, U, size, 8, (b, i) => [b[i + 3], b[i + 3], b[i + 3]]);
    await write(`${name}_normal.png`, flat(once((m) => code(m, VS, 'void main(){ vec3 v = normalize(n) * (gl_FrontFacing ? 1. : -1.); gl_FragColor = vec4(v * .5 + .5, 1.); }')), cam, size), size, 8, (b, i) => [b[i], b[i + 1], b[i + 2]]);
    for (const k of ['light', 'uv', 'part', 'mask', 'normal']) view[k] = `${name}_${k}.png`;
    if (close) { // which pixels belong to the small part, and where the same pixels lie on its twins
      await write(`${name}_focus.png`, masked(close, cam, size), size, 8, (b, i) => { const v = b[i] || b[i + 1] || b[i + 2] ? 1 : 0; return [v, v, v]; }); view.focus = `${name}_focus.png`; view.twins = [];
      for (const t of twins) {
        const pairs = [...close.slice(0, t.length).map((m, i) => [m, t[i]]), ...around(close, t)], shown = new Set(pairs.map((p) => p[0])), theirs = pairs.map(([, q]) => q.geometry.attributes.uv1);
        const was = pairs.map(([m], i) => { const g = m.geometry, own = g.attributes.uv1; g.setAttribute('uv1', theirs[i]); return [g, own]; });
        const on = code({}, VS, 'void main(){ gl_FragColor = vec4(q, 1., 1.); }'), off = code({}, VS, 'void main(){ gl_FragColor = vec4(0.); }'); for (const m of list) m.material = shown.has(m) ? on : off;
        const r = target(size); renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); const b = read(r); r.dispose(); for (const [g, own] of was) g.setAttribute('uv1', own);
        const file = `${name}_uv${view.twins.length + 2}.png`; await write(file, b, size, 16, (v, i) => (v[i + 2] ? [v[i], v[i + 1], 1] : [0, 0, 0])); view.twins.push(file);
      }
    }
  }
  if (!beautyOnly) { // which part owns which spot of the atlas, also where no camera looks
    const cam = new THREE.OrthographicCamera(); for (const m of list) m.frustumCulled = false;
    const A = flat(once((m) => { const s = code(null, 'void main(){ q = uv1; n = normal; gl_Position = vec4(uv1 * 2. - 1., 0., 1.); }', 'void main(){ gl_FragColor = vec4(id / 255., 0., 0., 1.); }', { id: { value: parts.get(m).id } }); s.depthTest = false; return s; }), cam, atlas);
    files['atlas_part.png'] = await png(atlas, atlas, 8, (x, y) => { const v = A[4 * (y * atlas + x)]; return [v, v, v]; }); shots.atlas.part = 'atlas_part.png'; // row 0 = v 0
    // and where on the object each spot lies (mm, seen from the object itself) and which way it faces: unwrap.py lays the swatches by it
    const spot = (what) => { const bag = once((m) => { const s = code(null, `attribute vec3 rest_p, rest_n; void main(){ q = uv1; n = ${what}; gl_Position = vec4(uv1 * 2. - 1., 0., 1.); }`, 'void main(){ gl_FragColor = vec4(n, 1.); }'); s.depthTest = false; return s; }); return flat(bag, cam, atlas); };
    const [lo, hi] = rest(THREE, object, list, unit), span = hi.map((v, i) => Math.max(1e-6, v - lo[i])), P = spot('rest_p'), D = spot('rest_n');
    files['atlas_pos.png'] = await png(atlas, atlas, 16, (x, y) => { const i = 4 * (y * atlas + x); return P[i + 3] ? [0, 1, 2].map((k) => (P[i + k] - lo[k]) / span[k]) : [0, 0, 0]; });
    files['atlas_normal.png'] = await png(atlas, atlas, 8, (x, y) => { const i = 4 * (y * atlas + x); return P[i + 3] ? [0, 1, 2].map((k) => D[i + k] * 0.5 + 0.5) : [0, 0, 0]; });
    Object.assign(shots.atlas, { pos: 'atlas_pos.png', normal: 'atlas_normal.png', box: [lo, span] });
  }
  renderer.dispose(); renderer.forceContextLoss?.();
  files['shots.json'] = new TextEncoder().encode(JSON.stringify(shots, null, 1));
  return { files, shots };
}

// ---------------------------------------------------------------- putting the result on

/** Mix more looks into a standard material. Each look lies on top of the ones before it and arrives place by place, in the order of its order map. */
function blend(THREE, m, looks, edge) {
  const each = (f) => looks.map((l, i) => f(l, i + 1)).join('\n'), C = THREE.ShaderChunk, read = (k, base) => `vec4 look_${k}(vec2 q) { vec4 v = texture2D(${base}, q); ${each((l, i) => (l.tex[k] ? `v = mix(v, texture2D(look_${k}${i}, q), look_w${i}(q));` : ''))} return v; }`;
  m.customProgramCacheKey = () => `looks ${edge} ${looks.map((l) => Object.keys(l.tex).join()).join(' ')}`;
  m.onBeforeCompile = (s) => {
    const put = (chunk, f) => { s.fragmentShader = s.fragmentShader.replace(`#include <${chunk}>`, f(C[chunk])); };
    looks.forEach((l, i) => { s.uniforms[`look_mix${i + 1}`] = l.mix; for (const k in l.tex) s.uniforms[`look_${k}${i + 1}`] = { value: l.tex[k] }; });
    put('common', (c) => `${c}\n${each((l, i) => `uniform float look_mix${i}; ${Object.keys(l.tex).map((k) => `uniform sampler2D look_${k}${i};`).join(' ')}
      float look_w${i}(vec2 q) { return ${l.tex.order ? `smoothstep(0., 1., (look_mix${i} * ${(1 + edge).toFixed(3)} - texture2D(look_order${i}, q).r) / ${edge.toFixed(3)})` : `look_mix${i}`}; }`)}`);
    put('map_pars_fragment', (c) => `${c}\n${read('color', 'map')}`); put('map_fragment', (c) => c.replace('texture2D( map, vMapUv )', 'look_color( vMapUv )'));
    if (m.roughnessMap) { put('roughnessmap_pars_fragment', (c) => `${c}\n${read('rough', 'roughnessMap')}`); put('roughnessmap_fragment', (c) => c.replace('texture2D( roughnessMap,', 'look_rough(')); }
    if (m.bumpMap) put('bumpmap_pars_fragment', (c) => c.replaceAll('texture2D( bumpMap,', 'look_height(').replace('uniform float bumpScale;', `uniform float bumpScale;\n${read('height', 'bumpMap')}`));
  };
}

/** maps: { color, rough, height, ao } as URL, image, canvas or texture (ao: the dark places in corners and under things, optional). Parts of glass or polished metal keep their material.
 *  looks: { name: { color, rough, height, order } } from unwrap.py --variant; the result's mix(name, 0..1) brings one in. Two looks are fine,
 *  more may exceed the 16 textures a material can have. edge: how gradual a single place changes.
 *  detail: await loadDetail(THREE, 'maps/maps.json') from decoder/detail.js; the fine band from close-ups of the materials, sharp at any distance.
 *  layers: await loadLayers(THREE, 'layers/layers.json') from decoder/layers.js, instead of looks; adds set(name, {...}) and brush(...) to the result.
 *  code: loadSurface(THREE, renderer, table) from decoder/surface.js, instead of maps, detail and layers (pass null for maps): one text file, no picture; set and brush as well. */
export async function apply(THREE, object, maps, { unit = 1000, uv = 'auto', relief = 0.5, looks = {}, edge = 0.25, closeups = null, layers = null, detail = null, code = null } = {}) {
  const list = meshes(object), parts = partsOf(THREE, list, object), pack = prepare(THREE, object, { unit, uv, closeups });
  if (detail) { rest(THREE, object, list, unit); for (const m of list) detail.lay(m, pack.faces.get(m)); }
  const loaded = async (set) => Object.fromEntries((await Promise.all(Object.entries(set).filter(([, v]) => v).map(async ([k, v]) => {
    const t = v.isTexture ? v : typeof v === 'string' ? await new THREE.TextureLoader().loadAsync(v) : new THREE.CanvasTexture(v);
    t.flipY = false; t.channel = 1; t.anisotropy = 8; t.colorSpace = k === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return [k, t];
  }))));
  if (code) { layers = code; rest(THREE, object, list, unit); }
  const tex = await loaded(code ? {} : maps), more = []; for (const [name, set] of Object.entries(looks)) more.push({ name, tex: await loaded(set), mix: { value: 0 } });
  const dress = new Map(), wear = (a) => {
    if (parts.get(a).kind !== 'solid') return a;
    if (!dress.has(a)) {
      const m = new THREE.MeshStandardMaterial({ name: a.name, side: a.side, metalness: a.metalness ?? 0, roughness: tex.rough ? 1 : a.roughness ?? 0.8, map: tex.color ?? null, roughnessMap: tex.rough ?? null, bumpMap: tex.height ?? null, bumpScale: relief, aoMap: tex.ao ?? null });
      m.userData.plain = a.color?.g; if (layers) layers.dress(m, parts.get(a).id); else if (more.length) blend(THREE, m, more, edge);
      if (detail) detail.dress(m, parts.get(a).id, unit);
      dress.set(a, m);
    }
    return dress.get(a);
  };
  for (const m of list) m.material = Array.isArray(m.material) ? m.material.map(wear) : wear(m.material);
  if (layers) { layers.meshes = list; pack.set = layers.set; pack.brush = layers.brush; }
  pack.mix = (name, v) => { const l = more.find((q) => q.name === name); if (!l) throw new Error(`three-capture: no look called ${name}`); if (v !== undefined) l.mix.value = Math.min(1, Math.max(0, v)); return l.mix.value; };
  return pack;
}

// ---------------------------------------------------------------- files

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const join = (list) => { const o = new Uint8Array(list.reduce((s, b) => s + b.length, 0)); let i = 0; for (const b of list) { o.set(b, i); i += b.length; } return o; };

/** RGB PNG with 8 or 16 bits per channel; a canvas would give 8 only, too coarse for uv. */
async function png(w, h, bits, at) {
  const step = (3 * bits) / 8, raw = new Uint8Array(h * (1 + w * step)), top = 2 ** bits - 1; let o = 0;
  for (let y = 0; y < h; y++) { o++; for (let x = 0; x < w; x++) for (const v of at(x, y)) { const q = Math.round(Math.min(1, Math.max(0, v)) * top); if (bits === 16) raw[o++] = q >> 8; raw[o++] = q & 255; } }
  const zip = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const chunk = (name, body) => { const b = new Uint8Array(12 + body.length), d = new DataView(b.buffer); d.setUint32(0, body.length); b.set([...name].map((c) => c.charCodeAt(0)), 4); b.set(body, 8); d.setUint32(8 + body.length, crc(b.subarray(4, 8 + body.length))); return b; };
  const head = new Uint8Array(13), d = new DataView(head.buffer); d.setUint32(0, w); d.setUint32(4, h); head[8] = bits; head[9] = 2;
  return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zip), chunk('IEND', new Uint8Array(0))]);
}

/** Save everything as one zip from the page. */
export function download({ files }, name = 'shots.zip') {
  const parts = [], list = []; let at = 0;
  for (const [n, b] of Object.entries(files)) {
    const id = new TextEncoder().encode(n), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(b);
    h.setUint32(0, 0x504b0304); c.setUint32(0, 0x504b0102); h.setUint16(4, 20, true); c.setUint16(6, 20, true);
    for (const [v, i] of [[h, 14], [c, 16]]) { v.setUint32(i, sum, true); v.setUint32(i + 4, b.length, true); v.setUint32(i + 8, b.length, true); v.setUint16(i + 12, id.length, true); }
    c.setUint32(42, at, true); parts.push(new Uint8Array(h.buffer), id, b); list.push(new Uint8Array(c.buffer), id); at += 30 + id.length + b.length;
  }
  const dir = join(list), e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length; e.setUint32(0, 0x504b0506); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, dir.length, true); e.setUint32(16, at, true);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([...parts, dir, new Uint8Array(e.buffer)], { type: 'application/zip' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
