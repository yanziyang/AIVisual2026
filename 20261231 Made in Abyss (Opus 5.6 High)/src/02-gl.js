// Thin WebGL2 layer: programs, textures, targets, meshes.
const RS = +(new URLSearchParams(location.search).get("s") || 1), W = round(1920 * RS), H = round(1080 * RS);
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;precision highp samplerCubeShadow;\n';
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); }
    throw Error('shader ' + defs + ' ' + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_2D_SHADOW || a.type === gl.SAMPLER_CUBE_SHADOW; if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u;
  switch (t) {
    case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
    case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
    case gl.SAMPLER_CUBE_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, v); break;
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
  if (o && o.second) { t.tex2 = tex2(w, h, o.second, { filter: gl.NEAREST }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t.tex2, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
  if (depth && depth !== true) { gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); t.rb = depth; }
  else if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); t.rb = r; }
  return t;
}
function shadowMap(size) {
  const t = tex2(size, size, gl.DEPTH_COMPONENT24), fb = gl.createFramebuffer(); edit(t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { tex: t, size, fb };
}
const FSQ = 'out vec2 uv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;uv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
// fills a texture with a fragment program, in strips so that a slow program cannot trip the driver's time limit
function bake(T, fs, sets, o = {}) { const P = program(FSQ, fs, o.defs || ''); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(P, sets); gl.enable(gl.SCISSOR_TEST); const n = o.strips || 1, s = Math.ceil(T.h / n); for (let y = 0; y < T.h; y += s) { gl.scissor(0, y, T.w, s); fsq(); if (n > 1) gl.finish(); } gl.disable(gl.SCISSOR_TEST); if (o.mips) { edit(T.tex); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteProgram(P.p); return T; }
const stat = { tris: 0, calls: 0 };
// Mesh vertex, 24 bytes: position f32x3, normal i8x4 (4th free), colour or tag u8x4, extra u8x4
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.idx = []; }
  v(p, n, c = [1, 1, 1, 1], e = [0, 0, 0, 0]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], n[3] || 0); this.c.push(c[0], c[1], c[2], c[3] ?? 1); this.e.push(e[0] || 0, e[1] || 0, e[2] || 0, e[3] || 0); return this.p.length / 3 - 1; }
  get count() { return this.p.length / 3; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  upload() {
    const n = this.count, b = new ArrayBuffer(n * 24), f = new Float32Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 6 + k] = this.p[i * 3 + k]; for (let k = 0; k < 4; k++) { i8[i * 24 + 12 + k] = round(clamp(this.n[i * 4 + k], -1, 1) * 127); u8[i * 24 + 16 + k] = round(clamp(this.c[i * 4 + k]) * 255); u8[i * 24 + 20 + k] = round(clamp(this.e[i * 4 + k]) * 255); } }
    this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    this.ni = this.idx.length; this.p = this.n = this.c = this.e = this.idx = null; this.vaos = new Map(); return this;
  }
  // inst = { b, stride, attrs: [[location, size, type, normalised, offset], ...] }
  vao(inst) {
    let v = this.vaos.get(inst); if (v) return v; v = gl.createVertexArray(); this.vaos.set(inst, v); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20]].forEach(([l, n, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, q, 24, o); });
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

// depth cube around a point light: shadows of the fallen star in every direction
function shadowCube(size) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
  const fb = []; for (let i = 0; i < 6; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); fb.push(f); }
  return { tex: t, fb, size };
}
function tex3(n, m, k, fmt, data, o = {}) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, o.levels || 1, fmt, n, m, k); if (data) gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, n, m, k, gl.RGBA, gl.FLOAT, data);
  const w = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, o.levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w], [gl.TEXTURE_WRAP_R, w]]) gl.texParameteri(gl.TEXTURE_3D, a, v); if (o.levels > 1) gl.generateMipmap(gl.TEXTURE_3D); return t;
}
// large regular grid written straight into typed arrays and cut into tiles that can be skipped when out of view. fn(i, j) fills P (position), C (colour + openness), X (extra)
class Grid {
  constructor(nu, nv, fn, o = {}) {
    const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), col = new Uint8Array(n * 4), ext = new Uint8Array(n * 4), id = (i, j) => i * (nv + 1) + j, P = [0, 0, 0], C = [1, 1, 1, 1], X = [0, 0, 0, 0];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = id(i, j); fn(i, j, P, C, X); for (let k = 0; k < 3; k++) pos[q * 3 + k] = P[k]; for (let k = 0; k < 4; k++) { col[q * 4 + k] = round(clamp(C[k]) * 255); ext[q * 4 + k] = round(clamp(X[k]) * 255); } }
    const nor = new Float32Array(n * 3), wrap = o.wrap; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = id(wrap ? (i + 1 > nu ? 1 : i + 1) : min(nu, i + 1), j) * 3, b = id(wrap ? (i - 1 < 0 ? nu - 1 : i - 1) : max(0, i - 1), j) * 3, c = id(i, min(nv, j + 1)) * 3, d = id(i, max(0, j - 1)) * 3, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[d], vy = pos[c + 1] - pos[d + 1], vz = pos[c + 2] - pos[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = (hypot(x, y, z) || 1) * (o.flip ? -1 : 1), q = id(i, j) * 3; nor[q] = x / l; nor[q + 1] = y / l; nor[q + 2] = z / l; }
    if (o.post) o.post(pos, nor, col, ext, id);
    const b = new ArrayBuffer(n * 24), f = new Float32Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b); for (let q = 0; q < n; q++) { for (let k = 0; k < 3; k++) { f[q * 6 + k] = pos[q * 3 + k]; i8[q * 24 + 12 + k] = round(nor[q * 3 + k] * 127); } for (let k = 0; k < 4; k++) { u8[q * 24 + 16 + k] = col[q * 4 + k]; u8[q * 24 + 20 + k] = ext[q * 4 + k]; } }
    const T = o.tile || 64, idx = new Uint32Array(nu * nv * 6); let m = 0; this.tiles = []; for (let a = 0; a < nu; a += T) for (let e = 0; e < nv; e += T) { const s = m, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < min(nu, a + T); i++) for (let j = e; j < min(nv, e + T); j++) { const p = id(i, j), q = id(i + 1, j); if (o.flip) { idx[m++] = p; idx[m++] = p + 1; idx[m++] = q; idx[m++] = p + 1; idx[m++] = q + 1; idx[m++] = q; } else { idx[m++] = p; idx[m++] = q; idx[m++] = p + 1; idx[m++] = p + 1; idx[m++] = q; idx[m++] = q + 1; } for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], pos[p * 3 + k], pos[(q + 1) * 3 + k]); hi[k] = max(hi[k], pos[p * 3 + k], pos[(q + 1) * 3 + k]); } } const c = mul(add(lo, hi), .5); this.tiles.push({ s, n: m - s, c, r: dist(c, hi) + 1 }); }
    this.pos = o.keep ? pos : null; this.nor = o.keep ? nor : null; this.count = n; this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); this.vaos = new Map();
  }
  draw(see) { gl.bindVertexArray(Mesh.prototype.vao.call(this, undefined)); let s = -1, n = 0; const go = () => { if (n) { gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, s * 4); stat.tris += n / 3; stat.calls++; } n = 0; }; for (const t of this.tiles) { if (see && !see(t.c, t.r)) { go(); continue; } if (!n) s = t.s; n += t.n; } go(); }
  free() { gl.deleteBuffer(this.vb); gl.deleteBuffer(this.ib); for (const v of this.vaos.values()) gl.deleteVertexArray(v); }
}
