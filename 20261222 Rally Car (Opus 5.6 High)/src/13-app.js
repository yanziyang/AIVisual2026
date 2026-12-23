// Start-up, the 45-second film, free driving, and controls.
const FILM = 45, START = 32;
let mode = 'film', layer = 0, clock = 0, paused = false, last = 0, chassisYaw = -.75, chassisPitch = .16, zoom = 1, drag = null, userHead = 0, headHold = -9, headMix = 0, frozenFor = -1;
let layerMix = 0;
const eyeM = new THREE.Matrix4();

// ft: film second (or free-running seconds in the other modes)
function frame(ft, o = {}) {
  const t = START + ft; let clay = 0, wire = 0, blue = 0, pic = 0, line = 0, fade = 1; viewOverride = null; FOV = 63; U.uPass.value = 0; U.uWipe.value = 2; U.uWipe0.value = -2;
  if (mode === 'film') {
    if (ft > 20.3 && ft < 34.75) {
      clay = 1; const k = Studio.path(ft), rl = lerp(camBase.roll, 0, sstep(20.3, 21.2, ft) * (1 - sstep(33.8, 34.6, ft)));
      viewOverride = Studio.lookAt(eyeM, k.slice(0, 3), k.slice(3, 6), rl); FOV = k[6];
      wire = 1 - sstep(22.6, 23.6, ft) + sstep(33.2, 34.2, ft) * .8; blue = sstep(33.0, 34.0, ft); pic = 1 - sstep(22.3, 23.0, ft); line = (1 - sstep(23.0, 23.6, ft)) + sstep(31.2, 32, ft) * (1 - sstep(34.0, 34.5, ft));
    }
    if (ft > 35.3 && ft < 38.4) { U.uPass.value = 1; U.uWipe.value = lerp(-.15, 1.15, sstep(35.4, 36.0, ft)); U.uWipe0.value = lerp(-.15, 1.15, sstep(37.6, 38.3, ft)); }
    if (ft > 39.9 && ft < 43.9) { U.uPass.value = 2; U.uWipe.value = lerp(-.15, 1.15, sstep(40.0, 40.8, ft)); U.uWipe0.value = lerp(-.15, 1.15, sstep(43.2, 43.8, ft)); }
    fade = min(sstep(0, .5, ft) , 1 - sstep(FILM - .45, FILM, ft));
  } else if (mode === 'chassis') {
    clay = 1; const d = 4.3 * zoom, c = [0, .68, 0]; viewOverride = Studio.lookAt(eyeM, [c[0] + sin(chassisYaw) * cos(chassisPitch) * d, max(.12, c[1] + sin(chassisPitch) * d), c[2] + cos(chassisYaw) * cos(chassisPitch) * d], c); FOV = 38; line = 1;
  } else if (layer) { U.uPass.value = layer; U.uWipe.value = lerp(-.15, 1.15, sstep(0, 1, layerMix)); }
  if (clay && mode === 'film' && ft < 23.2 && frozenFor < 0) {   // the picture inside the camera frame is the last onboard frame
    const v = viewOverride, f = FOV; viewOverride = null; FOV = 63; cabU.uClay.value = 0; Car.showStudio(false); finalPass.u.uStudio.value = 0; U.uPass.value = 0; frameNo = 0; renderWorld(START + 20.3); Cabin.render(START + 20.3, headYaw(st)); Studio.grab(); viewOverride = v; FOV = f; frozenFor = 1;
  }
  if (ft < 20 || ft > 24) frozenFor = -1;
  cabU.uClay.value = clay; cabU.uWire.value = wire; cabU.uBlue.value = blue; Car.showStudio(!!clay);
  renderWorld(t, clay && !blue);
  if (clay) { Car.poseStudio(st, st.s); Studio.setFrustum(pic, line); Car.parts.camBody.visible = mode === 'chassis' || (ft > 21.0 && ft < 33.75); Car.floorMat.uniforms.uFade.value = 1 - blue; }
  Cabin.render(t, headYaw(st)); glow();
  finalPass.u.uT.value = ft; finalPass.u.uFade.value = fade; finalPass.u.uStudio.value = clay * (1 - blue); finalPass.render(renderer, null); frameNo++;
}
const headYaw = o => clamp(lerp(o.headYaw, userHead, headMix), -1.05, 1.05);

