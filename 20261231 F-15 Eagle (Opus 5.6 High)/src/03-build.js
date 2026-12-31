// Mesh builder for the aircraft: smooth patches with hard edges between them, moving parts, and a baked "how much sky can this point see".
// Aircraft space: x to the side, y up, z forward, metres. Stations s run from the nose tip backwards: z = ORG - s.
const MAT = { top: 0, bottom: 1, side: 2, glass: 3, metal: 4, duct: 5, black: 6, helmet: 7, visor: 8, suit: 9, missile: 10, seeker: 11, bay: 12, hot: 13, frame: 14, lamp: 15, petal: 16, petalin: 17, cloth: 18, vest: 19, strap: 20, rubber: 21, plate: 22, screen: 23, patch: 24, skin: 25, seat: 26 };
class Hull {
  constructor() { this.P = []; this.N = []; this.T = []; this.M = []; this.I = []; this.patches = []; }
  // fn(u, v) -> [x, y, z]; o: mat, part, uv(p, u, v), mirror (part id on the other side), ext = the function continues past its edges
  grid(fn, nu, nv, o = {}) {
    const mk = sx => {
      const base = this.P.length / 3, e = 1e-3, first = base; const lo = o.ext ? -1 : 0, hi = o.ext ? 2 : 1;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = (o.eu ? o.eu(i / nu) : i / nu), v = (o.ev ? o.ev(j / nv) : j / nv), p = fn(u, v), g = (a, b, c, d) => sub(fn(clamp(a, lo, hi), clamp(b, o.sym ? -1 : lo, hi)), fn(clamp(c, lo, hi), clamp(d, o.sym ? -1 : lo, hi)));
        let du = g(u + e, v, u - e, v), dv = g(u, v + e, u, v - e);
        if (len3(du) < 1e-6) { const w = clamp(v < .5 ? v + .02 : v - .02); du = sub(fn(clamp(u + e, lo, hi), w), fn(clamp(u - e, lo, hi), w)); } if (len3(dv) < 1e-6) { const w = clamp(u < .5 ? u + .02 : u - .02); dv = sub(fn(w, clamp(v + e, lo, hi)), fn(w, clamp(v - e, lo, hi))); }
        const n = nrm(cross(du, dv)), t = o.uv ? o.uv(p, u, v) : [ORG - p[2], abs(p[0])]; this.P.push(p[0] * sx, p[1], p[2]); this.N.push(n[0] * sx, n[1], n[2], 1); this.T.push(t[0], t[1]); this.M.push(o.mat ?? 0, sx < 0 ? (o.mirror ?? o.part ?? 0) : (o.part ?? 0), o.inner ? 1 : 0, 0);
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; this.I.push(a, b, a + 1, a + 1, b, b + 1); }
      this.patches.push([first, this.P.length / 3, o.mat ?? 0]);
    };
    mk(1); if (o.mirror !== undefined) mk(-1); return this;
  }
  quad(a, b, c, d, o) { return this.grid((u, v) => mix3(mix3(a, b, u), mix3(d, c, u), v), 1, 1, o); }
  box(c, h, o) { const [x, y, z] = c, [a, b, d] = h, q = (i, j, k) => [x + i * a, y + j * b, z + k * d]; for (const s of [-1, 1]) { this.quad(q(s, -1, -1), q(s, 1, -1), q(s, 1, 1), q(s, -1, 1), o); this.quad(q(-1, s, -1), q(1, s, -1), q(1, s, 1), q(-1, s, 1), o); this.quad(q(-1, -1, s), q(1, -1, s), q(1, 1, s), q(-1, 1, s), o); } return this; }
  // tube through rings: at(u) -> { c: [x, y, z], rx, ry, e }, e = roundness (2 = ellipse, higher = boxy)
  tube(at, nu, nv, o = {}) { const arcs = o.arcs || [[0, 1, o.mat ?? 0]]; for (const [a, b, mat] of arcs) this.grid((u, v) => { const r = at(clamp(u)), t = lerp(a, b, v) * 2 * PI, c = cos(t), s = sin(t), k = 2 / (r.e || 2); return [r.c[0] + r.rx * sign(c) * pow(abs(c), k), r.c[1] + r.ry * sign(s) * pow(abs(s), k), r.c[2]]; }, nu, max(2, round(nv * (b - a))), { ...o, mat, ext: true }); return this; }
  // thin lifting surface. d: le(v), te(v) stations, at(s, v) -> middle surface point, n = thickness direction, th(v) = thickness
  foil(d, c0, c1, v0, v1, o) {
    const prof = c => pow(max(c, 0), .6) * pow(max(1 - c, 0), .92) / .362, pt = (c, v, k) => { const s = lerp(d.le(v), d.te(v), c); return add(d.at(s, v), d.n, k * .5 * d.th(v, c) * prof(c) + k * .004); }, C = u => lerp(c0, c1, u), VV = v => lerp(v0, v1, v), ec = u => c0 === 0 ? u * u * .6 + u * .4 : u;
    for (const k of [1, -1]) this.grid((u, v) => pt(C(u), VV(v), k), o.nc || 16, o.nv || 14, { ...o, inner: k < 0, eu: ec, mat: k > 0 ? o.mat : (o.mat2 ?? o.mat), uv: (p, u, v) => o.uvf(p, lerp(d.le(VV(v)), d.te(VV(v)), C(u)), VV(v)) });
    const w = { ...o, uv: (p, u, v) => [0, 0], mat: MAT.metal, }; for (const c of [c0, c1]) if (c > 0 && c < 1) this.grid((u, v) => pt(c, VV(u), v * 2 - 1), 8, 1, w); for (const v of [v0, v1]) this.grid((u, q) => pt(C(u), v, q * 2 - 1), 10, 1, { ...o, uv: p => o.uvf(p, d.le(v) + .05, v) });
    return this;
  }
  // closed organic shapes: f(x, y, z) = distance to the surface, meshed on a grid of step q ("surface nets"); mat may be a function of the point
  field(f, lo, hi, q, o = {}) {
    const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / q) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => (k * ny + j) * nx + i, B = 6;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f(lo[0] + (i + B / 2) * q, lo[1] + (j + B / 2) * q, lo[2] + (k + B / 2) * q); if (abs(c) > q * B * 1.25 + .012) { if (c < 0) for (let c_ = k; c_ < min(nz, k + B); c_++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) D[id(a, b, c_)] = -9; continue; } for (let c_ = k; c_ < min(nz, k + B); c_++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) D[id(a, b, c_)] = f(lo[0] + a * q, lo[1] + b * q, lo[2] + c_ * q); }
    const base = this.P.length / 3, V_ = new Int32Array(nx * ny * nz).fill(-1); let cnt = 0; const E = 1.2e-3, C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let s = 0; const d = C.map(c => D[id(i + c[0], j + c[1], k + c[2])]); for (const x of d) if (x < 0) s++; if (!s || s === 8) continue; let X = 0, Y = 0, Z_ = 0, m = 0; for (const [a, b] of ED) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]); X += lerp(C[a][0], C[b][0], t); Y += lerp(C[a][1], C[b][1], t); Z_ += lerp(C[a][2], C[b][2], t); m++; }
      let p = [lo[0] + (i + X / m) * q, lo[1] + (j + Y / m) * q, lo[2] + (k + Z_ / m) * q]; const g = (x, y, z) => nrm([f(x + E, y, z) - f(x - E, y, z), f(x, y + E, z) - f(x, y - E, z), f(x, y, z + E) - f(x, y, z - E)]); let nn = g(...p); const dd = f(...p); if (abs(dd) < q) p = add(p, nn, -dd * .9); nn = g(...p); V_[id(i, j, k)] = base + cnt++; const w = o.place ? o.place(p) : p, w2 = o.place ? nrm(sub(o.place(add(p, nn, 1e-3)), w)) : nn; this.P.push(...w); this.N.push(...w2, 1); const t = o.uv ? o.uv(p, nn) : [p[0], p[1]]; this.T.push(t[0], t[1]); this.M.push(typeof o.mat === 'function' ? o.mat(p, nn) : o.mat, typeof o.part === 'function' ? o.part(p) : o.part ?? 0, 0, 0); }
    const Q = (a, b, c, d, fl) => { const v = [a, b, c, d].map(x => V_[x]); if (v.some(x => x < 0)) return; fl ? this.I.push(v[0], v[1], v[2], v[2], v[1], v[3]) : this.I.push(v[0], v[2], v[1], v[1], v[2], v[3]); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; if (a !== D[id(i + 1, j, k)] < 0) Q(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j - 1, k), id(i, j, k), a); if (a !== D[id(i, j + 1, k)] < 0) Q(id(i - 1, j, k - 1), id(i, j, k - 1), id(i - 1, j, k), id(i, j, k), !a); if (a !== D[id(i, j, k + 1)] < 0) Q(id(i - 1, j - 1, k), id(i, j - 1, k), id(i - 1, j, k), id(i, j, k), a); }
    this.patches.push([base, this.P.length / 3, -1]); return this;
  }
  // box with rounded edges
  rbox(c, hf, r, o = {}) { const T = o.turn || (p => p); for (const [a, b, d] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const n = 7, K = [0, .02, .1, .5, .9, .98, 1], w = i => { const k = clamp(i) * (n - 1), j = min(n - 2, floor(k)); return lerp(K[j], K[j + 1], k - j) * 2 - 1; }; this.grid((u, v) => { const e = [0, 0, 0]; e[a] = s * hf[a]; const ea = (x, H) => { const q = r * 1.0, k = clamp(x) * 6; const L = [-H, -H + q * .35, -H + q, 0, H - q, H - q * .35, H], j = min(5, floor(k)); return lerp(L[j], L[j + 1], k - j); }; e[b] = ea(u, hf[b]); e[d] = ea(v, hf[d]); const inn = e.map((x, i) => clamp(x, -hf[i] + r, hf[i] - r)), m = sub(e, inn), l = len3(m) || 1; return T(add(add(c, inn), m, r / l)); }, 6, 6, { ...o, uv: o.uv ? o.uv : () => [0, 0] }); } return this; }
  get count() { return this.P.length / 3; }
  async finish(half, name) {
    const n = this.count, P = this.P, N = this.N, S = half * 1.08, SZ = 384, T = target(SZ, SZ, gl.RGBA32F, true, { filter: gl.NEAREST }), pr = program('layout(location=0)in vec3 aP;uniform mat4 uVP;out float z;void main(){gl_Position=uVP*vec4(aP,1.);z=gl_Position.z;}', 'in float z;out vec4 o;void main(){o=vec4(z);}');
    const vb = gl.createBuffer(), ib = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    const solid = []; { let q = 0; for (let i = 0; i < this.I.length; i += 3) { const m = this.M[this.I[i] * 4]; if (m !== MAT.glass) solid.push(this.I[i], this.I[i + 1], this.I[i + 2]); } } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(solid), gl.STATIC_DRAW);
    let hs = 7; for (const L of [P, this.T, this.M]) for (let i = 0; i < L.length; i++) hs = Math.imul(hs ^ round(L[i] * 4096), 16777619) >>> 0; const key = `/cache/${name}-${hs}`, keep = name && !window.NOCACHE, old = keep && await fetch(key); if (old && old.ok) { this.N = new Float32Array(await old.arrayBuffer()); } else {
    const A = new Float32Array(n), B = new Float32Array(n), WA = new Float32Array(n), WB = new Float32Array(n), buf = new Float32Array(SZ * SZ * 4), K = 90;
    for (let i = 0; i < K; i++) {
      const y = 1 - 2 * (i + .5) / K, r = sqrt(1 - y * y), a = i * 2.39996, d = [r * cos(a), y, r * sin(a)], f = mul(d, -1), [rr, u] = basis(f), m = M4.mul(M4.ortho(S, S, 0, 2 * S), M4.view(mul(d, S), rr, u, f));
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, SZ, SZ); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(9, 9, 9, 9); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(pr, { uVP: m }); gl.bindVertexArray(va); gl.drawElements(gl.TRIANGLES, solid.length, gl.UNSIGNED_INT, 0); gl.readPixels(0, 0, SZ, SZ, gl.RGBA, gl.FLOAT, buf);
      for (let q = 0; q < n; q++) { const nx = N[q * 4], ny = N[q * 4 + 1], nz = N[q * 4 + 2], c = nx * d[0] + ny * d[1] + nz * d[2], k = c > 0 ? 1 : -1, w = abs(c), e = half * .0048 * k, p = [P[q * 3] + nx * e, P[q * 3 + 1] + ny * e, P[q * 3 + 2] + nz * e], X = clamp(floor((dot(p, rr) / S * .5 + .5) * SZ), 0, SZ - 1), Y = clamp(floor((dot(p, u) / S * .5 + .5) * SZ), 0, SZ - 1), z = -dot(p, d) / S, v = z <= buf[(Y * SZ + X) * 4] + half * .0048 / S ? w : 0; if (k > 0) { A[q] += v; WA[q] += w; } else { B[q] += v; WB[q] += w; } }
      if (i % 12 === 11) await nextTick();
    }
    for (const [a, b, m] of this.patches) { let x = 0, y = 0; if (m < 0) { for (let q = a; q < b; q++) N[q * 4 + 3] = clamp(A[q] / WA[q]); continue; } for (let q = a; q < b; q++) { x += A[q] / WA[q]; y += B[q] / WB[q]; } const fl = y > x; for (let q = a; q < b; q++) { if (fl) for (let k = 0; k < 3; k++) N[q * 4 + k] *= -1; N[q * 4 + 3] = clamp(fl ? B[q] / WB[q] : A[q] / WA[q]); } }
    if (keep) await fetch(key, { method: 'POST', body: new Float32Array(N) }); }
    gl.deleteFramebuffer(T.fb); gl.deleteTexture(T.tex); gl.deleteProgram(pr.p);
    const o = new ArrayBuffer(n * 32), f = new Float32Array(o), s = new Int16Array(o), u8 = new Uint8Array(o); for (let q = 0; q < n; q++) { for (let k = 0; k < 3; k++) f[q * 8 + k] = P[q * 3 + k]; for (let k = 0; k < 4; k++) { s[q * 16 + 6 + k] = round(clamp(this.N[q * 4 + k], -1, 1) * 32767); u8[q * 32 + 20 + k] = this.M[q * 4 + k]; } f[q * 8 + 6] = this.T[q * 2]; f[q * 8 + 7] = this.T[q * 2 + 1]; }
    if (window.KEEP && name === 'eagle') window.MESH = { f: f.slice(), s: s.slice(), u8: u8.slice(), n };
    // glass goes into its own range at the end of the index list, because it is drawn last
    const gls = []; for (let i = 0; i < this.I.length; i += 3) if (this.M[this.I[i] * 4] === MAT.glass) gls.push(this.I[i], this.I[i + 1], this.I[i + 2]);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, o, gl.STATIC_DRAW); this.vao = va; gl.bindVertexArray(va); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([...solid, ...gls]), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.SHORT, true, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 32, 20); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 32, 24); gl.bindVertexArray(null);
    if (window.MESH && name === 'eagle' && !window.MESH.I) Object.assign(window.MESH, { I: new Uint32Array([...solid, ...gls]), ns: solid.length }); this.ns = solid.length; this.ng = gls.length; this.tris = (this.ns + this.ng) / 3; this.P = this.N = this.T = this.M = this.I = null; return this;
  }
  draw(glass) { gl.bindVertexArray(this.vao); if (glass) { if (this.ng) gl.drawElements(gl.TRIANGLES, this.ng, gl.UNSIGNED_INT, this.ns * 4); } else gl.drawElements(gl.TRIANGLES, this.ns, gl.UNSIGNED_INT, 0); stat.tris += (glass ? this.ng : this.ns) / 3; stat.calls++; }
}
const ORG = 9.8, Z = s => ORG - s, TAN42 = tan(42 * PI / 180), TAN17 = tan(17 * PI / 180), HULLS = {};
// matrix that turns a part about an axis through point p
const hinge = (p, ax, a) => { const c = cos(a), s = sin(a), [x, y, z] = nrm(ax), t = 1 - c, m = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1], q = [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; m[12] = p[0] - q[0]; m[13] = p[1] - q[1]; m[14] = p[2] - q[2]; return new Float32Array(m); };
