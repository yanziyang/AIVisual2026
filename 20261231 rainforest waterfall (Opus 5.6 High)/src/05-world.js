// Bakes the ground, plants the forest, and picks what each view needs.
const TX = {}, SHEETS = [], FIELD = {};      // FIELD[type] = { d: Float32Array of 12 numbers per plant, n }
const REGION = { lo: [-50, -5, -34], size: [100, 74, 164] }, VOX = [96, 72, 144];
function bakeTextures() {
  TX.noise = tex(128, 128, 'RGBA8', null, { depth3: 128, repeat: 1, mip: 1 }); const P = prog('', 'noise bake_noise3'); slices(TX.noise, k => { use(P, { uZ: (k + .5) / 128 }); triangle(); }); mipmaps(TX.noise);
  const A = TX.matA = tex(1024, 1024, 'RGBA8', null, { layers: 4, repeat: 1, mip: 1 }), B = TX.matB = tex(1024, 1024, 'RGBA8', null, { layers: 4, repeat: 1, mip: 1 });
  slices(A, k => { use(prog('', 'noise bake_mat'), { uLayer: k }); triangle(); }); mipmaps(A); slices(B, k => { use(prog('', 'bake_matn'), { uLayer: k, tA: A }); triangle(); }); mipmaps(B);
  [TX.leafA, TX.leafB] = drawLeaves();
}
// a sheet = grid of positions in a texture, drawn in tiles of 32 x 32 cells at the detail each distance needs
function bakeSheet(kind, w, h) {
  const pos = target(w, h, ['RGBA32F'], null, { near: 1 }), nw = min(4096, w * 2), nh = min(4096, h * 2), nrmT = target(nw, nh, ['RGBA8'], null, { mip: 1 });
  into(pos); use(prog('', 'noise gorge bake_pos'), { uKind: kind, uSize: [w, h] }); triangle(); const data = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, data);
  // the page (LITE) takes its normals from a finer grid of positions: Direct3D needs minutes to compile the exact version
  if (window.LITE) { const fine = target(nw, nh, ['RGBA32F'], null, { near: 1 }); into(fine); use(prog('', 'noise gorge bake_pos'), { uKind: kind, uSize: [nw, nh] }); triangle(); pass(nrmT, 'bake_nrm2', { tP: fine, uKind: kind }); finish(nrmT); gl.deleteTexture(fine.t); gl.deleteFramebuffer(fine.fb); }
  else { gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < nh; y += 256) { into(nrmT); gl.scissor(0, y, nw, 256); use(prog('', 'noise gorge bake_nrm'), { uKind: kind, uSize: [nw, nh] }); triangle(); gl.flush(); } gl.disable(gl.SCISSOR_TEST); }
  mipmaps(nrmT.c[0]);
  const S = { kind, w, h, pos: pos.c[0], nrm: nrmT.c[0], data, tiles: [] };
  for (let y = 0; y + 1 < h; y += 128) for (let x = 0; x + 1 < w; x += 128) S.tiles.push([x, y, 128]);
  const box = (x, y, s) => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = y; j <= y + s; j += s / 8) for (let i = x; i <= x + s; i += s / 8) { const o = (min(j, h - 1) * w + min(i, w - 1)) * 4; for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], data[o + k]); hi[k] = max(hi[k], data[o + k]); } } return [...mix3(lo, hi, .5), dist(lo, hi) / 2 + .5]; };
  S.box = new Map(); S.boxOf = (x, y, s) => { const k = x * 1e6 + y * 1e3 + s; let b = S.box.get(k); if (!b) S.box.set(k, b = box(x, y, s)); return b; };
  SHEETS.push(S); return S;
}
let GRID;
function gridMesh() { const n = 32, m = n + 3, v = [], idx = []; for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) v.push(i, j); for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const ib = GRID = { vao, n: idx.length, b: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, ib.b); gl.bufferData(gl.ARRAY_BUFFER, 4096 * 12, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); buffer(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); }
// nearest sample of a sheet, with its normal
function sample(S, i, j) { const g = (x, y) => { const o = (clamp(y, 0, S.h - 1) * S.w + clamp(x, 0, S.w - 1)) * 4; return [S.data[o], S.data[o + 1], S.data[o + 2]]; }, e = 3, n = nrm(cross(sub(g(i, j + e), g(i, j - e)), sub(g(i + e, j), g(i - e, j)))); return { p: g(i, j), n: S.kind ? n : mul(n, -1), w: S.data[(j * S.w + i) * 4 + 3] }; }
const floorY = (x, z) => { const S = SHEETS[1], i = clamp(round((x + 46) / 92 * (S.w - 1)), 0, S.w - 1), j = clamp(round((z + 14) / 168 * (S.h - 1)), 0, S.h - 1); return S.data[(j * S.w + i) * 4 + 1]; };
const shoreAt = (x, z) => { const S = SHEETS[1], i = clamp(round((x + 46) / 92 * (S.w - 1)), 0, S.w - 1), j = clamp(round((z + 14) / 168 * (S.h - 1)), 0, S.h - 1); return S.data[(j * S.w + i) * 4 + 3]; };
const riverX = z => 5 * sin(z * .045) * smooth(-6, -30, z), streamX = z => 7 * sin((z - 30) * .05) * smooth(28, 48, z);
const quatTo = (up, yaw) => { const a = nrm(add(up, [0, 1, 0], 1e-4)), q0 = [a[2], 0, -a[0], 1 + a[1]], l = hypot(...q0) || 1, q = q0.map(x => x / l), s = sin(yaw / 2), c = cos(yaw / 2); return [q[0] * c - q[2] * s, q[1] * c + q[3] * s, q[2] * c + q[0] * s, q[3] * c - q[1] * s]; };
function put(type, p, scale, up, yaw, seed, o = {}) { const f = FIELD[type] ||= { d: [], n: 0 }; f.d.push(p[0], p[1], p[2], scale, ...quatTo(up, yaw), seed, o.sway ?? 1, o.tint ?? 0, o.wet ?? 0); f.n++; }
function plantForest() {
  const r = Rng(2024), S0 = SHEETS[0], S1 = SHEETS[1], UP = [0, 1, 0], yaw = () => r() * 2 * PI, soft = (n, k) => nrm(add(mul(n, k), UP));
  const wetAt = p => clamp(exp(-hypot(max(abs(p[0]) - 9, 0), max(p[2] - 14, 0)) / 11));
  // --- floor: tall trees, then the middle layer, then the carpet
  const trees = []; const free = (x, z, d) => trees.every(t => hypot(t[0] - x, t[1] - z) > d + t[2]);
  for (let i = 0; i < 2600 && trees.length < 210; i++) {
    const x = r.r(-34, 34), z = r.r(36, 152), s = shoreAt(x, z), y = floorY(x, z); if (s < 2.6 || y < .3) continue; const k = r(), T = k < .30 ? ['treeA', 2.6] : k < .55 ? ['treeB', 2.1] : k < .70 ? ['treeC', 3.4] : k < .86 ? ['palm', 1.3] : ['treeFern', 1.1]; if (z < 62 && (T[0] === 'treeC' || T[0] === 'treeA') && abs(x) < 24) continue; if (!free(x, z, T[1])) continue;
    if (z < 76 && CLEAR.some(c => hypot(c[0] - x, c[1] - z) < CROWN[T[0]] + 2.2)) continue; if (T[0] === 'treeC' && abs(x) < 23 && z < 118) continue; if (T[0] === 'treeB' && z < 61 && abs(x) < 22) continue; if (T[0] === 'treeA' && z < 118 && abs(x) < 20 && r() < .5) continue;
    trees.push([x, z, T[1], T[0]]); put(T[0], [x, y, z], z < 118 && abs(x) < 20 ? r.r(.75, .98) : r.r(.8, 1.2), soft([-(x - streamX(z)) * .010, 1, 0], 1), yaw(), r(), { wet: .3 });
  }
  for (let i = 0; i < 90; i++) { const a = r.r(-2.6, 2.6), x = 27 * sin(a) + r.r(-5, 5), z = 22 - 20 * cos(a) + r.r(-4, 6), s = shoreAt(x, z), y = floorY(x, z); if (s < 2 || abs(x) > 30 || (abs(x) < 13 && z < 12) || !free(x, z, 1.2)) continue; trees.push([x, z, 1.2]); put(r() < .6 ? 'treeFern' : r() < .5 ? 'palm' : 'treeB', [x, y, z], r.r(.7, 1.15), UP, yaw(), r(), { wet: .7 }); }
  for (let i = 0; i < 15000; i++) {
    const x = r.r(-38, 38), z = r.r(-2, 152), s = shoreAt(x, z), y = floorY(x, z); if (s < .25 || y < .06 || (z < 9 && abs(x) < 15)) continue; const k = r(), near = s < 3, clump = noise2(x * .13 + 5, z * .13), c2 = noise2(x * .11 + 50, z * .11 + 9);
    if (s > 1.2 && r() > .62) continue; let T = 'fern', sc = r.r(.7, 1.6);
    if (near) { if (k < .42) { T = 'fernSmall'; sc = r.r(.6, 1.5); } else if (k < .62) { T = 'grass'; sc = r.r(.7, 1.5); } else if (k < .75) { T = 'heart'; sc = r.r(.5, .95); } else if (k < .92) T = 'fern'; else if (s > 1.4) { T = clump > .5 ? 'palmLow' : 'heliconia'; sc = r.r(.7, 1.1); } }
    else if (clump > .60) { T = k < .55 ? 'heart' : 'monstera'; sc = r.r(.7, 1.5); } else if (c2 > .62) { T = k < .4 ? 'heliconia' : k < .6 ? 'banana' : 'fern'; sc = r.r(.75, 1.25); } else if (k < .10) { T = 'palmLow'; sc = r.r(.8, 1.3); } else if (k < .30) { T = 'bush'; sc = r.r(.7, 1.4); } else if (k < .5) { T = 'fernSmall'; sc = r.r(.8, 1.7); }
    put(T, [x, y - .04, z], sc, soft([0, 1, 0], 1), yaw(), r(), { wet: .25 + .7 * wetAt([x, y, z]) });
  }
  // --- stones at the water's edge and under the falls
  for (let i = 0; i < 5200; i++) { const x = r.r(-26, 26), z = r.r(0, 150), s = shoreAt(x, z); if (s < -2.4 || s > 1.6 || r() > (z < 40 ? .5 : .30)) continue; const big = r() < .10, sc = big ? r.r(.7, 1.9) : r.r(.12, .55), y = floorY(x, z); if (y + sc * .5 < -.15 || (z > 34 && s < -1 && sc > .7)) continue; put('rock' + (i & 3), [x, y + sc * .12, z], sc, nrm([r.r(-.4, .4), 1, r.r(-.4, .4)]), yaw(), r(), { sway: 0, wet: .35 + .65 * wetAt([x, y, z]) }); }
  for (let i = 0; i < 46; i++) { const a = r.r(-1, 1), x = a * 11, z = 5.5 + r.r(-2.5, 4.5) - abs(a) * 1.5, sc = r.r(.8, 2.4) * (1 - .3 * abs(a)); put('rock' + (i & 3), [x, -.5 + r.r(-.5, .5) * sc, z], sc, nrm([r.r(-.5, .5), 1, r.r(-.5, .5)]), yaw(), r(), { sway: 0, wet: 1 }); }
  // --- wall: plants wherever there is a ledge, curtains under the edges
  const wv = .72 * S0.h | 0;
  for (let i = 0; i < 30000; i++) {
    const u = r() * (S0.w - 1) | 0, v = r.r(.06, 1) * wv | 0, { p, n } = sample(S0, u, v), a = lerp(-150, 150, u / (S0.w - 1)), b = abs(a); if (b < 9.2 + 1.5 * noise2(p[1] * .3, 4) || p[1] < .4) continue; const near = exp(-(b - 9) / 12), k = r(), o = { wet: .3 + .7 * near }, back = add(p, n, -.05), g = noise2(a * .16, p[1] * .16 + 7);
    if (n[1] > .42) { const T = k < .34 ? 'fern' : k < .62 ? 'fernSmall' : k < .72 ? 'heart' : k < .80 ? 'bush' : k < .90 ? 'monstera' : 'bromeliad'; put(T, back, r.r(.55, 1.35) * (T === 'bush' ? .8 : 1), nrm(add(mul(n, .7), UP, .8)), yaw(), r(), o); }
    else if (n[1] > .05) { if (k < .62 + .2 * g) put(k < .3 ? 'fernSmall' : k < .5 ? 'fern' : 'heart', back, r.r(.5, 1.15), nrm(add(mul(n, 1), UP, .45)), yaw(), r(), o); }
    else if (n[1] < -.12) { if (k < .55) put(k < .3 ? 'beard' : 'vines', add(p, n, .06), r.r(.8, 2.6), UP, yaw(), r(), o); }
    else if (g > .50 && k < .34) put(k < .24 ? 'fernSmall' : 'bush', back, r.r(.4, .95), nrm(add(mul(n, 1), UP, .3)), yaw(), r(), o);
  }
  // --- rim and plateau
  for (let i = 0; i < 1500; i++) { const u = r() * (S0.w - 1) | 0, a = lerp(-150, 150, u / (S0.w - 1)), b = abs(a); if (b < 10.5) continue; const { p, n } = sample(S0, u, wv + (r.r(-14, 8) | 0)); if (r() < .75) put(r() < .7 ? 'vines' : 'beard', add(p, n, .25), r.r(2.2, 6.5), UP, yaw(), r(), { wet: .4 }); else put('liana', add(p, n, .5), r.r(9, 22), UP, yaw(), r(), {}); }
  const pt = []; for (let i = 0; i < 9000; i++) {
    const u = r() * (S0.w - 1) | 0, v = wv + 4 + (pow(r(), .8) * (S0.h - wv - 8) | 0), { p } = sample(S0, u, v), river = p[2] < 6 && abs(p[0] - riverX(p[2])) < 10.6 + 2 * noise2(p[2] * .2, 3); if (river || (p[2] < 2 && p[1] < LIP_Y + .5)) continue; const k = r();
    if (k < .26 && pt.length < 520) { const T = r() < .32 ? ['treeA', 2.7] : r() < .5 ? ['treeB', 2.1] : r() < .5 ? ['treeC', 3.5] : r() < .6 ? ['palm', 1.3] : ['treeFern', 1.2]; if (pt.some(t => hypot(t[0] - p[0], t[1] - p[2]) < T[1] + t[2])) continue; pt.push([p[0], p[2], T[1]]); put(T[0], [p[0], p[1] - .1, p[2]], r.r(.7, 1.1), UP, yaw(), r(), {}); }
    else put(k < .55 ? 'bush' : k < .75 ? 'fern' : k < .85 ? 'heart' : k < .93 ? 'palmLow' : 'banana', p, r.r(.8, 1.7), UP, yaw(), r(), {});
  }
  for (let i = 0; i < 5200; i++) { const u = clamp(round((r.r(-26, 26) + 150) / 300 * (S0.w - 1)), 0, S0.w - 1), v = wv + 3 + r() * (S0.h - wv - 8) | 0, { p } = sample(S0, u, v), x = abs(p[0] - riverX(p[2])); if (p[1] < LIP_Y + .1 || x < 8.2 || x > 24 || p[2] > 5) continue; const k = r(), T = k < .3 ? 'fern' : k < .5 ? 'bush' : k < .66 ? 'fernSmall' : k < .76 ? 'heart' : k < .84 ? 'monstera' : k < .92 ? 'heliconia' : 'palmLow'; if (x < 9.6 && T !== 'fernSmall' && T !== 'fern') continue; put(T, p, r.r(.6, 1.35), UP, yaw(), r(), { wet: .5 }); }
  // curtains and creepers hanging into the open above the stream
  for (const t of trees) if (/tree[ABC]/.test(t[3] || '') && r() < .8) { const n = 1 + r() * 3 | 0; for (let i = 0; i < n; i++) put('liana', [t[0] + r.r(-3, 3), floorY(t[0], t[1]) + (t[3] === 'treeC' ? 20 : t[3] === 'treeA' ? 11.5 : 8.5) + r.r(0, 1.5), t[1] + r.r(-3, 3)], r.r(5, 11), UP, yaw(), r(), {}); }
  // river stones above the falls
  for (let i = 0; i < 70; i++) { const z = r.r(-60, -1.5), s = r() < .5 ? -1 : 1, x = riverX(z) + s * r.r(4.5, 8.8), sc = r.r(.3, 1.1); put('rock' + (i & 3), [x, LIP_Y - .5, z], sc, nrm([r.r(-.4, .4), 1, r.r(-.4, .4)]), yaw(), r(), { sway: 0, wet: .9 }); }
  const f0 = k => { FIELD[k].d = Float32Array.from(FIELD[k].d); }; let total = 0; for (const k in FIELD) { f0(k); total += FIELD[k].n; } put('hero', HERO.at, 1, UP, 0, .31, { sway: .06, wet: .9 }); f0('hero'); return total;
}
const LIP_Y = 40;
// open air for the camera above the stream
const CLEAR = [[3.4, 72], [2.5, 67], [0, 62], [-2.5, 60], [-5, 58], [2, 40], [2.4, 48], [2.5, 54], [3, 60], [3.6, 66], [4, 72]], CROWN = { treeA: 8.5, treeB: 6.5, treeC: 11, palm: 3, treeFern: 2.6 };
// draw lists: which plants a view sees, and at which detail
class DrawList {
  constructor() { this.m = new Map(); this.tiles = []; }
  // planes: view volume, eye + px: size on screen, keep: smallest size in pixels, bias: shifts detail down
  gather(planes, eye, px, keep, bias = 1, skip = null) {
    const inside = (x, y, z, R) => { for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -R) return false; return true; };
    for (const k in FIELD) {
      if (skip && skip(k)) continue; const f = FIELD[k], L = PLANTS[k], R0 = L[0].R, lists = L.map(() => []);
      for (let i = 0; i < f.n; i++) { const o = i * 12, s = f.d[o + 3], R = R0 * s, x = f.d[o], y = f.d[o + 1], z = f.d[o + 2]; if (!inside(x, y, z, R)) continue; const d = eye ? max(hypot(x - eye[0], y - eye[1], z - eye[2]) - R * .5, .3) : 0, size = eye ? R * px / d : px * R; if (size < keep) continue; const j = size * bias * (.8 + .4 * f.d[o + 8]), l = L.length === 1 ? 0 : j > (R0 > 6 ? 900 : 260) ? 0 : j > (R0 > 6 ? 330 : 70) ? 1 : 2; lists[min(l, L.length - 1)].push(o); }
      lists.forEach((a, l) => { const key = k + l; let e = this.m.get(key); if (!e) this.m.set(key, e = { mesh: L[l], b: gl.createBuffer(), n: 0 }); e.n = a.length; if (!a.length) return; const d = new Float32Array(a.length * 12); a.forEach((o, i) => d.set(f.d.subarray(o, o + 12), i * 12)); gl.bindBuffer(gl.ARRAY_BUFFER, e.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); });
    }
    this.tiles = SHEETS.map(S => { const out = [], go = (x, y, s) => { if (x >= S.w - 1 || y >= S.h - 1) return; const [a, b, c, R] = S.boxOf(x, y, s); if (!inside(a, b, c, R)) return; const d = eye ? max(hypot(a - eye[0], b - eye[1], c - eye[2]) - R, .5) : 0, cell = R * 1.4 / 32 / (1), size = (eye ? cell * px / d : px * cell) * bias; if (s > 32 && size > 3.2) { const h = s / 2; go(x, y, h); go(x + h, y, h); go(x, y + h, h); go(x + h, y + h, h); } else out.push(x, y, s / 32); }; for (const t of S.tiles) go(...t); return new Float32Array(out); });
    return this;
  }
  draw(PP, PS, u) {
    use(PP, u, { tLeafA: TX.leafA, tLeafB: TX.leafB, tMatA: TX.matA, tMatB: TX.matB }); let tris = 0;
    for (const e of this.m.values()) if (e.n) { gl.bindVertexArray(e.mesh.vao); gl.bindBuffer(gl.ARRAY_BUFFER, e.b); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(4 + k, 1); } gl.drawElementsInstanced(gl.TRIANGLES, e.mesh.n, gl.UNSIGNED_INT, 0, e.n); tris += e.mesh.tris * e.n; }
    this.tiles.forEach((t, i) => { const S = SHEETS[i]; if (!t.length) return; use(PS, u, { tPos: S.pos, tNrm: S.nrm, uKind: S.kind, tMatA: TX.matA, tMatB: TX.matB }); gl.bindVertexArray(GRID.vao); gl.bindBuffer(gl.ARRAY_BUFFER, GRID.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, t.subarray(0, 4096 * 3)); gl.drawElementsInstanced(gl.TRIANGLES, GRID.n, gl.UNSIGNED_SHORT, 0, t.length / 3); tris += GRID.n / 3 * t.length / 3; });
    return tris;
  }
}
