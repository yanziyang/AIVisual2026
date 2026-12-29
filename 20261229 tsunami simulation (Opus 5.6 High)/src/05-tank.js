// The experiment: solver, bodies, paddle, passive tracers, spray and measurements, advanced together by a fixed schedule.
//   every solver step     fluid
//   every macro step      bodies (they read the flow of LAG macro steps ago), drag map, probes, foam and sediment, spray
//   every METRIC macros   the whole depth field is read back and measured
const METRIC = 6, SPRAY_W = 160, SPRAY_H = 160, GAUGES = [{ n: 'WG 1', x: 5.4, y: 3, d: 'reservoir' }, { n: 'WG 2', x: 8.7, y: 3, d: 'slope' }, { n: 'WG 3', x: 10.75, y: 3.05, d: 'promenade' }, { n: 'WG 4', x: 14.0, y: 3.05, d: 'town' }];
const COUPLE = {
  gather: `uniform sampler2D Pp; uniform float sx; out vec4 o;                     // flow at the probe points: level, u, v, depth
void main(){ vec2 w = texelFetch(Pp, ivec2(gl_FragCoord.xy), 0).xy; float Xc = float(iC) * dx; if (w.x < Xc) w.x = (w.x - sx) / (1. - sx / Xc); vec2 q = clamp(w / dx - .5, vec2(0), vec2(N) - 1.001), f = fract(q); ivec2 p = ivec2(q);
  vec4 a = vec4(0); float s = 0.; for (int k = 0; k < 4; k++) { ivec2 d = ivec2(k & 1, k >> 1); vec4 c = texelFetch(S, p + d, 0); float v = (d.x == 1 ? f.x : 1. - f.x) * (d.y == 1 ? f.y : 1. - f.y); a.w += v * c.x; if (c.x > .001) { a.xyz += v * vec3(c.x + c.w, c.yz / c.x); s += v; } }
  o = s > 1e-4 ? vec4(a.xyz / s, a.w) : vec4(-9., 0., 0., 0.); }`,
  dragV: `#version 300 es
precision highp float; layout(location=0) in vec4 A; layout(location=1) in vec4 B; layout(location=2) in vec3 C; uniform vec3 G; flat out vec4 v;      // centre, half length, half width / cos, sin, K, 0 / velocity
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., e = c * A.zw, w = A.xy + vec2(e.x * B.x - e.y * B.y, e.x * B.y + e.y * B.x); if (w.x < G.z) w.x = (w.x - C.z) / (1. - C.z / G.z); v = vec4(B.z, B.z * C.xy, 1.); gl_Position = vec4(w / G.xy * 2. - 1., 0., 1.); }`,
  dragF: `#version 300 es
precision highp float; flat in vec4 v; out vec4 o; void main(){ o = v; }`,
  tracer: `uniform sampler2D T, Q; uniform float dtm, seaBed; out vec4 o;               // foam, suspended sediment, wetness, highest level so far
vec4 cub(vec2 p){ p = clamp(p, vec2(1.), vec2(N) - 1.); vec2 c = floor(p - .5) + .5, f = p - c, f2 = f*f, w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f2*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f2*(-.5+.5*f), w = w1+w2, a = (c-1.)/vec2(N), b = (c+w2/w)/vec2(N), d = (c+2.)/vec2(N);
  vec4 m = texture(T, b), s = m*w.x*w.y + texture(T, vec2(a.x,b.y))*w0.x*w.y + texture(T, vec2(d.x,b.y))*w3.x*w.y + texture(T, vec2(b.x,a.y))*w.x*w0.y + texture(T, vec2(b.x,d.y))*w.x*w3.y; return clamp(s / ((w.x+w0.x+w3.x)*w.y + w.x*(w0.y+w3.y)), 0., 1.); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = st(p.x,p.y), E = st(p.x+1,p.y), W = st(p.x-1,p.y), No = st(p.x,p.y+1), So = st(p.x,p.y-1), old = texelFetch(T,p,0); float J = p.x < iC ? J1 : 1.;
  vec2 u = c.yz; if (p.x < iC) u.x -= .5 * (faceV(p.x) + faceV(p.x+1)); vec4 a = c.x > .001 ? cub(gl_FragCoord.xy - dtm * u / vec2(dx * J, dx)) : old;
  float foam = a.x, sed = a.y, brk = texelFetch(Q,p,0).y, sp = length(c.yz);
  bool e = E.x > .002, w = W.x > .002, n = No.x > .002, s = So.x > .002; float zc = c.x + c.w; vec2 gz = vec2((e ? E.x+E.w : zc) - (w ? W.x+W.w : zc), (n ? No.x+No.w : zc) - (s ? So.x+So.w : zc)) / (2.*dx); float sl = length(gz);
  float div = ((e ? E.y : c.y) - (w ? W.y : c.y)) / (2.*dx*J) + ((n ? No.z : c.z) - (s ? So.z : c.z)) / (2.*dx), curl = ((e ? E.z : c.z) - (w ? W.z : c.z) - (n ? No.y : c.y) + (s ? So.y : c.y)) / (2.*dx);
  if (c.x > .001) {
    float q = 8. * brk * smoothstep(.12, .4, sl) + .45 * max(0., -div - 3.) * smoothstep(.15, .5, sp) + .035 * max(0., abs(curl) - 7.) * smoothstep(.3, .9, sp) + 1.5 * smoothstep(.35, .9, sl) * smoothstep(.5, 1.4, sp);
    foam += (1. - foam) * (1. - exp(-dtm * min(q, 14.))); foam *= exp(-dtm * (.62 + .5 * smoothstep(.12, .02, c.x)));
    float land = smoothstep(seaBed - .08, seaBed + .08, c.w); sed += (1. - sed) * (1. - exp(-dtm * land * 1.5 * max(0., sp * sp - .12) / (1. + 8. * c.x))); sed *= exp(-dtm * .05); }
  else { foam *= exp(-dtm * .9); }
  o = vec4(foam, sed, c.x > .0012 ? 1. : old.z * exp(-dtm / 26.), c.x > .003 ? max(old.w, zc) : old.w); }`,
  spray: `uniform sampler2D Pa, Va, Q; uniform float dtm, tick; layout(location=0) out vec4 oP; layout(location=1) out vec4 oV;      // position, life / velocity, size
uvec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; } vec3 rnd(uvec3 v){ return vec3(h3(v)) / 4294967295.; }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(Pa,p,0), V = texelFetch(Va,p,0);
  if (P.w > 0.) { V.xyz += dtm * vec3(-V.xy * .5, -g - V.z * .3); P.xyz += dtm * V.xyz; P.w -= dtm; ivec2 c = ivec2(P.xy / dx); if (c.x < 0 || c.y < 0 || c.x >= N.x || c.y >= N.y) P.w = 0.; else { vec4 s = texelFetch(S,c,0); if (P.z < s.x + s.w && V.z < 0.) P.w = 0.; } }
  else { uvec3 k = uvec3(p.x, p.y, int(tick)); vec3 r = rnd(k), q = rnd(k + 977u); ivec2 c = ivec2(vec2(mix(.36, 1., r.x), r.y) * vec2(N)); c = clamp(c, ivec2(1), N-2); vec4 s = texelFetch(S,c,0);
    if (s.x > .012) { vec4 E = texelFetch(S,c+ivec2(1,0),0), W = texelFetch(S,c-ivec2(1,0),0), A = texelFetch(S,c+ivec2(0,1),0), B = texelFetch(S,c-ivec2(0,1),0); float z = s.x + s.w; vec2 u = s.yz / s.x, gz = vec2((E.x>.002?E.x+E.w:z) - (W.x>.002?W.x+W.w:z), (A.x>.002?A.x+A.w:z) - (B.x>.002?B.x+B.w:z)) / (2.*dx); float sp = length(u), sl = length(gz), brk = texelFetch(Q,c,0).y;
      bool wall = E.w > z || W.w > z || A.w > z || B.w > z; float I = brk * smoothstep(.22, .7, sl) * smoothstep(.6, 1.8, sp) + .8 * smoothstep(.45, 1.2, sl) * smoothstep(.5, 1.5, sp) + (wall ? smoothstep(.10, .5, sl) * smoothstep(.03, .12, s.x) * .5 : 0.);
      float ex = z - .25 * (E.x + E.w + W.x + W.w + A.x + A.w + B.x + B.w), jet = max(ex, z - .5 * max(E.x + E.w + W.x + W.w, A.x + A.w + B.x + B.w)); I += smoothstep(.05, .25, jet) * 2.;
      if (r.z < I * .42) { float lift = jet > .05 ? -q.z * min(jet, .5) : 0.; float up = (.35 + 1.5 * q.x * q.x) * (wall ? 1.25 : .9) * smoothstep(.0, .2, s.x + .06); P = vec4((vec2(c) + q.yz) * dx, z + .004 + lift, .9 + r.x * .4); V = vec4(u * (.75 + .5 * q.y) + (r.yx - .5) * .5, up, .5 + q.z); } } }
  oP = P; oV = V; }`
};

