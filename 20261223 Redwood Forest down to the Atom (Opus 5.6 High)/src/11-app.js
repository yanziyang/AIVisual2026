// Ties everything together: time, camera, drawing order, quality and controls.
const query = new URLSearchParams(location.search), FAR = 700;
const RATE = .125;   // powers of ten per second at 1x
const state = { L: L_START, dir: 1, play: !query.has('paused'), speed: 1, scale: +query.get('scale') || .8, auto: !query.has('scale'), orbit: [0, 0], orbitTo: [0, 0], frame: 0, time: 0, hold: 0, v: 0, show: query.has('fps'), skip: { forest: false, haze: false, nano: false, face: false } };
let old = null, dirty = true, W = 0, H = 0;
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function invert(m) { const o = new Float32Array(16), a = Array.from(m); const s = []; for (let i = 0; i < 4; i++) { s.push([a[i], a[4 + i], a[8 + i], a[12 + i], ...[0, 1, 2, 3].map(j => +(i === j))]); } for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(s[r][i]) > Math.abs(s[p][i])) p = r;[s[i], s[p]] = [s[p], s[i]]; const d = s[i][i]; for (let c = 0; c < 8; c++) s[i][c] /= d; for (let r = 0; r < 4; r++) if (r !== i) { const k = s[r][i]; for (let c = 0; c < 8; c++) s[r][c] -= k * s[i][c]; } } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = s[i][4 + j]; return o; }
function resize() { const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2, 1920 / Math.max(1, r.width)); const w = Math.max(16, Math.round(r.width * Math.max(k, .5))), h = Math.max(16, Math.round(r.height * Math.max(k, .5))); if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; } }
const info = {};
function draw(move) {
  resize(); POST.size(W, H, state.scale); const w = POST.w, h = POST.h, cam = cameraAt(state.L, state.orbit), f = state.frame++;
  const j = f % 16 + 1, jx = halton(j, 2) - .5, jy = halton(j, 3) - .5, view = mat.view(cam.r, cam.u, cam.b, cam.dir), VP0 = mat.mul(mat.persp(TAN, W / H, .012, FAR), view), VP = mat.mul(mat.persp(TAN, W / H, .012, FAR, -jx * 2 / w, -jy * 2 / h), view);
  const nano = smooth(-6.0, -7.2, state.L), U = { uVP: VP, uTime: state.time, uFrame: f, uSun: sunAt(state.L), uNoise: noiseTex };
  // frustum test in units of the camera distance
  const tx = TAN * W / H, sees = (p, r) => { const q = V.sub(p, cam.dir), z = V.dot(q, cam.f), x = Math.abs(V.dot(q, cam.r)), y = Math.abs(V.dot(q, cam.u)); return z > -r && x < z * tx + r * Math.sqrt(1 + tx * tx) && y < z * TAN + r * Math.sqrt(1 + TAN * TAN); };
  const fib = smooth(-6.18, -6.42, state.L);
  POST.begin();
  const forest = typeof FOREST !== 'undefined' && cam.d > .45; if (forest && !state.skip.forest) FOREST.draw(cam, U, sees);
  if (!state.skip.nano) NANODRAW.draw(cam, U, fib, sees);
  if (state.L > -6.6 && !state.skip.face) FACE.draw(cam, U, { uPix: 2 * TAN / h, uFib: fib >= 1 ? 1.01 : fib, uFibR: 640, uNano: nano, tFibN: NANODRAW.tFibN, tFibC: NANODRAW.tFibC, ...(typeof FOREST !== 'undefined' ? FOREST.shadow2 : {}) });
  if (typeof CLOUD !== 'undefined') CLOUD.draw(cam, U, state.L);
  if (forest && !state.skip.haze) POST.haze({ ...U, uInv: invert(VP), uEye: V.mul(cam.dir, cam.d), uDir: cam.dir, uD: cam.d }, FOREST.shadow1);
  const inv = invert(VP); POST.end({ inv: invert(VP0), oldVP: old ? old.VP : VP0, dir: cam.dir, ratio: old ? cam.d / old.d : 1, move, jit: [jx, jy], glow: .10, tint: [1, 1, 1], expo: LOOK(state.L), frame: f });
  old = { VP: VP0, d: cam.d }; const box = canvas.getBoundingClientRect(); UI.frame(cam, box.width, box.height, state.L); info.cam = cam;
}
// the eye gets used to the dark wood of the grove, then to the sunlit saw cut
const LOOK = L => mix(mix(1.0, 1.45, smooth(2.45, 1.9, L)), .66, smooth(1.35, .35, L)) * mix(1, 1.5, smooth(-1.4, -3.2, L));
// --- time and quality
let prev = 0, slow = 0, quick = 0; const times = [];
function tick(now) {
  requestAnimationFrame(tick); const raw = now - prev, dt = Math.min(.1, raw / 1000); prev = now; if (!ready) return;
  if (raw < 500) { times.push(raw); if (times.length > 90) times.shift(); }
  if (state.auto && times.length >= 45) { const m = [...times].sort((a, b) => a - b)[times.length >> 1]; if (m > 21) slow++; else if (m < 17.4) quick++; else slow = quick = 0; if (slow > 20 && state.scale > .5) { state.scale = Math.max(.5, state.scale - .08); slow = quick = 0; times.length = 0; } if (quick > 400 && state.scale < .85) { state.scale = Math.min(.85, state.scale + .05); quick = 0; times.length = 0; state.tries = (state.tries || 0) + 1; } }
  if (!state.still) step(dt); draw(clamp(Math.abs(state.v) * 6)); if (state.show && state.frame % 20 === 0) { const s = [...times].sort((a, b) => a - b); UI.fps(`${(1000 * times.length / times.reduce((a, b) => a + b, 0)).toFixed(0)} frames/s  ${POST.w}×${POST.h}`); }
}
function step(dt) {
  state.time += dt; const goal = state.play && !state.drag ? state.dir * RATE * state.speed : 0; state.v += (goal - state.v) * (1 - Math.exp(-dt * 2.6));
  // slow down softly at both ends
  const room = state.v > 0 ? state.L - L_END : L_START - state.L, v = Math.sign(state.v) * Math.min(Math.abs(state.v), .01 + room * .55); state.L = clamp(state.L - v * dt, L_END, L_START);
  if (state.jump != null) { const d = state.jump - state.L; state.L += d * (1 - Math.exp(-dt * 9)); if (Math.abs(d) < 1e-3) state.jump = null; }
  if (state.play && room < .002 && Math.abs(state.v) > .02) { state.play = false; UI.play(false, state.dir); }
  for (const i of [0, 1]) { state.orbit[i] += (state.orbitTo[i] - state.orbit[i]) * (1 - Math.exp(-dt * 7)); if (!state.drag) state.orbitTo[i] *= Math.exp(-dt * (state.play ? .8 : 0)); }
}
// --- controls
const setPlay = p => { if (p) { if (state.dir > 0 && state.L < L_END + .01) state.dir = -1; else if (state.dir < 0 && state.L > L_START - .01) state.dir = 1; } state.play = p; UI.play(p, state.dir); };
const reverse = () => { state.dir *= -1; state.play = true; UI.play(true, state.dir); }, speeds = [1, 2, 4, .5], nextSpeed = () => { state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length]; UI.speed(state.speed); };
const go = L => { state.jump = clamp(L, L_END, L_START); state.play = false; UI.play(false, state.dir); };
document.getElementById('play').onclick = () => setPlay(!state.play); document.getElementById('rev').onclick = reverse; document.getElementById('spd').onclick = nextSpeed;
{ const at = e => { const r = UI.track.getBoundingClientRect(); return L_START + (L_END - L_START) * clamp((e.clientX - r.left) / r.width); }; let on = false; UI.track.addEventListener('pointerdown', e => { on = true; UI.track.setPointerCapture(e.pointerId); go(at(e)); }); UI.track.addEventListener('pointermove', e => on && go(at(e))); for (const n of ['pointerup', 'pointercancel']) UI.track.addEventListener(n, () => on = false); }
{ const p = new Map(); let pinch = 0; canvas.addEventListener('pointerdown', e => { p.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { const o = p.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY]; if (p.size === 1) { state.orbitTo[0] = clamp(state.orbitTo[0] - (n[0] - o[0]) * .06, -14, 14); state.orbitTo[1] = clamp(state.orbitTo[1] + (n[1] - o[1]) * .05, -4, 12); } p.set(e.pointerId, n); if (p.size === 2) { const [a, b] = [...p.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) go((state.jump ?? state.L) - Math.log10(d / pinch)); pinch = d; } });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { p.delete(e.pointerId); pinch = 0; }); }
addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey && Math.abs(e.deltaY) < 1) return; go((state.jump ?? state.L) + clamp(e.deltaY, -160, 160) * .0011); }, { passive: false });
addEventListener('keydown', e => { if (e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k === ' ') { if (e.target.tagName === 'BUTTON') return; setPlay(!state.play); } else if (k === 'r') reverse(); else if (k === 's') nextSpeed(); else if (k === 'arrowright' || k === 'arrowup') go((state.jump ?? state.L) - .1); else if (k === 'arrowleft' || k === 'arrowdown') go((state.jump ?? state.L) + .1); else if (k === 'home') go(L_START); else if (k === 'end') go(L_END); else if (k === 'h') document.body.classList.toggle('clean'); else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); } else if (k === 'p') { state.show = !state.show; if (!state.show) UI.fps(''); } else return; e.preventDefault(); });
addEventListener('visibilitychange', () => { times.length = 0; });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const l = document.getElementById('load'); l.textContent = 'The graphics chip was reset. Reload the page to start again.'; l.classList.remove('off'); });
// --- start
let ready = false;
async function start() {
  const rest = () => new Promise(r => setTimeout(r)); await rest();
  while (programs.some(p => !p.ready())) await new Promise(r => setTimeout(r, 15)); for (const p of programs) { p.finish(); await rest(); }
  NANODRAW.bake(); await rest(); if (typeof FOREST !== 'undefined') { FOREST.bake(); await rest(); }
  // draw every technique once behind the loading text, so none of them has to be prepared by the graphics driver during the zoom
  const px = new Uint8Array(4); for (const L of [2.3, 1.7, .9, .2, -1.5, -3.5, -5.5, -6.3, -7.0, -7.6, -8.6, -9.1, 2.47]) { state.L = L; draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await rest(); } POST.reset(); old = null; state.L = L_START;
  if (query.has('L')) state.L = +query.get('L'); UI.play(state.play, state.dir); ready = true; info.start = performance.now(); requestAnimationFrame(() => document.getElementById('load').classList.add('off'));
}
requestAnimationFrame(tick); start();
// For tests: ZOOM.at(L) shows one still; ZOOM.bench(a, b) plays a part in real time and reports the frame rate.
window.ZOOM = { state, info, get bar() { return UI.last; }, get ready() { return ready; }, cameraAt, path: pathAt, L_START, L_END, stats: () => ({ ...NANODRAW.stats, ...(typeof FOREST !== 'undefined' ? FOREST.stats : {}) }),
  async at(L, frames = 40, orbit = [0, 0]) { state.still = true; state.play = false; UI.play(false, 1); state.L = L; state.orbit = [...orbit]; state.orbitTo = [...orbit]; state.v = 0; state.time = 1; POST.reset(); old = null; const f = state.frame; while (state.frame < f + frames) await new Promise(r => requestAnimationFrame(r)); return UI.last.text + ' = ' + UI.last.px.toFixed(1) + ' px'; },
  // milliseconds the graphics chip needs for one still, with parts switched off to see what they cost
  async time(L, n = 24) { await this.at(L, 4); const px = new Uint8Array(4), one = () => { draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); const o = {}; for (const k of ['all', ...Object.keys(state.skip)]) { if (k !== 'all') state.skip[k] = true; one(); const t = performance.now(); for (let i = 0; i < n; i++) one(); o[k] = +((performance.now() - t) / n).toFixed(1); if (k !== 'all') state.skip[k] = false; } return o; },
  async bench(a, b, speed = 1) { state.still = false; state.L = a; state.dir = b < a ? 1 : -1; state.speed = speed; state.play = true; state.v = state.dir * RATE * speed; old = null; const t = [], spikes = []; let p = performance.now(); while (state.dir > 0 ? state.L > b : state.L < b) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); t.push(n - p); if (n - p > 70) spikes.push(state.L.toFixed(2) + ':' + (n - p).toFixed(0)); p = n; } state.play = false; const s = [...t].sort((x, y) => x - y), sum = t.reduce((x, y) => x + y, 0); return { fps: +(1000 * t.length / sum).toFixed(1), median: +s[s.length >> 1].toFixed(1), p99: +s[Math.floor(s.length * .99)].toFixed(1), size: POST.w + 'x' + POST.h, spikes: spikes.join(' ') }; },
  // screen position (CSS pixels) of a point given in metres from the target
  project(p) { const c = info.cam, box = canvas.getBoundingClientRect(), q = V.sub(V.mul(p, 1 / c.d), c.dir), z = V.dot(q, c.f), k = box.height / 2 / TAN; return [box.width / 2 + V.dot(q, c.r) / z * k, box.height / 2 - V.dot(q, c.u) / z * k]; },
  WOOD, CELLS, RINGS, NANO, FIBRIL, trees: FOREST.trees };
