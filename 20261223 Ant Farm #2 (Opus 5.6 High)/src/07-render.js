// Draws one film frame as the average of N sub-images, then develops it (bloom, tone curve, grain, titles).
const NEAR = .4, FAR = 5000, SHN = 2048, RT = {}, PR = {}; let shA, shB, shC, noiseTex, gi = [], quadMesh, textTex;
const TU = { sdf: 0, r: 1, g: 2, b: 3, n3: 4, a: 5, bb: 6, c: 7, copy: 8, src: 9, add: 10, text: 11 };
const SAMP = { uSdf: TU.sdf, uGiR: TU.r, uGiG: TU.g, uGiB: TU.b, uN3: TU.n3, uShA: TU.a, uShB: TU.bb, uShC: TU.c, uCopy: TU.copy, uSrc: TU.src, uBloom: TU.add, uAdd: TU.add, uAirT: TU.add, uText: TU.text };
const GA = .61803398875, G2 = [.7548776662, .5698402910];
const LOOSE = [...Array(8)].map(() => []);
// a grain drawn by hand: position, radius, turn (axis angle), colour, seed
function loose(p, r, turn, c, { tr = .4, damp = 0, hum = 0, seed = .3, v = 0 } = {}) { LOOSE[v].push([p, r, turn, c, tr, damp, hum, seed]); }

function initRender() {
  RT.main = target(W, H, gl.RGBA16F, true); RT.copy = target(W, H, gl.RGBA16F); RT.acc = target(W, H, gl.RGBA16F); RT.air = target(W >> 1, H >> 1, gl.RGBA16F); RT.out = target(W, H, gl.RGBA8);
  RT.d = [2, 4, 8, 16, 32, 64].map(k => target(W / k | 0, H / k | 0, gl.RGBA16F)); RT.u = [2, 4, 8, 16, 32].map(k => target(W / k | 0, H / k | 0, gl.RGBA16F));
  shA = shadowMap(SHN); shB = shadowMap(SHN); shC = shadowMap(1024);
  const n = 64, D = new Uint8Array(n * n * n * 4), R = Rng(77), g = [...Array(4)].map(() => [8, 16, 32].map(c => { const a = new Float32Array(c * c * c); for (let i = 0; i < a.length; i++) a[i] = R(); return a; }));
  const smp = (a, c, x, y, z) => { const q = n / c, X = x / q, Y = y / q, Z = z / q, i = X | 0, j = Y | 0, k = Z | 0, S = f => f * f * (3 - 2 * f), u = S(X - i), v = S(Y - j), w = S(Z - k), A = (i, j, k) => a[(i % c) + c * ((j % c) + c * (k % c))]; return lerp(lerp(lerp(A(i, j, k), A(i + 1, j, k), u), lerp(A(i, j + 1, k), A(i + 1, j + 1, k), u), v), lerp(lerp(A(i, j, k + 1), A(i + 1, j, k + 1), u), lerp(A(i, j + 1, k + 1), A(i + 1, j + 1, k + 1), u), v), w); };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) D[o++] = clamp((smp(g[c][0], 8, x, y, z) * .5 + smp(g[c][1], 16, x, y, z) * .3 + smp(g[c][2], 32, x, y, z) * .2 - .5) * 1.7 + .5) * 255;
  noiseTex = tex3(n, n, n, gl.RGBA8, gl.REPEAT, 7); bindTex(15, gl.TEXTURE_3D, noiseTex); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, n, n, n, gl.RGBA, gl.UNSIGNED_BYTE, D); gl.generateMipmap(gl.TEXTURE_3D);
  Object.assign(PR, { grain: program(VS_GRAIN, FS_GRAIN), soil: program(VS_SOIL, FS_SOIL), ant: program(VS_PART, FS_ANT), prop: program(VS_PART, FS_PROP), clear: program(VS_PART, FS_CLEAR), pane: program(VS_PANE, FS_PANE), mote: program(VS_MOTE, FS_MOTE), air: program(FSQ, FS_AIR), back: program(FSQ, FS_BACK), dg: program(VS_DEPTH, FS_DEPTH, 'GRAIN'), dp: program(VS_DEPTH, FS_DEPTH, 'PART'), ds: program(VS_DEPTH, FS_DEPTH), gi: program(FSQ, FS_GI), resolve: program(FSQ, FS_RESOLVE), copy: program(FSQ, FS_COPY), down: program(FSQ, FS_DOWN), up: program(FSQ, FS_UP), post: program(FSQ, FS_POST) });
  quadMesh = new Mesh(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) quadMesh.v([x, y, 0], [0, 0, 1]); quadMesh.idx.push(0, 1, 2, 0, 2, 3); quadMesh.upload();
  textTex = tex2(W, H, gl.RGBA8);
}

