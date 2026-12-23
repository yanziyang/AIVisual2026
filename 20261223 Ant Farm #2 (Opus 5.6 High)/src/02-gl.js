// Thin WebGL2 layer: programs, textures, render targets, meshes and instance buffers.
const W = 1920, H = 1080;
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;\n';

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
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
    default: gl.uniform1i(l, v);
  }
}
const use = (P, ...sets) => { gl.useProgram(P.p); for (const us of sets) for (const k in us) if (P.u[k]) setU(P, k, us[k]); return P; };
const bindTex = (unit, target, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, tex); };

function tex2(w, h, fmt, filter = gl.LINEAR, levels = 1) {
  const t = gl.createTexture(); bindTex(15, gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function tex3(w, h, d, fmt, wrap = gl.CLAMP_TO_EDGE, levels = 1) {
  const t = gl.createTexture(); bindTex(15, gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, levels, fmt, w, h, d);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_WRAP_R, wrap]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  return t;
}
function target(w, h, fmt, depth) {
  const t = { w, h, tex: tex2(w, h, fmt), fb: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
  return t;
}
function shadowMap(size) {
  const t = tex2(size, size, gl.DEPTH_COMPONENT24), fb = gl.createFramebuffer();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { tex: t, size, fb };
}
const FSQ = 'out vec2 vUv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;vUv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray();
const fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// Mesh vertex, 20 bytes: position f32x3, normal i8x4, material u8x4.
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.idx = []; this.col = [1, 1, 1, 1]; }
  v(p, n, c = this.col) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], c[3]); return this.p.length / 3 - 1; }
  get count() { return this.p.length / 3; }
  // parametric sheet P(u,v) -> [point, material?]; normals by differences
  sheet(nu, nv, fn, flip = false) {
    const b = this.count, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, P = fn(u, v), a = sub(fn(min(1, u + e), v), fn(max(0, u - e), v)), c = sub(fn(u, min(1, v + e)), fn(u, max(0, v - e)));
      let n = nrm(cross(a, c)); if (flip) n = mul(n, -1); this.v(P, n, P[3] || this.col);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i, q = k + nu + 1; flip ? this.idx.push(k, q, k + 1, k + 1, q, q + 1) : this.idx.push(k, k + 1, q, k + 1, q + 1, q); }
    return this;
  }
  // body of revolution along +x; R(f) -> radius or [ry, rz, offsetY], mat(f, angle) -> material
  spin(x0, x1, nx, sides, R, mat, warp) {
    const sec = f => { const r = R(f); return Array.isArray(r) ? r : [r, r, 0]; };
    return this.sheet(nx, sides, (u, v) => { const a = v * 2 * PI, r = sec(u), o = [lerp(x0, x1, u), r[2] + r[0] * cos(a), r[1] * sin(a)], q = warp ? warp(o) : o; q[3] = mat ? mat(u, a) : null; return q; }, x1 > x0);
  }
  append(m, M, c) { const b = this.count; for (let i = 0; i < m.count; i++) this.v(M4.pt(M, m.p.slice(i * 3, i * 3 + 3)), nrm(M4.dir(M, m.n.slice(i * 3, i * 3 + 3))), c || m.c.slice(i * 4, i * 4 + 4)); for (const k of m.idx) this.idx.push(k + b); return this; }
  upload() {
    const n = this.count, b = new ArrayBuffer(n * 20), f = new Float32Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { f[i * 5 + k] = this.p[i * 3 + k]; i8[i * 20 + 12 + k] = clamp(this.n[i * 3 + k], -1, 1) * 127; } for (let k = 0; k < 4; k++) u8[i * 20 + 16 + k] = clamp(this.c[i * 4 + k]) * 255; }
    this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    this.ni = this.idx.length; this.tris = this.ni / 3; this.p = this.n = this.c = this.idx = null; this.vaos = new Map(); return this;
  }
  free() { gl.deleteBuffer(this.vb); gl.deleteBuffer(this.ib); for (const v of this.vaos.values()) gl.deleteVertexArray(v); }
  // one vertex array per instance buffer the mesh is drawn with
  vao(inst) {
    let v = this.vaos.get(inst); if (v) return v; v = gl.createVertexArray(); this.vaos.set(inst, v); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    const A = (l, n, t, nm, o, s) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, s, o); };
    A(0, 3, gl.FLOAT, false, 0, 20); A(1, 4, gl.BYTE, true, 12, 20); A(2, 4, gl.UNSIGNED_BYTE, true, 16, 20);
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); for (const l of [4, 5, 6, 7]) gl.vertexAttribDivisor(l, 1); inst.vao = inst.vao || []; }
    return v;
  }
  draw(inst, first = 0, n = 1) {
    if (n <= 0) return; gl.bindVertexArray(this.vao(inst));
    if (inst) {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); const s = inst.stride, o = first * s, A = (l, k, t, nm, q) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, t, nm, s, o + q); };
      if (inst.grain) { A(4, 4, gl.FLOAT, false, 0); A(5, 4, gl.SHORT, true, 16); A(6, 4, gl.UNSIGNED_BYTE, true, 24); A(7, 4, gl.UNSIGNED_BYTE, true, 28); }
      else { A(4, 4, gl.FLOAT, false, 0); A(5, 4, gl.FLOAT, false, 16); A(6, 4, gl.FLOAT, false, 32); A(7, 4, gl.FLOAT, false, 48); }
    }
    gl.drawElementsInstanced(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0, n); stat.tris += this.tris * n; stat.calls++;
  }
}
const stat = { tris: 0, calls: 0 };
// instance buffer: grain = 32 bytes, matrix = 64 bytes
class Inst {
  constructor(grain) { this.grain = grain; this.stride = grain ? 32 : 64; this.b = gl.createBuffer(); this.size = 0; }
  set(data, bytes) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); if (bytes > this.size) { this.size = ceilTo(bytes * 1.25, 4096); gl.bufferData(gl.ARRAY_BUFFER, this.size, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, bytes / data.BYTES_PER_ELEMENT); return this; }
}
const ceilTo = (x, k) => Math.ceil(x / k) * k;

