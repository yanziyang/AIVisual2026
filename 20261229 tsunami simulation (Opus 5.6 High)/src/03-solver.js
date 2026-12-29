// Fluid solver on the graphics chip.
//   1  depth-averaged shallow-water equations, finite volumes, MUSCL-Hancock reconstruction, HLLC Riemann solver,
//      hydrostatic reconstruction at the bed (still water stays still), donor-limited outflow (depth never negative)
//   2  non-hydrostatic pressure projection (one layer, linear profile), which gives real wave dispersion; switched off where a wave breaks
//   3  arbitrary Lagrangian-Eulerian grid next to the paddle, so the paddle is a true moving wall and pushes water without leaking any
const SOLVER_GLSL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform ivec2 N; uniform float dt, dx, g, J0, J1, vp; uniform int iC;
uniform sampler2D S;                                   // h, hu, hv, bed
const int CF = 4;                                       // the pressure is solved on a grid this many times coarser
const float HD = 2e-4;                                 // below 0.2 mm a cell counts as dry: it keeps its water but has no momentum
float faceV(int i){ return i < iC ? vp * (1. - float(i) / float(iC)) : 0.; }          // speed of the vertical grid line i
vec4 st(int i, int j){                                 // h, u, v, bed with mirror cells beyond the glass and the paddle
  float fx = 1., ax = 0., fy = 1.;
  if (i < 0) { i = -1 - i; fx = -1.; ax = 2. * vp; } else if (i >= N.x) { i = 2 * N.x - 1 - i; fx = -1.; }
  if (j < 0) { j = -1 - j; fy = -1.; } else if (j >= N.y) { j = 2 * N.y - 1 - j; fy = -1.; }
  vec4 s = texelFetch(S, ivec2(i, j), 0); vec2 u = s.x > HD ? s.yz / s.x : vec2(0);
  return vec4(s.x, fx * u.x + ax, fy * u.y, s.w); }
vec4 lim(vec4 a, vec4 b){                              // generalised minmod
  vec4 c = .5 * (a + b), m = min(min(1.5 * abs(a), 1.5 * abs(b)), abs(c));
  return mix(vec4(0), sign(c) * m, step(vec4(0), a * b)); }
vec4 slope(vec4 m, vec4 c, vec4 p){                    // limited differences of h, u, v and surface level
  if (min(m.x, min(c.x, p.x)) < HD) return vec4(0);
  vec4 M = vec4(m.xyz, m.x + m.w), C = vec4(c.xyz, c.x + c.w), P = vec4(p.xyz, p.x + p.w); return lim(C - M, P - C); }
vec4 halfStep(vec4 c, vec4 sx, vec4 sy, int i){        // evolution of the cell values over half a step
  if (c.x < .003) return vec4(0);
  float ix = 1. / (dx * (i < iC ? J0 : 1.)), iy = 1. / dx, vg = .5 * (faceV(i) + faceV(i + 1)), ur = c.y - vg;
  float a = (ur * sx.x + c.x * sx.y) * ix + (c.z * sy.x + c.x * sy.z) * iy;
  return -.5 * dt * vec4(a, (ur * sx.y + g * sx.w) * ix + c.z * sy.y * iy, ur * sx.z * ix + (c.z * sy.z + g * sy.w) * iy, a); }
