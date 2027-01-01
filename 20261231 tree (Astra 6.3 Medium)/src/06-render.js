// One film frame = N complete pictures. Each has its own moment, lens position, place on the sun's disc and piece of sky; the average is the frame.
const W = 1920, H = 1080, T_ = {}, pixels = new Uint8Array(W * H * 4), stat = { tris: 0 };
const LOOK = {
  sun: [-.42, .22, -.88], sunC: [9.5, 6.3, 3.3], zen: [.20, .36, .66], hor: [.95, .78, .60], glow: [2.4, 1.35, .55], gnd: [.10, .11, .035], amb: 1.0, fill: .42, cloud: [.40, 1, 0, 0], cs: 0,
  haze: [.010, -9, 5, .00042], shaft: [0, 16, .10, 0], exp: .62, bloom: .09, sat: 1.10, con: .16, vig: .42, lift: [.96, 1.0, 1.05], gain: [1.02, 1.0, .975], white: 0, whiteC: [1, 1, 1], fade: 1, txt: 0, disc: 1, star: 0, soft: .016,
  near: .05, far: 3200, shutter: .5, field: [.20, .17, .05], grass: [1, .05, 0, 1], wet: 0, snow: 0, skyN: 26, lens: 40,
};
const ZERO3 = [0, 0, 0], BLANK = { uHook: [0, 0, 0, 0], uWind: [0, 0, 0, 0], uWave: [0, 0, 0, 99], uShed: [0, 0, 0, 0], uAt: [0, 0, 0, 0], uSnow: 0, uWet: 0, uSun: [0, 1, 0], uSunC: ZERO3, uSkyD: [0, 1, 0], uGnd: ZERO3, uSkyA: ZERO3, uSeed: 0, uAmb: 0, uFill: 0, uCs: [0, 0, 0, 0], uDrop: [0, 0, 0, 0], uDecay: [0, 0, 0, 0], uFruit: [1, 1, 0, 0], uTx: ZERO3 };
const PR = (name, defs = '') => { const L = { wood: ['land sway wood_vs', 'wood_fs'], leaf: ['noise land sway leaf_vs', 'leaf_fs'], flower: ['noise land sway flower_vs', 'flower_fs'], fruit: ['land sway fruit_vs', 'fruit_fs'], grass: ['land grass_vs', 'grass_fs'], daisy: ['land daisy_vs', 'daisy_fs'], ground: ['land soil ground_vs', 'land ground_fs'], imp: ['land imp_vs', 'imp_fs'], part: ['noise part_vs', 'part_fs'], dew: ['dew_vs', 'dew_fs'], bug: ['bug_vs', 'bug_fs'], cell: ['noise cell_vs', 'cell_fs'], hair: ['hair_vs', 'hair_fs'], crumb: ['land soil crumb_vs', 'crumb_fs'], bolt: ['bolt_vs', 'bolt_fs'] }[name]; return prog(L[0], (defs.includes('DEPTH') ? '' : 'noise common ') + L[1], defs); };
function initRender() {
  T_.M = target(W, H, ['RGBA16F'], 'D32'); T_.M2 = target(W, H, ['RGBA16F']); T_.L = target(W, H, ['RGBA16F']); T_.A = target(W, H, ['RGBA16F']); T_.O = target(W, H, ['RGBA8']);
  T_.S = [window.LITE ? 1024 : 2048, 2048, 1024].map(n => target(n, n, [], tex(n, n, 'D32', null, { compare: 1 })));
  T_.P = target(512, 256, ['RGBA16F'], null, { mip: 1 }); T_.V = target(1280, 720, ['RGBA16F']);
  T_.B = []; T_.U = []; for (let i = 0, w = W / 2, h = H / 2; i < 7; i++, w = max(2, w >> 1), h = max(2, h >> 1)) { T_.B.push(target(w, h, ['RGBA16F'])); T_.U.push(target(w, h, ['RGBA16F'])); }
  const cv = T_.cv = document.createElement('canvas'); cv.width = W; cv.height = H; T_.txt = tex(W, H, 'R8');
  T_.leaf = leafMeshes(); T_.flower = [0, 1, 2].map(flowerMesh); T_.ball = [sphereMesh(10, 7), sphereMesh(64, 44)]; T_.pipe = (() => { const g = grid(9, 18, (u, v) => [u, v, 0]); return mesh([[0, 3, new Float32Array(g.a)]], new Uint32Array(g.ix)); })();
  T_.li = {}; T_.HC = instances(new Float32Array(12 * 8), 3); T_.DW = instances(new Float32Array(8 * 600), 2);
}
// ---- choosing what to draw. Leaves go to four levels of detail by their size on screen
const pool = {}, arr = (k, n) => (pool[k] && pool[k].length >= n ? pool[k] : pool[k] = new Float32Array(n));
function gatherLeaves(key, planes, eye, px, st) {
  const t = st.tree || TREE, V = t.LV, n = t.nl, out = [0, 1, 2, 3].map(i => arr(key + i, i === 3 ? 16 * 40 : i === 2 ? 16 * 6000 : V.length)), c = [0, 0, 0, 0], age = st.age, all = !planes || (st.shed && st.shed[0] > 0), lim = [26, 130, 950];
  for (let i = 0; i < n; i++) { const o = i * 16; if (V[o + 7] > age + .001 || V[o + 12] + .03 < age || V[o + 11] < st.sea[2]) continue; const x = V[o], y = V[o + 1], z = V[o + 2], s = V[o + 3]; if (!all) { let ok = true; for (let k = 0; k < planes.length; k++) { const p = planes[k]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -.35) { ok = false; break; } } if (!ok) continue; }
    const e = eye ? s * px / max(.02, hypot(x - eye[0], y - eye[1], z - eye[2])) : s * px; let l = e < lim[0] ? 0 : e < lim[1] ? 1 : e < lim[2] ? 2 : 3; if (l === 3 && (c[3] >= 40 || !st.fine)) l = 2; if (l === 2 && c[2] >= 6000) l = 1; const q = out[l], w = c[l]++ * 16; for (let k = 0; k < 16; k++) q[w + k] = V[o + k]; }
  const I = T_.li[key] ||= out.map(q => instances(new Float32Array(q.length), 4)); out.forEach((q, i) => { if (I[i].size && I[i].size < q.length) throw Error('leaf buffer'); I[i].set(q, c[i]); }); return { I, c };
}
function gatherFlowers(key, planes, eye, px, st) {
  const t = st.tree || TREE, V = t.FL, n = t.nf, lv = [0, 1, 2], out = lv.map(i => arr(key + 'f' + i, i === 2 ? 12 * 90 : V.length)), c = [0, 0, 0];
  for (let i = 0; i < n; i++) { const o = i * 12; if (V[o + 8] > st.age) continue; const x = V[o], y = V[o + 1], z = V[o + 2]; if (planes) { let ok = true; for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -.12) { ok = false; break; } if (!ok) continue; } const e = eye ? V[o + 3] * px / max(.02, hypot(x - eye[0], y - eye[1], z - eye[2])) : V[o + 3] * px; let l = e < 22 ? 0 : e < 300 ? 1 : 2; if (l === 2 && c[2] >= 24) l = 1; const w = c[l]++ * 12; for (let k = 0; k < 12; k++) out[l][w + k] = V[o + k]; }
  const I = T_.li[key + 'f'] ||= out.map(q => instances(new Float32Array(q.length), 3)); out.forEach((q, i) => I[i].set(q, c[i])); return { I, c };
}
// draws the tree: sets = { leaves, flowers } from the functions above, or all = everything coarse
function drawTree(G, U, def, show) {
  const t = G.tree || TREE, depth = def === 'DEPTH', L = { tLA: TX.leafA, tLB: TX.leafB, tN: TX.n };
  if (show.wood !== 0) { use(PR('wood', def), U, L); t.wood.mesh.draw(null); }
  if (show.leaves !== 0) { if (G.all) { const I = t.allL ||= instances(t.LV, 4); use(PR('leaf', def), U, L); T_.leaf[1].draw(I); } else for (let i = 0; i < 4; i++) if (G.leaves.c[i]) { use(PR('leaf', def + (i === 3 && !depth ? ' FINE' : '')), U, L); T_.leaf[i].draw(G.leaves.I[i]); } }
  if (show.bloom) { if (G.all) { const I = t.allF ||= instances(t.FL, 3); use(PR('flower', def), U, L, { uBig: 1.5 }); T_.flower[0].draw(I); } else for (let i = 0; i < 3; i++) if (G.flowers.c[i]) { use(PR('flower', def + (i && !depth ? ' FINE' : '')), U, L, { uBig: i ? 1 : 1.45 }); T_.flower[i].draw(G.flowers.I[i]); } }
  if (show.fruit && !G.all) { const I = t.allC ||= instances(t.FR, 3); use(PR('fruit', def), U, L); T_.ball[0].draw(I); if (!depth) { use(PR('fruit', 'STALK'), U, L); T_.pipe.draw(I); } }
}
// ---- camera: { p, m: [right, up, forward], fov }, picture offset in pixels, place on the lens
function camMat(c, L, foc, jx = 0, jy = 0, lx = 0, ly = 0, grow = 1) {
  const t = tan(c.fov / 2) * grow, k = t * H / W, n = L.near, [r, u, f] = c.m, ox = jx * 2 * t / W - lx / foc, oy = jy * 2 * k / H - ly / foc, p = add(add(c.p, r, lx), u, ly), P = M4.frustum((-t + ox) * n, (t + ox) * n, (-k + oy) * n, (k + oy) * n, n, L.far);
  return { p, vp: M4.mul(P, M4.view(p, r, u, f)), ray: new Float32Array([r[0] * t, r[1] * t, r[2] * t, u[0] * k, u[1] * k, u[2] * k, f[0] + r[0] * ox + u[0] * oy, f[1] + r[1] * ox + u[1] * oy, f[2] + r[2] * ox + u[2] * oy]) };
}
const lookAt = (p, to, fov, roll = 0) => { const f = nrm(sub(to, p)), [r, u] = basis(f), c = cos(roll), s = sin(roll); return { p, m: [add(mul(r, c), u, s), add(mul(u, c), r, -s), f], fov }; };
function viewPlanes(c, k = 1.1) { const t = tan(c.fov / 2) * k, v = tan(c.fov / 2) * H / W * k * 1.05, [r, u, f] = c.m; return [[1, 0, t], [-1, 0, t], [0, 1, v], [0, -1, v]].map(([a, b, q]) => { const n = nrm(add(add(mul(r, a), u, b), f, q)); return [...n, -dot(n, c.p) + .02]; }); }
function orthoAt(c, r, dir, size, D) { const f = mul(dir, -1), [x, y] = basis(f), p = add(c, dir, D); return { m: M4.mul(M4.ortho(r, r, 0, 2 * D), M4.view(p, x, y, f)), planes: [[...x, r - dot(x, p)], [...mul(x, -1), r + dot(x, p)], [...y, r - dot(y, p)], [...mul(y, -1), r + dot(y, p)]] }; }
const TEXTS = {};
function setText(key) { if (T_.txtKey === key) return; T_.txtKey = key; const c = T_.cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'center'; for (const [s, x, y, font, sp] of TEXTS[key]) { c.font = font; c.letterSpacing = sp + 'px'; c.fillText(s, x + sp / 2, y); } gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, T_.txt.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, T_.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
const DEF = { age: 1, sea: [1, 0, 0, 0], wave: [0, 0, 0, 99], shed: [0, 0, 0, 0], bloom: [0, 0, .5, 0], fruit: [1, 1, 0, 0], wind: [.5, .15], hook: [0, 0, 0, 0], far: [1, 0], tint: [1, 1, 1, 1], tree: 1, meadow: 1, parts: [], r0: 5, r1: 14, rk: 9 };
const state = (S, t) => { const s = S.at(t), L = { ...LOOK, ...S.look, ...s.look, ...window.OVER }; L.sun = nrm(L.sun); return { ...DEF, ...s, L }; };
const jobs = [];                 // extra things a film can draw: f(s, U, depth)
function uniforms(s, t, L) {
  const w = s.wind, wt = s.wt ?? t; return { uPulse: s.pulse || [0,0,0,0], uOrigin: s.origin || ZERO3, uAge: s.age, uSea: s.sea, uWave: s.wave, uShed: s.shed, uBloom: s.bloom, uFruit: s.fruit, uHook: s.hook, uWind: [w[0], w[1], wt, 0], uAt: [0, 0, 0, 0], uT: t, uTime: wt, uSnow: L.snow, uWet: L.wet, uGrass: L.grass, uField: L.field, uSoil: 1, uDecay: [0, 0, 0, 0], uDrop: [0, 0, 0, 0], uSpin: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), tN: TX.n, tNv: TX.n, tLA: TX.leafA, tLB: TX.leafB, tIA: TX.impA, tIN: TX.impN, uImp: [1, 0, 0, 0].map((v, i) => s.imp?.[i] ?? v), uTint: s.tint, uCs: [L.cs, wt * .004, wt * .002, .3 + wt * .001] };
}
// part = [from, to] draws only some of the N pictures and adds them to the ones before (for the live view on the page)
function drawFrame(S, fr, N, part = null) {
  const t0 = fr / FPS, mid = state(S, t0), L = mid.L, foc0 = mid.focus, tAt = k => t0 + (k / N - .5) * L.shutter / FPS, px = W / 2 / tan(mid.cam.fov / 2), eye = mid.cam.p; stat.tris = 0; gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const skyU = { uSun: L.sun, uSunC: L.sunC, uZen: L.zen, uHor: L.hor, uGlow: L.glow, uCloud: L.cloud, uStar: L.star, uGnd: L.gnd, tN: TX.n, uSeed: 0 }, avg = mix3(L.hor, L.zen, .55), first = !part || !part[0];
  if (first) { pass(T_.P, 'noise common sky pano_fs', skyU); mipmaps(T_.P.c[0]); if (!mid.inside) { into(T_.V); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 0; i < 4; i++) pass(T_.V, 'noise common sky skyview_fs', skyU, { uRay: camMat(mid.cam, L, 1, 0, 0, 0, 0, 1.15).ray, uN: L.skyN, uJ: [i / 4, i] }); gl.disable(gl.BLEND); } into(T_.A); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  const sc = mid.center || add(eye, mid.cam.m[2], foc0), rr = [mid.r0, mid.r1, mid.rk], sets = {}, Tg = { tree: mid.tree };
  if (mid.tree) { const vp = viewPlanes(mid.cam); sets.v = { leaves: gatherLeaves('v', vp, eye, px, { ...mid, tree: null, fine: 1 }) }; [0, 1, 2].forEach(i => { const { planes } = orthoAt(sc, rr[i] * 1.12, i === 2 ? [0, 1, 0] : L.sun, 0, 60); sets['s' + i] = { leaves: gatherLeaves('s' + i, i === 2 ? null : planes, null, T_.S[i].w / (2 * rr[i]), { ...mid, tree: null }) }; if (mid.bloom[0] > 0) sets['s' + i].flowers = gatherFlowers('s' + i, i === 2 ? null : planes, null, T_.S[i].w / (2 * rr[i]) * .6, { ...mid, tree: null }); }); if (mid.bloom[0] > 0) sets.v.flowers = gatherFlowers('v', vp, eye, px, { ...mid, tree: null }); }
  if (mid.meadow) { gatherGrass(viewPlanes(mid.cam, 1.05), eye); if (mid.far[0]) gatherTrees(viewPlanes(mid.cam, 1.1), eye, mid.far[0], mid.far[1], mid.grove); }
  const show = { leaves: mid.sea[0] > 0 ? 1 : 0, bloom: mid.bloom[0] > 0, fruit: mid.fruit[0] > 0 };
  for (let k = part ? part[0] : 0; k < (part ? part[1] : N); k++) {
    const t = tAt(k + .5), s = state(S, t), l = s.L, foc = s.focus, ap = N === 1 ? 0 : s.aper ?? .004, jx = N === 1 ? 0 : halton(k + 1, 2) - .5, jy = N === 1 ? 0 : halton(k + 1, 3) - .5, la = k * 2.39996 + .5, lr = ap * sqrt((k + .5) / N), cam = camMat(s.cam, l, foc, jx, jy, cos(la) * lr, sin(la) * lr), nx = N === 1 ? cam : camMat(state(S, tAt(k + 1.5)).cam, l, foc, jx, jy, cos(la) * lr, sin(la) * lr);
    // this picture's sun and its piece of sky
    const [sx, sy] = basis(l.sun), da = k * 2.39996 + 1, dr = l.soft * sqrt((k + .5) / N), sun = nrm(add(add(l.sun, sx, cos(da) * dr), sy, sin(da) * dr)), ky = N === 1 ? .8 : (((k * 7) % N) + .5) / N, ka = k * 2.39996, kd = nrm([cos(ka) * sqrt(1 - ky * ky), max(ky, .06), sin(ka) * sqrt(1 - ky * ky)]);
    const mats = [orthoAt(sc, rr[0], sun, 0, 60).m, orthoAt(sc, rr[1], sun, 0, 60).m, orthoAt(sc, rr[2], kd, 0, 60).m], U = { ...uniforms(s, t, l), uSun: sun, uSunC: l.sunC, uSkyD: kd, uGnd: l.gnd, uSkyA: avg, uAmb: l.amb, uFill: l.fill, uSeed: (k * 7 + (S.i || 0)) % 97, uM0: mats[0], uM1: mats[1], uMk: mats[2], uTx: rr.map((r, i) => 2 * r / T_.S[i].w), tSky: T_.P.c[0] };
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (let i = 0; i < 3; i++) { into(T_.S[i]); gl.clear(gl.DEPTH_BUFFER_BIT); const D = { ...U, uVP: mats[i], uCam: eye }; if (s.tree) drawTree(sets['s' + i], D, 'DEPTH', show); if (s.groundShadow) { use(PR('ground', 'DEPTH'), D); FIELD.ground.draw(null); } if (s.grassShadow && i === 0) drawGrass(D, eye, 'DEPTH', 1); for (const j of jobs) j(s, D, 'DEPTH', i); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const V = { ...U, tS0: T_.S[0].z, tS1: T_.S[1].z, tSk: T_.S[2].z, uCam: cam.p, uVP: cam.vp, uEye: eye }; into(T_.M); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    if (s.tree) drawTree(sets.v, V, '', show); for (const j of jobs) j(s, V, '', 0);
    if (s.meadow) { drawGrass(V, eye, '', 3); if (l.grass[2] < 1) { use(PR('daisy'), V); FIELD.daisy.draw(FIELD.daisies); } use(PR('ground'), V); FIELD.ground.draw(null); if (s.far[0]) { use(PR('imp'), V); FIELD.quad.draw(FIELD.imp); } }
    for (const p of s.parts) if (p.kind === 3) { drawPart(p, V, s, t); }
    if (s.dew && s.dew.length) { if (s.dew.length > 600) throw Error('dew'); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T_.M.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T_.M2.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (!s.inside) { gl.disable(gl.DEPTH_TEST); pass(T_.M2, 'noise common air_fs', V, airU(l, cam, mid)); gl.enable(gl.DEPTH_TEST); } into(T_.M); const a = arr('dew', 8 * 600); s.dew.forEach((d, i) => a.set(d, i * 8)); T_.DW.set(a, s.dew.length); use(PR('dew'), V, { tC: T_.M2.c[0] }); T_.ball[1].draw(T_.DW); }
    gl.disable(gl.DEPTH_TEST); pass(T_.L, 'noise common air_fs', V, airU(l, cam, mid));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false); for (const p of s.parts) if (p.kind !== 3) drawPart(p, V, s, t, l); gl.colorMask(true, true, true, true);
    gl.blendFunc(gl.ONE, gl.ONE); pass(T_.A, 'noise acc_fs', { tL: T_.L, uNext: nx.vp, uRay: cam.ray, uCam: cam.p, uW: 1 / N, uSeed: U.uSeed, uLens: [foc, N === 1 ? 0 : ap * px / sqrt(N) * 1.15, l.lens] }); gl.disable(gl.BLEND);
    if (k % 2) finish(T_.O); else gl.flush();
  }
  let p = T_.A; T_.B.forEach((b, i) => { pass(b, 'down_fs', { tC: p, uE: [1 / p.w, 1 / p.h], uFirst: i ? 0 : 1 }); p = b; }); p = T_.B[6]; for (let i = 5; i >= 0; i--) { pass(T_.U[i], 'up_fs', { tC: p, tB: T_.B[i], uE: [1 / p.w, 1 / p.h] }); p = T_.U[i]; }
  if (L.text) setText(L.text); pass(T_.O, 'noise final_fs', { tC: T_.A, tB: T_.U[0], tTx: T_.txt, uExp: L.exp * (part ? N / part[1] : 1), uBloom: L.bloom, uSat: L.sat, uCon: L.con, uVig: L.vig, uFade: L.fade, uWhite: L.white, uWhiteC: L.whiteC, uFrame: (S.f0 || 0) + fr, uTxt: L.text ? L.txt : 0, uLift: L.lift, uGain: L.gain });
}
const airU = (l, cam, mid) => { const c = mid.cam, t = tan(c.fov / 2) * 1.15, k = t * H / W, [r, u, f] = c.m; return { tL: T_.M, tZ: T_.M.z, tSV: T_.V, uRay: cam.ray, uSV: new Float32Array([r[0] / t, u[0] / k, f[0], r[1] / t, u[1] / k, f[1], r[2] / t, u[2] / k, f[2]]), uNF: [l.near, l.far], uHaze: l.haze, uShaft: l.shaft, uHor: l.hor, uGlow: l.glow, uDisc: [...l.sun, l.disc] }; };
function drawGrass(U, eye, def, n) { const P = PR('grass', def); FIELD.tiles.slice(0, n).forEach(T => { if (!T.inst.count) return; use(P, U, { uGLod: [T.w, T.S, T.b, T.a], uEye: eye }); T.m.draw(T.inst); }); }
function drawPart(p, U, s, t, l) { const soft = p.kind !== 3; use(PR('part', soft ? 'SOFT' : ''), U, { uPart: [p.kind, p.size, p.box, p.fall], uPart2: [p.streak || .01, p.near || .3, p.seed || 0, p.swirl ?? 1], uPC: p.at, uPT: p.t ?? t, uRt: s.cam.m[0], uUp: s.cam.m[1], uTintP: p.tint, tZ: T_.M.z, uNF: [.1, 1] }); gl.bindVertexArray(EMPTY); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, p.n); }
const readFrame = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, T_.O.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels); };