// ---- things built once per shot
let S = null;
function openShot(sh) {
  if (S && S.sh === sh) return S; if (S) { S.matrix.free(); gl.deleteTexture(S.sdf); for (const g of gi) for (const t of g.t) gl.deleteTexture(t), g.fb.forEach(f => gl.deleteFramebuffer(f)); gi = []; S.main.forEach(l => gl.deleteBuffer(l.b)); }
  const T0 = performance.now(); S = { sh, main: [new Inst(true)], shadow: new Inst(true), looseI: LOOSE.map(() => new Inst(true)), parts: new Map() }; antSeed = 1 + (sh.seed || 0); const o = sh.setup(S) || {}; Object.assign(S, o); const so = S.soil;
  S.matrix = so.matrix().upload(); const [nx, ny, nz] = so.n; S.sdf = tex3(nx, ny, nz, gl.R16F); bindTex(15, gl.TEXTURE_3D, S.sdf); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, nx, ny, nz, gl.RED, gl.FLOAT, so.F);
  S.common = { uLo: so.lo, uHi: so.hi, uDim: so.n, ...SAMP };
  const gd = S.gd = [0, 1, 2].map(k => clamp(round((so.hi[k] - so.lo[k]) / (S.giCell || 1.1)), 4, k < 2 ? 128 : 40)); gi = [0, 1].map(() => { const t = [0, 1, 2].map(() => tex3(...gd, gl.RGBA16F)), fb = [...Array(gd[2]).keys()].map(z => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, x, 0, z)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); return f; }); return { t, fb }; });
  S.giKey = null; S.ready = false; console.log(`shot ${sh.id}: ${so.G.n} grains, matrix ${(S.matrix.tris / 1e3).toFixed(0)}k tris, gi ${gd.join('x')}, ${Math.round(performance.now() - T0)} ms`); return S;
}
// light set of a frame: key light, up to three bright rectangles, dim surroundings
function lights(L, N) {
  const kd = nrm(L.key.dir), [ka, kb] = basis(kd), rects = L.rects || [], RC = [], RU = [], RV = [], RL = [], pow3 = [];
  for (let i = 0; i < 3; i++) { const r = rects[i]; RC.push(...(r ? r.c : [0, 0, 1])); RU.push(...(r ? r.u : [0, 0, 0])); RV.push(...(r ? r.v : [0, 0, 0])); RL.push(...(r ? r.col : [0, 0, 0])); if (r) { const n = nrm(cross(r.u, r.v)), D = len3(r.c), cs = abs(dot(nrm(r.c), n)); pow3.push(4 * len3(r.u) * len3(r.v) * cs / (D * D) * (.3 * r.col[0] + .6 * r.col[1] + .1 * r.col[2])); } }
  const sum = pow3.reduce((a, b) => a + b, 0), pick = (i, n) => { if (!sum) return [[0, 1, 0], [0, 0, 0]]; const u = (((i * 13 + 5) % n) + .5) / n * sum; let r = 0, a = pow3[0]; while (u > a && r < rects.length - 1) a += pow3[++r]; const R = rects[r], x = (halton(i + 1, 2) * 2 - 1) * .96, y = (halton(i + 1, 3) * 2 - 1) * .96, p = add(add(R.c, R.u, x), R.v, y), d = nrm(p), n3 = nrm(cross(R.u, R.v)), sa = 4 * len3(R.u) * len3(R.v) * abs(dot(d, n3)) / dot(p, p), pr = pow3[r] / sum; return [d, mul(R.col, sa / pr * (r ? 1 : lerp(.6, 1.2, y * .5 + .5) * .95))]; };
  const key = (i, n) => { const r = sqrt((((i * 7 + 3) % n) + .5) / n) * (L.key.size || .03), a = i * 2.39996 + 1; return nrm(add(add(kd, ka, r * cos(a)), kb, r * sin(a))); };
  return { key, pick, U: { uEA: L.key.col, uKeyRough: (L.key.size || .03) * .5, uRC: RC, uRU: RU, uRV: RV, uRL: RL, uAmbT: L.amb[0], uAmbH: L.amb[1], uAmbB: L.amb[2] } };
}
function bakeGi(L, quality = 4) {
  const LP = [], LE = []; for (let i = 0; i < 4; i++) { LP.push(...L.key(i, 4), 0); LE.push(...L.U.uEA); } for (let i = 0; i < 4; i++) { const [d, e] = L.pick(i, 4); LP.push(...d, 0); LE.push(...e); }
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, S.gd[0], S.gd[1]); let cur = 0; const B = S.bounces || 3;
  for (let b = 0; b < B; b++) { const dst = gi[1 - cur], src = gi[cur], Q = b === B - 1 ? quality : max(1, quality >> 1); for (let k = 0; k < 3; k++) bindTex(TU.r + k, gl.TEXTURE_3D, src.t[k]); bindTex(TU.sdf, gl.TEXTURE_3D, S.sdf); use(PR.gi, S.common, L.U, { uGiDim: S.gd, uBounce: b, uAlb: S.albedo || [.36, .235, .14], uLP: LP, uLE: LE }); for (let z = 0; z < S.gd[2]; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb[z]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / Q); for (let q = 0; q < Q; q++) { setU(PR.gi, 'uSlice', z); setU(PR.gi, 'uPass', q + b * 3); fsq(); } } gl.disable(gl.BLEND); gl.flush(); cur = 1 - cur; }
  S.gi = gi[cur];
}

