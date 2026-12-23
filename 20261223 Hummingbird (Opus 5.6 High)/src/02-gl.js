// Thin WebGL2 layer: programs, textures, targets, mesh building, instance buffers.
const W = 1920, H = 1080;
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n';
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); }
    throw Error('shader ' + defs + ' ' + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t] = u;
  switch (t) {
    case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
    case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
    case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
    case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
    default: typeof v === 'number' || typeof v === 'boolean' ? gl.uniform1i(l, v) : gl.uniform1iv(l, v);
  }
}
const use = (P, ...sets) => { gl.useProgram(P.p); for (const us of sets) for (const k in us) if (P.u[k]) setU(P, k, us[k]); return P; };
const bindTex = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
function tex2(w, h, fmt, o = {}) {
  const t = gl.createTexture(); bindTex(15, t); gl.texStorage2D(gl.TEXTURE_2D, o.levels || 1, fmt, w, h); const f = o.filter || gl.LINEAR, wr = o.wrap || gl.CLAMP_TO_EDGE;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, o.levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, o.wrapS || wr], [gl.TEXTURE_WRAP_T, wr]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function target(w, h, fmt, depth, o) {
  const t = { w, h, tex: tex2(w, h, fmt, o), fb: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
  return t;
}
function shadowMap(size) {
  const t = tex2(size, size, gl.DEPTH_COMPONENT24), fb = gl.createFramebuffer();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { tex: t, size, fb };
}
const FSQ = 'out vec2 vUv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;vUv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const stat = { tris: 0, calls: 0 };

// Mesh vertex, 20 bytes: position f32x3; normal i8x3 + bend (how much wind moves it); u8x4 = u along, v across, material, openness to the sky.
class Mesh {
  constructor() { this.p = []; this.n = []; this.d = []; this.idx = []; }
  v(p, n, d) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], n[3] || 0); this.d.push(d[0], d[1], d[2], d[3] ?? 1); return this.p.length / 3 - 1; }
  get count() { return this.p.length / 3; }
  // parametric sheet. o: m material, ao(u,v), fx(u,v) bend, uv(u,v)
  sheet(nu, nv, fn, o = {}) {
    const b = this.count, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, P = fn(u, v), a = sub(fn(min(1, u + e), v), fn(max(0, u - e), v)), c = sub(fn(u, min(1, v + e)), fn(u, max(0, v - e)));
      let n = cross(a, c); if (len3(n) < 1e-16) n = [0, 1, 0]; n = nrm(n); if (o.flip) n = mul(n, -1);
      const q = o.uv ? o.uv(u, v) : [u, v]; n.push(o.fx ? o.fx(u, v) : 0); this.v(P, n, [q[0], q[1], o.m || 0, o.ao ? o.ao(u, v) : 1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i, q = k + nu + 1; this.idx.push(k, k + 1, q, k + 1, q + 1, q); }
    return this;
  }
  // tube along points; r(u) radius
  tube(pts, r, sides, o = {}) {
    const n = pts.length - 1; let [x, y] = basis(nrm(sub(pts[1], pts[0]))); const F = pts.map((p, i) => { const f = nrm(sub(pts[min(n, i + 1)], pts[max(0, i - 1)])); x = nrm(sub(x, mul(f, dot(x, f)))); y = cross(x, f); return [p, x, y]; });
    const b = this.count, R = typeof r === 'function' ? r : () => r;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) { const a = j / sides * 2 * PI, u = i / n, [p, X, Y] = F[i], N = add(mul(X, cos(a)), Y, sin(a)), q = o.uv ? o.uv(u, j / sides) : [u, j / sides]; N.push(o.fx ? o.fx(u) : 0); this.v(add(p, N, R(u)), N, [q[0], q[1], o.m || 0, o.ao ? o.ao(u) : 1]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const k = b + i * (sides + 1) + j, q = k + sides + 1; this.idx.push(k, k + 1, q, k + 1, q + 1, q); }
    return this;
  }
  // ribbon leaf from p0 along d; s = side direction; w(u) half width; droop bends down; fold lifts the edges
  leaf(p0, d, s, L, w, o = {}) {
    d = nrm(d); s = nrm(s); const n = nrm(cross(s, d)), dr = o.droop || 0, fold = o.fold || 0, cup = o.cup || 0, tw = o.twist || 0;
    return this.sheet(o.nu || 6, o.nv || 2, (u, v) => { const q = (v * 2 - 1) * w(u), a = tw * u, S = add(mul(s, cos(a)), n, sin(a)), N = add(mul(n, cos(a)), s, -sin(a)); let P = add(p0, d, L * u); P = add(P, S, q); P = add(P, N, fold * abs(q) + cup * L * u * u); P[1] -= dr * L * u * u; return P; }, o);
  }
  ball(c, r, nu, nv, o = {}) { const R = Array.isArray(r) ? r : [r, r, r]; return this.sheet(nu, nv, (u, v) => { const a = u * 2 * PI, b = v * PI; return [c[0] + R[0] * sin(b) * cos(a), c[1] + R[1] * cos(b), c[2] + R[2] * sin(b) * sin(a)]; }, { ...o, flip: !o.flip }); }
  append(m, M, o = {}) {
    const b = this.count, k = o.fx, s = len3([M[0], M[1], M[2]]);
    for (let i = 0; i < m.count; i++) { const N = nrm(M4.dir(M, m.n.slice(i * 4, i * 4 + 3))); N.push(k ?? m.n[i * 4 + 3]); const d = m.d.slice(i * 4, i * 4 + 4); if (o.ao) d[3] *= o.ao; if (o.m != null) d[2] = o.m; this.v(M4.pt(M, m.p.slice(i * 3, i * 3 + 3)), N, d); }
    for (const q of m.idx) this.idx.push(q + b); return this;
  }
  bounds() { let r = 0; for (let i = 0; i < this.p.length; i += 3) r = max(r, hypot(this.p[i], this.p[i + 1], this.p[i + 2])); return r; }
  upload() {
    const n = this.count, b = new ArrayBuffer(n * 20), f = new Float32Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b); this.R = this.bounds();
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 5 + k] = this.p[i * 3 + k]; for (let k = 0; k < 4; k++) { i8[i * 20 + 12 + k] = round(clamp(this.n[i * 4 + k], -1, 1) * 127); u8[i * 20 + 16 + k] = k === 2 ? this.d[i * 4 + 2] : round(clamp(this.d[i * 4 + k]) * 255); } }
    this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    this.ni = this.idx.length; this.tris = this.ni / 3; this.p = this.n = this.d = this.idx = null; this.vaos = new Map(); return this;
  }
  vao(inst) {
    let v = this.vaos.get(inst); if (v) return v; v = gl.createVertexArray(); this.vaos.set(inst, v); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    const A = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 20, o); };
    A(0, 3, gl.FLOAT, false, 0); A(1, 4, gl.BYTE, true, 12); A(2, 4, gl.UNSIGNED_BYTE, false, 16);
    if (inst) for (const l of [4, 5]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
    return v;
  }
  draw(inst, first = 0, n = 1) {
    if (n <= 0) return; gl.bindVertexArray(this.vao(inst));
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, first * 32); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, first * 32 + 16); gl.drawElementsInstanced(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0, n); }
    else gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0);
    stat.tris += this.tris * n; stat.calls++;
  }
}
// instance = 8 floats: x, y, z, scale, yaw, pitch, roll, seed (whole part random, fraction = rank inside its cell)
class Inst { constructor(data) { this.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); this.n = data.length / 8; } set(data) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); } }
