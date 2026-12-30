// The shots: what is in front of the camera, how it is lit, and how the camera moves.
import * as THREE from 'three';
import * as world from './world.js';
import { Sky, stars } from './sky.js';
import { curve, mix, mix3, smooth, clamp, ease, noise, fbm, rng, TAU } from './util.js';
import { elk } from './elk.js';
import { cabin, lantern } from './cabin.js';
import { motes, seeds, fireflies, geese, meteor } from './small.js';
import CUT from './cut.json';
export const FPS = CUT.fps;
const V = (x, y, z) => new THREE.Vector3(x, y, z), { ground } = world;
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
/** Sun or moon. */
function sunLight(scene, d, color, power, size = .53) { const l = new THREE.DirectionalLight(new THREE.Color().setRGB(...color), power); l.position.set(d[0] * 100, d[1] * 100, d[2] * 100); l.target.position.set(0, 0, 0); l.userData.angularDiameter = size; scene.add(l, l.target); return l; }
const setSky = (scene, t) => { scene.environment = t; scene.background = t; };
/** Moves the camera along keys [t, x, y, z, tx, ty, tz, fov]; heights are above the ground when `over`. A little breath of the hand. */
function mover(cam, keys, { shake = .006, over = false } = {}) { return t => { const k = curve(keys, t), s = shake; cam.position.set(k[0] + s * fbm(t * .9, 1, 3), k[1] + (over ? ground(k[0], k[2]) : 0) + s * fbm(t * 1.1, 5, 3), k[2]); cam.up.set(.006 * fbm(t * .5, 9, 2), 1, 0); cam.lookAt(k[3] + s * 3 * fbm(t * .7, 12, 3), k[4] + (over ? ground(k[3], k[5]) : 0) + s * 3 * fbm(t * .8, 17, 3), k[5]); if (k[6]) { cam.fov = k[6]; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); }; }
const POST = { bloom: { intensity: .5 }, vignette: .35, filmGrain: 0, motionBlur: { amount: .5, max: 4, targetFps: 0 }, lensFlare: 0, chromaticAberration: 0 };
const MORNING = d => ({ sun: d, sunColor: [1, .74, .44], zenith: [.30, .52, .98], horizon: [1.05, .86, .62], ground: [.10, .09, .06], glow: [.9, 3.2, 14], clouds: { at: .05, soft: .4, cover: .5, lit: [2.6, 2.1, 1.5], shade: [.55, .60, .70], wisps: .3 }, aurora: 0 });
/** False on the sun's way to a camera at (cx, cz): nothing grows there from `from` metres on, so that the light gets through. */
const lane = (x, z, cx, cz, from) => { const d = cz - z; return d < from || Math.abs(x - (cx - d * .123)) > Math.min(2.7, .9 + .06 * d); };
/** Trees of the wood where the camera or its light needs them. */
async function wood(scene, { area, keep, n = 400, gap = 2.5, seed = 7, gold = .12, small = .12 }) { const kinds = await world.treeKinds(), list = world.spots(seed, n, area, gap, (x, z) => Math.abs(x - world.pathX(z)) > 1.6 && Math.abs(z - world.streamZ(x)) > 3.6 && z > -37 + 5 * fbm(x * .1, 3, 2) && keep(x, z)); for (const s of list) { s.kind = s.r < gold ? 4 + ((s.r2 * 2) | 0) : s.r > 1 - small ? 3 : (s.r2 * 3) | 0; s.s = mix(.85, 1.15, (s.r * 7) % 1); s.y -= .08; s.tilt = (s.r2 - .5) * .05; } world.scatter(scene, kinds, list, 'tree'); return list; }
const base = async (fov = 40) => { const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 16 / 9, .03, 9000); scene.add(camera); await world.palette(scene); return { scene, camera }; };