`;
const SOLVER_FS = {
pre: `layout(location=0) out vec4 H; layout(location=1) out vec4 GX; layout(location=2) out vec4 GY;
void main(){                                            // limited slopes and half-step values (h, u, v, surface level) of every cell
  ivec2 p = ivec2(gl_FragCoord.xy); int i = p.x, j = p.y; vec4 C = st(i,j); GX = GY = vec4(0); H = vec4(C.xyz, C.x + C.w);
  if (C.x >= HD) { GX = slope(st(i-1,j),C,st(i+1,j)); GY = slope(st(i,j-1),C,st(i,j+1)); H += halfStep(C,GX,GY,i); } }`,
flux: `uniform sampler2D Ht, GXt, GYt; layout(location=0) out vec4 FX; layout(location=1) out vec4 FY;
// a, b: h, normal velocity, tangential velocity, level on both sides of a face that moves with speed v
vec4 riemann(vec4 a, vec4 b, float v){
  float bf = max(a.w - a.x, b.w - b.x), hl = max(0., a.w - bf), hr = max(0., b.w - bf); a.x = max(a.x, 0.); b.x = max(b.x, 0.);
  vec4 F = vec4(0);
  if (hl > 1e-6 || hr > 1e-6) {
    float ul = a.y - v, ur = b.y - v, cl = sqrt(g * hl), cr = sqrt(g * hr);
    float cs = max(0., .5 * (cl + cr) + .25 * (ul - ur)), us = .5 * (ul + ur) + cl - cr;
    float sl = hl > 1e-6 ? min(ul - cl, us - cs) : ur - 2. * cr, sr = hr > 1e-6 ? max(ur + cr, us + cs) : ul + 2. * cl;
    vec2 fl = vec2(hl * ul, hl * ul * ul + .5 * g * hl * hl), fr = vec2(hr * ur, hr * ur * ur + .5 * g * hr * hr), f;
    if (sl >= 0.) f = fl; else if (sr <= 0.) f = fr;
    else f = (sr * fl - sl * fr + sl * sr * (vec2(hr, hr * ur) - vec2(hl, hl * ul))) / (sr - sl);
    float dn = hr * (ur - sr) - hl * (ul - sl), sm = abs(dn) > 1e-12 ? (sl * hr * (ur - sr) - sr * hl * (ul - sl)) / dn : 0.;
    F = vec4(f.x, f.y + v * f.x, f.x * (sm >= 0. ? a.z : b.z), 0.); }
  F.w = F.y + .5 * g * (b.x * b.x - hr * hr); F.y += .5 * g * (a.x * a.x - hl * hl); return F; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), q = min(p, N-1), pw = ivec2(max(p.x-1,0), q.y), ps = ivec2(q.x, max(p.y-1,0)); int i = p.x, j = p.y; FX = FY = vec4(0);
  vec4 C = texelFetch(Ht,q,0);
  if (j < N.y) {
    vec4 l = texelFetch(Ht,pw,0), gl = texelFetch(GXt,pw,0), gr = texelFetch(GXt,q,0), a = l + .5 * gl, b = C - .5 * gr; float v = faceV(i);
    if (i == 0) { a = b; a.y = 2. * v - b.y; } if (i == N.x) { b = a; b.y = -a.y; }
    FX = riemann(a, b, v); FX.y += .5 * g * l.x * (gl.w - gl.x); FX.w -= .5 * g * C.x * (gr.w - gr.x);         // bed slope inside the cells
    if (i == 0 || i == N.x) { FX.x = 0.; FX.z = 0.; } }
  if (i < N.x) {
    vec4 l = texelFetch(Ht,ps,0), gl = texelFetch(GYt,ps,0), gr = texelFetch(GYt,q,0), a = (l + .5 * gl).xzyw, b = (C - .5 * gr).xzyw;
    if (j == 0) { a = b; a.y = -b.y; } if (j == N.y) { b = a; b.y = -a.y; }
    FY = riemann(a, b, 0.); FY.y += .5 * g * l.x * (gl.w - gl.x); FY.w -= .5 * g * C.x * (gr.w - gr.x);
    if (j == 0 || j == N.y) { FY.x = 0.; FY.z = 0.; } } }`,
donor: `uniform sampler2D FXt, FYt; out vec4 o;              // share of the wanted outflow that the cell can really deliver
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), e = ivec2(1,0), n = ivec2(0,1); float J = p.x < iC ? J0 : 1.;
  float w = max(0., texelFetch(FXt,p+e,0).x) + max(0., -texelFetch(FXt,p,0).x) + J * (max(0., texelFetch(FYt,p+n,0).x) + max(0., -texelFetch(FYt,p,0).x));
  float have = texelFetch(S,p,0).x * J, want = w * dt / dx; o = vec4(want > have ? have / want * .999999 : 1.); }`,
update: `uniform sampler2D FXt, FYt, R, Q, Drag; uniform vec3 rough; layout(location=0) out vec4 oS; layout(location=1) out vec4 oQ;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), e = ivec2(1,0), n = ivec2(0,1); int i = p.x, j = p.y; bool sq = i < iC; float A = sq ? J0 : 1., B = sq ? J1 : 1., M = .5 * (A + B), k = dt / dx;
  vec4 C = texelFetch(S,p,0);
  vec4 w = texelFetch(FXt,p,0), t = texelFetch(FXt,p+e,0), s = texelFetch(FYt,p,0), u = texelFetch(FYt,p+n,0);
  float rc = texelFetch(R,p,0).x; ivec2 pw = max(p-e,ivec2(0)), pe = min(p+e,N-1), ps = max(p-n,ivec2(0)), pn = min(p+n,N-1);
  w.xz *= w.x > 0. ? texelFetch(R,pw,0).x : rc; t.xz *= t.x > 0. ? rc : texelFetch(R,pe,0).x; s.xz *= s.x > 0. ? texelFetch(R,ps,0).x : rc; u.xz *= u.x > 0. ? rc : texelFetch(R,pn,0).x;
  float m = C.x * A - k * (t.x - w.x) - k * M * (u.x - s.x), h = max(m, 0.) / B;
  vec2 q = C.x > HD ? C.yz * A : vec2(0);
  q.x -= k * (t.y - w.w) + k * M * (u.z - s.z);
  q.y -= k * (t.z - w.z) + k * M * (u.y - s.w);
  vec4 D = texelFetch(Drag,p,0); float nm = C.w > rough.z ? rough.y : rough.x; vec2 v = vec2(0); float wz = 0.;
  if (h > HD) {
    v = q / (B * h); float sp = length(v); if (sp > 7.) v *= 7. / sp, sp = 7.;
    float fr = g * nm * nm * sp / pow(h, 1.3333);                    // Manning friction, implicit
    v = (v + dt * D.yz) / (1. + dt * (fr + D.x));                        // plus the reaction of vehicles, trees and debris, implicit
    float wc = texelFetch(Q,p,0).x, zw = w.x > 0. ? texelFetch(Q,pw,0).x : wc, ze = t.x > 0. ? wc : texelFetch(Q,pe,0).x, zs = s.x > 0. ? texelFetch(Q,ps,0).x : wc, zn = u.x > 0. ? wc : texelFetch(Q,pn,0).x;
    wz = clamp((C.x * wc * A - k * (t.x * ze - w.x * zw) - k * M * (u.x * zn - s.x * zs)) / (B * h), -4., 4.); }
  oS = vec4(h, h * v, C.w); oQ = vec4(wz, 0., 0., 0.); }`,
restrict: `uniform sampler2D Q; layout(location=0) out vec4 C0; layout(location=1) out vec4 C1;    // CF x CF cells to one
void main(){ ivec2 p = CF * ivec2(gl_FragCoord.xy); vec4 a = vec4(0); float w = 0., mn = 9.;
  for (int k = 0; k < CF*CF; k++) { ivec2 q = p + ivec2(k % CF, k / CF); vec4 s = texelFetch(S,q,0); a += s; w += s.x * texelFetch(Q,q,0).x; mn = min(mn, s.x); }
  float ih = a.x > HD ? 1. / a.x : 0., n = 1. / float(CF*CF); C0 = vec4(a.x * n, a.yz * ih, a.w * n); C1 = vec4(w * ih, mn, 0., 0.); }`,
coef: `uniform sampler2D C0t, C1t, Old; uniform float hmin; layout(location=0) out vec4 A; layout(location=1) out vec4 Bq;
vec4 c(ivec2 p){ return texelFetch(C0t, clamp(p, ivec2(0), N/CF-1), 0); }
void main(){                                            // five-point system for the pressure impulse P = dt q
  ivec2 p = ivec2(gl_FragCoord.xy), e = ivec2(1,0), n = ivec2(0,1), M = N/CF; float J = CF*p.x < iC ? J1 : 1., X = float(CF) * dx * J, Y = float(CF) * dx;
  vec4 C = c(p), E = c(p+e), Wc = c(p-e), No = c(p+n), So = c(p-n); float w = texelFetch(C1t,p,0).x;
  float mn = texelFetch(C1t,p,0).y; mn = min(mn, texelFetch(C1t,min(p+e,M-1),0).y); mn = min(mn, texelFetch(C1t,max(p-e,ivec2(0)),0).y); mn = min(mn, texelFetch(C1t,min(p+n,M-1),0).y); mn = min(mn, texelFetch(C1t,max(p-n,ivec2(0)),0).y);
  bool xl = p.x == 0, xr = p.x == M.x-1, yl = p.y == 0, yr = p.y == M.y-1;
  float ue = xr ? 0. : .5*(C.y+E.y), uw = xl ? vp : .5*(C.y+Wc.y), vn = yr ? 0. : .5*(C.z+No.z), vs = yl ? 0. : .5*(C.z+So.z);
  float he = .5*(C.x+E.x), hw = .5*(C.x+Wc.x), hn = .5*(C.x+No.x), hs = .5*(C.x+So.x), div = (ue-uw)/X + (vn-vs)/Y;
  float et = -((ue*he - uw*hw)/X + (vn*hn - vs*hs)/Y), c0 = sqrt(g * max(C.x, 1e-4));     // rate at which the surface rises
  float old = texelFetch(Old,p,0).z; for (int k = 0; k < 4; k++) old = max(old, texelFetch(Old, clamp(p + ivec2(k==0?1:k==1?-1:0, k==2?1:k==3?-1:0), ivec2(0), M-1), 0).z);
  float brk = et > .6 * c0 || (old > .5 && et > .25 * c0) ? 1. : 0.;                         // hydrostatic front approximation for breakers
  float act = mn > hmin && brk < .5 ? 1. : 0.;
  float bx = (E.w-Wc.w)/(2.*X), by = (No.w-So.w)/(2.*Y); vec2 gb = vec2(bx, by);
  A = vec4(0); Bq = vec4(0, 0, brk, w);
  if (act > .5) {
    float zc = C.x + 2.*C.w, se = (E.x+2.*E.w-zc)/(X*he), sw = (zc-Wc.x-2.*Wc.w)/(X*hw), sn = (No.x+2.*No.w-zc)/(Y*hn), ss = (zc-So.x-2.*So.w)/(Y*hs), h = C.x;
    float D = 2./h + dot(gb, vec2(E.x+2.*E.w-Wc.x-2.*Wc.w, No.x+2.*No.w-So.x-2.*So.w) / vec2(2.*X, 2.*Y)) / h;
    if (!xr) { A.x = -h*(.5/X + .25*se)/X + .5*bx/X; D += h*(.5/X - .25*se)/X; } if (!xl) { A.y = -h*(.5/X - .25*sw)/X - .5*bx/X; D += h*(.5/X + .25*sw)/X; }
    if (!yr) { A.z = -h*(.5/Y + .25*sn)/Y + .5*by/Y; D += h*(.5/Y - .25*sn)/Y; } if (!yl) { A.w = -h*(.5/Y - .25*ss)/Y - .5*by/Y; D += h*(.5/Y + .25*ss)/Y; }
    float r = -(h*div + 2.*(w - dot(C.yz, gb))); A /= -D; Bq.xy = vec2(r / D, 1.); } 
  else Bq.w = dot(C.yz, gb) - .5 * C.x * div; }`,
jacobi: `uniform sampler2D At, Bt, Pt; uniform float om; out vec4 o;      // Chebyshev-accelerated Jacobi iteration
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), e = ivec2(1,0), n = ivec2(0,1), M = N/CF-1; vec4 A = texelFetch(At,p,0); vec2 b = texelFetch(Bt,p,0).xy, c = texelFetch(Pt,p,0).xy;
  if (b.y < .5) { o = vec4(0); return; }
  float x = b.x + dot(A, vec4(texelFetch(Pt,min(p+e,M),0).x, texelFetch(Pt,max(p-e,ivec2(0)),0).x, texelFetch(Pt,min(p+n,M),0).x, texelFetch(Pt,max(p-n,ivec2(0)),0).x));
  o = vec4(c.y + om * (x - c.y), c.x, 0., 0.); }`,
apply: `uniform sampler2D Q, C0t, Bt, Pt; layout(location=0) out vec4 oS; layout(location=1) out vec4 oQ;
float P(ivec2 p){ return texelFetch(Pt, clamp(p, ivec2(0), N/CF-1), 0).x; } float Z(ivec2 p){ vec4 c = texelFetch(C0t, clamp(p, ivec2(0), N/CF-1), 0); return c.x + 2. * c.w; }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), q = p / CF, a = q + ivec2(p.x % CF < CF/2 ? -1 : 1, 0), b = q + ivec2(0, p.y % CF < CF/2 ? -1 : 1), e = ivec2(1,0), n = ivec2(0,1);
  vec4 s = texelFetch(S,p,0), Bq = texelFetch(Bt,q,0), o = texelFetch(Q,p,0); float X = float(CF) * dx * (p.x < iC ? J1 : 1.), Y = float(CF) * dx;
  if (s.x > HD) {
    if (Bq.y > .5) { float Pc = P(q), lm = dt * .5 * g * s.x; Pc = clamp(Pc, -lm, lm); float hc = texelFetch(C0t,q,0).x; vec2 sg = vec2(a.x > q.x ? 1. : -1., b.y > q.y ? 1. : -1.);
      vec2 gp = sg * (vec2(P(a), P(b)) - P(q)) / vec2(X, Y), gz = vec2(Z(q+e) - Z(q-e), Z(q+n) - Z(q-n)) / vec2(2.*X, 2.*Y);
      s.yz -= s.x * (.5 * gp + .5 * Pc * gz / hc); o.x += Pc / hc; }
    else o.x = Bq.w; }
  oS = s; oQ = vec4(o.x, Bq.z, 0., 0.); }`
};

const CFAC = 4;
class GLKit {                                              // the few raw WebGL helpers the solver needs
  constructor(gl) {
    this.gl = gl; if (!gl.getExtension('EXT_color_buffer_float')) throw Error('This graphics chip cannot render to floating-point textures, which the solver needs.');
    gl.getExtension('EXT_float_blend'); this.vao = gl.createVertexArray(); this.fbo = new Map();
    this.vs = `#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`; }
  prog(fs, vs) {
    const gl = this.gl, p = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }, a = sh(gl.VERTEX_SHADER, vs || this.vs), b = sh(gl.FRAGMENT_SHADER, fs);
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error((gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p) + '\n' + fs.split('\n').map((l, i) => (i + 1) + ' ' + l).slice(0, 14).join('\n'));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
    for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i), name = q.name.replace('[0]', ''); u[name] = { loc: gl.getUniformLocation(p, q.name), type: q.type }; if (q.type === gl.SAMPLER_2D) { u[name].unit = unit; gl.uniform1i(u[name].loc, unit++); } }
    return { p, u }; }
  tex(w, h, fmt = 'RGBA32F', data = null, linear = false) {
    const gl = this.gl, t = gl.createTexture(), [f, ty] = { RGBA32F: [gl.RGBA, gl.FLOAT], RGBA16F: [gl.RGBA, gl.HALF_FLOAT], RG32F: [gl.RG, gl.FLOAT], R32F: [gl.RED, gl.FLOAT] }[fmt];
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl[fmt], w, h); if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f, gl.FLOAT, data);
    for (const [k, v] of [['MIN_FILTER', linear ? 'LINEAR' : 'NEAREST'], ['MAG_FILTER', linear ? 'LINEAR' : 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    t.w = w; t.h = h; t.fmt = f; t.id = GLKit.n = (GLKit.n || 0) + 1; return t; }
  target(...ts) {
    const gl = this.gl, k = ts.map(t => t.id).join(); let f = this.fbo.get(k);
    if (!f) { f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('framebuffer incomplete'); this.fbo.set(k, f); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, ts[0].w, ts[0].h); }
  use(P, set) {
    const gl = this.gl; gl.useProgram(P.p);
    for (const k in set) { const q = P.u[k], v = set[k]; if (!q) continue; switch (q.type) {
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + q.unit); gl.bindTexture(gl.TEXTURE_2D, v); break; case gl.INT: gl.uniform1i(q.loc, v); break; case gl.INT_VEC2: gl.uniform2i(q.loc, v[0], v[1]); break;
      case gl.FLOAT_VEC2: gl.uniform2f(q.loc, v[0], v[1]); break; case gl.FLOAT_VEC3: gl.uniform3f(q.loc, v[0], v[1], v[2]); break; case gl.FLOAT_VEC4: gl.uniform4f(q.loc, v[0], v[1], v[2], v[3]); break; default: gl.uniform1f(q.loc, v); } } }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  begin() { const gl = this.gl; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindVertexArray(this.vao); for (const c of ['BLEND', 'DEPTH_TEST', 'CULL_FACE', 'SCISSOR_TEST', 'STENCIL_TEST']) gl.disable(gl[c]); gl.colorMask(true, true, true, true); gl.depthMask(false); for (let i = 0; i < 12; i++) gl.bindSampler(i, null); }
  free(...ts) { for (const t of ts) this.gl.deleteTexture(t); for (const [k, f] of this.fbo) if (k.split(',').some(i => ts.some(t => t.id == i))) { this.gl.deleteFramebuffer(f); this.fbo.delete(k); } }
}

