// Two extras that use the film's own renderer: pictures for the page (render.mjs figures) and the live pond inside the page.
GLSL.fig = 'in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){vec2 q=uv;\n#ifdef MAP\nq=vec2(uv.x,.5-(uv.y-.5)*.778);\n#endif\nvec4 a=texture(uT,q);\n#ifdef COLOUR\no=vec4(a.rgb*uK,1.);\n#endif\n#ifdef NORMAL\no=vec4(a.xyz*.5+.5,1.);\n#endif\n#ifdef WAVE\nvec2 s=a.gb*uK;float l=.45+s.x*.8+s.y*.5;o=vec4(l*.55,l*.85,l*.95,1.);\n#endif\n#ifdef CAU\nfloat c=pow(clamp(a.b*.42,0.,1.),1.3);o=vec4(vec3(1.,.86,.60)*c,1.);\n#endif\n}';
const show = (tex, kind, k = 1) => { plain(); bind(OUT.fin); use(prog(null, 'fig', kind), { uT: tex, uK: k }); fsq(); };
async function saveFig(name) { const w = OUT.fin.w, h = OUT.fin.h, px = readBack(w, h); await fetch(`/shot?w=${w}&h=${h}&name=${name}`, { method: 'POST', body: px }); console.log('figure', name); }
async function figures() {
  const w = 1920, h = 1080;
  for (const n of [1, 4, 24]) { await frame('wide', 60, w, h, n); await saveFig('pg-n' + n); }
  // the layers of one picture, taken apart
  const st = SHOTS.wide.at(2.5), cam = camera(st, w, h, 0, 1, 0), one = async (s, name) => { bind(OUT.acc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const T = picture(s, cam, VS_); bind(OUT.acc); use(prog(null, 'copy'), { uT: T.tex, uK: 1 }); fsq(); finishFrame(w, h, 1, s, 60); await saveFig(name); };
  const tone = async (tex, name) => { bind(OUT.acc); use(prog(null, 'copy'), { uT: tex, uK: 1 }); fsq(); finishFrame(w, h, 1, st, 60); await saveFig(name); };
  await one(st, 'pg-l5'); show(VS_.a.all[0], 'COLOUR'); await saveFig('pg-l1'); show(VS_.a.all[1], 'NORMAL'); await saveFig('pg-l2'); await tone(VS_.blit.tex, 'pg-l3'); await tone(VS_.mlit.tex, 'pg-l4');
  await frame('top', 48, w, h, 1); show(E.wave.tex, 'WAVE MAP', 2.2); await saveFig('pg-wave'); show(E.cau.tex, 'CAU MAP'); await saveFig('pg-cau');
}
// ---------------- the live pond ----------------
const LIVE = { shot: 'wide', t: 0, play: true, yaw: 0, pitch: 0, zoom: 1, ev: [], acc: 0, dirty: true, w: 960, h: 540, ms: 0 };
const NAMES = { wide: 5, below: 5, top: 5, swim: 6.2, kiss: 3.7, race2: 2.5, night: 6 };
function liveState(t) {
  const s = SHOTS[LIVE.shot].at(t), d = sub(s.eye, s.to), r = len3(d), a = atan2(d[0], d[2]) + LIVE.yaw, under = s.eye[1] < 0; let p = Math.asin(clamp(d[1] / r, -1, 1)) + LIVE.pitch; if (!under) p = clamp(p, .22, 1.5);
  const R = r * LIVE.zoom; let e = add(s.to, [sin(a) * cos(p) * R, sin(p) * R, cos(a) * cos(p) * R]); if (under) e = [clamp(e[0], -27, 27), clamp(e[1], max(-10.8, W3.bedAt(e[0], e[2]) + 1.2), -1.2), clamp(e[2], -17, 17)]; else if (e[1] < 9) e[1] = 9;
  if (LIVE.shot === 'top' && (LIVE.yaw || LIVE.pitch)) s.up = null; if (LIVE.yaw || LIVE.pitch || LIVE.zoom !== 1) s.focus = s.focus * LIVE.zoom; s.title = null; s.titleK = 0; s.fade = 1; s.eye = e; s.ev = [...(s.ev || []), ...LIVE.ev.filter(q => q.shot === LIVE.shot).map(q => [q.x, q.z, q.t, 6.5, 2])]; return s;
}
async function livePass(f, n, N) {      // picture n of N; n = 0 starts afresh
  const { w, h } = LIVE, t = f / FPS; sizes(w, h); const st = liveState(t + (N > 1 ? (n + .5) / N * .5 / FPS : 0)), key = 'live-' + LIVE.shot, fresh = CUR !== key;
  if (fresh || SHOTS[LIVE.shot].live) { setLook(st.look); E.lamps = st.lamps; E.time = t; E.seed = [.1, .2, .3, .4]; if (fresh) skyMaps(); if (st.goboAt) LU.uGOff = st.goboAt; waves(st.ev, st.tw, st.breeze); sunMap(st); underMaps(st); if (fresh) bakeEnv(st, st.envAt || [0, 1.2, 0]); CUR = key; }
  E.time = t; E.lamps = st.lamps; if (st.goboAt) LU.uGOff = st.goboAt; const r = Rng(f * 7919 + n * 31 + 13); E.seed = [r(), r(), r(), r()];
  if (n === 0) { if ((st.leaves || []).length) sunMap(st); underMaps(st); waves(st.ev, st.tw, st.breeze); bind(OUT.acc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  const cam = camera(st, w, h, n, N, (n * 7 + 3) % N), T = picture(st, cam, VS_); let q = T; if (N > 1 && cam.coc[0] > 0) { plain(); bind(VS_.dof); use(prog(null, 'common dof'), { uNoise: E.noise, uLit: T.tex, uRes: [w, h], uCoc: cam.coc, uSeedF: E.seed }); fsq(); q = VS_.dof; }
  bind(OUT.acc); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(prog(null, 'copy'), { uT: q.tex, uK: .9999999 }); fsq(); gl.disable(gl.BLEND); finishFrame(w, h, n + 1, st, f);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, OUT.fin.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
}
function live(tell) {      // runs until the frame is removed
  const c = gl.canvas; c.width = LIVE.w; c.height = LIVE.h; let last = performance.now(), n = 0, f = 0; const N = 32;
  const pick = e => { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = 1 - (e.clientY - b.top) / b.height * 2, cam = camera(liveState(LIVE.t), LIVE.w, LIVE.h, 0, 1, 0), I = cam.IVP, P = z => { const o = [0, 1, 2, 3].map(i => I[i] * x + I[4 + i] * y + I[8 + i] * z + I[12 + i]); return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; }, a = P(-1), b2 = P(1), k = -a[1] / (b2[1] - a[1]); if (k > 0 && k < 1) { const p = mix3(a, b2, k); if (abs(p[0]) < 32 && abs(p[2]) < 23) { LIVE.ev.push({ x: p[0], z: p[2], t: liveState(LIVE.t).tw, shot: LIVE.shot }); if (LIVE.ev.length > 24) LIVE.ev.shift(); if (!LIVE.play) { LIVE.play = true; tell({ play: true }); } } } };
  let g = null; c.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, a: LIVE.yaw, b: LIVE.pitch, m: 0 }; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.m = max(g.m, hypot(dx, dy)); if (g.m > 5) { LIVE.yaw = g.a - dx * .005; LIVE.pitch = clamp(g.b + dy * .004, -1, 1); LIVE.dirty = true; } }; c.onpointerup = e => { if (g && g.m <= 5) pick(e); g = null; };
  const step = async () => { if (!c.isConnected) return; const now = performance.now(), dt = min(.25, (now - last) / 1000); last = now; if (LIVE.off) { setTimeout(step, 200); return; }
    if (LIVE.play) { const L = NAMES[LIVE.shot]; LIVE.t += dt; if (LIVE.t > L) { const a = liveState(LIVE.t).tw; LIVE.t = 0; const b = liveState(0).tw; LIVE.ev = LIVE.ev.filter(q => q.shot === LIVE.shot && a - q.t < 8); for (const q of LIVE.ev) q.t += b - a; } f = LIVE.t * FPS; await livePass(f, 0, 1); n = 0; LIVE.dirty = true; } else { if (LIVE.dirty) { n = 0; LIVE.dirty = false; } if (n < N) { await livePass(f, n, N); n++; } }
    wait(); tell({ ms: performance.now() - now, n: LIVE.play ? 1 : n, t: LIVE.t }); setTimeout(step, LIVE.play || n < N ? 0 : 60); }; step();
}
