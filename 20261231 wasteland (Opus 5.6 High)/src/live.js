// Two extras that use the film's own renderer: pictures for the page (render.mjs figures) and the live view inside the page.
const saveFig = async name => { const p = grab(); await send(`/shot?name=pg-${name}`, p); console.log('figure', name); };
// a frame of the film with some of its light switched off; f gets the moment and returns what to change
async function altered(id, t, n, f) { const S = SHOTS[id], at = tt => { const s = { ...DEF, ...S.base, ...S.at(tt) }; return { ...s, ...f(s) }; }; SHOTS.alt = { ...S, title: 0, draw: null, base: { ...S.base, title: 0 }, at }; R.envFor = ''; await frame('alt', t, n, 5); R.envFor = ''; }
const SUNONLY = { day: 1e-4, sunK: [1e4, 1e4, 1e4] };
async function figures() {
  const bare = { ap: 0, look: [0, 0, 0, 0], fog: [0, 0, 0, 0], mote: [5, 0], puffs: [] };
  await altered('b2', 4.4, 24, () => ({ ...bare, ...SUNONLY })); await saveFig('l1');                     // only what the sun reaches
  await altered('b2', 4.4, 24, () => bare); await saveFig('l2');                                           // and what it bounces to
  await altered('b2', 4.4, 24, () => ({ ap: 0, look: [0, 0, 0, 0] })); await saveFig('l3');                // dusty air
  await altered('b2', 4.4, 24, () => ({})); await saveFig('l4');                                           // the lens: this is the film
  await altered('b7', 5.2, 24, s => ({ lamp: [0, 0, 0, 0] })); await saveFig('s1');
  await altered('b7', 5.2, 24, s => ({ day: 0 })); await saveFig('s2');
  await altered('b7', 5.2, 24, () => ({})); await saveFig('s3');
  for (const n of [1, 4, 18]) { await altered('c3', 2.2, n, () => ({})); await saveFig('n' + n); }
}
// ---------------- the live view: Otto in the corridor, with a lighting desk ----------------
const LV = { yaw: 0, pitch: 0, zoom: 1, day: 1, lamp: 1, haze: 1, bounce: true, wave: -9, dance: false, t: 0, n: 2, px: 0, py: 0, lx: 0, ly: 0, touched: -9, env: true };
SHOTS.live = { dur: 1e9, set: 'corridor', base: { ...CO }, at: t => {
  const O = [10.6, 0, 0], a = LV.yaw, c = cos(LV.pitch), d = 1.95 * LV.zoom, p = [clamp(O[0] + cos(a) * d * c, .4, 12.8 + .0), clamp(.98 + sin(LV.pitch) * d, .12, 2.35), clamp(sin(a) * d * c - .30 * cos(a), -.98, .98)], k = LV.day, tint = k > .5 ? [1, 1, 1] : mix3([.75, .34, .20], [1, 1, 1], k * 2), u = LV.t - LV.wave;
  const dn = LV.dance ? 1 : 0, b = LV.t * TAU, hop = dn * abs(sin(b)) * .035, sw = dn * sin(b * .5), B = otto({ p: [O[0], hop, sw * .05], yaw: PI / 2 + sw * .45, side: sw * .05, roll: sw * .1, R: [.30, .16 + dn * .22 * max(0, sw), .06 + dn * .1], L: [-.30, .14 + dn * .22 * max(0, -sw), .06 + dn * .1], head: [clamp(LV.lx, -.9, .9) - sw * .3, clamp(LV.ly, -.5, .4), .10 * sin(LV.t * .8) + sw * .12], lids: blink(LV.t % 4.3, 1.2, 3.1) * (dn ? .8 : 1), lidT: dn * .1 });
  return { p, to: [O[0], .74, 0], fov: 46, foc: max(.4, dist(p, [O[0], .85, 0])), ap: .008, exp: 1.0, day: [k, k, k], ...(LV.bounce ? { sunK: tint } : { day: k * 1e-4, sunK: tint.map(v => v * 1e4) }), lamp: LV.bounce ? (u < 3.5 ? [1.25 * LV.lamp, 1, 0, lerp(-1, 32, clamp(u / 3))] : [1.25 * LV.lamp, 0, 0, 0]) : [0, 0, 0, 0], fog: [.012 * LV.haze, 1.2, 1, 0], mote: [5, min(1, LV.haze)], eye: 2.4, env: [10.6, 1.2, .5], rigs: [floorPieces({ x0: 99, v: 1 }, 0), OT(B)] }; } };
function live(tell) {
  const c = gl.canvas, px = new Uint8Array(4); c.width = W; c.height = H; let last = performance.now(), g = null, sm = 60, still = 0, busy = false;
  const pt = e => { const r = c.getBoundingClientRect(); LV.px = (e.clientX - r.left) / r.width * 2 - 1; LV.py = (e.clientY - r.top) / r.height * 2 - 1; LV.touched = LV.t; };
  c.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, a: LV.yaw, b: LV.pitch }; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { g = null; };
  c.onpointermove = e => { pt(e); if (!g) return; LV.yaw = g.a + (e.clientX - g.x) * .006; LV.pitch = clamp(g.b + (e.clientY - g.y) * .004, -.5, .75); };
  c.onkeydown = e => { const q = { ArrowLeft: [-.1, 0, 1], ArrowRight: [.1, 0, 1], ArrowUp: [0, .07, 1], ArrowDown: [0, -.07, 1], '+': [0, 0, .92], '-': [0, 0, 1.09] }[e.key]; if (!q) return; LV.yaw += q[0]; LV.pitch = clamp(LV.pitch + q[1], -.5, .75); LV.zoom = clamp(LV.zoom * q[2], .5, 1.6); e.preventDefault(); };
  const step = async () => {
    if (!c.isConnected) return; if (LV.off) { last = performance.now(); setTimeout(step, 200); return; } const now = performance.now(), dt = min(.2, (now - last) / 1000); last = now;
    if (!LV.freeze) { LV.t += dt; still = 0; const w = LV.t - LV.touched < 3 && !g, tx = w ? LV.px * .75 - LV.yaw : -LV.yaw * .8, ty = w ? LV.py * .35 : 0; LV.lx += (tx - LV.lx) * min(1, dt * 5); LV.ly += (ty - LV.ly) * min(1, dt * 5); } else if (g || LV.env) still = 0;
    if (LV.env) { R.envFor = ''; LV.env = false; }
    const n = LV.freeze && !g ? (still < 1 ? 4 : 18) : LV.n; if (!(LV.freeze && still > 1)) { try { await frame('live', LV.t, n, floor(LV.t * 24) % 997); } catch (e) { tell({ bad: e.message }); return; }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.fin.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.fin.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (LV.freeze && !g) still++;
      const ms = performance.now() - now; if (!LV.freeze) { sm = lerp(sm, ms, .15); if (sm > 70 && LV.n > 1) { LV.n--; sm = 50; } else if (sm < 24 && LV.n < 6) { LV.n++; sm = 38; } } tell({ ms, n: max(1, n) }); }
    setTimeout(step, LV.freeze && still > 1 ? 60 : 0); }; step();
}