class Solver {
  constructor(kit, o) {                                    // o: nx ny dx dt bed[cell] h[cell] u[cell]? hu optional, hmax, iC, nh, iters, rough [n below, n above, level that separates them]
    this.kit = kit; Object.assign(this, { nh: true, iters: 0, iC: 0, hmin: .035, g: GRAV }, o); const { nx, ny } = this, gl = kit.gl;
    Solver.P = Solver.P || new Map(); if (!Solver.P.has(kit)) { const P = {}; for (const k in SOLVER_FS) P[k] = kit.prog(SOLVER_GLSL + SOLVER_FS[k]); Solver.P.set(kit, P); } this.P = Solver.P.get(kit);
    this.rough = o.rough || [0, 0, 1e9]; const init = new Float32Array(nx * ny * 4); for (let k = 0; k < nx * ny; k++) {  init[4 * k] = o.h[k]; init[4 * k + 1] = o.u ? o.h[k] * o.u[k] : 0; init[4 * k + 3] = o.bed[k]; }
    const T = (w, h, f, d) => kit.tex(w, h, f, d), q0 = new Float32Array(nx * ny * 2), mx = nx / CFAC, my = ny / CFAC, z = new Float32Array(mx * my * 4);
    if (o.w) for (let k = 0; k < nx * ny; k++) q0[2 * k] = o.w[k];
    this.S = [T(nx, ny, 'RGBA32F', init), T(nx, ny, 'RGBA32F')]; this.Q = [T(nx, ny, 'RG32F', q0), T(nx, ny, 'RG32F')];
    this.H = T(nx, ny); this.GX = T(nx, ny); this.GY = T(nx, ny); this.FX = T(nx + 1, ny + 1); this.FY = T(nx + 1, ny + 1); this.R = T(nx, ny, 'R32F'); this.C0 = T(mx, my); this.C1 = T(mx, my); this.A = T(mx, my);
    this.B = [T(mx, my, 'RGBA32F', z), T(mx, my, 'RGBA32F', z)]; this.Pr = [T(mx, my, 'RG32F', new Float32Array(mx * my * 2)), T(mx, my, 'RG32F', new Float32Array(mx * my * 2))]; this.Drag = T(nx, ny, 'RGBA16F', new Float32Array(nx * ny * 4));
    this.s = 0; this.steps = 0; const X = CFAC * this.dx, r = 1 / (1 + X * X / (this.hmax * this.hmax));
    // The solve is warm-started and stopped early; from step to step that is stable only while the leftover error stays above -1/3, so the count follows from T_n(1/r) > 4
    if (!this.iters) this.iters = Math.ceil(Math.acosh(4) / Math.acosh(1 / r)); this.omega = [1]; let w = 1 / (1 - r * r / 2); for (let i = 1; i < 40; i++) { this.omega.push(w); w = 1 / (1 - r * r * w / 4); } }
  get state() { return this.S[0]; } get aux() { return this.Q[0]; }
  jac(s) { return this.iC ? 1 - s / (this.iC * this.dx) : 1; }
  step(s1 = this.s) {                                      // one time step; s1 is the paddle position at its end
    const { kit, P, nx, ny, S, Q } = this, gl = kit.gl, c = { N: [nx, ny], dt: this.dt, dx: this.dx, g: this.g, J0: this.jac(this.s), J1: this.jac(s1), vp: (s1 - this.s) / this.dt, iC: this.iC };
    kit.target(this.H, this.GX, this.GY); kit.use(P.pre, { ...c, S: S[0] }); kit.draw();
    kit.target(this.FX, this.FY); kit.use(P.flux, { ...c, Ht: this.H, GXt: this.GX, GYt: this.GY }); kit.draw();
    kit.target(this.R); kit.use(P.donor, { ...c, S: S[0], FXt: this.FX, FYt: this.FY }); kit.draw();
    kit.target(S[1], Q[1]); kit.use(P.update, { ...c, S: S[0], Q: Q[0], FXt: this.FX, FYt: this.FY, R: this.R, Drag: this.Drag, rough: this.rough }); kit.draw(); S.reverse(); Q.reverse();
    if (this.nh) {
      const B = this.B, p = this.Pr;
      kit.target(this.C0, this.C1); kit.use(P.restrict, { ...c, S: S[0], Q: Q[0] }); kit.draw();
      kit.target(this.A, B[1]); kit.use(P.coef, { ...c, S: S[0], C0t: this.C0, C1t: this.C1, Old: B[0], hmin: this.hmin }); kit.draw(); B.reverse();
      for (let k = 0; k < this.iters; k++) { kit.target(p[1]); kit.use(P.jacobi, { ...c, S: S[0], At: this.A, Bt: B[0], Pt: p[0], om: this.omega[k] }); kit.draw(); p.reverse(); }
      kit.target(S[1], Q[1]); kit.use(P.apply, { ...c, S: S[0], Q: Q[0], C0t: this.C0, Bt: B[0], Pt: p[0] }); kit.draw(); S.reverse(); Q.reverse(); }
    this.s = s1; this.steps++; }
  setBed(i0, j0, w, h, data) {                              // change the bed in a rectangle (a building has fallen); depths and momenta stay as they are
    const { kit } = this, gl = kit.gl, t = kit.tex(w, h, 'R32F', data); this.PB = this.PB || kit.prog(`#version 300 es\nprecision highp float; precision highp sampler2D; uniform sampler2D T; uniform ivec2 o; out vec4 c; void main(){ c = vec4(texelFetch(T, ivec2(gl_FragCoord.xy) - o, 0).x); }`);
    kit.target(this.S[0]); gl.enable(gl.SCISSOR_TEST); gl.scissor(i0, j0, w, h); gl.colorMask(false, false, false, true); kit.use(this.PB, { T: t, o: [i0, j0] }); kit.draw(); gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST); gl.deleteTexture(t); }
  read(t = this.S[0]) { const gl = this.kit.gl, a = new Float32Array(t.w * t.h * 4); this.kit.target(t); gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, a); return a; }
  dispose() { this.kit.free(...this.S, ...this.Q, this.H, this.GX, this.GY, this.FX, this.FY, this.R, this.C0, this.C1, this.A, ...this.B, ...this.Pr, this.Drag); }
}

