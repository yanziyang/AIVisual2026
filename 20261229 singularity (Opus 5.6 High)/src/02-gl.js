// Thin WebGL 2 layer: programs, textures, targets, full-screen passes. No library.
const W = 1920, H1 = 1080;
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
const FSQ = 'void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}';
const TEXTYPES = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D]);
// parts: names of files in glsl/, joined in order. defs: 'A B=2'
function program(parts, defs = '', vert = FSQ) {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join(''), fs = parts.split(' ').map(n => { if (GLSL[n] == null) throw Error('no shader file ' + n); return GLSL[n]; }).join('\n');
  const sh = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + parts + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); }
    throw Error('shader ' + parts + ' ' + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = TEXTYPES.has(a.type); if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u;
  switch (t) {
    case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
    case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v.tex || v); break;
    case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
    case gl.FLOAT_VEC3: gl.uniform3fv(l, v.flat ? v.flat() : v); break;
    case gl.FLOAT_VEC4: gl.uniform4fv(l, v.flat ? v.flat() : v); break;
    case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
    default: gl.uniform1i(l, v);
  }
}
const use = (P, ...sets) => { gl.useProgram(P.p); for (const us of sets) for (const k in us) if (P.u[k]) setU(P, k, us[k]); return P; };
const edit = (t, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(kind, t); };
function tex2(w, h, fmt, o = {}) {
  const t = gl.createTexture(); edit(t); gl.texStorage2D(gl.TEXTURE_2D, o.levels || 1, fmt, w, h); const f = o.filter || gl.LINEAR;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, o.levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, o.wrapS || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function target(w, h, fmt, o) { const t = { w, h, tex: tex2(w, h, fmt, o), fb: gl.createFramebuffer(), o: o || {} }; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); return t; }
const vao0 = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const bindT = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); };
const one = new Uint8Array(4); let syncT = null;
// waits for the graphics chip, so the driver never holds more than a moment of work and Windows does not reset it
const wait = () => { syncT = syncT || target(1, 1, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, syncT.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); };
// full-screen pass in horizontal strips
function strips(x, y, w, h, n, bind) { gl.enable(gl.SCISSOR_TEST); const s = Math.ceil(h / n); for (let i = 0; i < n; i++) { const y0 = i * s, hh = min(s, h - y0); if (hh <= 0) break; gl.scissor(x, y + y0, w, hh); fsq(); gl.flush(); if (bind) { gl.disable(gl.SCISSOR_TEST); wait(); bind(); gl.enable(gl.SCISSOR_TEST); } } gl.disable(gl.SCISSOR_TEST); }
function bake(T, parts, sets = {}, n = 1, defs = '') { const P = program(parts, defs); gl.disable(gl.BLEND); const b = () => { bindT(T); use(P, sets); }; b(); strips(0, 0, T.w, T.h, n, n > 1 ? b : null); if (T.o.levels > 1) { edit(T.tex); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteProgram(P.p); return T; }
// tiling 3D noise, one slice at a time
function noise3D(n) {
  const t = gl.createTexture(); edit(t, gl.TEXTURE_3D); gl.texStorage3D(gl.TEXTURE_3D, 1 + Math.log2(n), gl.RGBA8, n, n, n);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  const fb = gl.createFramebuffer(), P = program('noise'); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, n, n);
  for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); use(P, { uZ: (z + .5) / n, uN: n }); fsq(); if (z % 16 === 15) gl.flush(); }
  gl.deleteFramebuffer(fb); edit(t, gl.TEXTURE_3D); gl.generateMipmap(gl.TEXTURE_3D); return { tex: t };
}
