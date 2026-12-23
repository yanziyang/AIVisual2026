// Small maths and WebGL2 helpers.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; },
};
function rng(seed) { let s = seed >>> 0 || 1; const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.range = (a, b) => a + (b - a) * f(); f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(TAU * f()); return f; }
// column-major 4x4
const mat = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  // rows r, u, b of a rotation, then translation so that eye maps to 0
  view: (r, u, b, eye) => new Float32Array([r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, -V.dot(r, eye), -V.dot(u, eye), -V.dot(b, eye), 1]),
  persp: (th, aspect, n, f, jx = 0, jy = 0) => new Float32Array([1 / (th * aspect), 0, 0, 0, 0, 1 / th, 0, 0, jx, jy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]),
  ortho: (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]),
};

const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
const fail = m => { document.getElementById('load').textContent = m; throw new Error(m); };
if (!gl) fail('This page needs WebGL2. Please open it in a current Chrome or Edge.');
if (!gl.getExtension('EXT_color_buffer_float')) fail('This graphics chip cannot draw to floating-point images, which this page needs.');
gl.getExtension('OES_texture_float_linear');
const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), parallel = gl.getExtension('KHR_parallel_shader_compile');

const programs = [];
function prog(name, vs, fs, defs = '') {
  const p = gl.createProgram(), mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp usampler2D;precision highp sampler2DShadow;\n${defs}\n${src}`); gl.compileShader(s); gl.attachShader(p, s); return s; };
  const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
  const P = { name, p, u: null, ready: () => !parallel || gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR) };
  P.finish = () => {
    if (P.u) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = [gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)].join('\n'); console.error('shader', name, log); fail('A shader did not compile: ' + name); }
    P.u = {}; let unit = 0; gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const v = gl.getActiveUniform(p, i), n = v.name.replace('[0]', ''), l = gl.getUniformLocation(p, v.name), arr = v.name.endsWith(']');
      const T = { [gl.FLOAT]: '1f', [gl.FLOAT_VEC2]: '2f', [gl.FLOAT_VEC3]: '3f', [gl.FLOAT_VEC4]: '4f', [gl.INT]: '1i', [gl.BOOL]: '1i' }[v.type];
      if (v.type === gl.FLOAT_MAT4) P.u[n] = x => gl.uniformMatrix4fv(l, false, x);
      else if (v.type === gl.FLOAT_MAT3) P.u[n] = x => gl.uniformMatrix3fv(l, false, x);
      else if (T) P.u[n] = T[0] === '1' && !arr ? x => gl['uniform' + T](l, x) : x => gl['uniform' + T + 'v'](l, x);
      else { const k = unit++; gl.uniform1i(l, k); P.u[n] = t => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(t.target, t.tex); }; }
    }
  };
  P.use = o => { P.finish(); gl.useProgram(p); if (o) P.set(o); return P; };
  P.set = o => { for (const k in o) if (P.u[k]) P.u[k](o[k]); return P; };
  programs.push(P); return P;
}
function texture(w, h, internal, { data = null, format, type, filter = gl.LINEAR, mips = false, wrap = gl.CLAMP_TO_EDGE, layers = 0, af = 0, compare = false } = {}) {
  const F = {
    [gl.RGBA8]: [gl.RGBA, gl.UNSIGNED_BYTE], [gl.SRGB8_ALPHA8]: [gl.RGBA, gl.UNSIGNED_BYTE], [gl.RGBA16F]: [gl.RGBA, gl.HALF_FLOAT], [gl.R11F_G11F_B10F]: [gl.RGB, gl.HALF_FLOAT], [gl.RGBA32F]: [gl.RGBA, gl.FLOAT], [gl.R32F]: [gl.RED, gl.FLOAT],
    [gl.R8]: [gl.RED, gl.UNSIGNED_BYTE], [gl.R16UI]: [gl.RED_INTEGER, gl.UNSIGNED_SHORT], [gl.DEPTH_COMPONENT32F]: [gl.DEPTH_COMPONENT, gl.FLOAT], [gl.DEPTH_COMPONENT24]: [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT],
  }[internal], target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex = gl.createTexture(), levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (layers) gl.texStorage3D(target, levels, internal, w, h, layers); else gl.texStorage2D(target, levels, internal, w, h);
  if (data) gl.texSubImage2D(target, 0, 0, 0, w, h, format || F[0], type || F[1], data);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  if (compare) { gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  if (mips && data) gl.generateMipmap(target); if (af && aniso) gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, af);
  const t = { tex, target, w, h, internal }; t.mip = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, tex); gl.generateMipmap(target); }; t.free = () => gl.deleteTexture(tex); return t;
}
function target(colors, depth, layer = -1) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  colors.forEach((c, i) => c.target === gl.TEXTURE_2D_ARRAY ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c.tex, 0, layer) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.tex, 0));
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
  gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) fail('Framebuffer problem ' + s);
  const r = colors[0] || depth; return { f, w: r.w, h: r.h, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, r.w, r.h); }, free() { gl.deleteFramebuffer(f); } };
}
// attributes: [location, size, array or buffer, divisor, stride, offset]
function buffer(data, kind = gl.ARRAY_BUFFER) { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }
function mesh(attrs, index, count, mode = gl.TRIANGLES) {
  const bufs = attrs.map(a => a[2] instanceof WebGLBuffer ? a[2] : buffer(a[2])), ib = index && buffer(index, gl.ELEMENT_ARRAY_BUFFER), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  attrs.forEach((a, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, a[4] || 0, a[5] || 0); if (a[3]) gl.vertexAttribDivisor(a[0], a[3]); });
  if (ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); const n = count ?? index.length, it = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  return { vao, n, draw(inst = 0, cnt = n) { gl.bindVertexArray(vao); if (index) inst ? gl.drawElementsInstanced(mode, cnt, it, 0, inst) : gl.drawElements(mode, cnt, it, 0); else inst ? gl.drawArraysInstanced(mode, 0, cnt, inst) : gl.drawArrays(mode, 0, cnt); }, bufs };
}
const screenTri = mesh([[0, 2, new Float32Array([-1, -1, 3, -1, -1, 3])]], null, 3);
const VS_SCREEN = `layout(location=0) in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
