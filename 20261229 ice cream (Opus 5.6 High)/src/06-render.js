// One frame: lay the chocolate for this moment, trace many light paths per pixel, clean up, grade.
const FOCUS = [[0, 75, -8, 0], [1.9, 60, -8, 0], [2.25, -120, 0, -40], [2.6, -166, 0, -45], [2.78, -166, 0, -45], [3.02, -8, -20, 14], [3.25, 12, -18, 16], [3.5, 32, -8, 8], [5, 36, -8, 6], [6, 28, -10, 8], [7.2, 34, -10, 6], [8.2, 58, -12, 2], [9, 60, -14, 2], [9.3, 86, -20, 8], [10, 78, -14, 0], [12.4, 72, -13, 0], [13.2, 82, -8, -4], [14.1, 84, -8, -4], [14.6, 102, -14, -4], [15.4, 100, -16, -4], [16.1, 92, -14, -2]];
const APERTURE = [[0, 8.5], [2, 8.5], [3, 7], [9, 7], [10, 6.4], [14.2, 6.6], [16, 8.5]];
let R = null;
function setup() {
  const cream = bakeMound(); buildChocolate(cream);
  R = { cream, trace: program('noise vol scene trace', 'NS=' + NS), res: program('resolve'), atr: program('atrous'), down: program('down'), blur: program('blur'), grade: program('noise grade'), size: 0 }; console.log('shaders ready');
}
function targets(w, h) {
  if (R.size === w) return; R.size = w; R.w = w; R.h = h;
  R.acc = target(w, h, [gl.RGBA32F, gl.RGBA16F, gl.RGBA16F]); R.g = target(w, h, [gl.RGBA32F, gl.RGBA16F, gl.RGBA16F]); R.a = target(w, h, gl.RGBA32F, gl.LINEAR); R.b = target(w, h, gl.RGBA32F, gl.LINEAR); R.out = target(w, h, gl.RGBA8);
  R.d = [2, 4, 8].map(k => target(ceil(w / k), ceil(h / k), gl.RGBA16F, gl.LINEAR)); R.e = target(ceil(w / 8), ceil(h / 8), gl.RGBA16F, gl.LINEAR);
}
const SHUTTER = .5 / 24;
// a picture is made of passes: each one adds a light path per pixel at a slightly different moment and lens position
function begin(t, w, h) { targets(w, h); R.vol = layChocolate(R.cream.fine, t); bindT(R.acc); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
function pass(t, i, N, opt = {}) {
  const tt = opt.freeze ? t : t + ((i + .5) / N - .5) * SHUTTER, C = opt.cam || camera(tt), F = opt.focus || keyed(FOCUS, tt), ap = opt.ap ?? keyed(APERTURE, tt)[0], S = stream(tt), P = S.s;
  let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const q of [...P, S.L[1] < 600 ? S.L : P[0], S.O[1] < 600 ? S.O : P[0]]) for (let k = 0; k < 3; k++) { a[k] = min(a[k], q[k] - q[3] * 1.35 - 2); b[k] = max(b[k], q[k] + q[3] * 1.35 + 2); }
  bindT(R.acc); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
  use(R.trace, { uM: R.vol, uW: R.cream.coarse, uB0: B0, uB1: B1, uC0: C0, uC1: C1, uS: P, uL: S.L, uO: S.O, uSa: a, uSb: b, uOn: S.on, uT: t, uTop: S.on ? max(118, min(b[1], 420)) : 118, uP: C.p, uR: C.r, uU: C.u, uF: C.d, uFl: C.f, uFocus: max(60, dot(sub(F, C.p), C.d)), uAp: ap, uRes: [R.w, R.h], uN: i, uSeed: opt.freeze ? 1 : round(t * 24) }); fsq();
}
// average, clean up what noise is left, then lens and film
function finish(t, N, opt = {}) {
  gl.disable(gl.BLEND); bindT(R.g); use(R.res, { uC: R.acc.all[0], uG: R.acc.all[1], uA: R.acc.all[2], uK: 1 / N }); fsq();
  let src = R.g, dst = R.a; const G = { uG: R.g.all[1], uA: R.g.all[2], uSig: opt.sig ?? 3 }; for (const st of opt.raw ? [] : [1, 2, 4, 8]) { bindT(dst); use(R.atr, { uC: src, uStep: st, ...G }); fsq(); src = dst; dst = dst === R.a ? R.b : R.a; }
  if (src === R.g) { bindT(R.a); use(R.atr, { uC: src, uStep: 1, ...G, uSig: 1e-6 }); fsq(); src = R.a; }
  let q = src; for (const d of R.d) { bindT(d); use(R.down, { uC: q, uD: [1 / d.w, 1 / d.h], uT0: 0 }); fsq(); q = d; } bindT(R.e); use(R.blur, { uC: q, uD: [1.6, 0] }); fsq(); bindT(R.d[2]); use(R.blur, { uC: R.e, uD: [0, 1.6] }); fsq();
  bindT(R.out); use(R.grade, { uC: src, uB: R.d[2], uRes: [R.w, R.h], uT: t, uFade: opt.fade ?? 1 }); fsq(); wait(); return R.out;
}
function traceFrame(t, N, scale = 1, opt = {}) { begin(t, round(1920 * scale), round(1080 * scale)); for (let i = 0; i < N; i++) { pass(t, i, N, opt); wait(); } return finish(t, N, opt); }
const pixels = () => { bindT(R.out); const a = new Uint8Array(R.w * R.h * 4); gl.readPixels(0, 0, R.w, R.h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
