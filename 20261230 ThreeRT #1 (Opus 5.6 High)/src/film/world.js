// The valley: a wood, a stream, a meadow that falls to a lake, mountains behind it. The walk goes towards -z, into the light.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachMaterialFunction } from '@threert/three/path';
import { rng, noise, fbm, mix, clamp, smooth, TAU } from './util.js';
import { fir, aspen, trunk, Build, Grass } from './plants.js';
export const LAKE = -6.4;
export const streamZ = x => -12 + 1.7 * Math.sin(x * .16 + .6) + .6 * Math.sin(x * .43 + 2);
export const pathX = z => 1.3 * Math.sin(z * .075) + .5 * Math.sin(z * .19 + 1);
/** Height of the ground. */
export function ground(x, z) {
  let y = 1.0 * fbm(x * .045 + 3, z * .045, 3) + .16 * fbm(x * .33, z * .33, 3) + .035 * fbm(x * 1.7, z * 1.7, 2);
  const dp = Math.abs(x - pathX(z)), way = 1 - smooth(.35, 1.5, dp); y -= .10 * way * smooth(-150, -60, z);
  y -= 7.4 * smooth(-36, -168, z); y += .9 * Math.exp(-(((x - 4) / 26) ** 2) - ((z + 74) / 16) ** 2);
  y -= 6 * smooth(-160, -215, z);
  const ds = Math.abs(z - streamZ(x)), k = smooth(1.5, 4.6, ds); y = mix(-.70 + .10 * fbm(x * .8, z * .8, 3) + .16 * smooth(0, 2.2, ds), y + .12, k);
  return y;
}
/** A ball whose faces share their corners, so that it is shaded smooth. */
const round = d => { const g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g); m.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2)); return m; };
export const waterY = x => -.40 - x * .004;
// ---------------------------------------------------------------------------------------------- textures and models
const cache = new Map(), loader = new THREE.ImageBitmapLoader(), once = (k, f) => cache.get(k) || cache.set(k, f()).get(k);
loader.setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
export const tex = (name, srgb = true) => once(name + srgb, async () => { const t = new THREE.Texture(await loader.loadAsync('/assets/textures/' + name)); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; });
export const model = name => once('m' + name, async () => { const g = await new GLTFLoader().loadAsync('/assets/models/' + name + '.glb'), parts = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) parts[o.name] = o; }); return { gltf: g, parts, list: Object.values(parts) }; });
/** The sheet of four twigs, made bushy: every cell gets several of them, fanned out from its foot. Thin twigs would vanish in
 *  the distance, where a cutout is tested against the mean of many texels. */
const bushy = name => once('bushy' + name, async () => {
  const img = (await tex(name)).image, S = img.width, h = S / 2, c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true }), R = rng(12);
  for (let k = 0; k < 4; k++) { const x = (k % 2) * h, y = (k >> 1) * h; g.save(); g.beginPath(); g.rect(x, y, h, h); g.clip(); for (const [a, q, dy, b] of [[-.62, .74, .02, .62], [.6, .76, .03, .66], [-.3, .84, .18, .74], [.33, .82, .2, .8], [.05, .8, .32, .9], [0, 1, 0, 1]]) { const j = (k + ((R() * 4) | 0)) % 4; g.save(); g.translate(x + h / 2, y + dy * h); g.rotate(a + R.range(-.06, .06)); g.scale(q, q); g.filter = `brightness(${b})`; g.drawImage(img, (j % 2) * h, (j >> 1) * h, h, h, -h / 2, 0, h, h); g.restore(); } g.restore(); }
  const d = g.getImageData(0, 0, S, S).data; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < .9) { const q = Math.min(1, a / .9); d[i] = mix(58, d[i], q); d[i + 1] = mix(72, d[i + 1], q); d[i + 2] = mix(30, d[i + 2], q); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.name = 'bushy'; return t; });