class Tank {
  constructor(kit, params) {
    this.kit = kit; kit.begin(); const gl = kit.gl, G = GRIDS[params.grid]; this.par = { ...params }; Object.assign(this, { nx: G.nx, ny: G.ny, sub: G.sub, dx: LX / G.nx, dt: MACRO / G.sub, h0: params.depth });
    this.town = makeTown(); const bed = bedOf(this.town, this.nx, this.ny, this.dx, params.wall), n = this.nx * this.ny, h = new Float32Array(n); this.bed = bed; let m = 0;
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i; if ((i + .5) * this.dx < XWALL) h[k] = Math.max(0, this.h0 - bed.bed[k]); m += Math.fround(h[k]); } this.m0 = m * this.dx * this.dx;
    this.sol = new Solver(kit, { nx: this.nx, ny: this.ny, dx: this.dx, dt: this.dt, bed: bed.bed, h, hmax: this.h0 + params.amp, iC: Math.round(XSTRETCH / this.dx), rough: [.011, .018, .74] });
    this.pad = paddleProgramme(params.amp, this.h0, this.dt, 1.45, 10, 14, 26); this.bodies = new Bodies(this.town, params.wall, params.strength); this.bodies.floatAll(this.h0);
    if (!Tank.P) { const P = Tank.P = {}; for (const k of ['gather', 'tracer', 'spray']) P[k] = kit.prog(SOLVER_GLSL + COUPLE[k]); P.drag = kit.prog(COUPLE.dragF, COUPLE.dragV); } this.P = Tank.P;
    this.PT = kit.tex(PW, PH, 'RG32F'); this.GT = kit.tex(PW, PH, 'RGBA32F'); this.gp = this.bodies.probe; GAUGES.forEach((q, i) => { this.gp[2 * (GAUGE0 + i)] = q.x; this.gp[2 * (GAUGE0 + i) + 1] = q.y; });
    const tr = new Float32Array(n * 4); for (let k = 0; k < n; k++) tr[4 * k + 2] = h[k] > 0 ? 1 : 0; this.T = [kit.tex(this.nx, this.ny, 'RGBA16F', tr, true), kit.tex(this.nx, this.ny, 'RGBA16F', null, true)];
    const sp = new Float32Array(SPRAY_W * SPRAY_H * 4); this.SP = [0, 1].map(() => kit.tex(SPRAY_W, SPRAY_H, 'RGBA32F', sp)); this.SV = [0, 1].map(() => kit.tex(SPRAY_W, SPRAY_H, 'RGBA32F', sp));
    this.pbo = Array.from({ length: LAG + 1 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, PW * PH * 16, gl.STREAM_COPY); return b; }); this.ring = this.pbo.map(() => new Float32Array(PW * PH * 4)); this.fence = []; this.waits = 0;
    this.big = [0, 1, 2].map(() => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * 16, gl.STREAM_COPY); return { b, busy: false }; }); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.queue = []; this.field = new Float32Array(n * 4); this.high = new Float32Array(n);
    this.vb = gl.createBuffer(); this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, MAXB * 44, gl.DYNAMIC_DRAW); [[4, 0], [4, 16], [3, 32]].forEach(([s, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 44, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); this.inst = new Float32Array(MAXB * 11);
    this.macro = 0; this.k = 0; this.n = 0; this.series = []; this.marks = []; this.M = { mass: this.m0, err: 0, eta: 0, crest: 0, crestX: 0, speed: 0, inland: 0, inlandNow: 0, area: 0, areaMax: 0, umax: 0, over: 0, overMax: 0, fr: 0, E: 0, t: 0, front: 0 }; this.track = []; this.maxCrest = 0; let land = 0; for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) if ((i + .5) * this.dx > XWALL + WALL_T / 2 && bed.own[j * this.nx + i] < 0) land++; this.land = land; this.prof = new Float32Array(this.nx); this.hash = []; }
  // time since the paddle started
  get time() { return this.n * this.dt - HOLD_STEPS * MACRO; }
  paddleAt(n) { const k = n - HOLD_STEPS * this.sub; return k <= 0 ? 0 : this.pad.pos[Math.min(k, this.pad.pos.length - 1)]; }
  get alpha() { return this.k / this.sub; }
  tick() {                                                  // one solver step; bodies, tracers and readbacks join in at their fixed places
    const { kit, sol } = this; kit.begin(); if (this.k === 0) this.macroStart();
    sol.step(this.paddleAt(++this.n)); if (++this.k === this.sub) { this.k = 0; this.macroEnd(); } }
  macroStart() {
    const { kit, bodies: B, macro: m } = this, gl = kit.gl; let F = null; if (m >= LAG) { const q = (m - LAG) % (LAG + 1); if (this.fence[q]) { this.waits++; this.fetch(q); } F = this.ring[q]; if (m > HOLD_STEPS - 60) this.series.push([(m - LAG) * MACRO - HOLD_STEPS * MACRO, ...GAUGES.map((g, i) => { const e = F[4 * (GAUGE0 + i)]; return e > -1 ? e : NaN; })]); }
    const s = this.sol.s, v = (this.paddleAt(this.n + 1) - this.paddleAt(this.n)) / this.dt; B.step(F, s - LX / 2, v);
    if (B.fallen) { for (const id of B.fallen) this.collapse(id); B.fallen = null; }
    let c = 0; const I = this.inst; for (const b of B.list) if (b.K > .01 && b.state !== HIDDEN) { const tr = b.state === ROOTED, R = b.R, ex = tr ? .022 : Math.max(.018, Math.abs(R[0]) * b.hx + Math.abs(R[1]) * b.hy), l = Math.hypot(R[0], R[6]) || 1, o = c++ * 11; I[o] = b.X + LX / 2; I[o + 1] = b.Z + WY / 2; I[o + 2] = tr ? .022 : Math.max(.018, l * b.hx + Math.abs(R[1]) * b.hy); I[o + 3] = tr ? .022 : Math.max(.018, b.hz * Math.abs(R[8] / 1) + b.hy * Math.abs(R[7])); I[o + 4] = R[0] / l; I[o + 5] = R[6] / l; I[o + 6] = b.K; I[o + 7] = 0; I[o + 8] = b.vx; I[o + 9] = b.vz; I[o + 10] = s; }
    kit.target(this.sol.Drag); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (c) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I, 0, c * 11); gl.bindVertexArray(this.va); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); kit.use(this.P.drag, { G: [LX, WY, XSTRETCH] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); gl.disable(gl.BLEND); gl.bindVertexArray(kit.vao); }
    gl.bindTexture(gl.TEXTURE_2D, this.PT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PW, PH, gl.RG, gl.FLOAT, this.gp); }
  fetch(q) { const gl = this.kit.gl; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo[q]); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.ring[q]); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteSync(this.fence[q]); this.fence[q] = null; }
  collect() {                                               // called first in every frame. The first read waits until the graphics chip has finished, the others then cost only a copy. When this happens never changes the results.
    for (let q = 0; q <= LAG; q++) if (this.fence[q]) this.fetch(q); this.poll(true); }
  common() { const s = this.sol, v = (this.paddleAt(this.n + 1) - this.paddleAt(this.n)) / this.dt; return { N: [this.nx, this.ny], dt: this.dt, dx: this.dx, g: GRAV, J0: s.jac(s.s), J1: s.jac(s.s), vp: v, iC: s.iC, S: s.state }; }
  macroEnd() {
    const { kit, P } = this, gl = kit.gl, m = this.macro, c = this.common(), T = this.T, A = this.SP, V = this.SV;
    kit.target(this.GT); kit.use(P.gather, { ...c, Pp: this.PT, sx: this.sol.s }); kit.draw(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo[m % (LAG + 1)]); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fence[m % (LAG + 1)] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    if (m >= HOLD_STEPS) {
      kit.target(T[1]); kit.use(P.tracer, { ...c, T: T[0], Q: this.sol.aux, dtm: MACRO, seaBed: .74 }); kit.draw(); T.reverse();
      kit.target(A[1], V[1]); kit.use(P.spray, { ...c, Pa: A[0], Va: V[0], Q: this.sol.aux, dtm: MACRO, tick: m }); kit.draw(); A.reverse(); V.reverse();
      if (m % METRIC === 0) { const f = this.big.find(b => !b.busy) || this.drain(); kit.target(this.sol.state); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, f.b); gl.readPixels(0, 0, this.nx, this.ny, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); f.busy = true; f.t = this.time; f.s = this.sol.s; f.m = m; f.at = (m - HOLD_STEPS) % 240 ? null : Float64Array.from(this.bodies.list.flatMap(b => [b.X, b.Y, b.Z])); f.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.queue.push(f); } }
    this.macro++; }
  drain() { const f = this.queue[0]; this.take(f); return f; }
  take(f) { const gl = this.kit.gl; this.queue.shift(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, f.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.field); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteSync(f.sync); f.busy = false; this.measure(f); }
  poll(all) { const gl = this.kit.gl; while (this.queue.length && (all || gl.clientWaitSync(this.queue[0].sync, 0, 0) !== gl.TIMEOUT_EXPIRED)) this.take(this.queue[0]); }
  measure({ t, s, at }) {                                    // every displayed number comes from the depth and momentum field of this instant
    const { nx, ny, dx, field: a, M, high } = this, own = this.bed.own, J = this.sol.jac(s), iC = this.sol.iC, xl = XWALL + WALL_T / 2, pr = this.prof; let mass = 0, over = 0, area = 0, far = 0, um = 0, hi = -9, fr = 0, KE = 0, PE = 0;
    for (let i = 0; i < nx; i++) { const w = i < iC ? J : 1, x = (i + .5) * dx, land = x > xl; let col = 0, pe = 0, c = 0; for (let j = 0, k = 4 * i; j < ny; j++, k += 4 * nx) { const h = a[k]; col += h; if (h > .003) { const u = a[k + 1] / h, v = a[k + 2] / h, q = u * u + v * v, e = h + a[k + 3]; KE += .5 * h * q * w; PE += .5 * GRAV * (h * h + 2 * h * a[k + 3]) * w; if (q > um && h > .006) { um = q; fr = q / h; } pe += e; c++; if (e > high[j * nx + i]) high[j * nx + i] = e; if (land && own[j * nx + i] < 0) { area++; if (x > far) far = x; } else if (!land && e > hi) hi = e; } } mass += col * w; if (land) over += col; pr[i] = c > ny * .3 ? pe / c : NaN; }
    M.t = t; M.mass = mass * dx * dx; M.err = M.mass / this.m0 - 1; M.over = over * dx * dx; M.overMax = Math.max(M.overMax, M.over); M.area = area * dx * dx; M.areaMax = Math.max(M.areaMax, M.area); M.areaPct = area / this.land; M.eta = hi - this.h0; M.umax = Math.sqrt(um); M.fr = Math.sqrt(fr / GRAV); M.E = RHO * (KE + PE) * dx * dx; M.KE = RHO * KE * dx * dx; M.inlandNow = far ? far - xl : 0; M.inland = Math.max(M.inland, M.inlandNow);
    let b = 0, lim = Math.floor((XWALL - .1) / dx); for (let i = 1; i < lim; i++) if (pr[i] > (pr[b] || 0)) b = i; const cx = this.toX(b, s); M.crest = pr[b] - this.h0; M.crestX = cx; this.maxCrest = Math.max(this.maxCrest, M.crest);
    // propagation speed: slope of a line through the last positions of the leading front (crest at sea, waterline on land)
    let fx = NaN; if (!far) { for (let i = lim; i > 1; i--) if (pr[i] - this.h0 > .5 * this.maxCrest && M.crest > .012) { fx = this.toX(i, s); break; } } else if (M.inlandNow >= M.inland - 1e-6) fx = far; const K = this.track; if (far && !this.onLand) { this.onLand = true; K.length = 0; } if (fx === fx) { K.push([t, fx]); if (K.length > 9) K.shift(); if (K.length > 3) { let st = 0, sx = 0, tt = 0, tx = 0; for (const [p, q] of K) { st += p; sx += q; } st /= K.length; sx /= K.length; for (const [p, q] of K) { tt += (p - st) ** 2; tx += (p - st) * (q - sx); } M.speed = Math.max(0, tx / tt); } M.front = fx; } else M.speed = far ? 0 : M.speed;
    this.hist = this.hist || []; this.hist.push({ t, inland: M.inlandNow, area: M.areaPct, err: M.err, eta: M.eta, speed: M.speed, over: M.over, umax: M.umax });
    if (at) this.hash.push([t, this.digest(a, at)]); }
  digest(a, at) {                                           // fingerprint of the whole state: every water cell and every body, at the same instant
    const u = new Uint32Array(a.buffer, a.byteOffset, a.length); let h = 2166136261; for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619); } for (const w of new Uint32Array(at.buffer)) { h ^= w; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }
  toX(i, s) { const X = (i + .5) * this.dx; return X < XSTRETCH ? X + s * (1 - X / XSTRETCH) : X; }
  collapse(id) {                                            // the footprint drops from roof level to a low heap of rubble; the water around it flows in by itself
    const { nx, ny, dx, bed } = this, o = this.town.B[id], r = .3, i0 = Math.max(0, Math.floor((o.x - r) / dx)), j0 = Math.max(0, Math.floor((o.y - r) / dx)), i1 = Math.min(nx, Math.ceil((o.x + r) / dx)), j1 = Math.min(ny, Math.ceil((o.y + r) / dx)), w = i1 - i0, h = j1 - j0, d = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j0 + j) * nx + i0 + i; if (bed.own[k] === id) { bed.own[k] = -1; bed.bed[k] = bed.base[k] + .006; this.land++; } d[j * w + i] = bed.bed[k]; } this.sol.setBed(i0, j0, w, h, d); this.bedDirty = true; }
  dispose() { const gl = this.kit.gl; this.sol.dispose(); this.kit.free(this.PT, this.GT, ...this.T, ...this.SP, ...this.SV); this.pbo.forEach(b => gl.deleteBuffer(b)); this.fence.forEach(f => f && gl.deleteSync(f)); this.queue.forEach(f => gl.deleteSync(f.sync)); this.big.forEach(b => gl.deleteBuffer(b.b)); gl.deleteBuffer(this.vb); gl.deleteVertexArray(this.va); }
}
