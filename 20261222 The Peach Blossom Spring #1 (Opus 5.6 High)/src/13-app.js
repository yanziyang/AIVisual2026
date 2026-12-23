// Start-up, frame loop, controls.
const $ = id => document.getElementById(id), args = new URLSearchParams(location.search);
const App = (() => {
  let renderer, scene, cam, t = 0, playing = false, started = false, rate = 1, vol = 1, subs = true, scale = 1, lookY = 0, lookP = 0, lastLook = -99, drag = null, last = 0, frames = 0, hud = false, petalMesh, idleAt = 0, seekDrag = false;
  const ms = [], keysDown = {};
  const mix = (a, b, f) => a.map((v, i) => lerp(v, b[i], f)), fade = (a, b, f) => a.map((v, i) => v * pow(b[i] / v, f)); // fade: even steps to the eye
  function light(t) {
    const m = Film.mood(t), h = Film.hour(t), a = (h - 12) / 12 * PI, dir = [sin(a) * .96, cos(a) * .86 + .06, -cos(a) * .5 - .16], l = hypot(...dir), s = dir.map(v => v / l), up = s[1], day = smooth(-.12, .26, up), night = 1 - smooth(-.46, .26, up), low = 1 - smooth(.05, .62, up), moon = [-s[0] * .8, max(.25, abs(up) * .8), -.62], ml = hypot(...moon), mo = moon.map(v => v / ml);
    const isDay = up > -.02, k = isDay ? smooth(-.01, .20, up) : smooth(-.02, -.22, up);
    U.uSun.value.set(...(isDay ? s : mo)); U.uSunDisc.value.set(...s); U.uMoon.value.set(...mo); if (isDay && s[1] < .12) U.uSun.value.setY(.12).normalize();
    const sc = isDay ? mix([1, .90, .74], [1, .50, .24], low * low) : [.36, .50, .80]; U.uSunC.value.set(...sc).multiplyScalar((isDay ? m[7] : .34) * k * lerp(1, .8, low));
    const dusk = low * (1 - night) * day * smooth(262, 266, t) * (1 - smooth(283, 290, t)), nz = [.012, .022, .05], nh = [.030, .045, .075], zen = fade(mix(m.slice(4, 7), [.22, .30, .50], dusk * .6), nz, night), hor = fade(mix(m.slice(1, 4), [1.05, .58, .36], dusk * .75), nh, night), fog = fade(mix(m.slice(1, 4), [.86, .58, .44], dusk * .6), [.022, .034, .055], night);
    U.uZen.value.set(...zen); U.uHor.value.set(...hor); U.uFogC.value.set(...fog); const fs = (isDay ? m[7] * .15 * k : .01); U.uFogS.value.set(sc[0] * fs, sc[1] * fs, sc[2] * fs);
    const am = m[8] * lerp(1, .85, night); U.uAmbT.value.set(...mix(zen, hor, .45)).multiplyScalar(am * 1.02); U.uAmbB.value.set(hor[0] * .30 + .03 * (1 - night), hor[1] * .31 + .03 * (1 - night), hor[2] * .22 + .01 * (1 - night)).multiplyScalar(am * .92);
    U.uFog.value.set(m[0] * lerp(1, 1.25, night), .045, 3, 1); U.uCloud.value = m[10]; U.uPetal.value = m[11]; U.uNight.value = night; U.uSkyT.value = t * 1.2 + h * 9; U.uCaveL.value.set(1, 1);
    U.uLamp.value.set(13.9, .55 + .78, -146.2, night * .75 * (1 + .06 * sin(t * 13) + .05 * sin(t * 21.7)) * gate(t, 262, 284, 1)); Mats.cave.uniforms.uGlow.value = .30 * gate(t, 60, 105, 6);
    const p = Post.u; p.expo.value = m[9] * lerp(1, 1.9, night); p.glow.value = .10 + .22 * gate(t, 139, 145, 4) + .05 * night; p.time.value = t; p.ink.value = smooth(END - 7, END - .5, t) * .92; U.uWind.value = 1;
  }
  const skip = {};
  let odd = 0, shZone = -1;
  function draw(whole = true) { // whole: redraw shadow and mirror completely; while playing they are shared out over frames
    odd ^= 1; const user = true;
    const p = Film.pose(t); cam.position.set(p.x, p.y, p.z); cam.rotation.set(clamp(p.pitch + (user ? lookP : 0), -1.35, 1.4), p.yaw + (user ? lookY : 0), p.roll, 'YXZ'); cam.updateMatrixWorld();
    U.uCam.value.copy(cam.position); U.uT.value = t; light(t);
    const z = p.z, out = z > -47, inn = z < -7, cave = z < -7 && z > -55; for (const m of Land.outer) m.visible = out; for (const m of Land.inner) m.visible = inn; Boat.update(t, cam); People.update(t, cam);
    Plants.lod(cam.position, 1); for (const m of Plants.meshes) { const u = m.userData; u.side = u.z > -1.5 ? out : u.z < -61 ? inn : z > -5 || z < -57; m.visible = u.side = u.side && u.near && !(t > 428 && u.sp === 'peach' && u.z > -10); }
    const all = scene.children, movers = Land.movers || []; Mats.tree.uniforms.uKeep.value = .34; Plants.lod(cam.position, .34); if (!cave) for (const m of Plants.meshes) if (m.userData.tree) m.visible = m.visible && m.userData.d < (out ? 58 : 95);
    if (!skip.shadow) { const zone = z > -40 ? 0 : 1; Post.shadow(scene, cam, U.uSun.value, zone ? 62 : 42, zone ? 42 : 24, shadowList, whole || zone !== shZone ? 1 : 4); shZone = zone; }
    for (const m of Plants.meshes) m.visible = m.userData.side && m.userData.near;
    if (!cave && !skip.mirror && (whole || odd)) { const hid = []; for (const m of hideInMirror) if (m.visible) { m.visible = false; hid.push(m); } Plants.lod(cam.position, .24); Mats.tree.uniforms.uKeep.value = .24; const c0 = U.uCam.value; Post.mirror(scene, cam); hid.forEach(m => m.visible = true); }
    Mats.tree.uniforms.uKeep.value = 1; Plants.lod(cam.position, 1); if (petalMesh) petalMesh.visible = !cave && U.uPetal.value > .01;
    if (skip.grass) for (const m of Plants.meshes) if (!m.userData.tree) m.visible = false; if (skip.trees) for (const m of Plants.meshes) if (m.userData.tree) m.visible = false;
    Post.picture(scene, cam); Post.finish();
  }
  let shadowList = [], hideInMirror = [];
  function resize() { const w = innerWidth, h = innerHeight, dpr = min(devicePixelRatio || 1, 1.5), q = args.has('scale') ? +args.get('scale') : scale, H0 = min(h * dpr, 1080) * q, W0 = H0 * w / h; renderer.setSize(round(W0), round(H0), false); Post.size(round(W0), round(H0)); cam.aspect = w / h; cam.fov = 2 * Math.atan(Math.tan(29 * PI / 180) * max(1, 1.25 / cam.aspect)) * 180 / PI; cam.updateProjectionMatrix(); }
  async function load(step) {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, alpha: false, powerPreference: 'high-performance', depth: false, stencil: false }); renderer.autoClear = false; renderer.info.autoReset = false; scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true; cam = new THREE.PerspectiveCamera(58, 16 / 9, .07, 1500); cam.matrixWorldAutoUpdate = true;
    const T0 = performance.now(), log = [], go = async (f, name, fn) => { step(f); await new Promise(r => setTimeout(r, 0)); const a = performance.now(); fn(); log.push(name + ' ' + round(performance.now() - a)); };
    await go(.03, 'noise', Tex.noise); await go(.12, 'atlas', Tex.atlas); await go(.24, 'mats', () => { buildMats(); Post.init(renderer); resize(); }); await go(.27, 'grow', Plants.grow); await go(.38, 'ground', () => Land.ground(scene)); await go(.5, 'water', () => { Land.water(scene); Land.ridges(scene); Land.spring(scene); }); await go(.55, 'cliff', () => Land.cliff(scene)); await go(.66, 'village', () => Village.build(scene));
    await go(.74, 'people', () => { People.build(scene); Boat.build(scene); }); await go(.88, 'plants', () => { Land.plantOutside(scene); Village.plant(scene); Plants.build(scene); petalMesh = Land.petals(scene); });
    await go(.94, 'first frame', () => { scene.updateMatrixWorld(true); shadowList = scene.children.slice(); hideInMirror = scene.children.filter(m => m.material === Mats.blade && m.userData.sp !== 'reed' || [Mats.water, Mats.petal, Mats.smoke, Mats.fall].includes(m.material) || m.userData.noMirror); resize(); const culled = []; scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }); for (const s of [60, 100, 160, 230, 405]) { t = s; draw(); } culled.forEach(o => o.frustumCulled = true); t = 0; draw(); }); step(1); PBS.load = log.join(', ') + ', total ' + round(performance.now() - T0);
  }
  return { load, draw, skip, get t() { return t; }, set t(v) { t = clamp(v, 0, END); }, get cam() { return cam; }, get renderer() { return renderer; }, get scene() { return scene; }, look: (y, p) => { lookY = y; lookP = p; }, resize, setScale: s => { scale = s; resize(); }, get scale() { return scale; }, get lookY() { return lookY; }, get lookP() { return lookP; } };
})();
window.PBS = { ready: false, app: App, at(t, o = {}) { App.t = t; App.look(o.yaw || 0, o.pitch || 0); App.renderer.info.reset(); App.draw(!o.part); const i = App.renderer.info.render; return { t, calls: i.calls, ktris: round(i.triangles / 1000) }; } };

// GPU milliseconds per pass at time t, optionally with some meshes hidden: PBS.prof(44, m => m.userData.tree)
PBS.prof = async (t, hide, w = 1600, h = 900) => {
  const gl = App.renderer.getContext(), o = {}, G = Post.gpu, all = App.scene.children, saved = all.slice(); Post.size(w, h); PBS.at(t); if (hide) saved.forEach(m => { if (hide(m)) { m.layers.disableAll(); } });
  G.on = true; G.q = []; for (let i = 0; i < 6; i++) { PBS.at(t); await new Promise(r => requestAnimationFrame(r)); } G.on = false; await new Promise(r => setTimeout(r, 150));
  for (const [n, q] of G.q) { if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) (o[n] = o[n] || []).push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } saved.forEach(m => m.layers.enableAll()); for (const k in o) { o[k].sort((a, b) => a - b); o[k] = +o[k][o[k].length >> 1].toFixed(1); } return o;
};
