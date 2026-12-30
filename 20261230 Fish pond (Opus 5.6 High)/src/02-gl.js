// Thin WebGL2 layer: programs, textures, targets, meshes, instanced batches with culling and levels of detail.
const canvas = document.getElementById('c'); canvas.width = canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend'); const ANI = gl.getExtension('EXT_texture_filter_anisotropic');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp samplerCube;precision highp sampler2DShadow;\n';
const G = n => { if (!(n in GLSL)) throw Error('no glsl ' + n); return GLSL[n]; };
const FSQ = 'out vec2 uv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;uv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
// program('vert names' or null for full screen, 'frag names', 'DEFS')
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join(''), src = [vs ? vs.split(' ').map(G).join('\n') : FSQ, fs.replace(/^common/, 'common noise').split(' ').map(G).join('\n')];
  const sh = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t, i) => { const h = gl.createShader(t); gl.shaderSource(h, head + src[i]); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { sh.forEach((h, i) => { if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), L = (head + src[i]).split('\n'), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + fs + ' ' + defs + ' ' + log.slice(0, 900) + '\n' + L.slice(max(0, ln - 2), ln + 1).join('\n')); } }); throw Error('shader ' + fs + ' ' + gl.getProgramInfoLog(p)); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p); const T = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW];
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = T.includes(a.type); if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u; if (unit >= 0) gl.bindSampler(unit, name.endsWith('Raw') ? RAW : null);
  switch (t) {
    case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
    case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v.tex || v); break;
    case gl.SAMPLER_CUBE: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, v.tex || v); break;
    case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
    case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
    default: typeof v === 'number' || typeof v === 'boolean' ? gl.uniform1i(l, v) : gl.uniform1iv(l, v);
  }
}
// a depth texture can also be read as plain numbers: names ending in Raw get a sampler without comparison
const RAW = gl.createSampler(); gl.samplerParameteri(RAW, gl.TEXTURE_COMPARE_MODE, gl.NONE); gl.samplerParameteri(RAW, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.samplerParameteri(RAW, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
const use = (P, ...sets) => { gl.useProgram(P.p); for (const us of sets) for (const k in us) if (P.u[k]) setU(P, k, us[k]); return P; };
const EXTRA_UNIT = 15, edit = (t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + EXTRA_UNIT); gl.bindTexture(k, t); };
function tex2(w, h, fmt, o = {}) {
  const t = gl.createTexture(), lv = o.mips ? floor(Math.log2(max(w, h))) + 1 : 1; edit(t); gl.texStorage2D(gl.TEXTURE_2D, lv, fmt, w, h); const f = o.filter || gl.LINEAR;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, o.wrapS || o.wrap || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, o.wrap || gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (o.aniso && ANI) gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); return t;
}
// render target with one or several colour textures and an optional depth texture (may be shared with another target)
function target(w, h, fmts, o = {}) {
  const F = [].concat(fmts), t = { w, h, all: F.map(f => tex2(w, h, f, o)), fb: gl.createFramebuffer(), depth: null }; t.tex = t.all[0]; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  t.all.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.all.map((x, i) => gl.COLOR_ATTACHMENT0 + i));
  if (o.depth) { t.depth = o.depth === true ? tex2(w, h, gl.DEPTH_COMPONENT32F, { filter: gl.NEAREST }) : o.depth; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw Error('framebuffer ' + s.toString(16)); return t;
}
const bind = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); };
function shadowMap(n) { const t = tex2(n, n, gl.DEPTH_COMPONENT32F, { filter: gl.LINEAR }), fb = gl.createFramebuffer(); edit(t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { tex: t, w: n, h: n, fb }; }
const emptyVao = gl.createVertexArray(), fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const plain = () => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); };
const wait = () => { const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, SYNC.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; const SYNC = target(1, 1, gl.RGBA8);
// fills a texture with a fragment program, in strips so that a slow one cannot trip the driver's time limit
function bake(T, fs, sets = {}, o = {}) { const P = program(null, fs, o.defs || ''); plain(); bind(T); use(P, sets); const n = o.strips || 1, s = Math.ceil(T.h / n); gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < T.h; y += s) { bind(T); gl.useProgram(P.p); gl.scissor(0, y, T.w, s); fsq(); if (n > 1) wait(); } gl.disable(gl.SCISSOR_TEST); if (o.mips) for (const t of T.all) { edit(t); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteProgram(P.p); return T; }
function tex3(nx, ny, nz, fmt, fs, sets = {}, o = {}) {
  const t = gl.createTexture(), P = program(null, fs, o.defs || ''), fb = gl.createFramebuffer(), K = gl.TEXTURE_3D, T = [].concat(fmt).map((f, i) => { const x = i ? gl.createTexture() : t; edit(x, K); gl.texStorage3D(K, o.mips ? floor(Math.log2(max(nx, ny, nz))) + 1 : 1, f, nx, ny, nz); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, o.wrap || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, o.wrap || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, o.wrap || gl.CLAMP_TO_EDGE]]) gl.texParameteri(K, k, v); return x; });
  plain(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, nx, ny); use(P, sets); for (let z = 0; z < nz; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); T.forEach((x, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, x, 0, z)); gl.drawBuffers(T.map((x, i) => gl.COLOR_ATTACHMENT0 + i)); gl.useProgram(P.p); setU(P, 'uZ', (z + .5) / nz); fsq(); if (z % 8 === 7) wait(); }
  if (o.mips) for (const x of T) { edit(x, K); gl.generateMipmap(K); } gl.deleteFramebuffer(fb); gl.deleteProgram(P.p); return T.length > 1 ? T : t;
}
function cubeTarget(n) { const t = gl.createTexture(), K = gl.TEXTURE_CUBE_MAP, lv = floor(Math.log2(n)) + 1; edit(t, K); gl.texStorage2D(K, lv, gl.RGBA16F, n, n); gl.texParameteri(K, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(K, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const f = []; for (let i = 0; i < 6; i++) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0); f.push({ fb, w: n, h: n }); } return { tex: t, faces: f, n, lv, mips() { edit(t, K); gl.generateMipmap(K); } }; }
function canvasTex(w, h, draw, o = {}) { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); draw(g, w, h); const t = tex2(w, h, o.fmt || gl.RGBA8, { mips: true, aniso: 8, ...o }); edit(t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); return t; }


