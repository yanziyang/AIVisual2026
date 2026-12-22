// ---------------------------------------------------------------------------
// Drawing, camera, spray, input, interface, main loop
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const Q = { high: { rows: [44, 22, 22, 58, 26], cols: 330, max: 1, min: .5, spray: 3800 }, low: { rows: [30, 14, 14, 40, 16], cols: 220, max: .7, min: .4, spray: 1300 } };
let quality = Q[QS.get('q')] || Q.high;
const canvas = $('c'), game = new Game();
let P = {}, tex, sky, surfer, land, hi, lo, farMesh, T = {}, W = 0, H = 0, scale = +QS.get('scale') || .75, fixedScale = QS.has('scale');
const cam = { p: [0, 6, -8], yaw: Math.PI / 2, look: [0, 0, 0], fov: 1.08, shake: 0, wet: 0, vp: null, prev: null };
let paused = false, ui = 'load', time = 0, fade = 1, fadeTo = 0, blurOn = true, hudOn = true;

function gridMesh(q) {
  const v = [], ix = [], n = q.cols; let base = 0;
  q.rows.forEach((rows, reg) => {
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= n; c++) { let a = r / rows; if (reg === 3) a = Math.pow(a, 1.25); if (reg === 4) a = Math.pow(a, 1.5); v.push(reg, a, c / n * 2 - 1); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const p = base + r * (n + 1) + c, s = p + n + 1; ix.push(p, p + 1, s, s, p + 1, s + 1); }
    base += (rows + 1) * (n + 1);
  });
  return GLX.mesh([[0, 3, new Float32Array(v)]], new Uint32Array(ix));
}

