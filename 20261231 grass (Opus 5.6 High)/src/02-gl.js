// Thin WebGL2 layer: programs, textures, render targets.
const canvas = document.getElementById('c') || document.createElement('canvas');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
for (const e of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend', 'EXT_color_buffer_half_float']) gl.getExtension(e);
const ANI = gl.getExtension('EXT_texture_filter_anisotropic');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });

const HEAD = ['#version 300 es', 'precision highp float;', 'precision highp int;', 'precision highp sampler2D;', 'precision highp sampler3D;', 'precision highp sampler2DArray;', 'precision highp sampler2DShadow;', ''].join('\n');
const glsl = n => { if (!(n in GLSL)) throw Error('no glsl file ' + n); return `// ${n}\n` + GLSL[n]; };
const FULLSCREEN = 'out vec2 uv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;uv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const PROGS = {}, SAMPLERS = { [gl.SAMPLER_2D]: gl.TEXTURE_2D, [gl.SAMPLER_3D]: gl.TEXTURE_3D, [gl.SAMPLER_2D_ARRAY]: gl.TEXTURE_2D_ARRAY, [gl.SAMPLER_2D_SHADOW]: gl.TEXTURE_2D };

// vs and fs are lists of file names in glsl/, separated by spaces; an empty vs is a full-screen triangle
function prog(vs, fs, defs = '') {
  const key = `${vs}|${fs}|${defs}`; if (PROGS[key]) return PROGS[key];
  const d = defs ? defs.split(' ').filter(Boolean).map(x => `#define ${x.replace('=', ' ')}`).join('\n') + '\n' : '';
  const text = [vs ? vs.split(' ').map(glsl).join('\n') : FULLSCREEN, fs.split(' ').map(glsl).join('\n')].map(s => HEAD + d + s);
  const p = gl.createProgram();
  const parts = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t, i) => { const s = gl.createShader(t); gl.shaderSource(s, text[i]); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    parts.forEach((s, i) => {
      if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return;
      const log = gl.getShaderInfoLog(s), lines = text[i].split('\n');
      for (const m of [...log.matchAll(/0:(\d+)/g)].slice(0, 4)) console.log(`SHADER ${key}: line "${(lines[m[1] - 1] || '').slice(0, 260)}"`);
      console.log(log.slice(0, 700));
    });
    throw Error(`shader ${key} ${gl.getProgramInfoLog(p)}`);
  }
  const u = {}; let unit = 0;
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const a = gl.getActiveUniform(p, i), s = SAMPLERS[a.type];
    u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, sampler: s, unit: s ? unit++ : -1 };
  }
  return PROGS[key] = { p, u };
}
const SETTERS = { [gl.FLOAT]: 'uniform1fv', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv', [gl.INT]: 'uniform1iv', [gl.INT_VEC2]: 'uniform2iv', [gl.BOOL]: 'uniform1iv' };
function use(P, ...sets) {
  gl.useProgram(P.p);
  for (const o of sets) for (const k in o) {
    const u = P.u[k]; if (!u) continue; const v = o[k];
    if (v == null) throw Error('uniform ' + k + ' has no value');
    if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(u.sampler, v.t || v); gl.uniform1i(u.l, u.unit); }
    else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v);
    else if (u.t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.l, false, v);
    else gl[SETTERS[u.t]](u.l, typeof v === 'number' ? [v] : v);
  }
}

const FORMATS = {
  RGBA8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], RGB10: [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV], R8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
  RGBA16F: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], RGBA32F: [gl.RGBA32F, gl.RGBA, gl.FLOAT], D32: [gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT], D16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT],
};
// opt: mip, repeat, near, compare (hardware shadow test), depth3 / layers for 3D textures and arrays
function tex(w, h, f, data = null, opt = {}) {
  const t = gl.createTexture(), [inner, fmt, type] = FORMATS[f], T = opt.depth3 ? gl.TEXTURE_3D : opt.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, n = opt.depth3 || opt.layers;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, t);
  const levels = opt.mip ? floor(Math.log2(max(w, h))) + 1 : 1;
  if (n) gl.texStorage3D(T, levels, inner, w, h, n); else gl.texStorage2D(T, levels, inner, w, h);
  if (data) { if (n) gl.texSubImage3D(T, 0, 0, 0, 0, w, h, n, fmt, type, data); else gl.texSubImage2D(T, 0, 0, 0, w, h, fmt, type, data); }
  const mag = opt.near ? gl.NEAREST : gl.LINEAR, wrap = opt.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, opt.mip ? gl.LINEAR_MIPMAP_LINEAR : mag);
  gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap); if (n) gl.texParameteri(T, gl.TEXTURE_WRAP_R, wrap);
  if (opt.mip && ANI) gl.texParameterf(T, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  if (opt.compare) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  return { t, w, h, f, T, n };
}
const mipmaps = x => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(x.T, x.t); gl.generateMipmap(x.T); };
// colour textures (already made, or formats) and an optional depth texture bound together
function target(w, h, colors, depth = null, opt = {}) {
  const c = colors.map(f => typeof f === 'string' ? tex(w, h, f, null, opt) : f), z = typeof depth === 'string' ? tex(w, h, depth, null, { near: 1 }) : depth, fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  c.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.t, 0));
  if (z) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z.t, 0);
  gl.drawBuffers(c.length ? c.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (!c.length) gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('framebuffer ' + colors + ' ' + depth);
  return { fb, c, z, w, h, t: c[0] && c[0].t };
}
// renders a 3D texture slice by slice; draw(k) is called with the slice bound
const FB3 = gl.createFramebuffer();
function slices(x, draw, clear) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB3); gl.viewport(0, 0, x.w, x.h);
  for (let k = 0; k < x.n; k++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, x.t, 0, k); if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } if (draw) draw(k); }
}
const into = T => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); };
const EMPTY = gl.createVertexArray();
const triangle = () => { gl.bindVertexArray(EMPTY); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const pass = (T, fs, ...u) => { into(T); use(prog('', fs), ...u); triangle(); };
const buffer = (data, kind = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, usage); return b; };
const one = new Uint8Array(4), finish = T => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); };