const air = (density, color, scattering, distance = 70, more = {}) => ({ type: 'exponentialHeight', density, heightFalloff: .05, height: 0, color, intensity: 1, maxOpacity: .98, volumetric: { scattering, anisotropy: .72, extinctionScale: 1.6, albedo: [1, .97, .9], distance }, ...more });
const GOLD = d => ({ sun: d, sunColor: [1, .56, .24], zenith: [.13, .24, .46], horizon: [1.15, .74, .42], ground: [.10, .07, .04], glow: [1.6, 5, 22], clouds: { at: .02, soft: .45, cover: .8, lit: [3.4, 1.75, .8], shade: [.38, .34, .42], wisps: .4 }, aurora: 0, fall: 4 });
/** Ground, lake, mountains, grass and the trees at the edge: all that the open shots share. `near` the camera's part of the meadow. */
async function open(scene, { near, clear = () => false, hide /* leaves tufts out, the others stay as they are */, seed = 1, trees = true, blades = 560, tall = .62 }) {
  const gm = await world.groundMaterial(); scene.add(world.terrain(gm, -26, 26, -100, -30, .3), world.terrain(gm, -120, 120, -230, -100, 1.6), world.terrain(gm, -120, -26, -100, -10, 1.6), world.terrain(gm, 26, 120, -100, -10, 1.6)); const water = world.lake(scene); world.mountains(scene);
  const [x0, x1, z0, z1] = near, inside = (x, z) => x > x0 && x < x1 && z > z0 && z < z1, shore = (x, z) => ground(x, z) > world.LAKE + .12, ok = (x, z) => shore(x, z) && !clear(x, z) && z < -36 - 1.5 * fbm(x * .3, 4, 2);
  const m = new world.Meadow(scene, [
    { area: near, keep: ok, hide, kinds: 6, grass: { size: 1.1, blades, height: tall, width: .0042, heads: .32, segs: 4 } },
    { area: [x0 - 22, x1 + 22, z0 - 30, z1 + 2], keep: (x, z) => ok(x, z) && !inside(x, z), hide, kinds: 4, grass: { size: 2.4, blades: 760, height: tall, width: .010, heads: .3, segs: 3 } },
    { area: [-110, 110, -190, -36], live: false, keep: (x, z) => ok(x, z) && !(x > x0 - 22 && x < x1 + 22 && z > z0 - 30 && z < z1 + 2), kinds: 3, grass: { size: 5, blades: 900, height: tall * 1.1, width: .028, heads: .25, segs: 2 } }], seed);
  if (trees) { const kinds = await world.treeKinds(), list = world.spots(31, 260, [-115, 115, -175, -30], 3.4, (x, z) => shore(x, z) && Math.abs(x - 2) > 24 + 10 * fbm(z * .05, 2, 2) + (z > -48 ? 0 : 4)); for (const s of list) { s.kind = s.r < .3 ? 4 + ((s.r2 * 2) | 0) : s.r > .85 ? 3 : (s.r2 * 3) | 0; s.s = mix(.8, 1.1, (s.r * 7) % 1); s.y -= .08; } world.scatter(scene, kinds, list, 'tree'); }
  return { meadow: m, water };
}
const put = (o, x, z, ry, s = 1, dy = -.04) => { o.position.set(x, ground(x, z) + dy, z); o.rotation.y = ry; o.scale.setScalar(s); return o; };