// --- spray pool -------------------------------------------------------------
const Spray = {
  n: 0, i: 0,
  init(max) {
    this.max = max; this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.ttl = new Float32Array(max).fill(1); this.sz = new Float32Array(max); this.gr = new Float32Array(max); this.al = new Float32Array(max); this.kd = new Float32Array(max); this.dr = new Float32Array(max); this.gv = new Float32Array(max);
    this.A = new Float32Array(max * 4); this.B = new Float32Array(max * 4); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.ba = gl.createBuffer(); this.bb = gl.createBuffer();
    [[this.ba, 0], [this.bb, 1]].forEach(([b, l]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, max * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
  },
  add(x, y, z, vx, vy, vz, size, grow, ttl, alpha, mist, grav, drag) {
    const i = this.i = (this.i + 1) % this.max; this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.life[i] = this.ttl[i] = ttl; this.sz[i] = size; this.gr[i] = grow; this.al[i] = alpha; this.kd[i] = mist ? Math.floor(Math.random() * 4) : 4; this.gv[i] = grav; this.dr[i] = drag;
  },
  step(dt) {
    let n = 0; const { pos, vel, A, B } = this;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; const k = i * 3, d = Math.exp(-this.dr[i] * dt), wind = this.kd[i] < 4 ? -2.2 : 0;
      vel[k] = wind + (vel[k] - wind) * d; vel[k + 1] = vel[k + 1] * d - this.gv[i] * dt; vel[k + 2] *= d; pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt; this.sz[i] += this.gr[i] * dt;
      const u = 1 - this.life[i] / this.ttl[i], a = this.al[i] * Math.min(1, u * 9 + .25) * (1 - u) * (1 - u * .3), st = this.kd[i] < 4 ? .035 : .010, o = n * 4;
      A[o] = pos[k]; A[o + 1] = pos[k + 1]; A[o + 2] = pos[k + 2]; A[o + 3] = this.sz[i]; const rx = vel[k] - cam.v[0] * .35, ry = vel[k + 1] - cam.v[1] * .35, rz = vel[k + 2] - cam.v[2] * .35;
      B[o] = rx * st; B[o + 1] = ry * st; B[o + 2] = rz * st; B[o + 3] = this.kd[i] + Math.min(.98, a); n++;
    }
    this.n = n; gl.bindBuffer(gl.ARRAY_BUFFER, this.ba); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 4); gl.bindBuffer(gl.ARRAY_BUFFER, this.bb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B, 0, n * 4);
  },
};
let acc = { carve: 0, mist: 0, lip: 0, hit: 0 };
function emitSpray(dt) {
  const g = game, s = g.s, p = g.p, q = quality.spray / 3800 * 1.25; if (g.st === 'water') {
    const hd = g.fwd, N = g.upN || [0, 1, 0], side = V.norm(V.cross(hd, N)), sl = clamp(g.slip, -14, 14), hard = Math.abs(sl), sp = g.spd, tail = V.mad(p, hd, -.7);
    acc.carve += dt * q * clamp((hard - 1.2) * 46 + (sp - 8) * 4, 0, 420);
    while (acc.carve > 1) { acc.carve--; const k = Math.random(), o = Math.sign(sl) || 1, b = V.mad(V.mad(tail, hd, rand(-.4, .9)), side, o * .22), out = hard * rand(.35, .95) + 1, up = hard * rand(.12, .55) + rand(.5, 1.6);
      const vx = g.v[0] * .45 + side[0] * o * out + N[0] * up - hd[0] * 1.5, vy = g.v[1] * .35 + side[1] * o * out + up, vz = g.v[2] * .45 + side[2] * o * out + N[2] * up - hd[2] * 1.5;
      if (k < .5) Spray.add(b[0], b[1] + .12, b[2], vx, vy, vz, rand(.14, .34), rand(1.2, 3), rand(.6, 1.5), clamp(.14 + hard * .06, 0, .7), true, 5, 1.1); else Spray.add(b[0], b[1] + .1, b[2], vx * rand(.9, 1.25), vy * rand(.9, 1.5), vz * rand(.9, 1.25), rand(.006, .018), 0, rand(.4, 1), .7, false, 9.8, .3); }
  }
  // along the crest near the camera: wind-torn mist, and the explosion where the lip lands
  const w = s.w, wv = [w, game.wave(w.i + 1)];
  for (const v of wv) {
    const near = v === w ? 1 : .5; acc.lip += dt * 170 * q * near; while (acc.lip > 1) { acc.lip--; const ph = rand(-1.4, 1.7), z = v.zb - v.dir * ph * Wave.LPH; if (Math.abs(z - cam.p[2]) > 110) continue; const F = Wave.wF(ph, v.h), He = Wave.wHe(ph, v.h), Xt = Wave.lipXt(ph, F), k = Math.random(), X = Xt * k, x = v.xc + Wave.crestOff(z, v.seed) + X;
      const e = clamp(.35 + ph * .5, .1, 1); if (Math.random() < e) Spray.add(x, Wave.lipY(X, F, He) + .1, z, C * .55 + rand(-3, 1), rand(1.5, 5), rand(-1, 1), rand(.4, 1), rand(1.6, 3.2), rand(.9, 2.1), rand(.10, .30), true, 1.6, .8); }
    acc.hit += dt * 230 * q * near; while (acc.hit > 1) { acc.hit--; const ph = .95 + Math.pow(Math.random(), 1.5) * 3.2, z = v.zb - v.dir * ph * Wave.LPH; if (Math.abs(z - cam.p[2]) > 120) continue; const F = Wave.wF(ph, v.h), He = Wave.wHe(ph, v.h), x = v.xc + Wave.crestOff(z, v.seed) + lerp(.55, 1.05, Math.random()) * F, big = ph < 2.3 ? 1 : .55;
      Spray.add(x, rand(.2, He * .3), z, C * .8 + rand(-1, 5) * big, rand(3, 11) * big * Math.sqrt(He / 10), rand(-2.5, 2.5) + v.dir * 1.5, rand(.9, 2) * big, rand(1.6, 3.6), rand(.9, 2), rand(.3, .62), true, 6.5, .7);
      if (Math.random() < .35) Spray.add(x, He * .2, z, C + rand(-3, 6), rand(6, 14) * big, rand(-4, 4), rand(.02, .05), 0, rand(.7, 1.5), .7, false, 9.8, .15); }
  }
}
function burst(p, k, v) {
  const n = Math.round((30 + 150 * k) * quality.spray / 3800 * 1.25);
  for (let i = 0; i < n; i++) { const a = rand(TAU), r = rand(1, 6) * (0.5 + k), up = rand(1.5, 9) * (.4 + k * .75);
    if (i % 5 < 2) Spray.add(p[0] + Math.cos(a) * .4, p[1] + .1, p[2] + Math.sin(a) * .4, v[0] * .55 + Math.cos(a) * r, up * .8, v[2] * .55 + Math.sin(a) * r, rand(.25, .6), rand(1.2, 3), rand(.6, 1.5), rand(.3, .6), true, 6, 1);
    else Spray.add(p[0], p[1] + .1, p[2], v[0] * .6 + Math.cos(a) * r * 1.3, up * 1.2, v[2] * .6 + Math.sin(a) * r * 1.3, rand(.007, .024), 0, rand(.5, 1.3), .75, false, 9.8, .25); }
}

