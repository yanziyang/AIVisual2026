// Camera, controls and the frame loop.
const $ = id => document.getElementById(id);
let follow_ = null, speed = +(Q.get('speed') || 1), paused = false, drop = null, scent = 0, scentOn = false, scale = +(Q.get('scale') || .9), lockScale = Q.has('scale'), realSpeed = 1;
const cam = { x: 0, y: -40, d: 420, yaw: 0, pit: 0, X: 0, Y: -40, D: 420, YAW: 0, PIT: 0 };
const TAN = Math.tan(12 * Math.PI / 180), view = { w: 1, h: 1, x: 0, y: 0, pxPerMm: 1 };
let vw = 1, vh = 1, rt = null, MSAA = +(Q.get('aa') || 4);
const fitD = () => Math.max((SOIL + AIR + 34) / 2 / TAN, (W + 34) / 2 / TAN / (vw / vh)) + 4;
function whole() { follow_ = null; cam.X = 0; cam.Y = (AIR - SOIL) / 2 - 1; cam.D = fitD(); cam.YAW = 0; cam.PIT = .02; }
function limits() {
  cam.D = clamp(cam.D, 15, fitD() * 1.25); const m = clamp(cam.D / fitD(), 0, 1), lx = (-XL) * (1 - m * m) + 4, y0 = lerp(YB + 2, (AIR - SOIL) / 2 - 3, m * m), y1 = lerp(AIR - 4, (AIR - SOIL) / 2 + 3, m * m);
  if (!follow_) { cam.X = clamp(cam.X, -lx, lx); cam.Y = clamp(cam.Y, y0, y1); } cam.YAW = clamp(cam.YAW, -.62, .62); cam.PIT = clamp(cam.PIT, -.12, .5);
}
function resize() {
  vw = innerWidth; vh = innerHeight; renderer.setSize(vw, vh, false); const w = Math.max(2, Math.round(vw * scale)), h = Math.max(2, Math.round(vh * scale));
  if (!rt || rt.width !== w || rt.height !== h) { rt?.depthTexture.dispose(); rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { samples: MSAA, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), generateMipmaps: false }); }
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
}
// Focus blur like a macro lens, soft dark corners and fine grain
const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, z: { value: null }, nf: { value: new THREE.Vector2() }, foc: { value: 100 }, ap: { value: 1 }, res: { value: new THREE.Vector2() }, tm: { value: 0 } },
  vertexShader: 'in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision highp float; in vec2 u; out vec4 o; uniform sampler2D t, z; uniform vec2 nf, res; uniform float foc, ap, tm;
