// Thin WebGL2 layer: programs, textures, targets, meshes.
const RS = +(new URLSearchParams(location.search).get("s") || 1), W = round(1920 * RS), H = round(1080 * RS);
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;precision highp samplerCube;\n';
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); }
    throw Error('shader ' + defs + ' ' + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D || a.type === gl.SAMPLER_2D_SHADOW || a.type === gl.SAMPLER_CUBE; if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u;
  switch (t) {
    case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
    case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
    case gl.SAMPLER_CUBE: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, v); break;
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
const buf = (data, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
// A mesh on the graphics chip. src: { P, N, U, C, E, I, nv, ni } and, for sets, light: 24 bytes per vertex. Glass is kept apart because it is drawn last.
class GMesh {
  constructor(s, light) {
    const n = s.nv, I = s.I, a = [], b = []; let na = 0, nb = 0; for (let i = 0; i < s.ni; i += 3) if (s.N[I[i] * 4 + 3] === 19) nb += 3; const J = new Uint32Array(s.ni); let x = 0, y = s.ni - nb; for (let i = 0; i < s.ni; i += 3) { const g = s.N[I[i] * 4 + 3] === 19; let k = g ? y : x; J[k++] = I[i]; J[k++] = I[i + 1]; J[k++] = I[i + 2]; g ? y = k : x = k; } this.solid = s.ni - nb; this.glass = nb;
    this.vao = gl.createVertexArray(); const B = [buf(s.P.subarray(0, n * 3)), buf(s.N.subarray(0, n * 4)), buf(s.U.subarray(0, n * 2)), buf(s.C.subarray(0, n * 4)), buf(s.E.subarray(0, n * 4))], ib = buf(J, gl.ELEMENT_ARRAY_BUFFER), lb = light && buf(light); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    [[3, gl.FLOAT, false], [4, gl.BYTE, true], [2, gl.FLOAT, false], [4, gl.UNSIGNED_BYTE, true], [4, gl.UNSIGNED_BYTE, true]].forEach(([c, t, q], l) => { gl.bindBuffer(gl.ARRAY_BUFFER, B[l]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, t, q, 0, 0); }); if (lb) { gl.bindBuffer(gl.ARRAY_BUFFER, lb); [[5, gl.HALF_FLOAT, false, 0], [6, gl.HALF_FLOAT, false, 8], [7, gl.BYTE, true, 16], [8, gl.BYTE, true, 20]].forEach(([l, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, t, q, 24, o); }); } gl.bindVertexArray(null); this.bufs = [...B, ib, lb].filter(Boolean);
  }
  draw(glass) { const n = glass ? this.glass : this.solid; if (!n) return; gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, glass ? this.solid * 4 : 0); stat.tris += n / 3; stat.calls++; }
  free() { this.bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(this.vao); }
}