// --- foam trail ----------------------------------------------------------------
const Trail = {
  size: 76, res: 512, c: [0, 0], cur: 0, last: null, stamps: [],
  init() { this.t = [0, 1].map(() => GLX.fbo(GLX.tex(this.res, this.res, { fmt: 'rgba16f', wrap: 'clamp' }))); for (const f of this.t) { GLX.bind(f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } },
  draw(dt) {
    const g = game, m = [g.s.m, g.p[2]], px = this.size / this.res, n = m.map(v => Math.round(v / px) * px); let sh = [(n[0] - this.c[0]) / this.size, (n[1] - this.c[1]) / this.size]; this.c = n;
    const hd = g.fwd, a = [m[0] - hd[0] * .7, m[1] - hd[2] * .7], L = this.last, jump = !L || Math.hypot(L[0] - a[0], L[1] - a[1]) > 6;
    if (g.st === 'water') this.stamps.push([...(jump ? a : L), ...a, clamp(.45 + g.spd * .018 + Math.abs(g.slip) * .07 + (g.landT < .5 ? .6 : 0), 0, 1.9)]); this.last = g.st === 'water' ? a : null;
    const st = new Float32Array(32), sa = new Float32Array(8); this.stamps.slice(0, 8).forEach((s, i) => { st.set([s[0] - n[0], s[1] - n[1], s[2] - n[0], s[3] - n[1]], i * 4); sa[i] = s[4]; }); this.stamps.length = 0;
    const src = this.t[this.cur], dst = this.t[this.cur ^= 1]; GLX.bind(dst); GLX.use(P.trail, { uPrev: src.color, uShift: sh, uDecay: Math.exp(-dt * .30), uRes: this.res, uSt: st, uSa: sa, uSize: this.size }); GLX.full(); this.tex = dst.color;
  },
};

// --- render targets --------------------------------------------------------------
function resize(force) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5), cw = Math.round(innerWidth * dpr), chh = Math.round(innerHeight * dpr), k = Math.min(1, 1920 / cw), w = Math.max(320, Math.round(cw * k)), h = Math.max(200, Math.round(chh * k));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; force = true; } const sw = Math.round(w * scale / 8) * 8, sh = Math.round(h * scale / 8) * 8; if (!force && sw === W && sh === H) return; W = sw; H = sh;
  for (const k in T) { const f = T[k]; gl.deleteFramebuffer(f.f); gl.deleteTexture(f.color.tex); if (f.depth) gl.deleteTexture(f.depth.tex); } T = {};
  T.scene = GLX.fbo(GLX.tex(W, H, { fmt: 'r11', wrap: 'clamp' }), GLX.tex(W, H, { fmt: 'depth', wrap: 'clamp', filter: 'nearest' }));
  let a = W >> 1, b = H >> 1; for (let i = 0; i < 5; i++) { T['d' + i] = GLX.fbo(GLX.tex(a, b, { fmt: 'r11', wrap: 'clamp' })); if (i < 4) T['u' + i] = GLX.fbo(GLX.tex(a, b, { fmt: 'r11', wrap: 'clamp' })); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } T.ray = GLX.fbo(GLX.tex(T.d1.w, T.d1.h, { fmt: 'r11', wrap: 'clamp' }));
}

