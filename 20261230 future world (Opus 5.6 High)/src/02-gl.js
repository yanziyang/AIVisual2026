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
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join(''), src = [vs ? vs.split(' ').map(G).join('\n') : FSQ, fs.split(' ').map(G).join('\n')];
  const sh = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t, i) => { const h = gl.createShader(t); gl.shaderSource(h, head + src[i]); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { sh.forEach((h, i) => { if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), L = (head + src[i]).split('\n'), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + fs + ' ' + defs + ' ' + log.slice(0, 900) + '\n' + L.slice(max(0, ln - 2), ln + 1).join('\n')); } }); throw Error('shader ' + fs + ' ' + gl.getProgramInfoLog(p)); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p); const T = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW];
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name), tex = T.includes(a.type); if (tex) gl.uniform1i(l, unit); u[a.name.replace('[0]', '')] = [l, a.type, tex ? unit++ : -1]; }
  return { p, u };
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t, unit] = u;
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

// Vertex, 36 bytes: position f32x3, normal i16x4, colour+material u8x4, (roughness, metal, emission, free) u8x4, uv f32x2
const VS = 36;
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.t = []; this.idx = []; }
  get count() { return this.p.length / 3; }
  v(p, n, m, u = 0, v = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(m.c[0], m.c[1], m.c[2], m.id); this.e.push(m.r ?? .6, m.m || 0, m.e || 0, m.x || 0); this.t.push(u, v); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d, m, uv = [0, 0, 1, 1]) { const n = nrm(cross(sub(b, a), sub(d, a))), i = this.v(a, n, m, uv[0], uv[1]); this.v(b, n, m, uv[2], uv[1]); this.v(c, n, m, uv[2], uv[3]); this.v(d, n, m, uv[0], uv[3]); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  // axis-aligned box from corner a to corner b; skip: string of faces to leave out (l r b t k f = -x +x -y +y -z +z)
  box(a, b, m, skip = '') {
    const [x, y, z] = a, [X, Y, Z] = b, w = X - x, h = Y - y, d = Z - z, has = f => !skip.includes(f);
    if (has('f')) this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], m, [0, 0, w, h]); if (has('k')) this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], m, [0, 0, w, h]);
    if (has('r')) this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], m, [0, 0, d, h]); if (has('l')) this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], m, [0, 0, d, h]);
    if (has('t')) this.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], m, [0, 0, w, d]); if (has('b')) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], m, [0, 0, w, d]);
  }
  // box with bevelled edges, for things seen close
  bevel(a, b, r, m, M = null) { const c = [0, 1, 2].map(k => (a[k] + b[k]) / 2), h = [0, 1, 2].map(k => (b[k] - a[k]) / 2), S = [-1, 1], P = (sx, sy, sz, k) => { const q = [sx * h[0], sy * h[1], sz * h[2]]; for (let i = 0; i < 3; i++) if (i !== k) q[i] -= sign(q[i]) * r; const o = [q[0] + c[0], q[1] + c[1], q[2] + c[2]]; return M ? M4.pt(M, o) : o; }, N = n => M ? nrm(M4.dir(M, n)) : nrm(n);
    const face = (L, n) => { const i = this.count, nn = N(n); for (const p of L) this.v(p, nn, m); for (let k = 2; k < L.length; k++) { const A = L[0], B = L[k - 1], C = L[k]; if (dot(cross(sub(B, A), sub(C, A)), nn) > 0) this.tri(i, i + k - 1, i + k); else this.tri(i, i + k, i + k - 1); } };
    for (let k = 0; k < 3; k++) for (const s of S) { const u = (k + 1) % 3, v = (k + 2) % 3, Q = (a, b) => { const q = [0, 0, 0]; q[k] = s; q[u] = a; q[v] = b; return P(q[0], q[1], q[2], k); }, n = [0, 0, 0]; n[k] = s; face([Q(-1, -1), Q(1, -1), Q(1, 1), Q(-1, 1)], n); }
    for (let k = 0; k < 3; k++) for (const s of S) for (const t of S) { const u = (k + 1) % 3, v = (k + 2) % 3, Q = (e, f) => { const q = [0, 0, 0]; q[k] = e; q[u] = s; q[v] = t; return P(q[0], q[1], q[2], f); }, n = [0, 0, 0]; n[u] = s; n[v] = t; const A = Q(-1, u), B = Q(1, u), C = Q(1, v), D = Q(-1, v); face([A, B, C, D], n); }
    for (const x of S) for (const y of S) for (const z of S) face([P(x, y, z, 0), P(x, y, z, 1), P(x, y, z, 2)], [x, y, z]); }
  // tube along points, radius may be a function of 0..1
  tube(P, r, m, seg = 8, cap = true) {
    const n = P.length, R = typeof r === 'function' ? r : () => r; let T = nrm(sub(P[1], P[0])), [u] = basis(T), base = this.count, L = 0;
    for (let i = 0; i < n; i++) { T = nrm(sub(P[min(n - 1, i + 1)], P[max(0, i - 1)])); u = nrm(sub(u, mul(T, dot(u, T)))); const v = cross(T, u), q = R(i / (n - 1)); if (i) L += dist(P[i], P[i - 1]); for (let k = 0; k <= seg; k++) { const a = k / seg * 2 * PI, d = add(mul(u, cos(a)), v, sin(a)); this.v(add(P[i], d, q), d, m, L, k / seg); } }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    if (cap) for (const [e, s] of [[0, -1], [n - 1, 1]]) { const d = mul(nrm(sub(P[e ? e : 1], P[e ? e - 1 : 0])), s), c = this.v(P[e], d, m), b0 = base + e * (seg + 1), i0 = this.count; for (let k = 0; k <= seg; k++) { const o = (b0 + k) * 3; this.v([this.p[o], this.p[o + 1], this.p[o + 2]], d, m); } for (let k = 0; k < seg; k++) s > 0 ? this.idx.push(c, i0 + k, i0 + k + 1) : this.idx.push(c, i0 + k + 1, i0 + k); }
  }
  // profile [[radius, height], ...] turned about the y axis; M places it
  lathe(prof, m, seg = 48, M = null, a0 = 0, a1 = 2 * PI, crease = .6) {
    const seqs = []; let cur = [prof[0]]; for (let i = 1; i < prof.length; i++) { cur.push(prof[i]); if (i < prof.length - 1) { const a = nrm([prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1], 0]), b = nrm([prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1], 0]); if (dot(a, b) < crease) { seqs.push(cur); cur = [prof[i]]; } } } seqs.push(cur); let V0 = 0;
    for (const S of seqs) { const base = this.count, n = S.length; for (let i = 0; i < n; i++) { const a = S[max(0, i - 1)], b = S[min(n - 1, i + 1)], t = nrm([b[0] - a[0], b[1] - a[1], 0]), N = [t[1], -t[0]]; if (i) V0 += hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); for (let k = 0; k <= seg; k++) { const w = a0 + (a1 - a0) * k / seg, c = cos(w), s = sin(w), p = [S[i][0] * c, S[i][1], S[i][0] * s], q = [N[0] * c, N[1], N[0] * s]; this.v(M ? M4.pt(M, p) : p, M ? nrm(M4.dir(M, q)) : q, m, w, V0); } } for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; this.idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  }
  add(o, M) { const b = this.count; for (let i = 0; i < o.count; i++) { const p = M4.pt(M, [o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]]), n = nrm(M4.dir(M, [o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]])); this.p.push(...p); this.n.push(...n); for (let k = 0; k < 4; k++) { this.c.push(o.c[i * 4 + k]); this.e.push(o.e[i * 4 + k]); } this.t.push(o.t[i * 2], o.t[i * 2 + 1]); } for (const i of o.idx) this.idx.push(i + b); return this; }
  upload() {
    const n = this.count, b = new ArrayBuffer(n * VS), f = new Float32Array(b), s = new Int16Array(b), u = new Uint8Array(b); let r = 0, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = this.p[i * 3 + k]; lo[k] = min(lo[k], v); hi[k] = max(hi[k], v); } this.mid = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2); this.lo = lo; this.hi = hi;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { f[i * 9 + k] = this.p[i * 3 + k]; s[i * 18 + 6 + k] = round(clamp(this.n[i * 3 + k], -1, 1) * 32767); } for (let k = 0; k < 4; k++) { u[i * 36 + 20 + k] = k === 3 ? this.c[i * 4 + 3] : round(clamp(this.c[i * 4 + k]) * 255); u[i * 36 + 24 + k] = round(clamp(this.e[i * 4 + k]) * 255); } f[i * 9 + 7] = this.t[i * 2]; f[i * 9 + 8] = this.t[i * 2 + 1]; r = max(r, dist(this.mid, [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]])); }
    this.rad = r; this.buffers(b, new Uint32Array(this.idx)); this.p = this.n = this.c = this.e = this.t = this.idx = null; return this;
  }
  buffers(b, idx) { gl.bindVertexArray(null); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); this.ni = idx.length; this.va = null; }
  vao() {
    if (this.va) return this.va; const v = this.va = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); const F = gl.FLOAT, U = gl.UNSIGNED_BYTE;
    if (this.sdf) [[0, 3, F, false, 0], [1, 4, gl.SHORT, true, 12], [3, 4, U, true, 20]].forEach(([l, n, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, q, 24, o); });
    else [[0, 3, F, false, 0], [1, 4, gl.SHORT, true, 12], [2, 4, U, true, 20], [3, 4, U, true, 24], [4, 2, F, false, 28]].forEach(([l, n, t, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, q, VS, o); });
    gl.bindBuffer(gl.ARRAY_BUFFER, INST.b); for (let l = 5; l < 9; l++) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); gl.vertexAttribPointer(l, 4, F, false, 64, (l - 5) * 16); } return v;
  }
  // draws n copies whose data starts at instance number `first` of the shared instance buffer
  draw(first, n) { gl.bindVertexArray(this.vao()); gl.bindBuffer(gl.ARRAY_BUFFER, INST.b); for (let l = 5; l < 9; l++) gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 64, first * 64 + (l - 5) * 16); if (this.sdf) { gl.vertexAttrib4f(2, ...this.base); gl.vertexAttrib4f(4, 0, 0, 0, 0); } gl.drawElementsInstanced(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0, n); stat.tris += this.ni / 3 * n; stat.calls++; }
}
// all copies seen in one view are collected first and uploaded once
const INST = { b: gl.createBuffer(), cap: 0, data: new Float32Array(16 * 32768), n: 0, jobs: [] }, stat = { tris: 0, calls: 0 };
function flush() { if (!INST.n) return; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, INST.b); if (INST.cap < INST.n) { INST.cap = INST.n * 2; } gl.bufferData(gl.ARRAY_BUFFER, INST.cap * 64, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, INST.data, 0, INST.n * 16); for (const [m, f, n] of INST.jobs) m.draw(f, n); INST.jobs.length = INST.n = 0; }
// mesh file made by models.mjs; base = colour and material number for the whole mesh
async function model(name, id, col = [1, 1, 1]) { const r = await fetch('/models/' + name + '.bin'); if (!r.ok) throw Error('missing model ' + name); const a = await r.arrayBuffer(), d = new DataView(a), n = d.getUint32(0, true), k = d.getUint32(4, true), m = new Mesh(); m.sdf = true; m.base = [...col, id / 255]; const f = new Float32Array(a, 8, n * 6); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { lo[q] = min(lo[q], f[i * 6 + q]); hi[q] = max(hi[q], f[i * 6 + q]); } m.lo = lo; m.hi = hi; m.mid = mix3(lo, hi, .5); m.rad = dist(lo, hi) / 2; m.buffers(new Uint8Array(a, 8, n * 24), new Uint32Array(a.slice(8 + n * 24, 8 + n * 24 + k * 4))); m.nv = n; m.raw = a; return m; }
const rows = (M, s = [0, 0, 1, 0]) => [M[0], M[4], M[8], M[12], M[1], M[5], M[9], M[13], M[2], M[6], M[10], M[14], ...s];
// many copies of one thing; lods = [[mesh, distance up to which it is used], ...]
class Batch {
  constructor(lods, list = [], o = {}) { this.lods = lods; Object.assign(this, { cast: true, mirror: true }, o); this.set(list); }
  set(list) { this.n = list.length; this.d = new Float32Array(this.n * 16); list.forEach((L, i) => this.d.set(L, i * 16)); return this; }
  draw(view) {
    if (!this.n || (view.shadow && !this.cast) || (view.small && this.skipSmall)) return; const d = this.d, L = this.lods, m0 = L[0][0], c = m0.mid, P = view.planes, e = view.eye, out = L.map(() => 0); if (!Batch.tmp || Batch.tmp.length < this.n * 16 * L.length) Batch.tmp = new Float32Array(this.n * 16 * L.length * 1.5 | 0); const T = Batch.tmp, S = this.n * 16;
    for (let i = 0; i < this.n; i++) { const o = i * 16, x = d[o] * c[0] + d[o + 1] * c[1] + d[o + 2] * c[2] + d[o + 3], y = d[o + 4] * c[0] + d[o + 5] * c[1] + d[o + 6] * c[2] + d[o + 7], z = d[o + 8] * c[0] + d[o + 9] * c[1] + d[o + 10] * c[2] + d[o + 11], s = max(hypot(d[o], d[o + 4], d[o + 8]), hypot(d[o + 1], d[o + 5], d[o + 9]), hypot(d[o + 2], d[o + 6], d[o + 10])) * m0.rad; let ok = true;
      for (let k = 0; k < P.length; k++) if (P[k][0] * x + P[k][1] * y + P[k][2] * z + P[k][3] < -s) { ok = false; break; } if (!ok) continue; const D = (hypot(x - e[0], y - e[1], z - e[2]) - s * .5) * view.lod; let q = 0; while (q < L.length && D > L[q][1]) q++; if (q === L.length) continue; const w = S * q + out[q]++ * 16; for (let k = 0; k < 16; k++) T[w + k] = d[o + k]; }
    for (let q = 0; q < L.length; q++) if (out[q]) { if ((INST.n + out[q]) * 16 > INST.data.length) flush(); INST.data.set(T.subarray(S * q, S * q + out[q] * 16), INST.n * 16); INST.jobs.push([L[q][0], INST.n, out[q]]); INST.n += out[q]; }
  }
}
function planesOf(m) { const r = i => [m[i], m[i + 4], m[i + 8], m[i + 12]], w = r(3), P = []; for (let k = 0; k < 3; k++) for (const s of [1, -1]) { const q = r(k), p = [0, 1, 2, 3].map(i => w[i] + s * q[i]), l = hypot(p[0], p[1], p[2]) || 1; P.push(p.map(v => v / l)); } return P; }