// ---- grains: per frame, those in view, grouped by shape and level of detail
const packs = { a: null, f: null, order: null };
function packGrains(inst, G, keep) {
  const n = G.n, cnt = new Uint32Array(33); if (!packs.order || packs.order.length < n) packs.order = new Uint8Array(ceilTo(n, 65536)); const ord = packs.order;
  for (let i = 0; i < n; i++) { const l = G.pos[i * 4 + 3] > 0 ? keep(i) : -1; if (l < 0) ord[i] = 255; else { const b = l * 8 + G.dat[i * 16 + 12]; ord[i] = b; cnt[b + 1]++; } }
  for (let i = 0; i < 32; i++) cnt[i + 1] += cnt[i]; const tot = cnt[32]; if (!packs.a || packs.a.byteLength < tot * 32) { packs.a = new ArrayBuffer(ceilTo(tot * 32 * 1.2, 65536)); packs.f = new Float32Array(packs.a); packs.u = new Uint32Array(packs.a); } const at = cnt.slice(), D = new Uint32Array(G.dat.buffer);
  for (let i = 0; i < n; i++) { const b = ord[i]; if (b === 255) continue; const o = at[b]++ * 8; packs.f[o] = G.pos[i * 4]; packs.f[o + 1] = G.pos[i * 4 + 1]; packs.f[o + 2] = G.pos[i * 4 + 2]; packs.f[o + 3] = G.pos[i * 4 + 3]; packs.u[o + 4] = D[i * 4]; packs.u[o + 5] = D[i * 4 + 1]; packs.u[o + 6] = D[i * 4 + 2]; packs.u[o + 7] = D[i * 4 + 3]; }
  if (tot) inst.set(packs.u, tot * 32); inst.cnt = cnt; return tot;
}
const drawGrains = inst => { for (let b = 0; b < 32; b++) { const n = inst.cnt[b + 1] - inst.cnt[b]; if (n) GRAINS[b & 7][b >> 3].draw(inst, inst.cnt[b], n); } };
const packQ = turn => { const [ax, an] = turn, s = sin(an / 2), a = nrm(ax); return [a[0] * s, a[1] * s, a[2] * s, cos(an / 2)]; };
function uploadLists() {
  for (const k in LISTS) { const L = LISTS[k]; if (!L.inst) L.inst = new Inst(false); if (L.n) L.inst.set(L.a, L.n * 64); }
  LOOSE.forEach((l, v) => { S.looseI[v].n = l.length; if (!l.length) return; const b = new ArrayBuffer(l.length * 32), f = new Float32Array(b), s = new Int16Array(b), u = new Uint8Array(b); l.forEach(([p, r, t, c, tr, dm, hum, sd], i) => { f.set([...p, r], i * 8); const q = packQ(t); for (let k = 0; k < 4; k++) s[i * 16 + 8 + k] = q[k] * 32767; for (let k = 0; k < 3; k++) u[i * 32 + 24 + k] = clamp(c[k]) * 255; u[i * 32 + 27] = tr * 255; u[i * 32 + 28] = v; u[i * 32 + 29] = dm * 255; u[i * 32 + 30] = hum ? 255 : 60; u[i * 32 + 31] = sd * 255; }); S.looseI[v].set(new Uint8Array(b), b.byteLength); });
}
const clearLists = () => { for (const k in LISTS) LISTS[k].n = 0; for (const l of LOOSE) l.length = 0; };
const isClear = k => k.startsWith('clear/'), isProp = k => k.startsWith('prop/');