// --- camera -------------------------------------------------------------------------
cam.v = [0, 0, 0]; let orbit = 0;
function moveCamera(dt) {
  const g = game, s = g.s, p = g.p, air = g.st === 'air'; let want = g.yaw; if (air) want = g.airY0; if (g.st === 'wipe') want = cam.yaw; if (ui === 'title') { orbit += dt * .12; want += Math.sin(orbit) * .8; }
  cam.yaw += wrapPi(want - cam.yaw) * (1 - Math.exp(-(air ? .9 : 2.7) * dt)); cam.dist = damp(cam.dist || 7, 7.6 + g.spd * .085 + (air ? 1.8 : 0) + (g.st === 'wipe' ? 3 : 0) - (g.tube ? 1.6 : 0), 2.5, dt);
  const d = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], hgt = g.tube ? 1.2 : 2.9 + (g.st === 'wipe' ? 1.5 : 0); let c = [p[0] - g.hx - d[0] * cam.dist, 0, p[2] - d[2] * cam.dist]; cam.sy = cam.sy === undefined ? p[1] : damp(cam.sy, p[1], air ? 6 : 9, dt); c[1] = cam.sy + hgt - clamp(g.v[1] * .10, -1.2, 1.2);
  // under a throwing lip the camera goes into the tube behind the surfer, never above the lip
  let q = g.surf(c[0], c[2]); const low = s.u > 0 && p[1] < s.He * .9 && s.ph > -1.6 && s.ph < 2.3 && !air && g.st === 'water';
  if (low && q.ph > .05) { for (let i = 0; i < 6 && q.ph > 1.45 && Math.abs(c[2] - p[2]) > 3.5; i++) { c[0] = lerp(c[0], p[0], .2); c[2] = lerp(c[2], p[2], .2); q = g.surf(c[0], c[2]); } }
  if (low && q.ph <= .05 && q.u < q.F * .34 && q.w === s.w) { c[0] += q.F * .34 - q.u; q = g.surf(c[0], c[2]); }
  const lipHere = q.u > -1.5 && q.u < q.Xt + .8 && q.ph > .05 && q.ph < 3, inside = low && q.ph > .05 && q.ph < 2.2;
  if (inside || g.tube) {
    const k = smooth(.05, .45, q.ph), x0 = lerp(Math.max(q.u, q.F * .35), clamp(q.u, q.F * .24, Math.max(q.F * .32, q.Xt * .6)), k); c[0] += x0 - q.u; q = g.surf(c[0], c[2]);
    const roof = q.u < q.Xt ? Wave.lipY(Math.max(q.u, 0), q.F, q.He) - 1.7 : 99; c[1] = clamp(Math.min(c[1], p[1] + 1.6), q.y + .75, Math.max(q.y + .8, roof)); cam.in = 1;
  } else { cam.in = 0; let y = q.y + 1.15; if (lipHere) y = Math.max(y, Wave.lipY(clamp(q.u, 0, q.Xt), q.F, q.He) + 1.3); for (const k of [.35, .7]) { const m = g.surf(lerp(c[0], p[0], k), lerp(c[2], p[2], k)); y = Math.max(y, (m.y + .5 - p[1] * k) / (1 - k) * .6 + y * .4); } c[1] = Math.max(c[1], Math.min(y, p[1] + 9)); }
  const old = cam.p; if (V.len(V.sub(c, old)) > 60 || !cam.vp) cam.p = c; else { const f = V.add(old, V.mul(cam.v0 || [0, 0, 0], dt)); cam.p = V.mix(f, c, 1 - Math.exp(-(cam.in ? 8 : 6) * dt)); const e = g.surf(cam.p[0], cam.p[2]); cam.p[1] = Math.max(cam.p[1], e.y + .6); } cam.v0 = [g.v[0] * .85, 0, g.v[2] * .85]; cam.v = V.mix(cam.v, V.mul(V.sub(cam.p, old), 1 / Math.max(dt, .001)), .3);
  const tgt = V.add(p, [d[0] * 4.5 - g.hx, 1.15 + (air ? -.2 : .25), d[2] * 4.5]); cam.look = V.len(V.sub(tgt, cam.look)) > 60 ? tgt : V.mix(V.add(cam.look, V.mul(g.v, dt * .92)), tgt, 1 - Math.exp(-7 * dt));
  cam.shake = damp(cam.shake, 0, 3.5, dt); const sh = cam.shake + (g.st === 'water' ? clamp((g.spd - 15) * .004, 0, .05) : 0) + (s.ph > .8 && s.ph < 2.5 && s.u > -8 && s.u < 25 ? .05 : 0), n = k => Math.sin(time * 31 * k + k * 9) * .5 + Math.sin(time * 47 * k + 2 * k) * .5;
  if (cam.force) { cam.p = cam.force.p; cam.look = cam.force.l; }
  const look = V.add(cam.look, [n(1) * sh, n(1.13) * sh, n(.91) * sh]), f = V.norm(V.sub(look, cam.p)); cam.roll = damp(cam.roll || 0, -g.turn * .085 - (g.st === 'water' ? g.lean * .05 : 0), 4, dt); let r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f); const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll), r2 = V.add(V.mul(r, cr), V.mul(u, sr)); u = V.cross(r2, f); r = r2;
  cam.fov = damp(cam.fov, 1.02 + clamp((g.spd - 10) * .012, 0, .2) + (g.tube ? .12 : 0), 3, dt); const view = M.rigidInv(M.basis(r, u, V.mul(f, -1), cam.p)); cam.prev = cam.vp; cam.vp = M.mul(M.persp(cam.fov, canvas.width / canvas.height, .12, 14000), view); if (!cam.prev) cam.prev = cam.vp; cam.ivp = M.inv(cam.vp); cam.r = r; cam.u = u; cam.f = f;
  cam.wet = Math.max(0, cam.wet - dt * .32);
}

