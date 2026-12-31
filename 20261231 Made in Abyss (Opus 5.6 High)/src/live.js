// Two extras that use the film's own renderer: pictures for the page (render.mjs figures) and the live view inside the page.
const rotV = (v, k, a) => { const c = cos(a), s = sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
const pick = id => SHOTS.find(s => s.id === id), saveFig = async name => { readFrame(); await post(`/shot?w=${W}&h=${H}&name=pg-${name}`, pixels.slice()); console.log('figure', name); };
// one frame of the garden in four states: a single bare picture, then the air, then the glow, then sixteen pictures averaged with a real lens
async function figures() {
  const S = pick('c2'), at = f => ({ ...S, at: t => f(S.at(t)) }), dry = s => ({ ...s, fx: [], dof: null, look: { ...s.look, bloom: 0, streak: 0 }, fog: { d: 0 } }), T = 52;
  drawFrame(at(dry), T, 1); await saveFig('l1');
  drawFrame(at(s => ({ ...dry(s), fog: s.fog })), T, 1); await saveFig('l2');
  drawFrame(at(s => ({ ...s, dof: null })), T, 1); await saveFig('l3');
  drawFrame(S, T, 16); await saveFig('l4');
}
// ---------------- the live view ----------------
const LIVE = { shot: 'c3', t: 0, play: true, speed: 1, yaw: 0, pitch: 0, zoom: 1, dirty: true, n: 2 };
function liveShot() {
  const S = pick(LIVE.shot); return { ...S, text: null, at: t => {
    const s = S.at(t), c = { ...s.cam }, o = { ...s, cam: c, look: { ...s.look, fade: 1, white: 0 } }; if (!LIVE.yaw && !LIVE.pitch && LIVE.zoom === 1) return o;
    const piv = LIVE.shot === 'e4' ? M4.pt(s.olm.M, [0, 1, -4]) : s.focus || (s.pips?.[0] ? M4.pos(s.pips[0].M) : add(c.p, c.m[2], 30)), up = [0, 1, 0];
    const turn = v => { const a = rotV(v, up, LIVE.yaw), r = nrm(cross(rotV(c.m[2], up, LIVE.yaw), up)); return rotV(a, r, LIVE.pitch); }; c.p = add(piv, mul(turn(sub(c.p, piv)), LIVE.zoom)); c.m = c.m.map(turn);
    if (s.set === 'deep') c.p[1] = max(c.p[1], .4); return o; } };
}
function show() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
function live(tell) {      // runs until the frame is removed
  const c = gl.canvas, px = new Uint8Array(4), STEPS = [4, 14]; c.width = W; c.height = H; let last = performance.now(), k = 0, g = null, sm = 60;
  c.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, a: LIVE.yaw, b: LIVE.pitch }; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { g = null; };
  c.onpointermove = e => { if (!g) return; LIVE.yaw = g.a - (e.clientX - g.x) * .006; LIVE.pitch = clamp(g.b - (e.clientY - g.y) * .004, -1.1, 1.1); LIVE.dirty = true; };
  c.onkeydown = e => { const q = { ArrowLeft: [-.08, 0, 1], ArrowRight: [.08, 0, 1], ArrowUp: [0, -.06, 1], ArrowDown: [0, .06, 1], '+': [0, 0, .92], '-': [0, 0, 1.09] }[e.key]; if (!q) return; LIVE.yaw += q[0]; LIVE.pitch = clamp(LIVE.pitch + q[1], -1.1, 1.1); LIVE.zoom = clamp(LIVE.zoom * q[2], .5, 2.5); LIVE.dirty = true; e.preventDefault(); };
  const step = () => {
    if (!c.isConnected) return; const now = performance.now(), dt = min(.2, (now - last) / 1000), L = pick(LIVE.shot).n / FPS - .1; last = now; if (LIVE.off) { setTimeout(step, 200); return; }
    if (LIVE.play) { LIVE.t += dt * LIVE.speed; if (LIVE.t > L) LIVE.t = 0; LIVE.dirty = true; } if (LIVE.dirty) { k = 0; LIVE.dirty = false; }
    const moving = LIVE.play || g, n = moving ? LIVE.n : STEPS[k]; if (moving || k < STEPS.length) { drawFrame(liveShot(), LIVE.t * FPS, n); show(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (!moving) k++; const ms = performance.now() - now; if (moving) { sm = lerp(sm, ms, .15); if (sm > 60 && LIVE.n > 1) { LIVE.n--; sm = 45; } else if (sm < 22 && LIVE.n < 6) { LIVE.n++; sm = 35; } } tell({ ms, n, t: LIVE.t, len: L }); }
    setTimeout(step, moving || k < STEPS.length ? 0 : 60); }; step();
}
