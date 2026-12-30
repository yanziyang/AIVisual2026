// The page that runs ThreeRT's own path tracer (renderer/web, WebAssembly + WebGPU) one film frame at a time.
// A shot is a plain three.js scene; PathTracedRenderer turns it into the engine's world.
import * as THREE from 'three';
import { PathTracedRenderer } from '@threert/three/path';
import { webEngine } from '@threert/web-engine';
import { SHOTS, FPS } from './shots.js';
import { smoother } from './edges.js';
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d);
const W = num('w', 1920), H = num('h', 1080), log = (...a) => console.log(...a);
const canvas = document.getElementById('view'); canvas.width = W; canvas.height = H;

/** What three.js has no word for, added to the descriptors on their way into the engine. */
function wrap(raw, extra) {
  return { ...raw,
    // "name~leaf0.8": light goes through it (src/engine/threert-film.patch); "name~thin": a sheet that does not bend light.
    material(id, d) { const m = /~leaf([\d.]+)/.exec(d.name); if (m && q.has('noleaf')) d.thinWalled = false; else if (m) { d.thinWalled = true; d.transmission = 0; d.ior = 1 + +m[1]; } else if (/~thin/.test(d.name)) d.thinWalled = true; raw.material(id, d); },
    environment(d) { if (extra.fog) d.fog = extra.fog; extra.env = d; raw.environment(d); },
  };
}
/** `?raster`: the same scene through three.js's own renderer, to look at the staging (and to show what the rays add). */
async function plain() {
  const def = SHOTS[q.get('shot') || Object.keys(SHOTS)[0]], t0 = performance.now(), { scene, camera, update, ...shot } = await def.build({ W, H, q, num }); log('built in', ((performance.now() - t0) / 1000).toFixed(1) + 's'); camera.aspect = W / H; camera.updateProjectionMatrix();
  scene.traverse(o => { const m = o.material; if (m?.name === 'ground') { m.vertexColors = false; m.color.setRGB(.10, .08, .045); m.needsUpdate = true; } }); // (its colours are weights that only the engine's code reads)
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; const read = document.createElement('canvas'); read.width = W; read.height = H; const g = read.getContext('2d');
  if (q.has('eye')) { const e = q.get('eye').split(',').map(Number); camera.position.set(...e); }
  window.film = { shot: { scene, camera, update }, async still(t, n, name) { update?.(t); if (q.has('eye')) { const e = q.get('eye').split(',').map(Number); camera.position.set(e[0], e[1], e[2]); camera.lookAt(e[3], e[4], e[5]); camera.fov = e[6] || 40; camera.updateProjectionMatrix(); } r.toneMappingExposure = (shot.exposureAt ? shot.exposureAt(t) : shot.exposure) * num('gain', 1); r.render(scene, camera); g.drawImage(canvas, 0, 0); await fetch(`/shot?name=${name}&w=${W}&h=${H}`, { method: 'POST', body: g.getImageData(0, 0, W, H).data }); return `${name} ${r.info.render.triangles} triangles, ${r.info.render.calls} calls`; } }; window.READY = true;
}
/** The kernel's pipelines take a driver minutes, and a browser makes them one after the other while the page stands still.
 *  Here every large one is asked for asynchronously, so that they are made side by side; until then an empty shader stands
 *  in for it, and `ready()` says when all are there. */
