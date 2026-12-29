// Draws one film frame: N complete pictures at slightly different moments and lens positions, added up, then developed like film.
const pixels = new Uint8Array(W * H1 * 4), R = {}, TX = {}, PROGS = {}, SCOPE = 804;
const LOOK = { exp: 1, bloom: .10, streak: .05, ca: .0009, sat: 1.06, con: .35, vig: .55, tintS: [.92, .99, 1.08], tintH: [1.03, 1, .95], grain: .055, fade: 1, white: 0, open: 0, ta: 0, txc: [1, .97, .92, 1] };
const HOLE = { uBend: 1, uDisk: 1, uHeat: .62, uBeam: 1.5, uShift: .35, uSwirl: 2.2, uRd: [8.5, 14], uVel: [0, 0, 0], uFall: 0, uStars: 1, uEnvMap: 0, uBlue: 1.6, uSteps: 220, uDT: 40 };
function initView() {
  R.A = target(W, H1, gl.RGBA16F); R.O = target(W, H1, gl.RGBA8); R.B = []; R.U = []; R.S = [];
  for (let i = 0, w = W / 2, h = H1 / 2; i < 7; i++, w = max(2, w >> 1), h = max(2, h >> 1)) { R.B.push(target(w, h, gl.RGBA16F)); R.U.push(target(w, h, gl.RGBA16F)); }
  for (let i = 0; i < 2; i++) R.S.push(target(480, 270, gl.RGBA16F));
  R.env = target(2048, 1024, gl.RGBA16F, { levels: 11, wrapS: gl.REPEAT }); R.cv = document.createElement('canvas'); R.cv.width = W; R.cv.height = H1; R.txt = tex2(W, H1, gl.R8);
  for (const n of ['down', 'up', 'streak', 'final']) R[n] = program(n);
}
const prog = k => PROGS[k] = PROGS[k] || program(...FILMPROGS[k]);
// lines of text: [string, x, y, size, letter spacing, font, brightness]
function setText(list) { const key = JSON.stringify(list); if (R.txtKey === key) return; R.txtKey = key; const c = R.cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, W, H1); c.textBaseline = 'middle'; c.textAlign = 'center'; for (const [s, x, y, size, sp, font, a = 1] of list) { const v = round(255 * a); c.fillStyle = `rgb(${v},${v},${v})`; c.font = font.replace('$', size); c.letterSpacing = sp + 'px'; c.fillText(s, x + sp / 2, y); }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); edit(R.txt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, R.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
// what the hole looks like from one place, in all directions: used to light and mirror things near the camera
function bakeEnv(e) { const key = JSON.stringify(e); if (R.envKey === key) return; R.envKey = key; const P = prog(e.prog || 'hole'), b = () => { bindT(R.env); use(P, { tN: TX.n, tSky: TX.sky, uRect: [0, 0, 2048, 1024], uSeed: 0, uTan: 1, uJit: [0, 0], uLens: [0, 0, 1e3], ...(e.prog ? {} : HOLE), uCam: e.p, uT: 0, ...e.u, uEnvMap: 1 }); }; gl.disable(gl.BLEND); b(); strips(0, 0, 2048, 1024, 8, b); edit(R.env.tex); gl.generateMipmap(gl.TEXTURE_2D); }
function drawFrame(S, fr, N) {
  const shut = S.shutter ?? .5, mid = S.at(fr / FPS), L = { ...LOOK, ...S.look, ...mid.look, ...window.OVER }, dbg = window.DBG || {}; if (S.env) bakeEnv(typeof S.env === 'function' ? S.env(fr / FPS) : S.env);
  const h = 2 * round(lerp(SCOPE, H1, L.open) / 2), rect = [0, (H1 - h) / 2, W, h], P = prog(S.prog), nx = S.strips || 3;
  bindT(R.A); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (S.n) N = max(1, round(N * S.n));
  for (let i = 0; i < N; i++) {
    const t = (fr + ((i + .5) / N - .5) * shut) / FPS, s = S.at(t), c = s.cam, a = i * 2.39996, lr = (N > 1 ? s.aper || 0 : 0) * sqrt((i + .5) / N), J = N > 1 ? [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5] : [0, 0];
    const G = { tN: TX.n, tSky: TX.sky, tEnv: R.env, uRect: rect, uJit: J, uCam: c.p, uCr: c.m[0], uCu: c.m[1], uCf: c.m[2], uTan: tan(c.fov / 2), uT: t, uSeed: (fr % 64) * 7 + i, uEnvMap: 0, uLens: [cos(a) * lr, sin(a) * lr, s.focus || 1e3] };
    bindT(R.A); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / N); use(P, G, S.base, s.u, dbg); strips(rect[0], rect[1], rect[2], rect[3], nx);
    for (const q of s.parts || []) { const D = prog('dots'), dt = shut / FPS / N, c2 = S.at(t + dt).cam; use(D, G, { uW: 1 / N, uAx: [0, 0, 1], uDtS: dt, uCam2: c2.p, uCr2: c2.m[0], uCu2: c2.m[1], uCf2: c2.m[2], uP: [0, 0, 0, 0], uQ: [0, 0, 0, 0] }, q.u); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST); gl.scissor(...rect); gl.bindVertexArray(vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); gl.disable(gl.SCISSOR_TEST); }
    if (i % (S.sync || 3) === (S.sync || 3) - 1) wait();
  }
  gl.disable(gl.BLEND); develop(L, rect, (S.f0 || 0) + fr);
}
function develop(L, rect, frame) {
  let p = R.A; R.B.forEach((b, i) => { bindT(b); use(R.down, { tC: p, uE: [1 / p.w, 1 / p.h], uFirst: i ? 0 : 1 }); fsq(); p = b; });
  p = R.B[6]; for (let i = 5; i >= 0; i--) { const b = R.U[i]; bindT(b); use(R.up, { tC: p, tB: R.B[i], uE: [1 / p.w, 1 / p.h], uS: [1 / b.w, 1 / b.h], uMix: .62 }); fsq(); p = b; }
  [1, 3, 8].forEach((st, i) => { bindT(R.S[i & 1]); use(R.streak, { tC: i ? R.S[1 - (i & 1)] : R.B[1], uE: [1 / 480, 1 / 270], uFirst: i ? 0 : 1, uStep: st }); fsq(); });
  if (L.text) setText(L.text);
  bindT(R.O); use(R.final, { tC: R.A, tB: R.U[0], tS: R.S[0], tTx: R.txt, uRect: rect, uExp: L.exp, uFade: L.fade, uWhite: L.white, uTxt: L.text ? L.ta : 0, uTxC: L.txc, uBloom: L.bloom, uStreak: L.streak, uCA: L.ca, uSat: L.sat, uCon: L.con, uVig: L.vig, uFrame: frame, uGrain: L.grain, uTintS: L.tintS, uTintH: L.tintH }); fsq();
}
const readFrame = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, R.O.fb); gl.readPixels(0, 0, W, H1, gl.RGBA, gl.UNSIGNED_BYTE, pixels); };
