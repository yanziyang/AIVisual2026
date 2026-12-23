// Thin WebGL2 layer: programs, textures, render targets, and a packed mesh builder.
const W = 1920, HH = 1080;
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = HH;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
const ANISO = gl.getExtension('EXT_texture_filter_anisotropic');
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DArrayShadow;precision highp sampler2D;\n' + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  const P = { p, u: null, sh, check() { if (P.u) return P; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.error('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); } console.error('LINK ' + defs + ' ' + gl.getProgramInfoLog(p)); throw Error('shader'); } P.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); P.u[nm] = [gl.getUniformLocation(p, a.name), a.type, a.size]; } return P; } };
  return P;
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u) return; const [l, t] = u;
  switch (t) {
    case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v);
  }
}
const use = (P, us = {}) => { P.check(); gl.useProgram(P.p); for (const k in us) setU(P, k, us[k]); return P; };
function bindTex(unit, target, tex, sampler = null) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, tex); gl.bindSampler(unit, sampler); }
function tex2(w, h, fmt, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1, min: mn } = {}) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mn || filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
function target(w, h, fmt, depth) { const t = { w, h, tex: tex2(w, h, fmt) }; t.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); if (depth) { t.depth = tex2(w, h, gl.DEPTH_COMPONENT24, { filter: gl.NEAREST }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); } return t; }
function depthArray(size, layers, fmt = gl.DEPTH_COMPONENT16) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, size, size, layers); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); const fbs = []; for (let i = 0; i < layers; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); fbs.push(f); } return { tex: t, size, fbs }; }
const sampCmp = gl.createSampler(), sampRaw = gl.createSampler();
for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(sampCmp, k, v);
for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(sampRaw, k, v);
const FSQ = 'out vec2 vUv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;vUv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray();
const fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// Vertex: position f32x3, normal i8x4, uv f32x2, colour+ao u8x4, misc u8x4 (layer, sway, rank, kind), offset f32x3, bones u8x4
const VS_BYTES = 48;
class Mesh {
  constructor(cap = 4096) { this.cap = cap; this.n = 0; this.buf = new ArrayBuffer(cap * VS_BYTES); this.f = new Float32Array(this.buf); this.i8 = new Int8Array(this.buf); this.u8 = new Uint8Array(this.buf); this.idx = []; this.parts = []; this.c = [.5, .5, .5]; this.layer = 11; this.ao = 1; this.sway = 0; this.rank = 0; this.kind = 0; this.m = null; this.st = []; }
  grow() { const b = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(b).set(this.u8); this.buf = b; this.cap *= 2; this.f = new Float32Array(b); this.i8 = new Int8Array(b); this.u8 = new Uint8Array(b); }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.m); const t = M4.trs([x, y, z], ry, rx, rz, s); this.m = this.m ? M4.mul(this.m, t) : t; return this; }
  pop() { this.m = this.st.pop(); return this; }
  mat(layer, r, g, b) { this.layer = layer; this.c = [r, g, b]; return this; }
  v(p, n, u, v, off, bone) { if (this.n >= this.cap) this.grow(); if (this.m) { p = M4.pt(this.m, p); n = nrm(M4.dir(this.m, n)); if (off) off = M4.dir(this.m, off); } const i = this.n++, f = i * 12, b = i * 48; this.f[f] = p[0]; this.f[f + 1] = p[1]; this.f[f + 2] = p[2]; this.i8[b + 12] = n[0] * 127; this.i8[b + 13] = n[1] * 127; this.i8[b + 14] = n[2] * 127; this.f[f + 4] = u; this.f[f + 5] = v; const c = this.c; this.u8[b + 24] = clamp(c[0]) * 255; this.u8[b + 25] = clamp(c[1]) * 255; this.u8[b + 26] = clamp(c[2]) * 255; this.u8[b + 27] = clamp(this.ao) * 255; this.u8[b + 28] = this.layer; this.u8[b + 29] = clamp(this.sway) * 255; this.u8[b + 30] = clamp(this.rank) * 255; this.u8[b + 31] = this.kind; if (off) { this.f[f + 8] = off[0]; this.f[f + 9] = off[1]; this.f[f + 10] = off[2]; } if (bone) this.u8.set(bone, b + 44); return i; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // flat quad a b c d, counter-clockwise from outside; uv in metres
  quad(a, b, c, d, us = 1, vs) { const n = nrm(cross(sub(b, a), sub(d, a))), w = len3(sub(b, a)) * us, h = len3(sub(d, a)) * (vs || us), o = (a[0] * 3.7 + a[2] * 1.3 + a[1]) % 1; const i = this.v(a, n, o, o); this.v(b, n, o + w, o); this.v(c, n, o + w, o + h); this.v(d, n, o, o + h); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  box(cx, cy, cz, w, h, d, us = 1) { const x = w / 2, y = h / 2, z = d / 2, P = (a, b, c) => [cx + a * x, cy + b * y, cz + c * z]; this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), us); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), us); this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), us); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), us); this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), us); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), us); return this; }
  // tube along a path; r may be a number, [r0,r1] or a function of 0..1
  tube(path, r, sides = 8, us = 1, wob = 0, cap = true) { const n = path.length, R = typeof r === 'function' ? r : Array.isArray(r) ? f => lerp(r[0], r[1], f) : () => r; let L = 0, base = this.n, pr = null; const sw = this.sway, sw1 = this.sway1 ?? sw; for (let i = 0; i < n; i++) { const d = nrm(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])); let a = pr ? nrm(sub(pr, mul(d, dot(pr, d)))) : basis(d)[0]; pr = a; const b = cross(d, a), f = i / (n - 1), rr = R(f); if (i) L += len3(sub(path[i], path[i - 1])); this.sway = lerp(sw, sw1, f); for (let s = 0; s <= sides; s++) { const q = s / sides * 2 * PI, x = add(mul(a, cos(q)), b, sin(q)), k = rr * (1 + wob * (noise3(cos(q) * 1.3 + 5, sin(q) * 1.3 + L * 2, base) - .5)); this.v(add(path[i], x, k), x, s / sides * max(.2, round(rr * 12) / 2) * us, L * us); } } this.sway = sw; for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const k = base + i * (sides + 1) + s, e = k + sides + 1; this.idx.push(k, k + 1, e, k + 1, e + 1, e); } if (cap) for (const [e, q] of [[0, -1], [n - 1, 1]]) { const d = nrm(sub(path[min(n - 1, e + 1)], path[max(0, e - 1)])), o = base + e * (sides + 1), c = this.v(path[e], mul(d, q), .5, .5); for (let s = 0; s < sides; s++) q > 0 ? this.idx.push(o + s, o + s + 1, c) : this.idx.push(o + s + 1, o + s, c); } return this; }
  cyl(x, y0, z, y1, r0, r1 = r0, sides = 10, us = 1) { return this.tube([[x, y0, z], [x, y1, z]], [r0, r1], sides, us); }
  // surface of revolution from [[radius, y], ...]
  lathe(x, y, z, prof, sides = 20, us = 1) { const base = this.n, n = prof.length; let L = 0; for (let i = 0; i < n; i++) { const a = prof[max(0, i - 1)], b = prof[min(n - 1, i + 1)], t = nrm([b[1] - a[1], -(b[0] - a[0]), 0]); if (i) L += hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); for (let s = 0; s <= sides; s++) { const q = s / sides * 2 * PI; this.v([x + cos(q) * prof[i][0], y + prof[i][1], z - sin(q) * prof[i][0]], [t[0] * cos(q), t[1], -t[0] * sin(q)], s / sides * us, L * us); } } for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const k = base + i * (sides + 1) + s, e = k + sides + 1; this.idx.push(k, k + 1, e, k + 1, e + 1, e); } return this; }
  // leaf card: anchored at p, spanning along and right vectors, bent normal n
  card(p, along, right, w, h, tile, n, ax = 0, ay = 0) { const u0 = (tile % 4) / 4 + .002, v0 = (tile >> 2) / 4 + .002, d = .246, i = this.n; for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) this.v(p, n, u0 + (a + .5) * d, v0 + b * d, add(mul(right, (a - ax) * w), along, (b - ay) * h)); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  upload(sortRank) {
    if (sortRank) { const T = []; for (let i = 0; i < this.idx.length; i += 3) T.push([this.u8[this.idx[i] * 48 + 30], this.idx[i], this.idx[i + 1], this.idx[i + 2]]); T.sort((a, b) => a[0] - b[0]); this.idx = new Uint32Array(T.length * 3); T.forEach((t, k) => { this.idx[k * 3] = t[1]; this.idx[k * 3 + 1] = t[2]; this.idx[k * 3 + 2] = t[3]; }); this.rankAt = new Uint32Array(257); let k = 0; for (let r = 0; r <= 256; r++) { while (k < T.length && T[k][0] < r) k++; this.rankAt[r] = k * 3; } }
    let r = 0; for (let i = 0; i < this.n; i++) { const f = i * 12; r = max(r, hypot(this.f[f] + this.f[f + 8], this.f[f + 1] + this.f[f + 9], this.f[f + 2] + this.f[f + 10])); } this.radius = r;
    this.count = this.idx.length; this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.buf, 0, this.n * 48), gl.STATIC_DRAW); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx instanceof Uint32Array ? this.idx : new Uint32Array(this.idx), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); const A = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 48, o); };
    A(0, 3, gl.FLOAT, false, 0); A(1, 4, gl.BYTE, true, 12); A(2, 2, gl.FLOAT, false, 16); A(3, 4, gl.UNSIGNED_BYTE, true, 24); A(4, 4, gl.UNSIGNED_BYTE, false, 28); A(5, 3, gl.FLOAT, false, 32); A(6, 4, gl.UNSIGNED_BYTE, false, 44);
    for (const l of [8, 9, 10]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null);
    this.tris = this.count / 3; this.buf = this.f = this.i8 = this.u8 = this.idx = null; return this;
  }
}
const bindInst = (buf, off) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(8 + i, 4, gl.FLOAT, false, 48, off + i * 16); };