// ---- controls
const bar = $('bar'), tip = $('tip'), btn = {};
const setMode = m => { if (m === mode && m === 'film') clock = 0; if (m === 'film') { clock = 0; layer = 0; } else if (mode === 'film') clock = clock < 20 || clock > 35 ? clock : 40; mode = m; if (m === 'chassis') layer = 0; sync(); };
const setLayer = n => { if (mode !== 'drive') setMode('drive'); layer = layer === n ? 0 : n; layerMix = 0; sync(); };
const say = s => { tip.textContent = s; };
function sync() {
  for (const [k, b] of Object.entries(btn)) b.setAttribute('aria-pressed', String(k === mode || k === 'L' + layer || (k === 'sound' && Sound.on) || (k === 'pause' && paused)));
  btn.pause.textContent = paused ? 'Play' : 'Pause'; btn.sound.textContent = Sound.on ? 'Mute' : 'Sound';
  say({ film: 'Playing the 45-second film. Drag to turn the driver’s head.', drive: layer === 1 ? 'Rain layer only' : layer === 2 ? 'Reflections: cream is mirrored sky. Drag to turn the driver’s head.' : 'Drag sideways to turn the driver’s head and watch the visor', chassis: 'Drag to look around, scroll to zoom' }[mode]);
}
const acts = { film: ['Film', () => setMode('film')], drive: ['Drive', () => setMode('drive')], chassis: ['Chassis', () => setMode('chassis')], _: 0, L1: ['Rain', () => setLayer(1)], L2: ['Reflections', () => setLayer(2)], __: 0, pause: ['Pause', () => { paused = !paused; sync(); }], sound: ['Sound', () => { Sound.toggle(); sync(); }], full: ['Full screen', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()] };
for (const [k, a] of Object.entries(acts)) { if (!a) { bar.append(document.createElement('i')); continue; } const b = document.createElement('button'); b.textContent = a[0]; b.onclick = () => { a[1](); b.blur(); }; bar.append(b); btn[k] = b; }
let seen = 0; const wake = () => { seen = performance.now(); document.body.classList.remove('idle'); };
addEventListener('pointermove', wake); addEventListener('keydown', e => {
  wake(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), f = { '1': acts.film[1], '2': acts.drive[1], '3': acts.chassis[1], r: acts.L1[1], v: acts.L2[1], m: acts.sound[1], f: acts.full[1], i: () => { const s = $('stat').style; s.display = s.display === 'block' ? 'none' : 'block'; } }[k];
  if (f) f(); else if (k === ' ') { if (document.activeElement?.tagName !== 'BUTTON') { acts.pause[1](); e.preventDefault(); } }
  else if (k === 'arrowleft' || k === 'arrowright') { if (headMix < .05) userHead = st.headYaw; userHead = clamp(userHead + (k === 'arrowleft' ? .12 : -.12), -1, 1); headHold = performance.now(); }
});
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; if (headMix < .05) userHead = st.headYaw || 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
  if (mode === 'chassis') { chassisYaw -= dx * .006; chassisPitch = clamp(chassisPitch + dy * .004, -.1, 1.2); } else { userHead = clamp(userHead - dx * .0045, -1.0, 1.0); headHold = performance.now(); }
});
const drop = () => { drag = null; canvas.classList.remove('drag'); }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('wheel', e => { if (mode === 'chassis') { zoom = clamp(zoom * exp(e.deltaY * .001), .4, 1.6); e.preventDefault(); } }, { passive: false });
addEventListener('resize', resize);

// ---- loop: picture size follows the measured frame time so slower graphics chips stay smooth
let ema = 16, slow = 0, good = 0, cap = 1, auto = !Q.has('scale'), manual = false; if (Q.has('scale')) scale = clamp(+Q.get('scale'), .3, 1);
function loop(now) {
  if (manual) return; requestAnimationFrame(loop);
  const ms = now - last; last = now; const dt = min(.1, ms / 1000); if (ms < 400) ema += (ms - ema) * .06;
  if (!paused) { clock += dt; if (mode === 'film' && clock >= FILM) clock -= FILM; }
  layerMix = min(1, layerMix + dt / .7); const held = drag && mode !== 'chassis' || now - headHold < 2600; headMix += ((held ? 1 : 0) - headMix) * min(1, dt * (held ? 14 : 2.2));
  frame(clock); Sound.update(st, clock, cabU.uClay.value > 0, paused);
  if (auto && !document.hidden) {
    slow = ema > 19.6 ? slow + dt : min(slow, 0); good = ema < 17.1 ? good + dt : 0;
    if (slow > 1.4 && scale > .55) { cap = scale * .97; scale = max(.55, scale * .91); resize(); slow = -1.5; good = 0; }
    else if (good > 15 && scale < cap * .93) { scale = min(cap, scale * 1.06); resize(); good = 0; }
  }
  if (now - seen > 3200 && !drag) document.body.classList.add('idle');
  const s = $('stat'); if (s.style.display === 'block' && frameNo % 15 === 0) s.textContent = `${(1000 / ema).toFixed(1)} fps   ${W} x ${H}\n${(st.v * 3.6).toFixed(0)} km/h  gear ${st.gear}  head ${(headYaw(st) * 57.3).toFixed(0)}°`;
}

const step = f => new Promise(r => setTimeout(() => { const a = performance.now(); f(); r(performance.now() - a); }, 20));
(async () => {
  const T = []; let atlas;
  try {
    T.push(await step(() => { U.uNoise.value = makeNoiseTexture(); atlas = Foliage.bake(renderer); })); $('msg').textContent = 'Laying the road…'; T.push(await step(() => World.build(atlas))); $('msg').textContent = 'Building the car…'; T.push(await step(() => { Cabin.build(); Car.buildStudio(); Studio.build(); resize(); }));
    T.push(await step(() => { mode = 'film'; frame(0); mode = 'chassis'; frame(0); mode = 'film'; frameNo = 0; frame(0); }));
  } catch (e) { $('msg').textContent = 'This scene needs WebGL 2. Try a current version of Chrome or Edge.'; throw e; }
  sync(); wake(); $('load').className = 'off';
  window.RALLY = {   // used by tools/shot.mjs
    times: T, renderer, st, Road, Car, info: () => ({ fps: 1000 / ema, W, H, scale, mode, clock }),
    stop() { manual = true; }, live() { manual = false; last = performance.now(); requestAnimationFrame(loop); },
    at(ft, m = 'film', o = {}) { manual = true; mode = m; layer = o.layer || 0; layerMix = 1; headMix = o.head === undefined ? 0 : 1; userHead = o.head || 0; frozenFor = -1; if (o.yaw !== undefined) chassisYaw = o.yaw; $('bar').style.display = $('tip').style.display = 'none'; frameNo = 0; frame(ft); frame(ft); },
    bench(n, ft = 0, m = 'drive') { manual = true; mode = m; const gl = renderer.getContext(), px = new Uint8Array(4), a = performance.now(); for (let i = 0; i < n; i++) frame(ft + i / 60); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - a) / n).toFixed(2); }
  };
  last = performance.now(); requestAnimationFrame(loop);
})();
