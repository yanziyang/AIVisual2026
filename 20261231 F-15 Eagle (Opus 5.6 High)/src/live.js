// Two extras that use the film's own renderer: pictures for the page (render.mjs figures) and the live view inside the page.
const saveFig = async name => { readFrame(); await post(`/shot?w=${W}&h=${H}&name=pg-${name}`, pixels.slice()); console.log('figure', name); }, pick = id => SHOTS.find(s => s.id === id);
async function figures() {
  for (const n of [1, 5, 20]) { drawFrame(pick('a4'), 25, n); await saveFig('n' + n); }                        // one, five and twenty pictures in one frame
  for (const [i, st] of [1, 2, 3, 9].entries()) { window.STEP = st; drawFrame(pick('b5'), 80, 20); await saveFig('l' + (i + 1)); } window.STEP = 9;   // one frame, stopped after every stage
}
// ---------------- the live view ----------------
const LIVE = { shot: 'b2', t: 0, play: true, speed: 1, yaw: 0, pitch: 0, zoom: 1, dirty: true, n: 2 }, PILOT = { a1: 1, d1: 1 };
function liveShot() {
  const S = pick(LIVE.shot); return { ...S, hud: null, hudglow: 0, at: t => {
    const s = S.at(t), c = { ...s.cam }, o = { ...s, cam: c, look: { ...s.look, fade: 1, white: 0 } }; if (!LIVE.yaw && !LIVE.pitch && LIVE.zoom === 1) return o;
    const j = s.jets.find(q => q.hull === 'eagle'); if (!j) return o; const pit = PILOT[LIVE.shot], piv = pit ? M4.pt(j.M, [0, .92, Z(5.3)]) : LIVE.shot === 'a5' ? M4.pt(j.M, [0, 0, Z(17.5)]) : M4.pt(j.M, [0, .3, 0]), up = pit || LIVE.shot === 'a5' ? j.u : [0, 1, 0];
    const turn = v => { const a = rotV(v, up, LIVE.yaw), r = nrm(cross(rotV(c.m[2], up, LIVE.yaw), up)); return rotV(a, r, LIVE.pitch); }; let d = mul(turn(sub(c.p, piv)), LIVE.zoom); c.p = add(piv, d); c.m = c.m.map(turn); if (!pit && (s.env?.light || S.env.light) === 'storm') c.p[1] = max(c.p[1], 5); return o; } };
}
function show() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
function live(tell) {      // runs until the frame is removed
  const c = gl.canvas, px = new Uint8Array(4), STEPS = [4, 16]; c.width = W; c.height = H; let last = performance.now(), k = 0, g = null, sm = 60;
  c.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, a: LIVE.yaw, b: LIVE.pitch }; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { g = null; };
  c.onpointermove = e => { if (!g) return; LIVE.yaw = g.a - (e.clientX - g.x) * .006; LIVE.pitch = clamp(g.b - (e.clientY - g.y) * .004, -1.2, 1.2); LIVE.dirty = true; };
  c.onkeydown = e => { const q = { ArrowLeft: [-.08, 0, 1], ArrowRight: [.08, 0, 1], ArrowUp: [0, -.06, 1], ArrowDown: [0, .06, 1], '+': [0, 0, .92], '-': [0, 0, 1.09] }[e.key]; if (!q) return; LIVE.yaw += q[0]; LIVE.pitch = clamp(LIVE.pitch + q[1], -1.2, 1.2); LIVE.zoom = clamp(LIVE.zoom * q[2], .5, 2.5); LIVE.dirty = true; e.preventDefault(); };
  const step = () => {
    if (!c.isConnected) return; const now = performance.now(), dt = min(.2, (now - last) / 1000), L = pick(LIVE.shot).n / FPS - .1; last = now; if (LIVE.off) { setTimeout(step, 200); return; }
    if (LIVE.play) { LIVE.t += dt * LIVE.speed; if (LIVE.t > L) LIVE.t = 0; LIVE.dirty = true; } if (LIVE.dirty) { k = 0; LIVE.dirty = false; }
    const moving = LIVE.play || g, N = moving ? LIVE.n : STEPS[k]; if (moving || k < STEPS.length) { drawFrame(liveShot(), LIVE.t * FPS, N); show(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (!moving) k++; const ms = performance.now() - now; if (moving) { sm = lerp(sm, ms, .15); if (sm > 60 && LIVE.n > 1) { LIVE.n--; sm = 45; } else if (sm < 22 && LIVE.n < 6) { LIVE.n++; sm = 35; } } tell({ ms, n: N, t: LIVE.t, len: L }); }
    setTimeout(step, moving || k < STEPS.length ? 0 : 60); }; step();
}