const warm = { line: [], busy: 0, next() { while (this.busy < num('side', 2) && this.line.length) { this.busy++; this.line.shift()().finally(() => { this.busy--; this.next(); }); } }, open: 0, made: 0, async ready() { while (warm.open) await new Promise(r => setTimeout(r, 50)); if (warm.bad) throw Error('pipeline: ' + warm.bad); } };
function sideBySide() {
  const real = new WeakMap(), size = new WeakMap(), D = GPUDevice.prototype, P = GPUComputePassEncoder.prototype, module = D.createShaderModule, make = D.createComputePipeline, set = P.setPipeline;
  D.createShaderModule = function (d) { d.code = d.code.replace(/if\s*\(!in_bounds && !auto_ae\)\s*\{\s*return;\s*\}/, ''); const mem = SHOTS[q.get('shot')]?.fogMemory; if (mem) d.code = d.code.replace('FOG_SAMPLES: f32 = 8.0', `FOG_SAMPLES: f32 = ${mem.toFixed(1)}`); const m = module.call(this, d); size.set(m, d.code.length); return m; };
  D.createComputePipeline = function (d) {
    if (d.layout === 'auto' || (size.get(d.compute.module) || 0) < 60000) return make.call(this, d);
    const entry = d.compute.entryPoint || 'main', stand = make.call(this, { layout: d.layout, compute: { module: module.call(this, { code: `@compute @workgroup_size(1) fn ${entry}() {}` }), entryPoint: entry } }), dev = this; warm.open++;
    warm.line.push(() => { const t0 = performance.now(); return dev.createComputePipelineAsync(d).then(p => { real.set(stand, p); warm.made++; log('pipeline', d.label, entry, JSON.stringify(d.compute.constants || {}), ((performance.now() - t0) / 1000).toFixed(1) + 's', (size.get(d.compute.module) / 1000 | 0) + 'k'); }, e => { warm.bad = d.label + ': ' + e.message; log('PIPELINE FAILED', warm.bad.slice(0, 1500)); }).finally(() => warm.open--); }); warm.next(); return stand; };
  P.setPipeline = function (p) { return set.call(this, real.get(p) || p); };
}
/** Says what the GPU refuses: a lost device or an error nobody caught would otherwise only be a black picture. */
function listen() { const ask = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (d) { const v = await ask.call(this, d); v.addEventListener('uncapturederror', e => { if ((listen.n = (listen.n || 0) + 1) < 6) log('GPU ERROR', e.error.message.slice(0, 1200)); }); v.lost.then(i => { log('GPU LOST', i.reason, i.message); window.FAILED = 'GPU lost: ' + i.message; }); return v; }; }
async function boot() {
  if (q.has('raster')) return plain();
  listen(); sideBySide(); const wasm = await import(new URL('./pkg/threert_web.js', location.href).href); await wasm.default();
  const raw = webEngine(wasm), extra = {}, engine = wrap(raw, extra); globalThis.__engine = engine;
  const def = SHOTS[q.get('shot') || Object.keys(SHOTS)[0]], shot = await def.build({ W, H, q, num });
  const { scene, camera } = shot; extra.fog = shot.fog; camera.aspect = W / H; camera.updateProjectionMatrix();
  const renderer = new PathTracedRenderer({ canvas: { width: W, height: H, style: {}, addEventListener() { }, removeEventListener() { } }, engine, look: 'preset', preset: 'cinematic', presetOverrides: { post: shot.post } });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMappingExposure = shot.exposure ?? 1;
  let started = false, tuned = false, spp = num('spp', def.spp ?? 2), bounces = num('bounces', def.bounces ?? 3);
  const read = document.createElement('canvas'); read.width = W; read.height = H; const g2 = read.getContext('2d', { willReadFrequently: true });
  /** One frame at shot time `t`; true pixels come back once the GPU has finished it. */
  async function frame(t, { warm = false } = {}) {
    shot.update?.(t); if (shot.exposureAt) renderer.toneMappingExposure = shot.exposureAt(t);
    if (shot.dof) camera.userData.dof = shot.dof(t); if (shot.fogAt) { extra.fog = shot.fogAt(t); if (extra.env && started) raw.environment({ ...extra.env, fog: extra.fog }); }
    renderer.render(scene, camera);
    if (tuned && started && extra.env) { tuned = false; raw.environment({ ...extra.env, fog: extra.fog }); }
    if (!started) { started = true; wasm.setRendering?.(JSON.stringify({ quality: num('scale', def.scale ?? .5), reconstruction: q.get('recon') || 'builtin' })); const t0 = performance.now(), info = JSON.parse(await wasm.start(canvas, W, H, '{}', num('scale', def.scale ?? .5), FPS, num('guard', 400000))); log('start', ((performance.now() - t0) / 1000).toFixed(1) + 's', info.triangles, 'triangles', info.adapter.name, info.adapter.backend); wasm.setLockstep(true); wasm.setTrace(spp, bounces); if (q.has('mode')) wasm.setViewMode(num('mode', 0)); }
    wasm.frameBegin(warm ? 1e-4 : 1 / FPS); const r = JSON.parse(wasm.frameEnd(warm ? 1e-4 : 1 / FPS)); g2.drawImage(canvas, 0, 0); await new Promise(requestAnimationFrame); return r;
  }
  const smooth = q.has('raw') ? null : smoother(W, H), pixels = () => smooth ? smooth(read) : g2.getImageData(0, 0, W, H).data;
  await frame(0, { warm: true }); await warm.ready(); await frame(0, { warm: true }); await warm.ready(); log('kernel ready', warm.made, 'pipelines');
  window.film = { def, shot, frame, pixels, read, renderer, engine, wasm, setTrace: (s, b) => wasm.setTrace(spp = s, bounces = b),
    /** Tries other light on a shot without starting again: `e` exposure, `sun` times its power, `fog` fields of the fog. */
    tune({ e, sun, fog, sky }) { if (e) { shot.exposure = e; shot.exposureAt = null; renderer.toneMappingExposure = e; } if (sun) scene.traverse(o => { if (o.isDirectionalLight) { o.userData.p0 ??= o.intensity; o.intensity = o.userData.p0 * sun; } }); if (sky) scene.environmentIntensity = scene.backgroundIntensity = sky; if (fog) { shot.fogAt = null; extra.fog = { ...extra.fog, ...fog, volumetric: { ...extra.fog.volumetric, ...fog.volumetric } }; } tuned = true; },
    async still(t, n = 8, name = 'still') { const t0 = performance.now(); let r; for (let k = 0; k < n; k++) { r = await frame(t - (n - 1 - k) / FPS * num('pre', 0), { warm: !num('pre', 0) }); if (k < 3 || k === n - 1) { pixels(); log('frame', k, 'commit', r.commit_ms | 0, 'rebuild', r.rebuild_ms | 0, r.fallback || '', ((performance.now() - t0) / 1000).toFixed(1) + 's'); } } const p = pixels(), s = (performance.now() - t0) / 1000; await fetch(`/shot?name=${name}&w=${W}&h=${H}`, { method: 'POST', body: p }); return `${name} t=${t} ${n} frames ${s.toFixed(1)}s, gpu ${r.gpu_ms.toFixed(0)} ms (trace ${r.trace_ms.toFixed(0)}), commit ${r.commit_ms.toFixed(0)} ms, guard ${r.guard_trips} ${r.rebuilt ? 'REBUILT ' : ''}${r.fallback || ''}`; },
    async run(a, b, warm = 10) { let n = 0; for (let k = 0; k < warm; k++) { await frame(a / FPS, { warm: true }); pixels(); } for (let f = a; f < b; f++) { const r = await frame(f / FPS); if (r.guard_trips) log('LOOP GUARD', r.guard_trips); if (r.fallback) log('scene built again:', r.fallback, r.rebuild_ms | 0, 'ms'); await fetch('/frame', { method: 'POST', body: pixels() }); n++; } return n; } };
  window.READY = true;
}
addEventListener('unhandledrejection', e => { window.FAILED = String(e.reason?.stack || e.reason); });
boot().catch(e => { window.FAILED = String(e?.stack || e); });