export const SHOTS = {
  // Nothing but the palette: makes the kernel and leaves it in the browser's cache.
  probe: { spp: 1, bounces: 2, async build() { const { scene, camera } = await base(40), S = dir(-7, 15), sky = new Sky(256, 3); setSky(scene, sky.paint(MORNING(S))); sunLight(scene, S, [1, .82, .58], 24); const floor = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: 0x996644 })); floor.position.set(0, 0, -5); scene.add(floor); return { scene, camera, exposure: 1, post: POST, fog: air(.01, [.1, .11, .1], .95) }; } },
  // 1. The floor of the wood: ferns against the low sun.
  wood: { spp: 2, bounces: 3, async build() {
    const { scene, camera } = await base(38), S = dir(-7, 15), sky = new Sky(2048, 3); setSky(scene, sky.paint(MORNING(S))); sunLight(scene, S, [1, .70, .38], 26);
    const gm = await world.groundMaterial(); scene.add(world.terrain(gm, -26, 26, -46, 20, .22)); await wood(scene, { area: [-45, 45, -60, 24], n: 330, keep: (x, z) => z < 17 && Math.abs(x) < 10 + (16 - z) * .55 && lane(x, z, .35, 8.6, 5) });
    await world.undergrowth(scene, [-11, 11, -9, 14], (x, z) => Math.abs(x) < 3.5 + (13 - z) * .4, .8); await world.stream(scene, -16, 16); const dust = motes(scene, { count: 500, seed: 4, box: [6, 2.4, 9], centre: [0, 1.3, 7] });
    const move = mover(camera, [[0, -1.02, .42, 11.6, -.8, 1.5, 0], [6, .55, .66, 8.2, -.1, 2.1, -8]], { over: true });
    return { scene, camera, exposure: .42, post: POST, fog: air(.0020, [.020, .027, .036], .95), update: t => { move(.95 + t * .842); /* already moving at the first frame */ dust(t); } };
  } },
  // 2. The stream, low over the water.
  stream: { spp: 2, bounces: 3, async build() {
    const { scene, camera } = await base(38), S = dir(-7, 15), sky = new Sky(2048, 3); setSky(scene, sky.paint(MORNING(S))); sunLight(scene, S, [1, .70, .38], 26);
    const gm = await world.groundMaterial(); scene.add(world.terrain(gm, -26, 26, -60, -2, .22)); await wood(scene, { area: [-45, 45, -60, 0], n: 260, keep: (x, z) => z < -3 });
    await world.undergrowth(scene, [-11, 11, -26, -5], () => true, .8); await world.stream(scene, -16, 16); const dust = motes(scene, { count: 260, seed: 5, box: [6, 2, 8], centre: [0, .8, -12] });
    const move = mover(camera, [[0, -2.6, .55, -7.2, .3, -.5, -12.5], [5, -.6, .28, -8.6, .8, -.2, -14]]);
    return { scene, camera, exposure: .4, post: POST, fog: air(.0024, [.020, .027, .036], .95), update: t => { move(.35 + t * .77); dust(t); } };
  } },
  // 3. Out of the wood: the meadow, the lake, and somebody at breakfast.
  meadow: { spp: 2, bounces: 3, async build() {
    const { scene, camera } = await base(40), S = dir(-13, 8), sky = new Sky(2048, 5); setSky(scene, sky.paint(GOLD(S))); sunLight(scene, S, [1, .60, .28], 20); const { meadow } = await open(scene, { near: [-9, 11, -66, -36], hide: (x, z) => z > -36 || Math.hypot(x + 1.2, z + 36.6) < 1.15 /* none at the lens */ });
    const E = await elk({ strands: 12000, thick: 2.2 }); put(E.root, 3.0, -56, 1.15, 1.12); scene.add(E.root); const fluff = seeds(scene, { count: 60, seed: 3, box: [14, 3, 16], centre: [1, ground(1, -48) + 1.6, -48], size: .016 }), skein = geese(scene, { count: 15, seed: 4, path: t => ({ p: [-38 + 8.5 * t, 17 + .3 * t, -112 - 3.3 * t], a: -1.2 }) });
    const move = mover(camera, [[0, -1.2, .75, -36.5, .8, 1.0, -56], [3.5, -.5, 1.5, -41.5, 1.4, 1.3, -58], [7, .2, 1.9, -45.6, 2.0, 1.5, -60]], { over: true });
    return { scene, camera, exposure: .3, post: POST, fog: air(.0004, [.80, .53, .37], .8, 120, { maxOpacity: .5 }), update: t => { move(t); meadow.wind(t); fluff(t); skein(t); const a = smooth(2.6, 4.4, t); E.pose(t + 2, { up: a, turn: -.85 * smooth(3.4, 4.8, t), ear: .3 * Math.sin(t * 5) * smooth(4.6, 5, t) * smooth(6, 5.4, t) }); } };
  } },
  // 4. Eye to eye.
  elk: { spp: 3, bounces: 3, async build() {
    const { scene, camera } = await base(24), S = dir(-13, 6.5), sky = new Sky(2048, 5); setSky(scene, sky.paint(GOLD(S))); sunLight(scene, S, [1, .56, .25], 20); const { meadow } = await open(scene, { near: [-5, 11, -66, -48] });
    const E = await elk({ strands: 62000, thick: 1.5 }); put(E.root, 3.0, -56, .75, 1.12); scene.add(E.root); const fluff = seeds(scene, { count: 46, seed: 8, box: [5, 2.2, 6], centre: [3.4, ground(3, -55) + 1.7, -54.6] });
    const y = ground(3, -56), move = mover(camera, [[0, 5.0, y + 1.55, -50.8, 3.7, y + 1.62, -55.2], [5, 4.3, y + 1.62, -51.4, 3.75, y + 1.72, -55.2]], { shake: .004 });
    return { scene, camera, exposure: .3, post: POST, fog: air(.0004, [.80, .53, .37], .8, 120, { maxOpacity: .5 }), update: t => { move(t); meadow.wind(t); fluff(t); E.pose(t + 3, { up: 1, turn: mix(.35, -.52, ease((t - .5) / 1.5)), lift: .1, ear: .45 * Math.sin(t * 9) * smooth(2.7, 2.9, t) * smooth(3.6, 3.2, t), ear2: -.35 * Math.sin(t * 8) * smooth(3.4, 3.6, t) * smooth(4.4, 4, t) }); }, dof: t => ({ focusDistance: camera.position.distanceTo(E.find(/^RigHead/).getWorldPosition(new THREE.Vector3())) - .15, fStop: 1.8, sensorWidth: 36 }) };
  } },
  // 5. A day ends in five seconds.
  dusk: { spp: 2, bounces: 2, fogMemory: 2 /* the light goes faster than the engine forgets the old air (8) */, async build() { return night({ lapse: true }); } },
  // 6. Somebody is at home.
  night: { spp: 4, bounces: 4, async build() { return night({}); } },
};
/** As dark as a light may get: the engine goes on with a light's last power when it is set to nothing. */
const DIM = 1e-5;
const KEYS = [ // elevation of the sun, zenith, horizon, sunColor, glow, clouds lit, shade, band, sun power
  [0, 9.5, [.12, .21, .42], [1.1, .66, .36], [1, .50, .20], [1.5, 5, 24], [3.2, 1.5, .62], [.34, .29, .38], [0, 0, 0], 16],
  [1.7, 3, [.075, .10, .26], [1.0, .38, .20], [1, .30, .09], [1.3, 3.4, 12], [2.9, .82, .34], [.20, .13, .23], [.5, .12, .05], 5],
  [2.9, -4, [.018, .022, .085], [.30, .11, .15], [.9, .25, .16], [.45, .3, 0], [.75, .17, .19], [.050, .035, .085], [.28, .05, .06], 0],
  [3.5, -7, [.0085, .0125, .052], [.085, .052, .092], [.6, .18, .18], [.1, .05, 0], [.15, .055, .085], [.018, .016, .036], [.07, .017, .026], 0],
  [4.2, -11, [.0026, .0046, .0175], [.0155, .019, .042], [.2, .1, .2], [.01, 0, 0], [.020, .0155, .030], [.006, .007, .0145], [.012, .004, .008], 0],
  [5, -14, [.0011, .0021, .0072], [.0050, .0080, .016], [.2, .1, .2], [0, 0, 0], [.006, .007, .011], [.0025, .0032, .006], [0, 0, 0], 0]];
