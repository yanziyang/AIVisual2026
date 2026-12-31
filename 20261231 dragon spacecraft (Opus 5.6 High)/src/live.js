// Two extras that use the film's own renderer: pictures for the page (render.mjs figures) and the live view inside the page.
const saveFig = async name => { await post(`/shot?w=${W}&h=${H}&name=pg-${name}`); console.log('figure', name); };
async function figures() {
  for (const n of [1, 6, 56]) { drawFrame(SHOTS.petals, 72, n); await saveFig('n' + n); }
  // one frame taken apart: the same shader, stopped at different places
  const full = R.obj, end = ' o=vec4(min(c,vec3(900.)),dst);', cut = '\n // the Earth as a lamp', one = async (name, code, N = 24) => { const f = F_OBJ.replace(cut, ' vec3 cS=c;' + cut).replace(end, code + end); if (f.length <= F_OBJ.length + 12) throw Error('figure code'); R.obj = program(V_OBJ, f); drawFrame({ ...SHOTS.side, hud: null }, 72, N); await saveFig(name); R.obj = full; };
  await one('l1', ' c=(Ng*.5+.5)*(Ng*.5+.5)*1.1;'); await one('l2', ' c=mix(al,F0,me)*1.5+em*.0;'); await one('l3', ' c=cS;', 36); await one('l4', ' c-=cS;', 36); await one('l5', ' c+=0.;', 36);
}
// ---------------- the live view ----------------
const LIVE = { shot: 'side', t: 0, play: true, yaw: 0, pitch: 0, zoom: 1, sun: null, dirty: true, n: 2 };
function liveShot() {
  const S = SHOTS[LIVE.shot]; return { ...S, hud: null, shutter: .5, at: t => {
    const s = S.at(t), c = { ...s.cam }, d = sub(c.p, c.to), far = len3(d);
    if (LIVE.yaw || LIVE.pitch || LIVE.zoom !== 1) { const piv = LIVE.shot === 'run' ? add(c.p, nrm(d), -min(far, 14)) : c.to, e = sub(c.p, piv), r = len3(e) * LIVE.zoom, a = atan2(e[0], e[2]) + LIVE.yaw, b = clamp(Math.asin(clamp(e[1] / len3(e), -1, 1)) + LIVE.pitch, -1.5, 1.5); c.p = add(piv, [sin(a) * cos(b) * r, sin(b) * r, cos(a) * cos(b) * r]); if (piv !== c.to) c.to = piv; c.fd = (c.fd || r) + r - len3(e); }
    const o = { ...s, cam: c, look: { ...s.look, fade: 1 } }; if (LIVE.sun !== null && !s.key) { const q = nrm(s.sun), h = hypot(q[0], q[2]) || 1, a = LIVE.sun * PI / 180; o.sun = [q[0] / h * cos(a), sin(a), q[2] / h * cos(a)]; if (LIVE.sun < -15) o.look.exp = lerp(o.look.exp, 2.6, smooth(-15, -21, LIVE.sun)); } return o; } };
}
const liveHeight = () => { const s = SHOTS[LIVE.shot].at(LIVE.t); return Math.asin(nrm(s.sun)[1]) * 180 / PI; };
function show() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
function live(tell) {      // runs until the frame is removed
  const c = gl.canvas, px = new Uint8Array(4), STEPS = [4, 14, 48]; c.width = W; c.height = H; let last = performance.now(), k = 0, g = null, sm = 60;
  c.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, a: LIVE.yaw, b: LIVE.pitch }; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { g = null; };
  c.onpointermove = e => { if (!g) return; LIVE.yaw = g.a - (e.clientX - g.x) * .005; LIVE.pitch = g.b + (e.clientY - g.y) * .004; LIVE.dirty = true; };
  c.onkeydown = e => { const q = { ArrowLeft: [-.06, 0, 1], ArrowRight: [.06, 0, 1], ArrowUp: [0, .05, 1], ArrowDown: [0, -.05, 1], '+': [0, 0, .92], '-': [0, 0, 1.09] }[e.key]; if (!q) return; LIVE.yaw += q[0]; LIVE.pitch += q[1]; LIVE.zoom = clamp(LIVE.zoom * q[2], .5, 2.5); LIVE.dirty = true; e.preventDefault(); };
  const step = () => {
    if (!c.isConnected) return; const now = performance.now(), dt = min(.2, (now - last) / 1000); last = now; if (LIVE.off) { setTimeout(step, 200); return; }
    if (LIVE.play) { LIVE.t += dt; const L = SHOTS[LIVE.shot].n / FPS_ - .1; if (LIVE.t > L) LIVE.t = 0; LIVE.dirty = true; } if (LIVE.dirty) { k = 0; LIVE.dirty = false; }
    const moving = LIVE.play || g, N = moving ? LIVE.n : STEPS[k]; if (moving || k < STEPS.length) { drawFrame(liveShot(), LIVE.t * FPS_, N); show(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.O.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (!moving) k++; const ms = performance.now() - now; if (moving) { sm = lerp(sm, ms, .15); if (sm > 60 && LIVE.n > 1) { LIVE.n--; sm = 45; } else if (sm < 22 && LIVE.n < 6) { LIVE.n++; sm = 35; } } tell({ ms, n: N, t: LIVE.t, len: SHOTS[LIVE.shot].n / FPS_, el: LIVE.sun ?? liveHeight(), fixed: !!SHOTS[LIVE.shot].at(LIVE.t).key }); }
    setTimeout(step, moving || k < STEPS.length ? 0 : 60); }; step();
}