/** A leaf material: light goes through (`through` of what is reflected). */
export const leafy = (m, through) => { m.name = (m.name || 'leaf') + '~leaf' + through; m.side = THREE.DoubleSide; m.roughness = Math.max(m.roughness, .7); return m; };
const NOISE = `fn h21(p: vec2<f32>) -> f32 { var q = fract(p * vec2<f32>(0.1031, 0.1030)); q += dot(q, q.yx + 33.33); return fract((q.x + q.y) * q.y); }
fn vn(p: vec2<f32>) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2<f32>(1.0, 0.0)), u.x), mix(h21(i + vec2<f32>(0.0, 1.0)), h21(i + vec2<f32>(1.0, 1.0)), u.x), u.y); }
fn fb(p0: vec2<f32>) -> f32 { var p = p0; var s = 0.0; var a = 0.5; for (var k = 0; k < 4; k++) { s += a * vn(p); p = vec2<f32>(p.x * 1.6 - p.y * 1.2, p.x * 1.2 + p.y * 1.6) + 7.3; a *= 0.5; } return s; }
fn caus(p0: vec2<f32>, t: f32) -> f32 { var p = p0; var c = 0.0; for (var k = 0; k < 3; k++) { let f = f32(k); let q = p + vec2<f32>(cos(t * 0.9 - p.x * 1.7 + f), sin(t * 0.8 + p.y * 1.9 + f * 2.0)) * 0.55; let v = abs(sin(q.x * 2.1 + sin(q.y * 1.7 + t))) + abs(sin(q.y * 2.3 + sin(q.x * 1.9 - t * 0.7))); c += pow(max(1.0 - 0.52 * v, 0.0), 3.0); p = vec2<f32>(p.y * 1.31 + 1.7, -p.x * 1.27 + 0.4); } return c; }`;
/** The ground's surface: needles and moss, a trodden path, wet pebbles in the stream, dry meadow. Vertex colours say where: path, stream, meadow. */
export const groundMaterial = () => once('ground', async () => {
  const m = new THREE.MeshStandardMaterial({ name: 'ground', roughness: 1, vertexColors: true }), T = await Promise.all([tex('forest_leaves_02_diffuse.jpg'), tex('forest_leaves_02_nor_gl.jpg', false), tex('forest_ground_06_diffuse.jpg'), tex('forest_ground_06_nor_gl.jpg', false), tex('ganges_river_pebbles_diffuse.jpg'), tex('ganges_river_pebbles_nor_gl.jpg', false), tex('leafy_grass_diffuse.jpg'), tex('moss_wood_diffuse.jpg')]);
  return attachMaterialFunction(m, { name: 'valley_ground', helpers: NOISE, textures: T, params: [0], code: `
    let k = vertex_color(i); let uv = i.wp.xz; let n1 = fb(uv * 0.55); let n2 = fb(uv * 2.3 + 9.0);
    let a = msample_color(m, i, 0u, uv / 1.7, 0.6).rgb; let an = msample(m, i, 1u, uv / 1.7, 0.6).xyz * 2.0 - 1.0;
    let b = msample_color(m, i, 2u, uv / 1.6, 0.6).rgb; let bn = msample(m, i, 3u, uv / 1.6, 0.6).xyz * 2.0 - 1.0;
    let c = msample_color(m, i, 4u, uv / 1.3, 0.77).rgb; let cn = msample(m, i, 5u, uv / 1.3, 0.77).xyz * 2.0 - 1.0;
    let g = msample_color(m, i, 6u, uv / 2.1, 0.48).rgb; let ms = msample_color(m, i, 7u, uv / 1.1, 0.9).rgb;
    let path = smoothstep(0.35, 0.65, k.r + (n2 - 0.5) * 0.7); let bed = smoothstep(0.35, 0.6, k.g + (n2 - 0.5) * 0.35); let mead = smoothstep(0.3, 0.7, k.b + (n1 - 0.5) * 0.5);
    let moss = smoothstep(0.42, 0.62, n1 + (n2 - 0.5) * 0.35) * (1.0 - mead);
    var col = mix(a * vec3<f32>(0.62, 0.60, 0.52), ms * vec3<f32>(0.42, 0.50, 0.30), moss * 0.85); col = mix(col, g * vec3<f32>(0.50, 0.40, 0.22), mead); var nn = mix(an, vec3<f32>(an.xy * 0.4, 1.0), moss);
    col = mix(col, b * 0.62, path); nn = mix(nn, bn, path); col = mix(col, c * vec3<f32>(0.50, 0.47, 0.42), bed); nn = mix(nn, cn, bed);
    if (bed > 0.05 && i.wp.y < -0.36) { col *= 0.55 + 1.5 * caus(uv * 2.4 + vec2<f32>(i.time * 0.5, 0.0), i.time * 1.6); }
    o.base = col; o.roughness = mix(0.95, 0.32, bed); o.specular = mix(0.3, 0.5, bed); o.normal = normalize(vec3<f32>(nn.x * 1.2, 0.0, -nn.y * 1.2) + i.n * max(nn.z, 0.2));` });
});
// ---------------------------------------------------------------------------------------------- materials with code of their own
const waterMaterial = () => once('water', () => {
  const m = new THREE.MeshPhysicalMaterial({ name: 'stream~thin', color: 0xe4f0ea, roughness: .03, transmission: 1, ior: 1.33 }); attachMaterialFunction(m, { name: 'stream_water', helpers: NOISE, params: [0], code: `
    let t = i.time; let p = i.wp.xz; let e = 0.02; let flow = vec2<f32>(t * 1.15, 0.12 * sin(t * 0.7));
    let far = clamp(1.0 - i.lod * 0.0, 0.0, 1.0);
    let q1 = p * vec2<f32>(1.6, 3.4) - flow * 1.6; let q2 = p * vec2<f32>(5.5, 9.0) - flow * 6.6; let q3 = p * vec2<f32>(17.0, 21.0) - flow * 21.0;
    let h0 = 0.050 * vn(q1) + 0.018 * vn(q2) + 0.0042 * vn(q3); let hx = 0.050 * vn(q1 + vec2<f32>(e * 1.6, 0.0)) + 0.018 * vn(q2 + vec2<f32>(e * 5.5, 0.0)) + 0.0042 * vn(q3 + vec2<f32>(e * 17.0, 0.0));
    let hz = 0.050 * vn(q1 + vec2<f32>(0.0, e * 3.4)) + 0.018 * vn(q2 + vec2<f32>(0.0, e * 9.0)) + 0.0042 * vn(q3 + vec2<f32>(0.0, e * 21.0));
    let g = vec3<f32>((h0 - hx) / e, 0.0, (h0 - hz) / e); o.normal = normalize(i.n * sign(i.n.y) + g * 1.25 * far) * sign(i.n.y); o.roughness = 0.03; o.animated = true;` });
  return m; });