// --- one picture ----------------------------------------------------------------------
const uW = new Float32Array(64), uW2 = new Float32Array(32); let travel0 = null;
function draw(dt) {
  const g = game, t = g.t, cm = { uVP: cam.vp, uCam: cam.p, uSky: sky, uT: t };
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); if (dt > 0) Trail.draw(dt);
  GLX.bind(T.scene); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
  // surfer
  const f = g.fwd, up0 = g.upN || [0, 1, 0], side = V.norm(V.cross(f, up0)), up = V.cross(side, f); let F = f, U = up; const rot = (v, ax, a) => { const c = Math.cos(a), s = Math.sin(a); return V.add(V.add(V.mul(v, c), V.mul(V.cross(ax, v), s)), V.mul(ax, V.dot(ax, v) * (1 - c))); };
  if (g.air || g.st === 'wipe') { F = rot(F, U, -g.spin); const sd = V.cross(F, U); F = rot(F, sd, g.flip); U = rot(U, sd, g.flip); } const roll = g.lean * .62; U = rot(U, F, roll); let R = V.cross(F, U); const pos = V.add(V.add(g.p, [-g.hx, 0, 0]), V.mul(U, .03));
  const sw = g.switch ? -1 : 1, Fb = V.mul(F, sw), Rb = V.mul(R, sw), bw = M.basis(Fb, U, Rb, pos), wipe = g.st === 'wipe'; let mw = bw; if (wipe) { const o = Math.min(1, g.wipeT * .8); mw = M.basis(Fb, U, Rb, V.add(pos, [o * .8, o * .3, o * 1.1])); }
  const comp = clamp(g.landT * 3, 0, 1), head = poseSurfer({ crouch: g.crouch, lean: g.lean * sw, twist: clamp(-g.turn * .55 * sw + (g.air ? g.spinV * .06 : 0), -1, 1), fwd: g.inp && g.inp.pump && !g.air ? .5 : 0, armF: Math.abs(g.lean) * .6 + (g.air ? .5 : 0) + (1 - comp) * .8, armB: Math.abs(g.lean) * .7 + (g.air ? .7 : 0) + (1 - comp) * .9, grab: g.grab, tumble: wipe ? 1 : 0, loose: wipe ? 1 : 0, t: time }, mw, bw);
  const hidden = false, shade = g.tube ? .25 : (g.s.u > 0 && g.s.u < 30 && g.st !== 'air' ? clamp(1 - g.s.hr * .2 - smooth(26, 6, g.s.u) * .55, .2, 1) : 1);
  if (!hidden) { GLX.use(P.body, { ...cm, uBone: boneBuf, uShade: shade }); gl.bindVertexArray(surfer.mesh.vao); gl.drawElements(gl.TRIANGLES, surfer.mesh.n, gl.UNSIGNED_INT, 0); }
  // coast: far enough away to drift past slowly
  if (!travel0) travel0 = [g.p[0], g.p[2]]; const ox = g.p[0] - clamp((g.p[0] - travel0[0]) * .03, 0, 160), oz = g.p[2] - clamp((g.p[2] - travel0[1]) * .06, -420, 420);
  for (const l of land) { const a = l.at || [0, 0, 0]; GLX.use(P.land, { ...cm, uOff: [ox + a[0], a[1], oz + a[2]], uKind: l.kind }); gl.bindVertexArray(l.m.vao); gl.drawElements(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0); }
  // ocean
  const k = Math.round((C * t - cam.p[0]) / Wave.LAM), first = k - 5, step = 52 / (quality.cols / 2); for (let i = 0; i < 16; i++) { const w = g.wave(first + i); uW.set([w.xc, w.h, w.zb, w.dir], i * 4); uW2.set([w.seed, 1], i * 2); }
  const oc = { ...cm, uW, uW2, uFoam: tex.foam, uWat: tex.water, uTrail: Trail.tex, uTrailR: [Trail.c[0], Trail.c[1], 1 / Trail.size, 0], uBody: new Float32Array([...pos, g.st === 'wipe' ? .4 : 1, ...head, 0]) };
  GLX.use(P.ocean, { ...oc, uZc: Math.round(cam.p[2] / step) * step, uSpan: 1500 });
  const order = [5, 6, 4, 7, 3, 8, 2, 9, 10, 11, 12, 13, 14, 15]; for (const i of order) { const near = i >= 4 && i <= 6; const m = near ? hi : lo; gl.uniform1i(P.ocean.u.uI.loc, i); gl.uniform1f(P.ocean.u.uFar.loc, near ? 0 : 1); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
  GLX.use(P.far, { ...cm, uWat: tex.water }); gl.bindVertexArray(farMesh.vao); gl.drawElements(gl.TRIANGLES, farMesh.n, gl.UNSIGNED_INT, 0);
  GLX.use(P.sky, { ...cm, uIVP: cam.ivp }); gl.depthMask(false); GLX.full();
  // spray
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); GLX.use(P.spray, { ...cm, uRt: cam.r, uUp: cam.u, uPuff: tex.puff }); gl.bindVertexArray(Spray.vao); if (Spray.n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Spray.n); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  // post
  const pass = (pr, dst, v) => { GLX.bind(dst); GLX.use(pr, v); GLX.full(); }, px = t => [1 / t.w, 1 / t.h];
  pass(P.bright, T.d0, { uSrc: T.scene.color, uPx: px(T.scene) }); for (let i = 1; i < 5; i++) pass(P.down, T['d' + i], { uSrc: T['d' + (i - 1)].color, uPx: px(T['d' + (i - 1)]) }); let last = T.d4; for (let i = 3; i >= 0; i--) { pass(P.up, T['u' + i], { uSrc: last.color, uAdd: T['d' + i].color, uPx: px(last), uK: 1.05 }); last = T['u' + i]; }
  const sp = V.mad(cam.p, SUN_DIR, 1000), sv = [0, 1, 3].map(r => cam.vp[r] * sp[0] + cam.vp[4 + r] * sp[1] + cam.vp[8 + r] * sp[2] + cam.vp[12 + r]), vis = clamp(V.dot(cam.f, SUN_DIR) * 2.2 - .7, 0, 1), sunP = [sv[0] / sv[2] * .5 + .5, sv[1] / sv[2] * .5 + .5];
  if (vis > 0) pass(P.rays, T.ray, { uSrc: T.d2.color, uSunP: sunP }); const fp = V.add(g.p, [0, .8, 0]), fv = [0, 1, 3].map(r => cam.vp[r] * fp[0] + cam.vp[4 + r] * fp[1] + cam.vp[8 + r] * fp[2] + cam.vp[12 + r]);
  pass(P.final, null, { uSrc: T.scene.color, uDep: T.scene.depth, uBloom: T.u0.color, uRay: T.ray.color, uRe: M.mul(cam.prev, cam.ivp), uPx: px(T.scene), uSunP: sunP, uT: time % 100, uWet: cam.wet, uBlur: blurOn && dt > 0 ? clamp(.5 * (1 / 60) / Math.max(dt, .008), .2, .9) : 0, uRayK: vis * .16, uFade: fade, uAsp: canvas.width / canvas.height, uUnder: wipe ? smooth(.15, .5, g.wipeT) * smooth(2.3, 1.5, g.wipeT) : 0, uFocus: [fv[0] / fv[2] * .5 + .5, fv[1] / fv[2] * .5 + .5] });
}