float dist(vec2 p) { float d = textureLod(z, p, 0.).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - d * (nf.y - nf.x)); }
float coc(float d) { return clamp(ap * (d - foc) / d, -8., 8.); }
void main() { vec3 c = texture(t, u).rgb; float d = dist(u), r = abs(coc(d)); vec3 s = c; float w = 1.;
  if (ap > .4) { float R = max(r, 3.5), j = fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 4375.85) * .9; for (int i = 0; i < 12; i++) { float q = sqrt((float(i) + .5) / 12.) * R, a = float(i) * 2.39996 + j; vec2 p = u + vec2(cos(a), sin(a)) * q / res; float e = dist(p), k = abs(coc(e)); if (e > d) k = min(k, r * 1.4); float g = smoothstep(q - 1., q + .6, k); s += textureLod(t, p, 0.).rgb * g; w += g; } }
  c = s / w; vec2 v = u - .5; c *= 1. - dot(v, v) * .42; float n = fract(sin(dot(gl_FragCoord.xy + tm, vec2(12.9898, 78.233))) * 43758.5453); o = vec4(c + (n - .5) * .014, 1.); }` })); post.frustumCulled = false;
const postScene = new THREE.Scene(); postScene.add(post); const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), M_ = new THREE.Matrix4();

function placeCamera(dt) {
  if (follow_) { if (!ants.includes(follow_)) follow_ = null; else { const q = follow_.pose; cam.X = q && q.ox !== undefined ? q.ox : follow_.x; cam.Y = q && q.oy !== undefined ? q.oy : follow_.y; } }
  limits(); const k = 1 - Math.exp(-dt * (follow_ ? 7 : 11)); for (const [a, b] of [['x', 'X'], ['y', 'Y'], ['yaw', 'YAW'], ['pit', 'PIT']]) cam[a] += (cam[b] - cam[a]) * k; cam.d *= Math.pow(cam.D / cam.d, 1 - Math.exp(-dt * 8));
  const z = follow_ ? follow_.z : -3, c = Math.cos(cam.pit); const tilt = cam.pit + .17 * (1 - clamp(cam.d / fitD(), 0, 1)); camera.position.set(cam.x + Math.sin(cam.yaw) * c * cam.d, cam.y + Math.sin(tilt) * cam.d, z + Math.cos(cam.yaw) * c * cam.d); if (camera.position.z < 6) camera.position.z = 6; camera.lookAt(cam.x, cam.y, z);
  camera.near = Math.max(1.2, cam.d * .12); camera.far = 2600; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const o = 1 + Math.abs(cam.yaw) * .5 + Math.abs(cam.pit) * .5; view.x = cam.x; view.y = cam.y; view.h = (cam.d + 8) * TAN * o + 2; view.w = (cam.d + 8) * TAN * camera.aspect * o + 2; view.pxPerMm = rt.height / (2 * TAN * cam.d);
  G.uPx.value = 2 * TAN / rt.height; M_.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); soilMat.uniforms.uVP.value.copy(M_); bg.material.uniforms.uInv.value.copy(M_).invert();
  const hx = Math.min(view.w * 1.02 + 6, 158), hy = Math.min(view.h * 1.05 + 8, 104), px = clamp(view.x, XL, -XL), T_ = Math.abs(hx - (sun.hx || 0)) > hx * .04 || Math.abs(hy - (sun.hy || 0)) > hy * .04; if (T_) { sun.hx = hx; sun.hy = hy; }
  sun.left = -sun.hx; sun.right = sun.hx; sun.top = sun.hy; sun.bottom = -sun.hy; sun.near = 1; sun.far = 700; sun.position.set(cam.x, cam.y, -4).addScaledVector(LDIR, 350); sun.up.set(0, 1, 0); sun.lookAt(cam.x, cam.y, -4); sun.updateProjectionMatrix(); sun.updateMatrixWorld(); G.uSun.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); G.uTexel.value = 2 * sun.hx / SM;
}
function render() {
  uploadSoil(); renderer.setRenderTarget(shadowRT); renderer.clear(true, true, false); renderer.render(shadowScene, sun);
  G.uScent.value = scent; glass.material.uniforms.uNear.value = smooth(40, 260, cam.d); glass.visible = cam.d > 42;
  renderer.setRenderTarget(rt); renderer.clear(true, true, false); renderer.render(scene, camera);
  const u = post.material.uniforms; u.t.value = rt.texture; u.z.value = rt.depthTexture; u.nf.value.set(camera.near, camera.far); u.foc.value = camera.position.distanceTo(V_.set(cam.x, cam.y, follow_ ? follow_.z : -3)); u.ap.value = cam.d > 230 ? 0 : .72 * view.pxPerMm * smooth(230, 150, cam.d); u.res.value.set(rt.width, rt.height); u.tm.value = frameNo % 61;
  renderer.setRenderTarget(null); renderer.render(postScene, flat);
}
const V_ = new THREE.Vector3();

// ---- time
let debt = 0, simMs = 0;
function simulate(dt, budget = 11) {
  const h = speed > 6 ? .1 : speed > 2 ? .05 : 1 / 30; debt = Math.min(debt + dt * speed, 1.5); const t0 = performance.now(); let done = 0;
  while (debt >= h * .5) { const s = Math.min(h, debt); tick(s); debt -= s; done += s; if (performance.now() - t0 > budget) { debt = 0; break; } }
  dropFoods(dt); simMs = lerp(simMs, performance.now() - t0, .05); realSpeed = lerp(realSpeed, done / Math.max(dt, .001), .05);
}
let last = 0, slowT = 0, fastT = 0, avg = 16.7, infoT = 0, frames = 0;
function step(dt) { if (!paused) simulate(dt); scent += ((scentOn ? 1 : 0) - scent) * Math.min(1, dt * 5); placeCamera(dt); frameNo++; drawThings(paused ? 0 : dt, dt * speed, view); uploadOverlay(dt); if ((infoT -= dt) < 0) { infoT = .25; showInfo(); } render(); }
function loop(t) {
  requestAnimationFrame(loop); const ms = t - last; last = t; if (hold) return; const dt = clamp(ms / 1000, .001, .05); step(dt); frames++;
  if (ms < 200) avg = lerp(avg, ms, .06);
  // keep the picture smooth: draw fewer pixels when frames take too long, and try more again later
  if (!lockScale && frames > 40) { if (avg > 18.6) { slowT += ms; fastT = 0; } else { slowT = Math.max(0, slowT - ms); fastT += ms; } if (slowT > 700 && scale > .5) { scale = Math.max(.5, scale * .92); slowT = -600; resize(); } if (fastT > 14000 && avg < 17.2 && scale < 1) { fastT = 0; scale = Math.min(1, scale * 1.05); resize(); } }
}
let hold = false;

// ---- words
const names = a => a.queen ? 'The queen' : a.callow > .3 ? `Worker ${a.id}, newly hatched` : `Worker ${a.id}`;
function doing(a) {
  if (a.st === T.DEAD) return a.by ? 'Dead, being carried out' : 'Dead'; if (a.kind === 2) return 'Sharing food mouth to mouth'; if (a.pairT) return 'Touching antennae with a nestmate';
  switch (a.st) {
    case T.REST: return a.groom > 0 ? 'Cleaning its antennae' : a.sub ? 'Resting' : 'Looking for a place to rest'; case T.PATROL: return 'Wandering the tunnels'; case T.GOFACE: return 'Going to dig'; case T.BITE: return a.sub ? 'Prising loose a pellet of soil' : 'Choosing where to dig'; case T.CARRY: return a.sub ? 'Looking for a place to drop its soil' : 'Carrying soil up to the surface';
    case T.FORAGE: return !a.sub ? 'Going out to look for food' : a.aim ? 'Has found food' : trail[cellOf(a.x, a.y)] > 2 ? 'Following a scent trail' : 'Searching for food'; case T.FEED: return a.food && a.food.type === 'fly' ? 'Biting a piece off the fly' : 'Drinking'; case T.HOME: return a.sub ? 'Handing out what it brought' : a.pieces ? 'Bringing meat home, marking the trail' : 'Bringing liquid home, marking the trail';
    case T.NURSE: return a.sub === 2 ? 'Tending the ' + ['eggs', 'larvae', 'cocoons', 'brood'][a.goal ? a.goal.kind : 3] : 'Looking after the brood'; case T.FETCH: return 'Fetching brood that is out of place'; case T.PLACE: return 'Carrying ' + (a.item ? ['an egg', 'a larva', 'a cocoon', 'brood'][a.item.kind] : 'brood') + ' to its pile'; case T.ATTEND: return 'Attending the queen'; case T.BURY: return a.sub > 1 ? 'Carrying a dead nestmate out' : 'Going to a dead nestmate'; case T.QUEEN: return 'Resting among her brood, laying eggs'; case T.FALL: return 'Falling'; } return '';
}
const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
function showInfo() {
  const t = colony.t, k = [0, 0, 0, 0]; for (const b of brood) k[b.kind]++; put('s-time', `${t / 3600 | 0} h ${String(t / 60 % 60 | 0).padStart(2, '0')} min`); put('s-work', String(colony.workers)); put('s-brood', `${k[0]}, ${k[1]}, ${k[2]}`); put('s-area', (soil.area / 100).toFixed(1) + ' cm²'); put('s-loads', String(colony.loads)); const f = colony.food / Math.max(1, colony.workers); put('s-food', f > 1.6 ? 'plenty' : f > .7 ? 'enough' : f > .2 ? 'low' : 'hungry');
  $('card').hidden = !follow_; if (follow_) { put('c-name', names(follow_)); put('c-do', doing(follow_)); put('c-more', follow_.queen ? 'About 9 mm long' : follow_.age < .3 ? 'Young: mostly nursing work' : follow_.age < .6 ? 'Middle-aged: mostly digging' : 'Old: mostly foraging'); }
  $('fps').textContent = `${(1000 / avg).toFixed(0)} fps · ${Math.round(scale * 100)}% · ants shown ${stats.shown} · simulation ${simMs.toFixed(1)} ms`;
}
let hintT = 0; const hint = (s, sec = 5) => { $('hint').textContent = s; $('hint').style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => $('hint').style.opacity = 0, sec * 1000); };
// ---- controls
const press = (e, on) => e.setAttribute('aria-pressed', on);
function sync() { press($('pause'), paused); $('pause').textContent = paused ? 'Resume' : 'Pause'; for (const b of document.querySelectorAll('[data-speed]')) press(b, +b.dataset.speed === speed); for (const b of document.querySelectorAll('[data-drop]')) press(b, b.dataset.drop === drop); press($('scent'), scentOn); press($('follow'), !!follow_); canvas.classList.toggle('drop', !!drop); }
const setSpeed = s => { speed = s; paused = false; sync(); }, setPause = p => { paused = p; sync(); };
const setDrop = d => { drop = drop === d ? null : d; if (drop) { hint('Click where it should land'); if (cam.Y < -30 && cam.D < 200) { follow_ = null; cam.Y = 8; } } sync(); };
const interesting = () => { const l = ants.filter(a => !a.queen && a.st !== T.DEAD && a !== follow_ && (a.load || a.pieces || a.item || a.st === T.BITE || a.st === T.HOME || a.st === T.CARRY || (a.st === T.NURSE && a.sub === 2))); return l.length ? l[Math.random() * l.length | 0] : ants[1]; };
function followAnt(a) { follow_ = a; if (a && cam.D > 70) cam.D = a.queen ? 62 : 44; sync(); showInfo(); }
$('pause').onclick = () => setPause(!paused); $('follow').onclick = () => followAnt(follow_ ? null : interesting()); $('scent').onclick = () => { scentOn = !scentOn; if (scentOn) hint('Blue marks the scent that returning foragers lay down'); sync(); }; $('whole').onclick = () => { whole(); sync(); };
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => setSpeed(+b.dataset.speed); for (const b of document.querySelectorAll('[data-drop]')) b.onclick = () => setDrop(b.dataset.drop);
const ray = (px, py, z) => { V_.set(px / vw * 2 - 1, 1 - py / vh * 2, .5).unproject(camera).sub(camera.position); const t = (z - camera.position.z) / V_.z; return [camera.position.x + V_.x * t, camera.position.y + V_.y * t]; };
function antAt(px, py) { let b = null, bd = Math.max(16, view.pxPerMm / scale * 1.7); for (const a of ants) { const q = a.pose; if (!q || q.last < frameNo - 1) continue; V_.set(a.x, a.y, a.z).project(camera); const d = Math.hypot((V_.x * .5 + .5) * vw - px, (.5 - V_.y * .5) * vh - py) / (a.queen ? 2 : 1); if (d < bd) { bd = d; b = a; } } return b; }
const ptr = new Map(); let moved = 0, pinch = 0, orbit = false;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; orbit = e.button === 2 || e.shiftKey; canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { canvas.classList.toggle('ant', !drop && !!antAt(e.clientX, e.clientY)); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const o = [...ptr.entries()].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (a > 5) cam.D *= a / b; }
  else if (moved > 4) { if (orbit) { cam.YAW -= dx * .004; cam.PIT += dy * .004; } else { if (follow_ && moved > 12) { follow_ = null; sync(); } const k = 2 * TAN * cam.d / vh; if (!follow_) { cam.X -= dx * k; cam.Y += dy * k; } } }
  p[0] = e.clientX; p[1] = e.clientY; });
const up = e => { if (!ptr.delete(e.pointerId)) return; if (!ptr.size) canvas.classList.remove('drag'); if (e.type === 'pointercancel' || moved > 6 || e.button === 2) return; if (drop) { if (foods.length > 7) hint('There is plenty out there already'); else { addFood(drop, ray(e.clientX, e.clientY, -5)[0]); drop = null; sync(); } } else { const a = antAt(e.clientX, e.clientY); if (a) followAnt(a); else if (follow_) followAnt(null); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); const f = Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0016), d0 = cam.D; cam.D = clamp(cam.D * f, 15, fitD() * 1.25); if (!follow_) { const [x, y] = ray(e.clientX, e.clientY, -3), k = 1 - cam.D / d0; cam.X += (x - cam.X) * k; cam.Y += (y - cam.Y) * k; } }, { passive: false });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), m = cam.d * .06; if (k === ' ') { if (e.target.tagName === 'BUTTON') return; e.preventDefault(); setPause(!paused); } else if (k === '1' || k === '2' || k === '3') setDrop(['honey', 'fly', 'water'][k - 1]); else if (k === 'f') followAnt(follow_ ? null : interesting()); else if (k === 'n') followAnt(interesting()); else if (k === 'q') followAnt(colony.queen); else if (k === 's') $('scent').click(); else if (k === '0') $('whole').click(); else if (k === 'h') document.body.classList.toggle('bare'); else if (k === 'p') $('fps').hidden = !$('fps').hidden; else if (k === 'escape') { drop = null; follow_ = null; sync(); }
  else if (k === '+' || k === '=') cam.D *= .85; else if (k === '-') cam.D /= .85; else if (k === '.') setSpeed([1, 5, 15, 30][Math.min(3, [1, 5, 15, 30].indexOf(speed) + 1)]); else if (k === ',') setSpeed([1, 5, 15, 30][Math.max(0, [1, 5, 15, 30].indexOf(speed) - 1)]);
  else if (k.startsWith('arrow')) { e.preventDefault(); if (follow_) { follow_ = null; sync(); } if (k === 'arrowleft') cam.X -= m; if (k === 'arrowright') cam.X += m; if (k === 'arrowup') cam.Y += m; if (k === 'arrowdown') cam.Y -= m; } });
addEventListener('resize', resize); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('load').hidden = false; $('load').textContent = 'The graphics chip stopped responding. Reload the page to start again.'; });

function boot() {
  setSeed(+(Q.get('seed') || (Math.random() * 1e9 | 0))); startColony(+(Q.get('ants') || 90)); resize(); whole(); Object.assign(cam, { x: cam.X, y: cam.Y, d: cam.D, pit: cam.PIT }); sync();
  const run = +(Q.get('run') || 0); for (let t = 0; t < run; t += .1) tick(.1);
  step(.016); $('load').hidden = true; hint('Drag to move, scroll to zoom, click an ant to follow it', 9); requestAnimationFrame(t => { last = t; loop(t); });
  // for tests: ANTS.look(x, y, distance), ANTS.run(seconds), ANTS.bench(seconds)
  window.ANTS = { colony, ants, brood, foods, faces, chambers, soil, cam, stats, T, follow: followAnt, setSpeed, setPause, addFood, holes,
    look(x, y, d, yaw = 0, pit = 0) { follow_ = null; Object.assign(cam, { X: x, Y: y, D: d, YAW: yaw, PIT: pit }); limits(); Object.assign(cam, { x: cam.X, y: cam.Y, d: cam.D, yaw, pit }); return this.draw(); },
    draw(n = 3) { for (let i = 0; i < n; i++) step(.016); return `${stats.shown} ants, lod ${stats.lod}`; }, run(s, h = .1) { for (let t = 0; t < s; t += h) { tick(h); dropFoods(h); } return (colony.t / 60).toFixed(1) + ' min'; }, scent(v) { scentOn = v; scent = +v; sync(); }, hold(v) { hold = v; }, doing, names,
    // how well the drawn bodies fit the soil: gap under planted feet, and bodies pushed into the ground (mm)
    audit(n = 60) { const o = { feet: 0, footOver02: 0, footGapMax: 0, bodies: 0, headIn: 0, thoraxIn: 0, gasterIn: 0, glass: 0, slip: 0, stance: 0 }, prev = new Map();
      for (let i = 0; i < n; i++) { step(.016); for (const a of ants) { const q = a.pose; if (!q || q.last !== frameNo || a.st === T.DEAD || a.st === T.FALL) continue; o.bodies++; const r = q.row * TEX_W * 4, P_ = a.queen ? QUEEN : WORKER, at = (b, x, y) => { const k = r + b * 12; return sample(...[0, 1, 2].map(j => boneData[k + j * 4] * x + boneData[k + j * 4 + 1] * y + boneData[k + j * 4 + 3])); };
          if (at(BONE.HEAD, P_.head[3][0], 0) > .6) o.headIn++; if (at(BONE.BODY, 0, 0) > .6) o.thoraxIn++; if (at(BONE.GASTER, -P_.gl * .5, 0) > .6) o.gasterIn++; { const k = r + BONE.GASTER * 12 + 8; if (boneData[k] * -P_.gl * .5 + boneData[k + 3] > -P_.ga * a.size * .7) o.glass++; }
          q.feet.forEach((f, l) => { if (f.sw || a.lift > .15) return; o.feet++; const v = sample(f.x, f.y, f.z), g = Math.hypot(S.x, S.y, S.z), d = g > .1 ? Math.abs(v - .5) / g : 9; if (d > .2) o.footOver02++; if (d < 9) o.footGapMax = Math.max(o.footGapMax, d); const k = a.id * 6 + l, p = prev.get(k); if (p && p[3] === frameNo - 1) { o.stance++; if (Math.hypot(f.x - p[0], f.y - p[1], f.z - p[2]) > .02) o.slip++; } prev.set(k, [f.x, f.y, f.z, frameNo]); }); } } return o; },
    parts(n = 15) { const px = new Uint8Array(4), r = {}, t = (k, f) => { const l = []; for (let i = 0; i < n; i++) { const a = performance.now(); f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - a); } l.sort((a, b) => a - b); r[k] = l[0].toFixed(1); }; t('nothing', () => {}); t('shadow', () => { renderer.setRenderTarget(shadowRT); renderer.clear(true, true, false); renderer.render(shadowScene, sun); }); t('main', () => { renderer.setRenderTarget(rt); renderer.clear(true, true, false); renderer.render(scene, camera); renderer.setRenderTarget(null); }); t('post', () => { renderer.setRenderTarget(null); renderer.render(postScene, flat); }); return r; },
    cost(n = 40) { const px = new Uint8Array(4), r = {}, t = (k, f) => { const l = []; for (let i = 0; i < n; i++) { const a = performance.now(); f(i); if (k !== 'pose' && k !== 'sim') gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - a); } l.sort((a, b) => a - b); r[k] = l[0].toFixed(1) + '/' + l[n >> 1].toFixed(1); };
      t('sim', () => tick(1 / 30)); t('pose', () => { frameNo++; drawThings(.016, .016, view); }); t('all', () => render()); const v = scene.children.map(c => c.visible), only = f => { scene.children.forEach((c, i) => c.visible = v[i] && f(c)); }; const soilM = scene.children.find(c => c.material === soilMat);
      only(c => c !== soilM); t('noSoil', () => render()); only(c => c === soilM); t('soil', () => render()); only(() => false); t('empty', () => render()); scene.children.forEach((c, i) => c.visible = v[i]); render(); r.size = rt.width + 'x' + rt.height; r.tris = antMesh.reduce((s, m) => s + m.n * m.tris, 0) | 0; return r; },
    async bench(sec = 4) { const t0 = performance.now(), l = []; let p = t0; while (performance.now() - t0 < sec * 1000) { await new Promise(requestAnimationFrame); const n = performance.now(); l.push(n - p); p = n; } l.sort((a, b) => a - b); return { fps: +(l.length / (performance.now() - t0) * 1000).toFixed(1), p95: +l[l.length * .95 | 0].toFixed(1), scale: +scale.toFixed(2), size: rt.width + 'x' + rt.height, simMs: +simMs.toFixed(1), speed, realSpeed: +realSpeed.toFixed(1), shown: stats.shown, lod: stats.lod.slice(), workers: colony.workers }; } };
}
requestAnimationFrame(() => setTimeout(boot, 30));