const pebbleMaterial = () => once('pebble', () => {
  const pm = new THREE.MeshStandardMaterial({ name: 'pebble', roughness: .38 }); attachMaterialFunction(pm, { name: 'pebble_wet', helpers: NOISE, params: [0], code: `let q = i.wp * 38.0; let s = fb(q.xz + q.y * 0.7 + i.op.xz * 50.0); var c = o.base * (0.62 + 0.75 * s); if (i.wp.y < -0.385) { c *= 0.45 + 1.7 * caus(i.wp.xz * 2.4 + vec2<f32>(i.time * 0.5, 0.0), i.time * 1.6); o.roughness = 0.6; } else { c = mix(c * 0.6, c, smoothstep(-0.38, -0.30, i.wp.y)); o.roughness = mix(0.12, 0.7, smoothstep(-0.37, -0.30, i.wp.y)); } o.base = c;` });
  return pm; });
const lakeMaterial = wave => once('lake' + wave, () => {
  const m = new THREE.MeshPhysicalMaterial({ name: 'lake', color: 0x070d10, roughness: .06, metalness: 0 }); attachMaterialFunction(m, { name: 'lake_water', helpers: NOISE, params: [wave], code: `
    let t = i.time; let p = i.wp.xz; let fp = exp2(i.lod); let k1 = 1.0 / (1.0 + fp * 0.6); let k2 = 1.0 / (1.0 + fp * 2.5);
    let q1 = p * vec2<f32>(0.35, 0.8) + vec2<f32>(t * 0.35, t * 0.5); let q2 = p * vec2<f32>(1.4, 2.6) + vec2<f32>(-t * 0.7, t * 0.9); let e = 0.05;
    let gx = (vn(q1 + vec2<f32>(e, 0.0)) - vn(q1 - vec2<f32>(e, 0.0))) * 0.35 * k1 + (vn(q2 + vec2<f32>(e, 0.0)) - vn(q2 - vec2<f32>(e, 0.0))) * 0.45 * k2;
    let gz = (vn(q1 + vec2<f32>(0.0, e)) - vn(q1 - vec2<f32>(0.0, e))) * 0.8 * k1 + (vn(q2 + vec2<f32>(0.0, e)) - vn(q2 - vec2<f32>(0.0, e))) * 0.9 * k2;
    o.normal = normalize(vec3<f32>(-gx * m.mp[0].x, 1.0, -gz * m.mp[0].x)); o.roughness = 0.05 + 0.10 * clamp(log2(1.0 + fp), 0.0, 1.0); o.animated = true;` });
  return m; });
