// Thin WebGL 2 layer: programs, textures, targets, full-screen passes. No library.
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
const FSQ = 'void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}';
const TEXTYPES = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D]);
const WARM = {};      // programs already being compiled in the background
function link(parts, defs = '', vert = FSQ) {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join(''), fs = parts.split(' ').map(n => { if (GLSL[n] == null) throw Error('no shader file ' + n); return GLSL[n]; }).join('\n');
  const sh = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p); return { p, sh };
}
// lets the browser compile programs without freezing the page: list of argument lists for program()
async function warm(list, tell = () => { }) {
  const x = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now(); for (const a of list) WARM[a[0]] = link(...a); if (!x) return;
  while (Object.values(WARM).some(q => !gl.getProgramParameter(q.p, x.COMPLETION_STATUS_KHR))) { if (gl.isContextLost()) throw Error('context lost'); tell(Math.round((performance.now() - t0) / 1000)); await new Promise(r => setTimeout(r, 250)); }
}
function program(parts, defs, vert) {
  const { p, sh } = WARM[parts] || link(parts, defs, vert); delete WARM[parts];
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    let m = ''; for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const l = gl.getShaderInfoLog(h), ln = +(l.match(/0:(\d+)/) || [])[1]; m += l + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n'); }
    throw Error('shader ' + parts + ' ' + m + gl.getProgramInfoLog(p));
  }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = TEXTYPES.has(a.type); if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function use(P, sets = {}) {
  gl.useProgram(P.p);
  for (const k in sets) { const u = P.u[k], v = sets[k]; if (!u || v == null) continue; const [l, t, unit] = u;
    if (t === gl.SAMPLER_2D || t === gl.SAMPLER_3D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(t === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_3D, v.tex || v); }
    else if (t === gl.FLOAT) typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v);
    else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v.flat ? v.flat() : v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v.flat ? v.flat() : v); else gl.uniform1i(l, v); }
  return P;
}
const edit = (t, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(kind, t); };
const param = (kind, f, wrap) => { for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(kind, k, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, k, wrap); };
function tex2(w, h, fmt, f = gl.LINEAR) { const t = gl.createTexture(); edit(t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); param(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); return t; }
// RGBA32F texture holding numbers, rewritten in place
function dataTex(w, h) { const t = tex2(w, h, gl.RGBA32F, gl.NEAREST); return { tex: t, w, h, set(a) { edit(t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, a); } }; }
function target(w, h, fmts, f = gl.NEAREST) { const L = [].concat(fmts), fb = gl.createFramebuffer(), tx = L.map(m => tex2(w, h, m, f)); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tx.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(L.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { w, h, fb, tex: tx[0], all: tx }; }
function volume(n, fmt) { const t = gl.createTexture(); edit(t, gl.TEXTURE_3D); gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, ...n); param(gl.TEXTURE_3D, gl.LINEAR, gl.CLAMP_TO_EDGE); return { tex: t, n, fb: gl.createFramebuffer(), slice(z) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); gl.viewport(0, 0, n[0], n[1]); } }; }
const vao0 = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const bindT = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); };
const one = new Uint8Array(4); let syncT = null;
// waits for the graphics chip, so it never holds more than a moment of work and Windows does not reset the driver
const wait = () => { syncT = syncT || target(1, 1, gl.RGBA8); gl.bindFramebuffer(gl.FRAMEBUFFER, syncT.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); };