// --- input ------------------------------------------------------------------------------
const keys = {}, input = { turn: 0, pump: false, brake: false, jump: false }; let script = null;
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j' };
addEventListener('keydown', e => {
  if (KEY[e.code] && ui !== 'title') { keys[KEY[e.code]] = 1; e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'Enter' && (ui === 'title' || ui === 'end')) { e.preventDefault(); start('set'); } if (e.code === 'KeyP' || e.code === 'Escape') { if (ui === 'play') setPause(!paused); } if (e.code === 'KeyR' && ui !== 'title' && ui !== 'load') start(game.mode === 'free' ? 'free' : 'set');
  if (e.code === 'KeyM') toggleSound(); if (e.code === 'KeyN') { Sound.setMusic(!Sound.music); toast(Sound.music ? 'Music on' : 'Music off'); } if (e.code === 'KeyH') { hudOn = !hudOn; document.body.classList.toggle('nohud', !hudOn); } if (e.code === 'KeyF') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); }
});
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (ui === 'play' && !QS.has('test')) setPause(true); });
function readInput() {
  let t = (keys.r || 0) - (keys.l || 0), u = !!keys.u, d = !!keys.d, j = !!keys.j; for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected && p.axes.length > 1) { if (Math.abs(p.axes[0]) > .15) t = p.axes[0]; u = u || p.axes[1] < -.5 || p.buttons[7]?.pressed; d = d || p.axes[1] > .5 || p.buttons[6]?.pressed; j = j || p.buttons[0]?.pressed; if (p.buttons[9]?.pressed && ui === 'title') start('set'); }
  input.turn = clamp(t, -1, 1); input.pump = u; input.brake = d; input.jump = j; return script ? script(game) : input;
}