/** ThreeRT builds its kernel from what a scene has in it. A small sample of everything, buried under the camera, gives every
 *  shot the same kernel: it is compiled once and then comes from the browser's cache. */
export async function palette(scene) {
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(.05, 8, 6), white = () => { const c = ball.clone(); c.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 3).fill(1), 3)); return c; }; g.position.set(0, -40, 0); g.name = 'palette';
  const put = (geo, mat, x) => { const o = new THREE.Mesh(geo, mat); o.position.x = x; g.add(o); return o; }; put(white(), await groundMaterial(), 0); put(ball, waterMaterial(), .2); put(ball, lakeMaterial(1), .4);
  const many = (mat, x) => { const im = new THREE.InstancedMesh(ball, mat, 3), o = new THREE.Object3D(); for (let k = 0; k < 3; k++) { o.position.set(x, k * .2, 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k, new THREE.Color(.5, .4 + k * .1, .3)); } im.frustumCulled = false; g.add(im); }; many(pebbleMaterial(), .6);
  many(leafy(new THREE.MeshStandardMaterial({ name: 'sample', map: await tex('fir_twigs.png'), alphaTest: .45 }), .5), .8); put(ball, new THREE.MeshStandardMaterial({ name: 'ember', color: 0, emissive: 0xff8833, emissiveIntensity: .01 }), 1); scene.add(g);
}
/** A square of ground from (x0, z0) to (x1, z1), finer where `fine` says. */
export function terrain(mat, x0, x1, z0, z1, step) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), b = new Build();
  for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const x = mix(x0, x1, k / nx), z = mix(z0, z1, j / nz), y = ground(x, z), e = .08, n = [ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)], l = Math.hypot(...n), dp = Math.abs(x - pathX(z)), ds = Math.abs(z - streamZ(x)); b.v([x, y, z], n.map(v => v / l), x, z, [1 - smooth(.3, 1.1, dp), 1 - smooth(2.3, 4.0, ds), smooth(-32, -42, z)]); }
  for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const q = j * (nx + 1) + k; b.i.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  const m = new THREE.Mesh(b.geometry(), mat); m.name = 'terrain' + x0 + '_' + z0; return m;
}
// ---------------------------------------------------------------------------------------------- putting many things down
/** Places copies of `parts` ({geometry, material}[] each) at `spots` ({x,y,z,ry,s,kind,tilt?,c?}). */
export function scatter(scene, kinds, spots, name) {
  const o = new THREE.Object3D(), out = []; o.rotation.order = 'YXZ';
  kinds.forEach((parts, kind) => { const mine = spots.filter(s => s.kind === kind); if (!mine.length) return; for (const [pi, part] of parts.entries()) { const im = new THREE.InstancedMesh(part.geometry, part.material, mine.length); mine.forEach((s, k) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.tilt || 0, s.ry || 0, s.roll || 0); const q = s.s ?? 1; o.scale.set(q * (s.sx || 1), q * (s.sy || 1), q * (s.sz || 1)); o.updateMatrix(); im.setMatrixAt(k, part.matrix ? o.matrix.clone().multiply(part.matrix) : o.matrix); if (s.c) im.setColorAt(k, s.c); }); im.name = `${name}${kind}_${pi}`; im.frustumCulled = false; scene.add(im); out.push(im); } });
  return out;
}
/** A mesh of a loaded model as a part, standing on its own origin. */
export const part = (mesh, material = mesh.material) => { mesh.updateWorldMatrix(true, false); const m = mesh.matrixWorld.clone(); m.setPosition(0, 0, 0); return { geometry: mesh.geometry, material, matrix: m }; };
/** Random spots in a rectangle with at least `gap` between them, kept where `keep(x, z)` is true. */
export function spots(seed, n, [x0, x1, z0, z1], gap, keep) { const R = rng(seed), out = [], cell = Math.max(gap, .05), grid = new Map(), key = (a, b) => a * 73856093 ^ b * 19349663; for (let tries = 0; tries < n * 12 && out.length < n; tries++) { const x = R.range(x0, x1), z = R.range(z0, z1); if (!keep(x, z, R)) continue; const i = Math.floor(x / cell), j = Math.floor(z / cell); let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (const p of grid.get(key(i + a, j + b)) || []) if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap) { ok = false; break; } if (!ok) continue; const p = { x, z, y: ground(x, z), ry: R() * TAU, r: R(), r2: R(), kind: 0, s: 1 }; out.push(p); const kk = key(i, j); grid.has(kk) ? grid.get(kk).push(p) : grid.set(kk, [p]); } return out; }
// ---------------------------------------------------------------------------------------------- the wood
export async function treeKinds() {
  const [bark, barkN, twigs, birch, gold] = await Promise.all([tex('pine_bark_diffuse.jpg'), tex('pine_bark_nor_gl.jpg', false), bushy('fir_twigs.png'), tex('birch_bark.jpg'), tex('aspen_twig.png')]);
  const trunkM = new THREE.MeshStandardMaterial({ name: 'bark', map: bark, normalMap: barkN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: .92, color: 0xb9a99a }), woodM = new THREE.MeshStandardMaterial({ name: 'sticks', color: 0x3a2f27, roughness: .95 });
  const needleM = leafy(new THREE.MeshStandardMaterial({ name: 'needles', map: twigs, alphaTest: .3, roughness: .62, color: 0xa3b07e }), .55), birchM = new THREE.MeshStandardMaterial({ name: 'birch', map: birch, roughness: .75, color: 0xe6e0d4 }), goldM = leafy(new THREE.MeshStandardMaterial({ name: 'gold', map: gold, alphaTest: .35, roughness: .5, color: 0xffffff }), .95);
  const firs = [{ seed: 11, tall: 27, radius: .36, live: 8.5, reach: 3.6 }, { seed: 23, tall: 23, radius: .27, live: 6.5, reach: 3.1 }, { seed: 37, tall: 31, radius: .46, live: 11, reach: 4.2, whorl: 7 }, { seed: 41, tall: 9, radius: .11, live: .9, reach: 1.9, rise: .38, twig: .7, dead: 4 }].map(fir), asp = [{ seed: 5, tall: 14, radius: .13, live: 4.5, reach: 2.4, twigs: 900 }, { seed: 8, tall: 11, radius: .10, live: 3.0, reach: 2.0, twigs: 760 }].map(aspen);
  return [...firs.map(f => [{ geometry: f.trunk, material: trunkM }, { geometry: f.wood, material: woodM }, { geometry: f.leaves, material: needleM }]), ...asp.map(f => [{ geometry: f.trunk, material: birchM }, { geometry: f.wood, material: woodM }, { geometry: f.leaves, material: goldM }])];
}
const colour = (r, g, b) => new THREE.Color().setRGB(r, g, b);
/** Small plants, stones and dead wood on the floor of the wood, inside `area` and where `keep` says. */
export async function undergrowth(scene, area, keep, k = 1) {
  const [fern, sorrel, weed, nettle, cel, rock, debris, dry, stump, roots, log] = await Promise.all(['fern_02', 'shrub_sorrel_01', 'weed_plant_02', 'nettle_plant', 'celandine_01', 'rock_moss_set_02', 'bark_debris_01', 'dry_branches_medium_01', 'tree_stump_01', 'pine_roots', 'dead_tree_trunk'].map(model));
  const green = (m, through, c) => once('g' + m.list[0].material.uuid, () => { const q = m.list[0].material.clone(); q.color.setHex(c); q.alphaTest = .45; q.metalness = 0; return leafy(q, through); });
  const off = (x, z) => Math.abs(x - pathX(z)), wet = (x, z) => Math.abs(z - streamZ(x)), land = (x, z, d = .7, w = 2.9) => off(x, z) > d && wet(x, z) > w && keep(x, z), put = (list, f) => { list.forEach((s, i) => f(s, i)); return list; };
  const F = green(fern, .8, 0xd8e6a8), fk = fern.list.map(p => [part(p, F)]); scatter(scene, fk, put(spots(101, 520 * k, area, .42, (x, z) => land(x, z, .75) && noise(x * .35, z * .35) > .38), s => { s.kind = (s.r * fk.length) | 0; s.s = mix(.75, 1.7, s.r2); s.tilt = (s.r - .5) * .3; const b = mix(.75, 1.15, s.r2); s.c = colour(b * mix(.9, 1.25, s.r), b, b * .8); }), 'fern');
  const S = green(sorrel, .9, 0xdff0a0), sk = sorrel.list.slice(1, 6).map(p => [part(p, S)]); scatter(scene, sk, put(spots(102, 3600 * k, area, .10, (x, z) => land(x, z, .55) && noise(x * .8 + 9, z * .8) > .42), s => { s.kind = (s.r * sk.length) | 0; s.s = mix(1.5, 3.0, s.r2); }), 'sorrel');
  const Wd = green(weed, .8, 0xcfe09a), wk = weed.list.map(p => [part(p, Wd)]); scatter(scene, wk, put(spots(103, 900 * k, area, .16, (x, z) => land(x, z, .45, 2.7)), s => { s.kind = (s.r * wk.length) | 0; s.s = mix(1.1, 2.2, s.r2); }), 'weed');
  const N = green(nettle, .8, 0xd2e2a2), nk = nettle.list.filter(p => /medium|tall/.test(p.name)).map(p => [part(p, N)]); scatter(scene, nk, put(spots(104, 420 * k, area, .2, (x, z) => land(x, z, .9) && noise(x * .5 + 4, z * .5 + 2) > .55), s => { s.kind = (s.r * nk.length) | 0; s.s = mix(1.6, 3.2, s.r2); }), 'nettle');
  const Ce = green(cel, .8, 0xe2eeb0), ck = cel.list.map(p => [part(p, Ce)]); scatter(scene, ck, put(spots(105, 160 * k, area, .4, (x, z) => land(x, z, .5)), s => { s.kind = (s.r * ck.length) | 0; s.s = mix(1, 1.7, s.r2); }), 'celandine');
  const rm = rock.list[0].material; rm.roughness = .85; const rk = rock.list.filter(p => !/13|11/.test(p.name)).map(p => [part(p, rm)]); scatter(scene, rk, put(spots(106, 70 * k, area, 1.1, (x, z) => land(x, z, 1.1, 2.0)), s => { s.kind = (s.r * rk.length) | 0; s.s = mix(.2, .75, s.r2 ** 2); s.y -= .08 * s.s; }), 'rock');
  const dk = debris.list.map(p => [part(p)]); scatter(scene, dk, put(spots(107, 420 * k, area, .15, (x, z) => land(x, z, .1)), s => { s.kind = (s.r * dk.length) | 0; s.s = mix(.6, 1.3, s.r2); s.y += .015; }), 'bark'); const yk = dry.list.map(p => [part(p)]); scatter(scene, yk, put(spots(108, 150 * k, area, .3, (x, z) => land(x, z, .3)), s => { s.kind = (s.r * yk.length) | 0; s.s = mix(.7, 1.5, s.r2); s.y += .05; }), 'twigs');
  return { stump: part(stump.list[0]), log: part(log.list[0]), roots: roots.list.map(p => part(p)) };
}
// ---------------------------------------------------------------------------------------------- the stream
export async function stream(scene, x0, x1) {
  const step = .25, n = Math.round((x1 - x0) / step), b = new Build(); for (let k = 0; k <= n; k++) { const x = x0 + k * step; for (let j = 0; j <= 14; j++) { const z = streamZ(x) + (j / 14 - .5) * 9; b.v([x, waterY(x), z], [0, 1, 0], x, z); } } for (let k = 0; k < n; k++) for (let j = 0; j < 14; j++) { const q = k * 15 + j; b.i.push(q, q + 1, q + 15, q + 1, q + 16, q + 15); }
  const m = waterMaterial();
  const w = new THREE.Mesh(b.geometry(), m); w.name = 'water'; scene.add(w);
  const [boulder, stone, rock] = await Promise.all(['namaqualand_boulder_03', 'stone_01', 'rock_moss_set_02'].map(model)), pebble = [1, 2, 3].map(s => { const g = round(3), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), r = 1 + .30 * fbm(x * 1.1 + s * 9, z * 1.1 + y, 2); p.setXYZ(k, x * r * 1.15, y * r * .62, z * r * .88); } g.computeVertexNormals(); return g; });
  const pm = pebbleMaterial();
  const R = rng(77), list = spots(110, 5200, [x0 + 2, x1 - 2, -17, -7], .055, (x, z, r) => Math.abs(z - streamZ(x)) < 3.3 * (.75 + .25 * r()));
  const tones = [[.30, .28, .26], [.42, .37, .31], [.20, .20, .21], [.52, .47, .40], [.36, .27, .21], [.27, .30, .31]]; for (const s of list) { s.kind = (s.r * 3) | 0; s.s = mix(.022, .085, s.r2 ** 2.4) * (s.r > .985 ? 1.9 : 1); s.y += s.s * .18; s.tilt = R.range(-.4, .4); s.roll = R.range(-.4, .4); const t = tones[(R() * 6) | 0], q = R.range(.7, 1.2); s.c = colour(t[0] * q, t[1] * q, t[2] * q); } scatter(scene, pebble.map(g => [{ geometry: g, material: pm }]), list, 'pebble');
  return { boulder: part(boulder.list[0]), rocks: rock.list.map(p => part(p)) };
}
// ---------------------------------------------------------------------------------------------- the meadow
/** Tall grass over `keep`, near the camera dense and fine, far away broad and thin. The wind runs over it in waves: every tuft
 *  is an instance that leans by its own matrix. (Bending the shared mesh would look the same but make the engine build the
 *  whole scene again for every frame.) `mix` tufts stand in one cell, each with a sway of its own. */