function shadowPass(sm, L, C, r, soil) {
  const [a, b] = basis(mul(L, -1)), V = M4.view(add(C, L, r + 70), a, b, mul(L, -1)), P = M4.mul(M4.ortho(r, r, .1, 2 * r + 140), V);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb); gl.viewport(0, 0, sm.size, sm.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
  use(PR.dp, { uVP: P }); for (const k in LISTS) { const l = LISTS[k]; if (l.n && !isClear(k)) l.mesh[min(l.mesh.length - 1, l.lod + 1)].draw(l.inst, 0, l.n); }
  if (soil) { use(PR.dg, { uVP: P, uClampZ: S.noGlass ? 0 : 1 }); drawGrains(S.shadow); setU(PR.dg, 'uClampZ', 0); LOOSE.forEach((l, v) => l.length && GRAINS[v][1].draw(S.looseI[v], 0, l.length)); use(PR.ds, { uVP: P }); S.matrix.draw(null); }
  gl.disable(gl.POLYGON_OFFSET_FILL); return P;
}

let textKey = '';
function drawText(T) {
  const key = JSON.stringify(T || ''); if (key === textKey) return; textKey = key; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.textBaseline = 'middle';
  if (T && T.some(q => q[1] === 150)) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(8,5,3,.62)'); g.addColorStop(.45, 'rgba(8,5,3,.4)'); g.addColorStop(1, 'rgba(8,5,3,0)'); x.save(); T.some(q => q[3] > 30) ? (x.translate(430, 960), x.scale(820, 210)) : (x.translate(235, 954), x.scale(270, 90)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
  for (const [s, px, py, size, opt = {}] of T || []) { x.globalAlpha = opt.a ?? 1; x.font = `${opt.it ? 'italic ' : ''}${opt.w || 300} ${size}px ${opt.f || '"Segoe UI Light","Segoe UI",sans-serif'}`; x.letterSpacing = (opt.ls || 0) + 'px'; x.textAlign = opt.al || 'center'; x.fillStyle = opt.c || '#f3ebdd'; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = size * .5; x.fillText(s, px + (opt.al === 'left' ? 0 : (opt.ls || 0) / 2), py); }
  bindTex(TU.text, gl.TEXTURE_2D, textTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}

// cam: { eye, at, roll, fov (vertical, degrees), focus (distance or point), ap (lens radius in mm) }
function drawFrame(sh, f, N, opt = {}) {
  openShot(sh); stat.tris = stat.calls = 0; const t0 = f / FPS, Fr = sh.frame(t0), shut = (sh.shutter ?? .5) / FPS, L = lights(Fr.light, N), so = S.soil, dyn = S.dynamic;
  const gk = JSON.stringify([Fr.light]); if (S.giKey !== gk) { bakeGi(L, S.giQ || (sh.liveLight ? 2 : 6)); S.giKey = gk; }
  const c0 = sh.frame(t0 + shut / 2).cam, camInfo = c => { const fw = nrm(sub(c.at, c.eye)); let [r, u] = basis(fw); if (c.roll) { const q = cos(c.roll), s = sin(c.roll); [r, u] = [add(mul(r, q), u, s), add(mul(u, q), r, -s)]; } const th = tan(c.fov * PI / 360), fo = typeof c.focus === 'number' ? c.focus : dot(sub(c.focus, c.eye), fw); return { fw, r, u, th, tw: th * W / H, fo, F: H / 2 / th, ap: c.ap, eye: c.eye }; }, C = camInfo(c0);
  // cull
  const G = so.G, grow = S.grow ? S.grow(t0) : 0, P = G.pos, ey = C.eye, mx = C.tw * 1.06, my = C.th * 1.06, vis = i => { if (G.time[i] < 9 && G.time[i] <= grow) return -1; const x = P[i * 4] - ey[0], y = P[i * 4 + 1] - ey[1], z = P[i * 4 + 2] - ey[2], r = P[i * 4 + 3], d = x * C.fw[0] + y * C.fw[1] + z * C.fw[2]; if (d < NEAR) return -1; const co = C.ap * abs(1 / C.fo - 1 / d) * d, m = r * 1.5 + co; if (abs(x * C.r[0] + y * C.r[1] + z * C.r[2]) > d * mx + m || abs(x * C.u[0] + y * C.u[1] + z * C.u[2]) > d * my + m) return -1; const px = r * C.F / d, bl = co * C.F / d; let l = px > 36 ? 0 : px > 11 ? 1 : px > 3.4 ? 2 : 3; if (bl > px * .8) l++; if (bl > px * 3) l++; return min(l, 3); };
  const nv = packGrains(S.main[0], G, vis), sc = Fr.shadow || sh.shadow, sr = sc.r * 1.05;
  const skey = JSON.stringify([sc, grow]); if (S.shKey !== skey) { S.shKey = skey; packGrains(S.shadow, G, i => { if (G.time[i] < 9 && G.time[i] <= grow) return -1; const x = P[i * 4] - sc.c[0], y = P[i * 4 + 1] - sc.c[1], z = P[i * 4 + 2] - sc.c[2], R = sr * 1.35; if (x * x + y * y + z * z > R * R) return -1; const px = P[i * 4 + 3] * SHN / 2 / sc.r; return px > 45 ? 1 : px > 14 ? 2 : 3; }); }
  const bias = 2 * sc.r / SHN, K = [19, 23, 29, 31, 37, 41].find(k => N % k && gcd(k, N) === 1) || 1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.acc.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const TS = min(N, sh.timeSteps || N); let lastT = -1, a0 = null;
  for (let i0 = 0; i0 < N; i0++) {
    // order the sub-images by time so that slow-moving crowds need posing only TS times
    const tI = floor(i0 * TS / N), t = t0 + shut * (tI + .5) / TS, i = (i0 * K + 3) % N;
    if (tI !== lastT) { lastT = tI; clearLists(); for (const a of S.actors || []) a.draw(t); if (S.props) S.props(t); uploadLists(); }
    const FF = sh.frame(t), ci = camInfo(FF.cam), lr = sqrt((i + .5) / N), la = i * 2.39996323 + .4, lx = lr * cos(la) * ci.ap, ly = lr * sin(la) * ci.ap, eye = add(add(ci.eye, ci.r, lx), ci.u, ly);
    const jx = ((.5 + (i0 + 1) * G2[0]) % 1 - .5) * 1.15, jy = ((.5 + (i0 + 1) * G2[1]) % 1 - .5) * 1.15, k = NEAR / ci.fo, sx = -lx * k + jx * 2 * ci.tw * NEAR / W, sy = -ly * k + jy * 2 * ci.th * NEAR / H, V = M4.view(eye, ci.r, ci.u, ci.fw), Pm = M4.frustum(-ci.tw * NEAR + sx, ci.tw * NEAR + sx, -ci.th * NEAR + sy, ci.th * NEAR + sy, NEAR, FAR), VP = M4.mul(Pm, V);
    const LA = L.key((i * 5 + 1) % N, N), [LB, EB] = L.pick(i0, N), z = 1 - 2 * ((i0 * 11 + .5) % N) / N, an = i0 * 11 % N * 2.39996323, rz = sqrt(1 - z * z), LC = [rz * cos(an), z, rz * sin(an)];
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); const MA = shadowPass(shA, LA, sc.c, sc.r, true), MB = shadowPass(shB, LB, sc.c, sc.r, true), MC = shadowPass(shC, LC, sc.c, min(sc.r, sc.rc || 99), false); gl.colorMask(true, true, true, true);
    const ray = (x, y) => add(add(ci.fw, ci.r, (x * ci.tw * NEAR + sx) / NEAR), ci.u, (y * ci.th * NEAR + sy) / NEAR), r00 = ray(-1, -1);
    const UC = { ...S.common, ...L.U, uVP: VP, uEye: eye, uFwd: ci.fw, uLA: LA, uLB: LB, uEB: EB, uLC: LC, uMA: MA, uMB: MB, uMC: MC, uBias: [bias * 1.6, bias * 1.3, 0, 0], uTime: t, uRay0: r00, uRayX: sub(ray(1, -1), r00), uRayY: sub(ray(-1, 1), r00), uRight: ci.r, uUp: ci.u, uRes: [W, H], uClampZ: S.noGlass ? 0 : 1, uWetAll: S.wetAll || 0, uInner: S.inner || 0 };
    const tex = () => { bindTex(TU.sdf, gl.TEXTURE_3D, S.sdf); for (let q = 0; q < 3; q++) bindTex(TU.r + q, gl.TEXTURE_3D, S.gi.t[q]); bindTex(TU.n3, gl.TEXTURE_3D, noiseTex); bindTex(TU.a, gl.TEXTURE_2D, shA.tex); bindTex(TU.bb, gl.TEXTURE_2D, shB.tex); bindTex(TU.c, gl.TEXTURE_2D, shC.tex); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.main.fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); tex(); use(PR.back, UC, { uBackBlur: Fr.backBlur ?? .12, uBackMul: Fr.backMul ?? 1 }); fsq(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    use(PR.ant, UC); for (const k in LISTS) { const l = LISTS[k]; if (l.n && !isClear(k) && !isProp(k)) l.mesh[l.lod].draw(l.inst, 0, l.n); }
    gl.enable(gl.CULL_FACE); use(PR.grain, UC); drawGrains(S.main[0]); gl.disable(gl.CULL_FACE); setU(PR.grain, 'uClampZ', 0); LOOSE.forEach((l, v) => l.length && GRAINS[v][0].draw(S.looseI[v], 0, l.length)); use(PR.soil, UC); S.matrix.draw(null);
    use(PR.prop, UC); for (const k in LISTS) { const l = LISTS[k]; if (l.n && isProp(k)) l.mesh[l.lod].draw(l.inst, 0, l.n); }
    gl.colorMask(true, true, true, false); gl.depthMask(false); gl.enable(gl.BLEND);
    if (S.motes) { gl.blendFunc(gl.ONE, gl.ONE); const M = S.motes; use(PR.mote, UC, { uBoxC: M.c, uBoxR: M.r, uMoteR: M.size || .03 }); quadMesh.draw(quadMesh.dummy || (quadMesh.dummy = new Inst(false).set(new Float32Array(16 * M.n), 64 * M.n)), 0, 0); gl.bindVertexArray(quadMesh.vao(null)); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0, M.n); }
    const clr = Object.keys(LISTS).filter(k => isClear(k) && LISTS[k].n); if (clr.length || Fr.air) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.main.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.copy.fb); gl.colorMask(true, true, true, true); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.colorMask(true, true, true, false); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.main.fb); bindTex(TU.copy, gl.TEXTURE_2D, RT.copy.tex); }
    if (clr.length) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); use(PR.clear, UC); for (const k of clr) { const l = LISTS[k]; l.mesh[l.lod].draw(l.inst, 0, l.n); } gl.depthMask(false); }
    if (Fr.pane) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(PR.pane, UC, { uDust: Fr.pane, uPaneZ: S.paneZ ?? .6, uPaneTop: S.paneTop ?? 500 }); quadMesh.draw(null); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.DEPTH_TEST);
    if (Fr.air) { gl.bindFramebuffer(gl.FRAMEBUFFER, RT.air.fb); gl.viewport(0, 0, RT.air.w, RT.air.h); use(PR.air, UC, { uAir: Fr.air.k, uJit: i0 * GA % 1, uAirFar: Fr.air.far, uAirBox: [Fr.air.c[0], Fr.air.c[1], Fr.air.r, Fr.air.near || 1] }); fsq(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.acc.fb); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); bindTex(TU.src, gl.TEXTURE_2D, RT.main.tex); bindTex(TU.add, gl.TEXTURE_2D, RT.air.tex); use(PR.resolve, SAMP, { uRes: [W, H], uFocus: ci.fo, uCoc: ci.ap * ci.F, uK: 1.3 / sqrt(N), uAirOn: Fr.air ? 1 : 0, uRot: i0 * GA % 1 }); fsq(); gl.disable(gl.BLEND); if (i0 % 4 === 3) gl.flush();
  }
  // develop
  const pass = (dst, P, src, us, extra) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h); bindTex(TU.src, gl.TEXTURE_2D, src.tex); if (extra) bindTex(TU.add, gl.TEXTURE_2D, extra.tex); use(P, SAMP, us); fsq(); };
  let s = RT.acc; RT.d.forEach((d, i) => { pass(d, PR.down, s, { uPx: [1 / s.w, 1 / s.h], uFirst: 0 }); s = d; }); for (let i = 4; i >= 0; i--) { pass(RT.u[i], PR.up, s, { uPx: [1 / s.w, 1 / s.h], uMix: .85 }, RT.d[i]); s = RT.u[i]; }
  drawText(Fr.text); bindTex(TU.text, gl.TEXTURE_2D, textTex); const g = Fr.grade || {};
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.out.fb); gl.viewport(0, 0, W, H); bindTex(TU.src, gl.TEXTURE_2D, RT.acc.tex); bindTex(TU.add, gl.TEXTURE_2D, RT.u[0].tex);
  use(PR.post, SAMP, { uExp: Fr.exp ?? 1, uMul: 1 / N, uFade: Fr.fade ?? 1, uSeed: f % 997 * 1.37, uBloomK: 1 * (g.bloom ?? .035), uTextA: Fr.textA ?? 1, uVig: g.vig ?? .55, uSat: g.sat ?? 1.02, uCon: g.con ?? .35, uGrain: g.grain ?? .016, uTint: g.tint || [1.03, 1, .95], uShad: g.shad || [.002, .004, .008] }); fsq(); S.nv = nv;
}
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const pixels = new Uint8Array(W * H * 4);
const readFrame = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, RT.out.fb); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels); };
