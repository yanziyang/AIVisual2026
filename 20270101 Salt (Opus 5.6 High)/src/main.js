import * as THREE from 'three';
import { Stage, FPS, W, H, U } from './stage.js';
import { makeChest } from './chest.js';
import { apply } from './three-capture.js';
import { loadSurface } from './surface.js';
import { makeFilm } from './film.js';
try {
  const stage = new Stage(), chest = makeChest(), table = await (await fetch('surface/surface.json')).json(), size = +new URLSearchParams(location.search).get('atlas') || 2048;
  const code = loadSurface(THREE, stage.r, table, { unit: 1000, size }), skin = { ...(await apply(THREE, chest, null, { unit: 1000, closeups: [['lock p', 'lock s', 'lock hasp']], code })) }; skin.code = code; skin.set = code.set; chest.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const shots = makeFilm(stage, chest, skin); let at = 0; for (const s of shots) { s.from = at; at += s.n; } const total = at; let now = null;
  const go = (s) => { if (now === s) return s.live; now?.live.leave?.(); s.live ??= s.make(); s.live.enter?.(); now = s; return s.live; };
  const post = async (url) => { const b = stage.pixels(); await fetch(url, { method: 'POST', body: b }); };
  window.film = () => ({ total, shots: shots.map((s) => ({ id: s.id, from: s.from, n: s.n })) });
  window.still = async (id, t, n = 6, name = `${id}-${t}`) => { const s = shots.find((q) => q.id === id), t0 = performance.now(); stage.frame(go(s), t * FPS, n || s.samples, s.from + Math.round(t * FPS)); await post(`/shot?name=${name}&w=${W}&h=${H}`); return `${name} ${((performance.now() - t0) / 1000).toFixed(1)} s`; };
  window.renderFrames = async (a, b, k) => { for (let f = a; f < b; f++) { const s = shots.find((q) => f < q.from + q.n); stage.frame(go(s), f - s.from, Math.max(2, Math.round(s.samples * k)), f); await post('/frame'); } };
  Object.assign(window, { stage, chest, skin }); window.READY = true;
} catch (e) { window.FAILED = e.stack || String(e); }
// Plain studio pictures of the chest for the page, from the cameras of the painted views: portrait(name, yaw, pitch, years 0..1, silt)
window.portrait = async (name, yaw, pitch, wear, silt = 0, n = 12) => {
  const chest = window.chest, skin = window.skin; window.studio ??= (() => { const s = new THREE.Scene(), k = new THREE.DirectionalLight('#fff', 1.5); s.background = new THREE.Color('#d2d2d2'); s.add(new THREE.HemisphereLight('#fff', '#bbb', 2.3), k, k.target); k.position.set(-1.5, 3, 3); return s; })();
  chest.removeFromParent(); window.studio.add(chest); chest.visible = true; chest.position.set(0, 0, 0); chest.rotation.set(0, 0, 0); chest.scale.setScalar(1); chest.getObjectByName('lid').rotation.x = 0; chest.updateMatrixWorld(true); skin.set('wear', { amount: wear }); skin.set('grime', { amount: silt }); skin.code.brush.clear(window.stage.r);
  const pts = [], v = new THREE.Vector3(); chest.traverse((m) => { if (m.isMesh && m.visible && !m.isInstancedMesh) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 7) pts.push(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).clone()); } });
  const cam = new THREE.PerspectiveCamera(24, 1, .05, 50), a = yaw * Math.PI / 180, e = pitch * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), at = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), half = Math.tan(12 * Math.PI / 180); let d = 2.8;
  for (let i = 0; i < 6; i++) { cam.position.copy(dir).multiplyScalar(d).add(at); cam.lookAt(at); cam.updateMatrixWorld(true); const b = new THREE.Box2(); for (const q of pts) { v.copy(q).project(cam); b.expandByPoint(v); } const mid = b.getCenter(new THREE.Vector2()), w = b.getSize(new THREE.Vector2()); at.addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), mid.x * half * d).addScaledVector(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), mid.y * half * d); d *= Math.max(w.x, w.y) / 2 / .86; }
  U.uMode.value = 0; U.uFog.value.set(0, 0, 0, 0); U.uCaus.value = 0; U.uFlash.value = 0; U.uLampCol.value.set(0, 0, 0, .95); window.stage.look.tint.set(1, 1, 1); window.stage.look.lift.set(0, 0, 0); Object.assign(window.stage.look, { exposure: .9, bloom: 0, sat: .94, vignette: 0, fade: 0, white: 0 });
  window.stage.frame({ scene: window.studio, update() { const c = window.stage.cam; c.position.copy(dir).multiplyScalar(d).add(at); c.up.set(0, 1, 0); c.lookAt(at); c.fov = 24; c.userData.lens = 0; } }, 0, n, 1); await fetch(`/shot?name=${name}&w=${W}&h=${H}`, { method: 'POST', body: window.stage.pixels() }); return name;
};