export class Meadow {
  constructor(scene, layers, seed = 1) {
    this.material = leafy(new THREE.MeshStandardMaterial({ name: 'grass', color: new THREE.Color().setRGB(.80, .74, .78), vertexColors: true, roughness: .55 }), .6); this.sets = []; this.count = 0;
    layers.forEach((L, li) => {
      const live = L.live !== false, per = L.mix || (live ? 2 : 1), kinds = []; for (let k = 0; k < L.kinds; k++) kinds.push(new Grass({ seed: seed * 100 + li * 10 + k + 1, ...L.grass, blades: Math.round(L.grass.blades / per) }));
      const R = rng(seed * 7 + li), spots = kinds.map(() => []), [x0, x1, z0, z1] = L.area, st = L.grass.size * (L.pitch || .92);
      for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) { const px = x + R.range(-.12, .12) * st, pz = z + R.range(-.12, .12) * st; if (!L.keep(px, pz)) continue; let k = (R() * kinds.length) | 0; for (let q = 0; q < per; q++, k = (k + 1 + ((R() * (kinds.length - 1)) | 0)) % kinds.length) { const spot = [px, pz, R(), R() * TAU, R.range(.7, 1.3)]; if (!L.hide?.(px, pz)) spots[k].push(spot); } }
      kinds.forEach((g, k) => { const mine = spots[k]; if (!mine.length) return; this.count += mine.length; const im = new THREE.InstancedMesh(g.g, this.material, mine.length), rows = mine.map(([x, z, r, ph, soft], j) => {
        const e = .4, w = smooth(.35, .7, noise(x * .13 + 5, z * .17)), u = smooth(.5, .8, noise(x * .31, z * .27 + 9)); im.setColorAt(j, colour(mix(1.05, .62, w) * mix(1, 1.12, u), mix(1, .85, w) * mix(1, .78, u), mix(1, .7, w) * mix(1, .75, u)));
        return { x, y: ground(x, z), z, sx: (ground(x + e, z) - ground(x - e, z)) / (2 * e), sz: (ground(x, z + e) - ground(x, z - e)) / (2 * e), h: mix(.78, 1.18, noise(x * .22, z * .22)) * mix(.9, 1.1, r), ph, soft, at: TAU * (x * .16 + z * .05 + 1.3 * fbm(x * .06, z * .06, 2)) }; });
        im.name = `grass${li}_${k}`; im.frustumCulled = false; scene.add(im); const set = { im, rows, live }; this.lean(set, 0, 1); this.sets.push(set); }); });
  }
  lean({ im, rows }, t, force) {
    const M = im.instanceMatrix.array; rows.forEach((s, j) => { const gust = force * (.22 + .46 * Math.pow(.5 + .5 * Math.sin(s.at - t * 1.6), 2)), sway = .62 * ((.06 + .55 * gust) * s.soft + .10 * Math.sin(t * 2.6 + s.ph) * (.3 + gust) + .03 * Math.sin(t * 6.1 + s.ph * 3)), a = sway, b = .25 * sway + .04 * Math.sin(t * 1.9 + s.ph * 2) * (.3 + gust), h = s.h / Math.hypot(1, a, b); M.set([1, s.sx, 0, 0, a * h, h, b * h, 0, 0, s.sz, 1, 0, s.x, s.y, s.z, 1], j * 16); }); im.instanceMatrix.needsUpdate = true;
  }
  wind(t, force = 1) { for (const s of this.sets) if (s.live) this.lean(s, t, force); }
}
/** The lake: a dark mirror with small waves. */
export function lake(scene, wave = 1) {
  const m = lakeMaterial(wave);
  const g = new THREE.PlaneGeometry(6000, 3200, 1, 1); g.rotateX(-Math.PI / 2); const w = new THREE.Mesh(g, m); w.position.set(0, LAKE, -1700); w.name = 'lake'; scene.add(w); return w;
}
/** Ridges behind the lake, each a strip of rock and wood; the air in front of them does the rest. */
export function mountains(scene) {
  const make = (seed, z, high, rough, col, wide) => { const b = new Build(), nx = 300, nz = 26, H = (x, d) => { const r = 1 - Math.abs(fbm(x * rough + seed, d * 1.3 + seed, 6)) * 1.5; return high * Math.max(0, .18 + .95 * r * (.55 + .5 * fbm(x * rough * .35 + seed * 3, seed, 3))) * Math.sin(Math.PI * clamp(d * .5 + .02)); }; for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const x = (k / nx - .5) * wide, d = j / nz, y = LAKE - 8 + H(x, d), e = wide / nx, ez = high * 2.2 / nz, n = [H(x - e, d) - H(x + e, d), 2 * e, (H(x, Math.max(0, d - 1 / nz)) - H(x, Math.min(1, d + 1 / nz))) * e / ez * -1], l = Math.hypot(...n), s = smooth(.55, .85, y / high + .12 * fbm(x * .02, d * 9)); b.v([x, y, z - d * high * 2.2], n.map(v => v / l), 0, 0, [mix(col[0], .34, s), mix(col[1], .37, s), mix(col[2], .43, s)]); } for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const q = j * (nx + 1) + k; b.i.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); } const m = new THREE.Mesh(b.geometry(), new THREE.MeshStandardMaterial({ name: 'rock', vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.name = 'ridge' + seed; scene.add(m); };
  make(3, -820, 95, .0032, [.05, .075, .045], 3200); make(7, -1500, 330, .0019, [.085, .095, .095], 5200); make(12, -2400, 700, .0011, [.12, .13, .15], 7600);
}
export { fbm };