// --- interface -----------------------------------------------------------------------------
const best = { get: () => { try { return +localStorage.getItem('ninth-swell-best') || 0; } catch { return 0; } }, set: v => { try { localStorage.setItem('ninth-swell-best', v); } catch { } } };
function show(name) { ui = name; document.body.dataset.ui = name; } let toastT = 0; function toast(a, b = '') { $('toast').innerHTML = ''; const x = document.createElement('b'); x.textContent = a; $('toast').append(x); if (b) { const y = document.createElement('span'); y.textContent = b; $('toast').append(y); } $('toast').className = 'on'; toastT = 2.6; }
function toggleSound() { Sound.setOn(!Sound.on); $('snd').textContent = Sound.on ? 'Sound on' : 'Sound off'; }
function setPause(v) { paused = v; document.body.classList.toggle('paused', v); if (!v) lastT = 0; }
function start(mode) { Sound.start(); game.reset(mode); travel0 = null; cam.vp = null; cam.sy = undefined; cam.yaw = game.yaw; Spray.life.fill(0); Trail.last = null; fade = 1; fadeTo = 0; setPause(false); show('play'); $('tricks').innerHTML = ''; toast(mode === 'free' ? 'Free surf' : 'Wave 1 of 9', mode === 'free' ? 'No set, no end. R to restart, Esc for the menu' : 'Each one is bigger than the last'); hintT = 14; }
function toTitle() { setPause(false); game.reset('demo'); travel0 = null; cam.vp = null; cam.sy = undefined; fade = 1; show('title'); $('best').textContent = best.get() ? `Best set ${best.get().toLocaleString('en')}` : ''; }
let hintT = 0, shown = {}; const setText = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
function finish() { show('end'); const b = best.get(), s = game.score; $('endScore').textContent = s.toLocaleString('en'); $('endNote').textContent = s > b ? 'New best set' : `Best set ${b.toLocaleString('en')}`; if (s > b) best.set(s); $('endStats').innerHTML = ''; for (const [k, v] of [['Best trick', game.best.trick ? `${game.best.trick} (${game.best.trickPts})` : 'None'], ['Highest air', game.best.air.toFixed(1) + ' m'], ['Longest tube', game.best.tube.toFixed(1) + ' s'], ['Wipeouts', game.falls]]) { const d = document.createElement('div'), a = document.createElement('span'), c = document.createElement('b'); a.textContent = k; c.textContent = v; d.append(a, c); $('endStats').append(d); } }
function onEvents(dt) {
  for (const e of game.ev) {
    const live = ui === 'play';
    if (e.type === 'launch') { burst(V.mad(game.p, game.fwd, -.6), e.lip ? .45 : .15, V.mul(game.v, .7)); Sound.splash(e.lip ? .35 : .15); if (e.lip) cam.wet = Math.min(1, cam.wet + .25); }
    if (e.type === 'land') { const k = clamp(e.hit / 13, .08, 1); burst(game.p, k, game.v); Sound.splash(k); cam.shake = Math.max(cam.shake, k * .3); if (k > .35) cam.wet = Math.min(1, cam.wet + k); }
    if (e.type === 'wipe') { burst(game.p, 1, game.v); Sound.splash(1); cam.shake = .5; cam.wet = 1; if (live) toast(e.why); }
    if (e.type === 'trick' && live) { const d = document.createElement('div'), a = document.createElement('b'), b = document.createElement('span'); a.textContent = e.name; b.textContent = '+' + e.pts; d.append(a, b); $('tricks').append(d); while ($('tricks').children.length > 3) $('tricks').firstChild.remove(); setTimeout(() => d.remove(), 2600); Sound.chime(e.combo - 1); }
    if (e.type === 'wave' && live) { if (game.mode === 'set') { toast(e.n === WAVES ? 'The ninth swell' : `Wave ${e.n} of 9`, e.n === WAVES ? 'This is the one' : ''); if (e.n === WAVES) Sound.horn(); } }
    if (e.type === 'close' && live) { toast('Closing out', 'Turn up the face and fly over the back'); }
    if (e.type === 'over' && live) finish();
  }
  game.ev.length = 0; if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
  if (ui === 'play') { const m = game.mult(), pend = Math.round(game.pending / 10) * 10; setText('score', game.score.toLocaleString('en')); setText('pend', pend ? `+${pend.toLocaleString('en')}${m > 1 ? ' × ' + m : ''}` : ''); if (game.mode === 'set') { const n = Math.min(WAVES, game.n); if (shown.n !== n) { shown.n = n; [...$('set').children].forEach((c, i) => c.className = i < n - 1 ? 'done' : i === n - 1 ? 'now' : ''); } } setText('tube', game.tubeT > .3 ? `In the tube ${game.tubeT.toFixed(1)} s` : ''); if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.add('off'); else if (hintT > 0) $('hint').classList.remove('off'); }
}

