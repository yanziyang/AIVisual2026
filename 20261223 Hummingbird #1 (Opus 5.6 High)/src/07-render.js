// Draws one film frame as the average of many complete images: each has its own moment, sub-pixel offset and shadow sample.
const HX = 2 * tan(75 * PI / 360), HY = HX * 9 / 16, NEAR = .003; // 150 degrees across
let P_ = {}, subT, accT, br1, br2, tmp1, tmp2, outT, skyT, capT, shadowMaps; const pixels = new Uint8Array(W * H * 4);
function initRender() {
  const mk = (n, v, f, d) => P_[n] = program(v, f, d); mk('vegI', VEG_VS, VEG_FS, 'INST'); mk('veg', VEG_VS, VEG_FS); mk('shI', VEG_VS, SHADOW_FS, 'INST SHADOW'); mk('sh', VEG_VS, SHADOW_FS, 'SHADOW');
  mk('ground', GROUND_VS, GROUND_FS); mk('mount', MOUNT_VS, MOUNT_FS); mk('sky', FSQ, SKY_FS); mk('back', FSQ, BACK_FS); mk('dropI', VEG_VS, DROP_FS, 'INST'); mk('copy', FSQ, COPY_FS); mk('bow', FSQ, BOW_FS); mk('bright', FSQ, BRIGHT_FS); mk('blur', FSQ, BLUR_FS); mk('post', FSQ, POST_FS);
  subT = target(W, H, gl.RGBA16F, true); accT = target(W, H, gl.RGBA32F); [br1, tmp1] = [0, 0].map(() => target(W / 4, H / 4, gl.RGBA16F)); [br2, tmp2] = [0, 0].map(() => target(W / 16, floor(H / 16), gl.RGBA16F)); outT = target(W, H, gl.RGBA8);
  skyT = target(2048, 1024, gl.RGBA16F, false, { levels: 9, wrapS: gl.REPEAT }); shadowMaps = [2048, 2048, 2048].map(shadowMap); capT = tex2(W, H, gl.RGBA8);
  for (const n in P_) { const U = P_[n]; use(U, { uN: 0, uHgt: 1, uSky: 2, uS0: 3, uS1: 4, uS2: 5, uTex: 6, uBl1: 7, uBl2: 8, uCap: 9, uA: MA, uB: MB, uC: MC, uHs: [1 / HS, 0, 0] }); }
}
function camBasis(c) { const cp = cos(c.pitch), f = [sin(c.yaw) * cp, sin(c.pitch), -cos(c.yaw) * cp], r0 = [cos(c.yaw), 0, sin(c.yaw)], u0 = cross(r0, f), a = c.roll || 0, r = add(mul(r0, cos(a)), u0, -sin(a)), u = add(mul(u0, cos(a)), r0, sin(a)); return { p: c.p, f, r, u, m3: new Float32Array([...r, ...u, ...mul(f, -1)]) }; }
function bakeSky(e) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, skyT.fb); gl.viewport(0, 0, skyT.w, skyT.h); bindTex(0, noiseTex); use(P_.sky, { uSunD: e.sunD, uZen: e.zen, uHor: e.hor, uGlow4: e.glow, uCloudL: e.cloudL, uCloudD: e.cloudD, uCl: e.cl }); fsq(); bindTex(2, skyT.tex); gl.generateMipmap(gl.TEXTURE_2D); }
function drawLayers(prog, U, B, sh) { // sh: {c centre, R, k cascade index} for a shadow map
  use(prog, U); const list = [];
  for (const l of LAY) { if (sh && sh.k >= l.cast) continue; for (const c of l.cells) { const v = [c.x - B.p[0], c.y - B.p[1], c.z - B.p[2]], d = len3(v) - c.r; if (d > l.fade[1]) continue; if (sh) { const q = sub([c.x, c.y, c.z], sh.c), a = dot(q, sh.L); if (len3(add(q, sh.L, -a)) > sh.R * 1.42 + c.r) continue; } else if (dot(v, B.f) < -c.r) continue; list.push([d, l, c]); } }
  if (!sh) list.sort((a, b) => a[0] - b[0]); let cur = null;
  for (const [d, l, c] of list) { if (cur !== l) { setU(prog, 'uFade', [l.fade[0], l.fade[1], 0, 0]); cur = l; } let k = 0; while (k < l.ld.length && d > l.ld[k] * (sh ? .5 : 1)) k++; const f = clamp(1 - (d - l.fade[0]) / (l.fade[1] - l.fade[0])); c.ranges.forEach(([a, n], v) => { const m = l.lods[k][v % l.lods[k].length]; if (n) m.draw(l.inst, a, min(n, Math.ceil(n * f))); }); }
}
function drawProps(prog, list, B, sh) {
  gl.useProgram(prog.p); for (const o of list) { if (o.hide || (sh && o.noShadow)) continue; const c = [o.M[12], o.M[13], o.M[14]], R = o.r ?? o.mesh.R * len3([o.M[0], o.M[1], o.M[2]]); if (sh) { const q = sub(c, sh.c), a = dot(q, sh.L); if (len3(add(q, sh.L, -a)) > sh.R * 1.42 + R) continue; } else { const v = sub(c, B.p); if (dot(v, B.f) < -R || (o.max && len3(v) > o.max)) continue; } setU(prog, 'uM', o.M); setU(prog, 'uSeed', o.seed || 0); setU(prog, 'uCover', o.cover ?? 1); setU(prog, 'uGlow', o.glow ?? 2.4); o.mesh.draw(null); }
}
const lightM = (c, L, R, Z, size) => { const [x, y] = basis(mul(L, -1)), tx = 2 * R / size, sx = round(dot(c, x) / tx) * tx, sy = round(dot(c, y) / tx) * tx, sz = dot(c, L); return new Float32Array([x[0] / R, y[0] / R, -L[0] / Z, 0, x[1] / R, y[1] / R, -L[1] / Z, 0, x[2] / R, y[2] / R, -L[2] / Z, 0, -sx / R, -sy / R, sz / Z, 1]); };
const BIAS = new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]);
function shadows(s, t, B, E, U) {
  const cs = [[add(B.p, B.f, .42), .52, 14], [add(B.p, B.f, 3.2), 5, 40], [add(B.p, B.f, 32), 46, 90]], M = []; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  const dyn = s.dyn ? s.dyn(t).filter(o => !o.noShadow) : [], all = PROPS.concat(dyn);
  cs.forEach(([c, R, Z], k) => { const S = shadowMaps[k], m = lightM(c, E.sunD, R, Z, S.size); M.push(M4.mul(BIAS, m)); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.viewport(0, 0, S.size, S.size); gl.clear(gl.DEPTH_BUFFER_BIT); const sh = { c, R, k, L: E.sunD }, u = { ...U, uLVP: m, uEye: B.p }; drawLayers(P_.shI, u, B, sh); use(P_.sh, u); drawProps(P_.sh, all, B, sh); });
  gl.disable(gl.POLYGON_OFFSET_FILL); return M;
}
const envU = E => ({ uSunD: E.sunD, uSun: E.sun, uAmbU: E.ambU, uAmbH: E.ambH, uGnd: E.gnd, uHazeC: E.hazeC, uHazeK: E.hazeK, uWet: E.wet || 0, uShOn: E.shadow ?? 1, uCloudSh: E.cloudSh ?? .6 });
const angB = (a, b) => Math.acos(clamp(dot(a.f, b.f), -1, 1));
let rainInst, lastCap = '';
function drawFrame(s, f, Nmax) {
  const t0 = f / FPS, E = s.env, wt = s.wt || (t => t), dt = 1 / FPS, B0 = camBasis(s.cam(t0)), B1 = camBasis(s.cam(t0 + dt * .98)); stat.tris = 0; stat.calls = 0;
  const px = angB(B0, B1) * 640 + min(160, len3(sub(B1.p, B0.p)) / (s.nearD ? s.nearD(t0) : .5) * 300); const N = Nmax < 5 ? Nmax : round(clamp((s.sub ? s.sub(t0) : 8) + px / 7, 8, s.maxN || 26) * Nmax / 8);
  bindTex(0, noiseTex); bindTex(1, hgtTex); bindTex(2, skyT.tex); const wind = s.wind || [.018, .3, .010, 1], base = { ...envU(E), uWind: [wind[0], wind[1], wind[2], wind[3]], uNear: NEAR };
  const SM = shadows(s, t0 + dt * .5, B0, E, { ...base, uT: wt(t0 + dt * .5) + 50, uWash: 0 }); shadowMaps.forEach((S, k) => bindTex(3 + k, S.tex));
  gl.bindFramebuffer(gl.FRAMEBUFFER, accT.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < N; i++) {
    const t = t0 + (i + .5) / N * dt, B = camBasis(s.cam(t)), jx = (halton(i + 1, 2) - .5) * 2 / W, jy = (halton(i + 1, 3) - .5) * 2 / H, U = { ...base, uEye: B.p, uCam: B.m3, uProj: [1 / HX, 1 / HY, jx, jy], uT: wt(t) + 50, uFrame: (f * 7 + i) % 997, uL0: SM[0], uL1: SM[1], uL2: SM[2], uWash: s.wash ? s.wash(t) : .0012, uBow: s.bow ? s.bow(t) : [0, 0, 0, 1], uCover: 1, uGlow: 2.4 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, subT.fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(P_.back, U); fsq();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); use(P_.mount, U, { uNear: 60 }); G.mount.draw(null); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (U.uBow[0] > 0) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P_.bow, U); fsq(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
    const dyn = s.dyn ? s.dyn(t, i, N) : []; use(P_.veg, U); drawProps(P_.veg, dyn, B); drawProps(P_.veg, PROPS, B); drawLayers(P_.vegI, U, B); use(P_.ground, U); G.ground.draw(null);
    if (s.rain) { const d = s.rain(t, B); if (!rainInst || rainInst.n < d.length / 8) rainInst = new Inst(new Float32Array(max(d.length, 24000))); rainInst.set(d); use(P_.dropI, U, { uFade: [50, 60, 0, 0] }); G.drop.draw(rainInst, 0, d.length / 8); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, accT.fb); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); bindTex(6, subT.tex); use(P_.copy, { uK: 1 / N }); fsq(); gl.disable(gl.BLEND);
    if (i % 4 === 3) gl.flush();
  }
  const ex = s.exp ? s.exp(t0) : E.exp, pass = (T, P, U) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); use(P, U); fsq(); };
  bindTex(6, accT.tex); pass(tmp1, P_.bright, { uExp: ex }); bindTex(6, tmp1.tex); pass(tmp2, P_.bright, { uExp: 1.3 });
  for (const [a, b] of [[tmp1, br1], [tmp2, br2]]) { bindTex(6, a.tex); pass(b, P_.blur, { uD: [1 / a.w, 0] }); bindTex(6, b.tex); pass(a, P_.blur, { uD: [0, 1 / a.h] }); }
  const cap = s.caps && s.caps.find(c => t0 >= c[0] && t0 <= c[1]); let ca = 0; if (cap) { ca = min(smooth(cap[0], cap[0] + (cap[4] || .5), t0), 1 - smooth(cap[1] - .5, cap[1], t0)); if (lastCap !== cap[2]) { drawCaption(cap); lastCap = cap[2]; } }
  bindTex(6, accT.tex); bindTex(7, tmp1.tex); bindTex(8, tmp2.tex); bindTex(9, capT); const wv = s.wave ? s.wave(t0) : [0, 0, 0, 0];
  pass(outT, P_.post, { uExp: ex, uBird: s.bird ? s.bird(t0) : 1, uLid: s.lid ? s.lid(t0) : 0, uAcu: 1.5, uGrain: f % 311, uSat: s.sat || 1.12, uWave: wv, uCapA: [window.NOCAP ? 0 : ca, 0, 0, 0], uHalf: [HX, HY] }); stat.N = N;
}
function readFrame() { gl.bindFramebuffer(gl.FRAMEBUFFER, outT.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels); }
const cc = document.createElement('canvas'); cc.width = W; cc.height = H; const cx = cc.getContext('2d', { willReadFrequently: true });
function drawCaption([, , text, kind]) { // red channel darkens the picture behind, green channel is the lettering
  cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); const L = text.split('\n'), title = kind === 'title', small = kind === 'small', sz = title ? 74 : small ? 30 : 40, y0 = title ? H * .47 : H * .885 - (L.length - 1) * sz * .7, X = title || kind === 'mid' ? W / 2 : 130; cx.textAlign = title || kind === 'mid' ? 'center' : 'left';
  const go = (c, b) => { cx.fillStyle = c; cx.filter = b ? `blur(${b}px)` : 'none'; L.forEach((l, i) => { const it = title && i === 0; cx.font = `${it ? 'italic ' : ''}${it ? sz * .5 : sz}px Georgia, serif`; cx.letterSpacing = title && !it ? '3px' : '.5px'; cx.fillText(l, X, y0 + i * sz * 1.34 - (it ? 0 : 0)); }); };
  if (!title) { cx.globalCompositeOperation = 'lighter'; go('#f00', 26); go('#f00', 10); go('#a00', 3); go('#0f0', 0); } else go('#0f0', 0); cx.filter = 'none';
  bindTex(15, capT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cc); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
}