// Paddle programme: Goring's (1978) motion for a solitary wave of height H in depth h, lengthened by the factor `stretch`,
// integrated once in double precision; then a slow return to the rest position. Returns the position at every solver step.
function paddleProgramme(H, h, dt, stretch, tReturn, returnTime, tEnd) {
  const c = Math.sqrt(GRAV * (h + H)), k = Math.sqrt(.75 * H / (h * h * h)) / stretch, th = 3.6 / k, n = Math.ceil(tEnd / dt) + 2, out = new Float64Array(n), sub = 8; let s = 0;
  const f = (t, s) => { const q = Math.cosh(k * (c * t - s) - 3.6), e = H / (q * q); return c * e / (h + e); };
  for (let i = 1; i < n; i++) { for (let m = 0; m < sub; m++) { const t = (i - 1 + m / sub) * dt, d = dt / sub, a = f(t, s), b = f(t + d / 2, s + a * d / 2), e = f(t + d / 2, s + b * d / 2), g = f(t + d, s + e * d); if (k * (c * t - s) < 9) s += d * (a + 2 * b + 2 * e + g) / 6; } out[i] = s; }
  const S = s; for (let i = 0; i < n; i++) { const r = sstep(tReturn, tReturn + returnTime, i * dt); if (r > 0) out[i] = S * (1 - r); }
  return { pos: out, stroke: S, c }; }