// --- loop ----------------------------------------------------------------------------------------
let lastT = 0, avg = 16.7, settle = 0, tq = null, tqs = [], gpuMs = 0; const stats = { frames: 0, times: [], cpu: [] };
function loop(now) {
  requestAnimationFrame(loop); const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; const dt = clamp(raw, .001, .05), c0 = performance.now(); resize();
  if (ui === 'end') { /* the ocean keeps moving behind the results */ if (game.mode !== 'demo') { game.mode = 'demo'; } }
  if (!paused) { time += dt; fade = damp(fade, fadeTo, 2.2, dt); game.update(dt, readInput()); onEvents(dt); moveCamera(dt); emitSpray(dt); Spray.step(dt); }
  let q = null; if (tq && tqs.length < 4) { q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); } draw(paused ? 0 : dt); if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); tqs.push(q); }
  if (tqs.length && gl.getQueryParameter(tqs[0], gl.QUERY_RESULT_AVAILABLE)) { const r = tqs.shift(); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpuMs = lerp(gpuMs || 12, gl.getQueryParameter(r, gl.QUERY_RESULT) / 1e6, .1); gl.deleteQuery(r); }
  Sound.frame(game, paused); stats.frames++; stats.times.push(raw * 1000); stats.cpu.push(performance.now() - c0); if (stats.times.length > 1200) { stats.times.shift(); stats.cpu.shift(); }
  // picture size follows the graphics chip
  avg = lerp(avg, Math.min(raw * 1000, 80), .05); settle += dt; if (!fixedScale && settle > 1.2 && !document.hidden) { const load = tq && gpuMs ? Math.max(gpuMs * 1.12, avg > 19 ? avg : 0) : avg; if (load > 18 && scale > quality.min) { scale = Math.max(quality.min, scale * (load > 26 ? .85 : .93)); settle = 0; } else if (load < 11.5 && avg < 17.6 && scale < quality.max && tq) { scale = Math.min(quality.max, scale * 1.05); settle = -1; } }
}
async function boot() {
  try {
    GLX.init(canvas); tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const tick = v => { $('bar').style.width = (v * 100).toFixed(0) + '%'; return new Promise(r => setTimeout(r, 0)); };
    await tick(.03); for (const [k, s] of Object.entries({ ocean: S.ocean, far: S.far, sky: S.skyDraw, land: S.land, body: S.body, spray: S.spray, trail: S.trail, bright: S.bright, down: S.down, up: S.up, rays: S.rays, final: S.final })) P[k] = GLX.prog(k, ...s); await tick(.2);
    tex = bakeTextures(); await tick(.3); surfer = buildSurfer(); await tick(.45); land = buildLand(); await tick(.55); hi = gridMesh(quality); lo = gridMesh({ rows: [16, 5, 5, 18, 8], cols: 120 }); farMesh = GLX.mesh([[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], new Uint32Array([0, 1, 2, 2, 1, 3])); Spray.init(quality.spray); Trail.init();
    const it = bakeSky(); for (let r = it.next(); ; r = it.next()) { if (r.done) { sky = r.value; break; } await tick(.55 + .45 * r.value); } resize(true); toTitle(); requestAnimationFrame(loop);
  } catch (e) { console.error(e); $('fail').textContent = e.message; document.body.dataset.ui = 'fail'; }
}
$('go').onclick = () => start('set'); $('free').onclick = () => start('free'); $('again').onclick = () => start('set'); $('menu').onclick = toTitle; $('resume').onclick = () => setPause(false); $('quit').onclick = toTitle; $('snd').onclick = toggleSound;
window.NS = { game, sound: Sound, cam, stats, Spray, start, toTitle, info: () => ({ scale, W, H, gpuMs, avg, spray: Spray.n, verts: surfer.verts }), script: f => script = f, pause: setPause, setScale: s => { scale = s; fixedScale = true; } };
boot();