// Surface nets over a sampled field (negative = solid). f(i,j,k) reads the grid; returns points, cells to quads.
function surfaceNets(nx, ny, nz, F, org, h, out, normalAt, matAt) {
  const vid = new Int32Array(nx * ny * nz).fill(-1), I = (i, j, k) => i + nx * (j + ny * k), h3 = Array.isArray(h) ? h : [h, h, h];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, c = 0, x = 0, y = 0, z = 0; const g = [];
    for (let q = 0; q < 8; q++) { const v = F[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; g.push(v); if (v < 0) m++; }
    if (m === 0 || m === 8) continue;
    for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) if (!(q & b)) { const a = g[q], d = g[q | b]; if ((a < 0) !== (d < 0)) { const t = a / (a - d); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; } }
    const p = [org[0] + (i + x / c) * h3[0], org[1] + (j + y / c) * h3[1], org[2] + (k + z / c) * h3[2]];
    vid[I(i, j, k)] = out.v(p, normalAt ? normalAt(p) : nrm([g[1] + g[3] + g[5] + g[7] - g[0] - g[2] - g[4] - g[6], g[2] + g[3] + g[6] + g[7] - g[0] - g[1] - g[4] - g[5], g[4] + g[5] + g[6] + g[7] - g[0] - g[1] - g[2] - g[3]]), matAt ? matAt(p) : out.col);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? out.idx.push(a, b, c, a, c, d) : out.idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[I(i, j, k)] < 0;
    if (a !== (F[I(i + 1, j, k)] < 0)) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)], a);
    if (a !== (F[I(i, j + 1, k)] < 0)) quad(vid[I(i - 1, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k)], vid[I(i, j, k - 1)], a);
    if (a !== (F[I(i, j, k + 1)] < 0)) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)], a);
  }
  return out;
}
// mesh a signed distance function inside a box
function meshField(fn, lo, hi, h, mat, out = new Mesh()) {
  const n = [0, 1, 2].map(q => Math.ceil((hi[q] - lo[q]) / h) + 1), F = new Float32Array(n[0] * n[1] * n[2]); let w = 0;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[w++] = fn([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  const e = h * .35, N = p => nrm([fn([p[0] + e, p[1], p[2]]) - fn([p[0] - e, p[1], p[2]]), fn([p[0], p[1] + e, p[2]]) - fn([p[0], p[1] - e, p[2]]), fn([p[0], p[1], p[2] + e]) - fn([p[0], p[1], p[2] - e])]);
  return surfaceNets(n[0], n[1], n[2], F, lo, h, out, N, mat);
}