// Vertex, 32 bytes: position f32x3, normal i16x4 (w: baked shade), uv f32x2, colour u8x4 (a: how much the wind moves it)
class Mesh {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u = 0, v = 0, c = [1, 1, 1, 0], ao = 1) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], ao); this.t.push(u, v); this.c.push(c[0], c[1], c[2], c[3] ?? 0); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  grid(nu, nv, f) { const o = this.count; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) f(i / nu, j / nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + i + j * (nu + 1), b = a + nu + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); } }
  add(m, M, shade = 1) { const o = this.count; for (let k = 0; k < m.count; k++) { const q = M4.pt(M, [m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2]]), n = nrm(M4.dir(M, [m.n[k * 4], m.n[k * 4 + 1], m.n[k * 4 + 2]])); this.v(q, n, m.t[k * 2], m.t[k * 2 + 1], [m.c[k * 4], m.c[k * 4 + 1], m.c[k * 4 + 2], m.c[k * 4 + 3]], m.n[k * 4 + 3] * shade); } for (const i of m.i) this.i.push(i + o); return this; }
  smooth() { const N = new Float32Array(this.p.length), P = this.p; for (let q = 0; q < this.i.length; q += 3) { const [a, b, c] = [this.i[q] * 3, this.i[q + 1] * 3, this.i[q + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const e of [a, b, c]) { N[e] += x; N[e + 1] += y; N[e + 2] += z; } } for (let k = 0; k < this.count; k++) { const l = hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let q = 0; q < 3; q++) this.n[k * 4 + q] = N[k * 3 + q] / l; } return this; }
  up() { return new Geo(this.count, this.p, this.n, this.t, this.c, this.i); }
}
class Geo {
  constructor(n, p, nn, t, c, idx) {
    const b = new ArrayBuffer(n * 32), f = new Float32Array(b), s = new Int16Array(b), u = new Uint8Array(b), q = x => round(clamp(x, -1, 1) * 32767);
    for (let k = 0; k < n; k++) { f.set([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], k * 8); for (let e = 0; e < 4; e++) { s[k * 16 + 6 + e] = q(nn[k * 4 + e]); u[k * 32 + 28 + e] = round(clamp(c[k * 4 + e]) * 255); } f[k * 8 + 5] = t[k * 2]; f[k * 8 + 6] = t[k * 2 + 1]; }
    this.n = idx.length; this.tris = idx.length / 3; this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  }
  attribs() { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); [[3, gl.FLOAT, false, 0], [4, gl.SHORT, true, 12], [2, gl.FLOAT, false, 20], [4, gl.UNSIGNED_BYTE, true, 28]].forEach(([n, t, z, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 32, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); }
}
// Instances, 64 bytes: three matrix rows and four free numbers. Sorted into cells, so that a view only draws the cells it can see.
const IS = 16;
class Batch {
  constructor(lods, mats, data, o = {}) {
    this.lods = lods; this.o = o; this.mats = mats; const n = mats.length; this.n = n; const cell = o.cell || 1e9, order = mats.map((m, i) => [`${floor(m[12] / cell)},${floor(m[14] / cell)}`, i]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0), F = new Float32Array(n * IS); this.chunks = []; let cur = null, key;
    order.forEach(([k, i], j) => { const m = mats[i], d = data[i] || [0, 0, 0, 0]; F.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], d[0], d[1], d[2], d[3] ?? 0], j * IS); if (k !== key) { key = k; cur = { s: j, n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; this.chunks.push(cur); } cur.n++; for (let c = 0; c < 3; c++) { cur.lo[c] = min(cur.lo[c], m[12 + c]); cur.hi[c] = max(cur.hi[c], m[12 + c]); } });
    const pad = o.pad || 5; for (const c of this.chunks) { c.c = mul(add(c.lo, c.hi), .5); c.r = dist(c.lo, c.hi) / 2 + pad; } this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, F, o.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); this.F = F;
    this.vao = lods.map(g => { const v = gl.createVertexArray(); gl.bindVertexArray(v); g.attribs(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribDivisor(4 + i, 1); } gl.bindVertexArray(null); return v; });
  }
  set(i, m, d) { const F = this.F, o = i * IS; F.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]], o); if (d) F.set(d, o + 12); this.dirty = true; const c = this.chunks[0]; c.c = M4.pos(m); c.r = 1e6; }
  // planes: frustum planes; pick(distance) gives the level of detail
  draw(planes, eye, bias = 0) {
    if (this.hidden) return 0; if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.F); this.dirty = false; } let t = 0; const L = this.lods.length;
    for (const c of this.chunks) {
      if (planes && planes.some(p => p[0] * c.c[0] + p[1] * c.c[1] + p[2] * c.c[2] + p[3] < -c.r)) continue; let l = 0; if (L > 1) { const d = eye ? max(0, dist(eye, c.c) - c.r * .5) : 1e9; const s = this.o.lod || [60, 140]; while (l < L - 1 && d > s[l]) l++; l = min(L - 1, l + bias); }
      const g = this.lods[l]; gl.bindVertexArray(this.vao[l]); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, c.s * 64 + i * 16); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, c.n); t += g.tris * c.n;
    } return t;
  }
}
const planesOf = m => { const P = []; for (const [r, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const p = [0, 1, 2, 3].map(c => m[c * 4 + 3] + s * m[c * 4 + r]), l = hypot(p[0], p[1], p[2]) || 1; P.push(p.map(x => x / l)); } return P; };