/** The cabin by the lake, from the last sun into the night (`lapse`), or in the night. */
async function night({ lapse }) {
  const { scene, camera } = await base(36), place = { x: 6.2, z: -66, ry: -.42 }, sky = new Sky(1024, 9), moonD = dir(-24, 21), { meadow } = await open(scene, { near: [-9, 12, -70, -46], seed: 4, blades: 480, tall: .5, clear: (x, z) => { const c = Math.cos(place.ry), s = Math.sin(place.ry), dx = x - place.x, dz = z - place.z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < 3.6 && v > -2.7 && v < 4.2 || Math.abs(u) < .8 && v > 0 && v < 12; } });
  const C = await cabin(); C.group.position.set(place.x, ground(place.x, place.z) + .22, place.z); C.group.rotation.y = place.ry; scene.add(C.group); const sun = sunLight(scene, dir(-16, 5), [1, .5, .2], lapse ? 16 : DIM), moon = sunLight(scene, moonD, [.62, .76, 1], lapse ? DIM : .05, 1.2), st = stars(5200, 5); scene.add(st);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ name: 'moon', color: 0, emissive: new THREE.Color().setRGB(.85, .92, 1), emissiveIntensity: 1.2 })); disc.position.set(...moonD.map(v => v * 2900)); disc.scale.setScalar(36); disc.lookAt(0, 0, 0); scene.add(disc); const E = await elk({ strands: 12000, thick: 2.2 }); put(E.root, -1.6, -60.5, 1.9, 1.12); scene.add(E.root);
  const flies = fireflies(scene, { count: 60, seed: 6, power: 30, place: R => { const x = R.range(-7, 6), z = R.range(-63, -49); return [x, ground(x, z) + R.range(.35, 1.5), z]; } });
  const at = (az, el) => dir(az, el).map(v => v * 2600), star = lapse ? null : meteor(scene, { a: at(16, 29), b: at(-4, 17), from: 5.9, long: .9, width: 1.5, power: 9 });
  const move = lapse ? mover(camera, [[0, -3.4, 2.5, -45, -.5, 2.7, -66], [6, -2.8, 3.1, -46.4, .2, 4.0, -66]], { over: true, shake: .002 }) : mover(camera, [[0, -2.6, 1.0, -51.0, 3.2, 1.5, -66], [4, -2.2, 1.5, -50.4, 2.4, 2.6, -66], [9, -1.8, 2.3, -48.6, 1.2, 5.4, -66]], { over: true });
  const look = t => { const k = curve(KEYS.map(q => q.slice(0, 2).concat(q.slice(2).flat())), t), a = (i, n = 3) => k.slice(i, i + n), d = dir(lapse ? -9 : -16, k[0]); return { d, power: k[22] ?? 0, L: { sun: d, zenith: a(1), horizon: a(4), sunColor: a(7), glow: a(10), clouds: { at: .04, soft: .45, cover: .85, lit: a(13), shade: a(16), wisps: .35 }, ground: [.02 * k[4], .02 * k[5], .02 * k[6]], band: a(19), aurora: 0, time: t } }; };
  const paint = (t, au) => { const q = look(t); q.L.aurora = au; q.L.time = t * 2.2; setSky(scene, sky.paint(q.L)); return q; }; let last = -1; if (!lapse) paint(5, .05);
  return { scene, camera, post: POST, exposure: 6, exposureAt: lapse ? t => curve([[0, .3], [1.7, .45], [2.9, 1.7], [3.5, 4.3], [4.2, 9.5], [5, 16]], t)[0] : () => 18, fog: air(.0008, [.004, .006, .011], .8, 90, { maxOpacity: .4 }),
    fogAt: lapse ? t => { const k = look(t).L; return air(.0004, k.horizon.map(v => v * .7), .8, 90, { maxOpacity: .45 }); } : undefined,
    update: t => { move(t); meadow.wind(t * (lapse ? 2.2 : 1), .8); const on = lapse ? smooth(2.0, 2.9, t) : 1; C.set(95 * on + .001, t); flies(t, lapse ? smooth(3.4, 4.6, t) : 1); E.pose(t + 1, { up: lapse ? 0 : smooth(2, 3.6, t), turn: lapse ? 0 : -.5 * smooth(3, 4.4, t) }); if (!lapse && t !== last) { const q = look(5); q.L.aurora = .05 * (1 + .25 * Math.sin(t * .9)); q.L.time = 13 + t * 2.2; setSky(scene, sky.paint(q.L)); last = t; } if (lapse && t !== last) { const q = paint(t, .05 * smooth(3.9, 5.4, t)); sun.position.set(...q.d.map(v => v * 100)); sun.intensity = Math.max(DIM, q.power); sun.color.setRGB(...q.L.sunColor); moon.intensity = Math.max(DIM, .05 * smooth(3.4, 4.8, t)); last = t; } star?.(t, camera.position); const up = lapse ? smooth(3, 4.4, t) : 1; st.position.y = up ? 0 : -40; st.scale.setScalar(up ? 1 : 1e-4); st.children.forEach(o => { o.userData.e ??= o.material.emissiveIntensity; o.material.emissiveIntensity = o.userData.e * up; }); disc.visible = !lapse; } };
}
