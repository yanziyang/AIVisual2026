// Draws one film frame: N complete pictures at slightly different moments and lens positions, added up in linear light.
const W = 1920, H = 1080, FPS_ = FPS, T_ = {}, FOGN = [240, 135, 64], pixels = new Uint8Array(W * H * 4), stat = { tris: 0 };
const LOOK = {
  sun: [.30, .56, .77], sunC: [7.5, 6.6, 5.4], zen: [.26, .50, .95], hor: [.86, .96, 1.0], glow: [1.2, .78, .38], amb: 2.3, bounce: .30,
  haze: [.0040, 16, .8, 1], plume: [.17, 3.4, 9, 1], bow: [0, 42], exp: .60, bloom: .07, sat: 1.10, con: .12, vig: .34, lift: [.95, 1.0, 1.05], gain: [1.015, 1.0, .985],
  aper: .012, focus: 20, near: .15, far: 700, steps: 34, drops: 0, white: 0, fade: 1, txt: 0, motes: 1, shutter: .5,
};
function initRender() {
  const g = [tex(W, H, 'RGBA8', null, { near: 1 }), tex(W, H, 'RGB10', null, { near: 1 }), tex(W, H, 'RGBA8', null, { near: 1 })];
  T_.G = target(W, H, g, 'D32'); T_.L = [0, 1, 2].map(() => target(W, H, ['RGBA16F'])); T_.A = target(W, H, ['RGBA16F']); T_.O = target(W, H, ['RGBA8']);
  T_.S = [2048, 2048, 3072].map(n => target(n, n, [], tex(n, n, 'D32', null, { compare: 1 })));
  T_.fogS = tex(...FOGN.slice(0, 2), 'RGBA16F', null, { depth3: FOGN[2] }); T_.fogI = tex(...FOGN.slice(0, 2), 'RGBA16F', null, { depth3: FOGN[2] });
  T_.B = []; T_.U = []; for (let i = 0, w = W / 2, h = H / 2; i < 7; i++, w = max(2, w >> 1), h = max(2, h >> 1)) { T_.B.push(target(w, h, ['RGBA16F'])); T_.U.push(target(w, h, ['RGBA16F'])); }
  T_.sheetD = prog('sheet_vs', 'depth_fs', 'SKIRT=0.'); T_.sheetG = prog('sheet_vs', 'noise gout ground sheet_fs', 'SKIRT=1.'); T_.plantD = prog('plant_vs', 'noise plantdepth_fs'); T_.plantG = prog('plant_vs', 'noise gout ground plant_fs');
  const cv = T_.cv = document.createElement('canvas'); cv.width = W; cv.height = H; T_.txt = tex(W, H, 'R8');
}
const NOGUST = [0, 0, 0, 0];
// ---- the grid that knows how much sky each place sees, and how much light the sunlit things around it give back
const wide = () => { const c = [0, 25, 52], r = 112; return { c, r }; };
function orthoAt(c, r, dir, size, depth) { const f = mul(dir, -1), [x, y] = basis(f), s = 2 * r / size, a = dot(c, x), b = dot(c, y), p = add(add(c, x, floor(a / s) * s - a), y, floor(b / s) * s - b), D = depth; const m = M4.mul(M4.ortho(r, r, 0, 2 * D), M4.view(add(p, dir, D), x, y, f)); return { m, planes: [[...x, r - dot(x, p)], [...mul(x, -1), r + dot(x, p)], [...y, r - dot(y, p)], [...mul(y, -1), r + dot(y, p)]] }; }
function bakeSky() {
  const { c, r } = wide(), Z = target(1024, 1024, [], tex(1024, 1024, 'D32', null, { near: 1 })), acc = tex(VOX[0], VOX[1], 'RGBA16F', null, { depth3: VOX[2] }), list = new DrawList().gather([], null, 1024 / (2 * r), .8), n = 48; TX.vis = tex(VOX[0], VOX[1], 'RGBA16F', null, { depth3: VOX[2] });
  slices(acc, null, true); for (let k = 0; k < VOX[2]; k++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, acc.t, 0, k); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  for (let i = 0; i < n; i++) {
    const y = (i + .5) / n, a = i * 2.39996, d = nrm([cos(a) * sqrt(1 - y * y), max(y, .03), sin(a) * sqrt(1 - y * y)]), { m } = orthoAt(c, r, d, 1024, 160); into(Z); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); list.draw(T_.plantD, T_.sheetD, { uVP: m, uT: 0, uGust: NOGUST, uSeed: i, uCam: [0, 0, 0] }); gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); slices(acc, k => { use(prog('', 'vis_fs'), { tZ: Z.z, uM: m, uRLo: REGION.lo, uRSz: REGION.size, uD: d, uZ: (k + .5) / VOX[2], uW: 1 }); triangle(); }); gl.disable(gl.BLEND); gl.flush();
  }
  slices(TX.vis, k => { use(prog('', 'visnorm_fs'), { tV: acc, uZ: (k + .5) / VOX[2], uK: .5 / n }); triangle(); }); gl.deleteTexture(acc.t); T_.wideList = list;
}
const BOUNCE = new Map();
function bounceFor(L) {
  const key = L.sun.map(x => x.toFixed(3)).join() + L.sunC.join(); if (BOUNCE.has(key)) return BOUNCE.get(key); for (const [k, t] of BOUNCE) { gl.deleteTexture(t.t); BOUNCE.delete(k); }
  const { c, r } = wide(), G = T_.BG ||= target(1024, 1024, ['RGBA8', 'RGB10', 'RGBA8'], 'D32'), { m } = orthoAt(c, r, L.sun, 1024, 160), t = tex(VOX[0], VOX[1], 'RGBA16F', null, { depth3: VOX[2], mip: 1 });
  into(G); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); T_.wideList.draw(T_.plantG, T_.sheetG, { uVP: m, uT: 0, uGust: NOGUST, uSeed: 0, uCam: mul(L.sun, 200) }); gl.disable(gl.DEPTH_TEST);
  slices(t, k => { use(prog('', 'bounce_fs'), { tZ: G.z, tC: G.c[0], uM: m, uRLo: REGION.lo, uRSz: REGION.size, uSunC: L.sunC, uZ: (k + .5) / VOX[2], uDepth: 320 }); triangle(); }); mipmaps(t); BOUNCE.set(key, t); return t;
}
// ---- camera: { p, m: [right, up, forward], fov }, picture offset in pixels, place on the lens
function camMat(c, L, foc, jx = 0, jy = 0, lx = 0, ly = 0) {
  const t = tan(c.fov / 2), k = t * H / W, n = L.near, [r, u, f] = c.m, ox = jx * 2 * t / W - lx / foc, oy = jy * 2 * k / H - ly / foc, p = add(add(c.p, r, lx), u, ly), P = M4.frustum((-t + ox) * n, (t + ox) * n, (-k + oy) * n, (k + oy) * n, n, L.far);
  return { p, vp: M4.mul(P, M4.view(p, r, u, f)), ray: new Float32Array([r[0] * t, r[1] * t, r[2] * t, u[0] * k, u[1] * k, u[2] * k, f[0] + r[0] * ox + u[0] * oy, f[1] + r[1] * ox + u[1] * oy, f[2] + r[2] * ox + u[2] * oy]) };
}
const lookAt = (p, to, fov, roll = 0) => { const f = nrm(sub(to, p)), [r, u] = basis(f), c = cos(roll), s = sin(roll); return { p, m: [add(mul(r, c), u, s), add(mul(u, c), r, -s), f], fov }; };
function viewPlanes(c, k = 1.12) { const t = tan(c.fov / 2) * k, v = tan(c.fov / 2) * H / W * k * 1.05, [r, u, f] = c.m; return [[1, 0, t], [-1, 0, t], [0, 1, v], [0, -1, v]].map(([a, b, q]) => { const n = nrm(add(add(mul(r, a), u, b), f, q)); return [...n, -dot(n, c.p) + .3]; }).concat([[...f, -dot(f, c.p) + 1]]); }
const FALLS = { o: new Float32Array(16), f: new Float32Array(16), n: 0 };
function placeFalls() {
  const add4 = (o, h, f, w, v) => { FALLS.o.set([...o, h], FALLS.n * 4); FALLS.f.set([f[0], f[1], w, v], FALLS.n * 4); FALLS.n++; }; add4([0, LIP_Y - .35, .35], LIP_Y + .2, [0, 1], 7.3, 2.6);
  const S = SHEETS[0], at = (a, w, v) => { const i = round((a + 150) / 300 * (S.w - 1)); let m = [0, 1e9, 0]; for (let j = -6; j <= 6; j++) { const { p } = sample(S, i + j, (.72 * S.h | 0)); if (p[1] < m[1]) m = p; } const t = a / 34, n = abs(a) < 53 ? [-sin(t), cos(t)] : [-Math.sign(a), 0], q = [m[0] + n[0] * .9, m[1] - .2, m[2] + n[1] * .9]; add4(q, q[1] - max(floorY(q[0] + n[0] * 5, q[2] + n[1] * 5), 0) + .3, n, w, v); };
  at(-23.5, .95, 2.4); at(20.5, .55, 2.1); at(36, .75, 2.2);
}
const TEXTS = {};
function setText(key) { if (T_.txtKey === key) return; T_.txtKey = key; const c = T_.cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'center'; for (const [s, x, y, font, sp] of TEXTS[key]) { c.font = font; c.letterSpacing = sp + 'px'; c.fillText(s, x + sp / 2, y); } gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, T_.txt.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, T_.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
const VIEW = new DrawList(), SH = [new DrawList(), new DrawList(), new DrawList()], cache = {};
// part = [from, to] draws only some of the N pictures and adds them to the ones before (for the live scene on the page)
function drawFrame(S, fr, N, warm = 0, part = null) {
  const t0 = fr / FPS, mid = S.at(t0), L = { ...LOOK, ...S.look, ...mid.look, ...window.OVER }; L.sun = nrm(L.sun); const tAt = k => t0 + (k / N - .5) * L.shutter / FPS, slow = x => mid.T == null ? (S.T0 || 0) + x : S.at(x).T; stat.tris = 0;
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const bnc = bounceFor(L), T0 = slow(t0), foc0 = mid.cam.p;
  // shadows: a tight map where the camera looks, a middle one, and one for the whole gorge
  const near = mid.shadow || [add(foc0, mid.cam.m[2], 7), 11], c1 = [add(foc0, mid.cam.m[2], mid.shadow1 ? mid.shadow1 - 6 : 24), mid.shadow1 || 34], zones = [near, c1, [[0, 24, 46], 98]], mats = [];
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
  zones.forEach(([c, r], i) => {
    const Z = T_.S[i], D = i === 2 ? 170 : 90, { m, planes } = orthoAt(c, r, L.sun, Z.w, D); mats.push(m); const key = [...m].map(x => x.toFixed(5)).join(); if (i === 2 && cache.wide === key) return; if (i === 2) cache.wide = key;
    into(Z); gl.clear(gl.DEPTH_BUFFER_BIT); SH[i].gather(planes, null, Z.w / (2 * r), i === 2 ? 1.6 : 2.2, i === 0 ? .8 : .55); SH[i].draw(T_.plantD, T_.sheetD, { uVP: m, uT: T0, uGust: NOGUST, uSeed: fr % 7, uCam: foc0 }); if (window.drawActors) drawActors(S, t0, { uVP: m, uT: T0 }, true);
  });
  gl.disable(gl.POLYGON_OFFSET_FILL); const SM = new Float32Array(48); mats.forEach((m, i) => SM.set(m, i * 16));
  const px = W / 2 / tan(mid.cam.fov / 2), fogZ = [.3, mid.fogFar || 170]; VIEW.gather(viewPlanes(mid.cam), mid.cam.p, px, 1.1);
  const G = { uSun: L.sun, uSunC: L.sunC, uZen: L.zen, uHor: L.hor, uGlow: L.glow, uAmb: L.amb, uBounce: L.bounce, tVis: TX.vis, tBnc: bnc, tN3: TX.noise, uRLo: REGION.lo, uRSz: REGION.size, tS0: T_.S[0].z, tS1: T_.S[1].z, tS2: T_.S[2].z, uSM: SM, uSR: zones.map(z => z[1]), uHaze: L.haze, uPlume: L.plume, uFogZ: fogZ, uBow: [...L.bow, 0, 0], uFO: FALLS.o, uFF: FALLS.f, uFN: FALLS.n, uNF: [L.near, L.far], uPx: px, uGust: mid.gust || NOGUST, uSteps: L.steps, uRiverY: LIP_Y - .28, uSplash: mid.splash || new Float32Array(16) };
  if (!part || !part[0]) { into(T_.A); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  for (let i = part ? part[0] : -warm; i < (part ? part[1] : N); i++) {
    const k = max(i, 0), t = tAt(k + .5), s = S.at(t), foc = s.focus ?? L.focus, ap = N === 1 ? 0 : s.aper ?? L.aper, jx = N === 1 ? 0 : halton(k + 1, 2) - .5, jy = N === 1 ? 0 : halton(k + 1, 3) - .5, la = k * 2.39996, lr = ap * sqrt((k + .5) / N), cam = camMat(s.cam, L, foc, jx, jy, cos(la) * lr, sin(la) * lr), s2 = S.at(tAt(k + 1.5)), nx = N === 1 ? cam : camMat(s2.cam, L, foc, jx, jy, cos(la) * lr, sin(la) * lr);
    const vel = new Float32Array(48); (s.birds || []).slice(0, 16).forEach((b, i) => { const c = (s2.birds || [])[i]; if (c) vel.set(sub(c.p, b.p), i * 3); });
    const U = { ...G, uCam: cam.p, uVP: cam.vp, uVPs: cam.vp, uRay: cam.ray, uT: slow(t), uSeed: (k + (fr % 13) * N) % 997 };
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); into(T_.G); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [.5, .5, 1, 0]); gl.clearBufferfv(gl.COLOR, 2, [1, 1, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    if (window.drawActors) drawActors(S, t, U, false); stat.tris += VIEW.draw(T_.plantG, T_.sheetG, U); gl.disable(gl.DEPTH_TEST);
    pass(T_.L[0], 'noise sky shadow light_fs', U, { tG0: T_.G.c[0], tG1: T_.G.c[1], tG2: T_.G.c[2], tZ: T_.G.z });
    pass(T_.L[1], 'noise sky shadow falls water_fs', U, { tL: T_.L[0] });
    const jit = [halton(k + 1, 5) - .5, halton(k + 1, 7) - .5, N === 1 ? .5 : fract1(k * .618 + fr * .37)]; slices(T_.fogS, z => { use(prog('', 'noise sky shadow medium fogscat_fs'), U, { uSlice: z, uSlices: FOGN[2], uJit: jit }); triangle(); }); slices(T_.fogI, z => { use(prog('', 'fogint_fs'), U, { uSlice: z, uSlices: FOGN[2], tSc: T_.fogS }); triangle(); });
    pass(T_.L[2], 'noise sky shadow falls fog air_fs', U, { tL: T_.L[1], tFog: T_.fogI });
    if (s.drops) { into(T_.L[2]); drawDrops(s.drops, { ...U, tL: T_.L[1], uRt: s.cam.m[0], uUp: s.cam.m[1] }); }
    if (window.drawSpray) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false); drawSpray(S, s, t, L, { ...U, uVP2: nx.vp, uCoc: [foc, N === 1 ? 0 : ap * px * .62], tL: T_.L[1], tFog: T_.fogI, uRt: s.cam.m[0], uUp: s.cam.m[1] }, N); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); }
    if (i >= 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pass(T_.A, 'acc_fs', { tL: T_.L[2], uNext: nx.vp, uRay: cam.ray, uCam: cam.p, uW: 1 / N, uSeed: U.uSeed, tG2: T_.G.c[2], uVel: vel, uLens: [foc, N === 1 ? 0 : ap * px / sqrt(N) * 1.3, 0] }); gl.disable(gl.BLEND); }
    if (i % 3 === 2) finish(T_.O); else gl.flush();
  }
  let p = T_.A; T_.B.forEach((b, i) => { pass(b, 'down_fs', { tC: p, uE: [1 / p.w, 1 / p.h], uFirst: i ? 0 : 1 }); p = b; }); p = T_.B[6]; for (let i = 5; i >= 0; i--) { pass(T_.U[i], 'up_fs', { tC: p, tB: T_.B[i], uE: [1 / p.w, 1 / p.h] }); p = T_.U[i]; }
  if (L.text) setText(L.text);
  pass(T_.O, 'noise final_fs', { tC: window.SEE ? T_.L[SEE - 1] : T_.A, tB: T_.U[0], tTx: T_.txt, uExp: L.exp * (part ? N / part[1] : 1), uBloom: window.SEE ? 0 : L.bloom, uSat: L.sat, uCon: L.con, uVig: L.vig, uFade: L.fade, uWhite: L.white, uFrame: (S.f0 || 0) + fr, uTxt: L.text ? L.txt : 0, uDrops: L.drops, uT: t0, uLift: L.lift, uGain: L.gain });
}
const fract1 = x => x - floor(x);
const readFrame = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, T_.O.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels); };
