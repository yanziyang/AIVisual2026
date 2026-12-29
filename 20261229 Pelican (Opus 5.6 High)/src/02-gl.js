// Thin WebGL2 layer: programs, textures, targets, meshes.
const W = 1920, H1 = 1080;
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); }
    throw Error('shader ' + defs + ' ' + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_2D_SHADOW; if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u;
  switch (t) {
    case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
    case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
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
const edit = t => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); };
function tex2(w, h, fmt, o = {}) {
  const t = gl.createTexture(); edit(t); gl.texStorage2D(gl.TEXTURE_2D, o.levels || 1, fmt, w, h); const f = o.filter || gl.LINEAR, wr = o.wrap || gl.CLAMP_TO_EDGE;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, o.levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, o.wrapS || wr], [gl.TEXTURE_WRAP_T, wr]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (o.aniso && an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso);
  return t;
}
function target(w, h, fmt, depth, o) {
  const t = { w, h, tex: tex2(w, h, fmt, o), fb: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
  return t;
}
function shadowMap(size) {
  const t = tex2(size, size, gl.DEPTH_COMPONENT32F, { filter: gl.NEAREST }), fb = gl.createFramebuffer(); edit(t);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { tex: t, size, fb };
}
// a target made of existing textures: colours, and optionally a depth texture
function attach(w, h, cols, depth) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw Error('framebuffer ' + st); return { fb, w, h, tex: cols[0] }; }
const FSQ = 'out vec2 uv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;uv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
// fills a texture with a fragment program, in strips so that a slow program cannot trip the driver's time limit
function bake(T, fs, sets, o = {}) { const P = program(FSQ, fs, o.defs || ''); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(P, sets); gl.enable(gl.SCISSOR_TEST); const n = o.strips || 1, s = Math.ceil(T.h / n); for (let y = 0; y < T.h; y += s) { gl.scissor(0, y, T.w, s); fsq(); if (n > 1) gl.finish(); } gl.disable(gl.SCISSOR_TEST); if (o.mips) { edit(T.tex); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteProgram(P.p); return T; }
const stat = { tris: 0, calls: 0 };
// Mesh vertex, 28 bytes: position f32x3, normal i16x4 (4th free), colour u8x4, extra u8x4 (material, then what that material needs)
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.idx = []; }
  v(p, n, c = [1, 1, 1, 1], e = [0, 0, 0, 0]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], n[3] || 0); this.c.push(c[0], c[1], c[2], c[3] ?? 1); this.e.push(e[0] || 0, e[1] || 0, e[2] || 0, e[3] || 0); return this.p.length / 3 - 1; }
  get count() { return this.p.length / 3; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  upload() {
    let R = 0; for (let i = 0; i < this.p.length; i += 3) R = max(R, hypot(this.p[i], this.p[i + 1], this.p[i + 2])); this.R = R;
    const n = this.count, b = new ArrayBuffer(n * 28), f = new Float32Array(b), i16 = new Int16Array(b), u8 = new Uint8Array(b);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 7 + k] = this.p[i * 3 + k]; for (let k = 0; k < 4; k++) { i16[i * 14 + 6 + k] = round(clamp(this.n[i * 4 + k], -1, 1) * 32767); u8[i * 28 + 20 + k] = round(clamp(this.c[i * 4 + k]) * 255); u8[i * 28 + 24 + k] = round(clamp(this.e[i * 4 + k]) * 255); } }
    this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    this.ni = this.idx.length; this.p = this.n = this.c = this.e = this.idx = null; this.vaos = new Map(); return this;
  }
  // inst = { b, stride, attrs: [[location, size, type, normalised, offset], ...] }
  vao(inst) {
    let v = this.vaos.get(inst); if (v) return v; v = gl.createVertexArray(); this.vaos.set(inst, v); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.SHORT, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 20], [3, 4, gl.UNSIGNED_BYTE, true, 24]].forEach(([l, n, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, q, 28, o); });
    if (inst) for (const [l] of inst.attrs) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } return v;
  }
  draw(inst, first = 0, n = 1) {
    if (n <= 0) return; gl.bindVertexArray(this.vao(inst));
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); for (const [l, c, t, q, o] of inst.attrs) gl.vertexAttribPointer(l, c, t, q, inst.stride, first * inst.stride + o); gl.drawElementsInstanced(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0, n); }
    else gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0);
    stat.tris += this.ni / 3 * n; stat.calls++;
  }
}
const instBuf = (data, stride, attrs, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return { b, stride, attrs, n: data.byteLength / stride }; };
