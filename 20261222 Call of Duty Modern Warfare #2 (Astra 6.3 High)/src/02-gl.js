// Thin WebGL2 layer: programs, textures, render targets, and a mesh builder.
// The picture is 1920 x 1080, full aperture 16:9.
const W = 1920, HH = 1080;
const canvas = document.getElementById('c'); canvas.width = 16; canvas.height = 16;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
canvas.addEventListener('webglcontextlost', () => { window.LOST = true; console.log('CONTEXT LOST'); });
const ANISO = gl.getExtension('EXT_texture_filter_anisotropic');
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DArrayShadow;precision highp sampler2D;\n';
function program(vs, fs, defs = '') {
  const p = gl.createProgram(), head = HEAD + defs.split(' ').filter(Boolean).map(d => '#define ' + d.replace('=', ' ') + '\n').join('');
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return [h, head + s]; });
  gl.linkProgram(p);
  const P = { p, u: null, check() { if (P.u) return P; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), ln = +(log.match(/0:(\d+)/) || [])[1]; console.log('SHADER ' + defs + ' ' + log + '\n' + s.split('\n').slice(max(0, ln - 2), ln + 1).join('\n')); } console.log('LINK ' + defs + ' ' + gl.getProgramInfoLog(p)); throw Error('shader ' + defs); } P.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); P.u[nm] = [gl.getUniformLocation(p, a.name), a.type, a.size]; } return P; } };
  return P;
}
function setU(P, name, v) {
  const u = P.u[name]; if (!u || v == null) return; const [l, t] = u;
  switch (t) {
    case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v);
  }
}
const use = (P, us = {}) => { P.check(); gl.useProgram(P.p); for (const k in us) if (P.u[k]) setU(P, k, us[k]); return P; };
function bindTex(unit, target, tex, sampler = null) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, tex); gl.bindSampler(unit, sampler); }
function tex2(w, h, fmt, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1, min: mn } = {}) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mn || filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
// target: fb has colour (+depth); fbc has the same colour without depth, for passes that read the depth texture
function target(w, h, fmt, depth) { const t = { w, h, tex: tex2(w, h, fmt) }; t.fbc = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbc); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); t.fb = t.fbc; if (depth) { t.depth = tex2(w, h, gl.DEPTH_COMPONENT24, { filter: gl.NEAREST }); t.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); } return t; }
function depthArray(size, layers, fmt = gl.DEPTH_COMPONENT24) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, size, size, layers); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); const fbs = []; for (let i = 0; i < layers; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); fbs.push(f); } return { tex: t, size, fbs }; }
const FSQ = 'out vec2 vUv;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;vUv=q;gl_Position=vec4(q*2.-1.,1.,1.);}';
const emptyVao = gl.createVertexArray();
const fsq = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// Material layers of the texture array and shading kinds
const MUD = 0, RUST = 1, PAINT = 2, CLOTH = 3, CONC = 4, POLY = 5, SKIN = 6, WEB = 7;
const K_PLAIN = 0, K_HULL = 1, K_EMIT = 2, K_GROUND = 3, K_GLASS = 4, K_TALLY = 5, K_NAME = 6;
// Vertex, 36 bytes: position f32x3, normal i8x4, uv f32x2, colour+ao u8x4, misc u8x4 (layer, kind, roughness scale, metal), bones u8x4
const VB = 36;
class Mesh {
  constructor(cap = 4096) { this.cap = cap; this.n = 0; this.alloc(cap); this.idx = []; this.c = [.5, .5, .5]; this.layer = RUST; this.ao = 1; this.kind = 0; this.rough = .5; this.metal = 0; this.bone = null; this.m = null; this.st = []; }
  alloc(cap) { const b = new ArrayBuffer(cap * VB); if (this.buf) new Uint8Array(b).set(this.u8); this.buf = b; this.cap = cap; this.f = new Float32Array(b); this.i8 = new Int8Array(b); this.u8 = new Uint8Array(b); }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.m); const t = M4.trs([x, y, z], ry, rx, rz, s); this.m = this.m ? M4.mul(this.m, t) : t; return this; }
  pushM(t) { this.st.push(this.m); this.m = this.m ? M4.mul(this.m, t) : t; return this; }
  pop() { this.m = this.st.pop(); return this; }
  // material: layer, linear colour multiplier (.5 = neutral), roughness scale (.5 = as texture), metal 0..1, kind
  mat(layer, r = .5, g = r, b = r, rough = .5, metal = 0, kind = 0) { this.layer = layer; this.c = [r, g, b]; this.rough = rough; this.metal = metal; this.kind = kind; return this; }
  v(p, n, u = 0, v = 0) { if (this.n >= this.cap) this.alloc(this.cap * 2); if (this.m) { p = M4.pt(this.m, p); n = nrm(M4.dir(this.m, n)); } const i = this.n++, f = i * 9, b = i * VB, c = this.c, q = this.u8; this.f[f] = p[0]; this.f[f + 1] = p[1]; this.f[f + 2] = p[2]; this.i8[b + 12] = n[0] * 127; this.i8[b + 13] = n[1] * 127; this.i8[b + 14] = n[2] * 127; this.f[f + 4] = u; this.f[f + 5] = v; q[b + 24] = clamp(c[0]) * 255; q[b + 25] = clamp(c[1]) * 255; q[b + 26] = clamp(c[2]) * 255; q[b + 27] = clamp(this.ao) * 255; q[b + 28] = this.layer; q[b + 29] = this.kind; q[b + 30] = clamp(this.rough) * 255; q[b + 31] = clamp(this.metal) * 255; if (this.bone) q.set(this.bone, b + 32); return i; }
  quad(a, b, c, d) { const n = nrm(cross(sub(b, a), sub(d, a))), i = this.v(a, n, 0, 0); this.v(b, n, 1, 0); this.v(c, n, 1, 1); this.v(d, n, 0, 1); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  // box with a small bevel, so edges catch the light
  box(cx, cy, cz, w, h, d, bev = Math.min(w, h, d) * .12) {
    const x = w / 2, y = h / 2, z = d / 2, e = Math.min(bev, x * .49, y * .49, z * .49), H = [x, y, z], C = [cx, cy, cz];
    if (e < .0004) e;
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w2 = (ax + 2) % 3, P = (a, b) => { const p = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = a * (H[u] - e); p[w2] = b * (H[w2] - e); return add(p, C); }; s > 0 ? this.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)) : this.quad(P(-1, -1), P(-1, 1), P(1, 1), P(1, -1)); }
    if (e > 0) for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, w2 = (ax + 2) % 3; for (const su of [-1, 1]) for (const sw of [-1, 1]) { const P = (a, k) => { const p = [0, 0, 0]; p[ax] = a * (H[ax] - e); p[u] = su * (H[u] - (k ? e : 0)); p[w2] = sw * (H[w2] - (k ? 0 : e)); return add(p, C); }; su * sw > 0 ? this.quad(P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)) : this.quad(P(1, 0), P(-1, 0), P(-1, 1), P(1, 1)); } }
    return this;
  }
  tube(path, r, sides = 8, cap = true) { const n = path.length, R = typeof r === 'function' ? r : Array.isArray(r) ? f => lerp(r[0], r[1], f) : () => r, base = this.n; let pr = null; for (let i = 0; i < n; i++) { const d = nrm(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])), a = pr ? nrm(sub(pr, mul(d, dot(pr, d)))) : basis(d)[0]; pr = a; const b = cross(d, a), rr = R(i / (n - 1)); for (let s = 0; s <= sides; s++) { const q = s / sides * 2 * PI, x = add(mul(a, cos(q)), b, sin(q)); this.v(add(path[i], x, rr), x, s / sides, i / n); } } for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const k = base + i * (sides + 1) + s, e = k + sides + 1; this.idx.push(k, k + 1, e, k + 1, e + 1, e); } if (cap) for (const [e, q] of [[0, -1], [n - 1, 1]]) { const d = mul(nrm(sub(path[min(n - 1, e + 1)], path[max(0, e - 1)])), q), a = basis(d)[0], b = cross(d, a), c = this.v(path[e], d), o = this.n, rr = R(e / (n - 1)); for (let s = 0; s <= sides; s++) { const w = s / sides * 2 * PI; this.v(add(add(path[e], a, cos(w) * rr), b, sin(w) * rr), d); } for (let s = 0; s < sides; s++) this.idx.push(o + s, o + s + 1, c); } return this; }
  cyl(x, y0, z, y1, r0, r1 = r0, sides = 12) { return this.tube([[x, y0, z], [x, y1, z]], [r0, r1], sides); }
  rod(a, b, r, sides = 8) { return this.tube([a, b], r, sides); }
  // parametric sheet, outward side given by the winding of (u, v); two = both sides
  sheet(nu, nv, fn, flip = false, tint) { const b = this.n, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v), a = sub(fn(min(1, u + e), v), fn(max(0, u - e), v)), c = sub(fn(u, min(1, v + e)), fn(u, max(0, v - e))); let n = nrm(cross(a, c)); if (flip) n = mul(n, -1); if (tint) tint(u, v, p); this.v(p, n, u, v); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i, q = k + nu + 1; flip ? this.idx.push(k, q, k + 1, k + 1, q, q + 1) : this.idx.push(k, k + 1, q, k + 1, q + 1, q); } return this; }
  // loft of superellipse sections along z: [z, half width, half height, centre y, exponent]
  loft(sec, seg = 28, cap = true) { const S = u => { const x = u * (sec.length - 1), i = min(sec.length - 2, floor(x)), f = x - i, g = f * f * (3 - 2 * f); return sec[i].map((v, k) => lerp(v, sec[i + 1][k], k === 0 ? f : lerp(f, g, .5))); }; const pt = (u, v) => { const s = S(u), a = v * 2 * PI, c = cos(a), d = sin(a), e = 2 / s[4]; return [sign(c) * pow(abs(c), e) * s[1], s[3] + sign(d) * pow(abs(d), e) * s[2], s[0]]; }; this.sheet((sec.length - 1) * 5, seg, pt, true); if (cap) for (const u of [0, 1]) { const s = S(u), n = [0, 0, u ? 1 : -1], c = this.v([0, s[3], s[0]], n), o = this.n; for (let i = 0; i <= seg; i++) this.v(pt(u, i / seg), n); for (let i = 0; i < seg; i++) u ? this.idx.push(c, o + i, o + i + 1) : this.idx.push(c, o + i + 1, o + i); } return this; }
  upload() {
    let r = 0; for (let i = 0; i < this.n; i++) { const f = i * 9; r = max(r, hypot(this.f[f], this.f[f + 1], this.f[f + 2])); } this.radius = r; this.count = this.idx.length;
    this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.buf, 0, this.n * VB), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    const A = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, VB, o); };
    A(0, 3, gl.FLOAT, false, 0); A(1, 4, gl.BYTE, true, 12); A(2, 2, gl.FLOAT, false, 16); A(3, 4, gl.UNSIGNED_BYTE, true, 24); A(4, 4, gl.UNSIGNED_BYTE, false, 28); A(5, 4, gl.UNSIGNED_BYTE, false, 32); gl.bindVertexArray(null);
    this.tris = this.count / 3; this.buf = this.f = this.i8 = this.u8 = this.idx = null; return this;
  }
}
