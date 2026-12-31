// Ground, grass, meadow flowers, far trees.
const FIELD = {};
function buildField() {
  const na = window.LITE ? 160 : 300, nr = window.LITE ? 170 : 270, g = [], ix = []; for (let j = 0; j <= nr; j++) { const r = j ? .004 * pow(2800 / .004, (j - 1) / (nr - 1)) : 0; for (let i = 0; i <= na; i++) { const a = i / na * PI * 2 + (j % 2) * PI / na; g.push(r * cos(a), 0, r * sin(a)); } } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i; ix.push(p, p + na + 1, p + na + 2, p, p + na + 2, p + 1); }
  FIELD.ground = mesh([[0, 3, new Float32Array(g)]], new Uint32Array(ix));
  // tiles of grass: size of tile, blades, joints, blade width, from, to
  const r = Rng(9); FIELD.tiles = [[1, 900, 4, .0030, -1, 6.5], [2, 1300, 2, .0052, 6.0, 21], [5, 1700, 1, .013, 19.5, 80]].map(([S, n, seg, w, a, b]) => {
    const A = [], B = [], I = []; for (let i = 0; i < n; i++) { const x = r(), z = r(), h = r.r(.10, .30) * (r() < .12 ? 1.45 : 1), q = r(), an = r() * 6.28, o = A.length / 4; for (let k = 0; k <= seg; k++) { const t = k / seg; if (k === seg) { A.push(x, z, h, q); B.push(1, 0, an); } else for (const s of [-1, 1]) { A.push(x, z, h, q); B.push(t, s, an); } } for (let k = 0; k < seg; k++) { const p = o + k * 2; if (k === seg - 1) I.push(p, p + 1, p + 2); else I.push(p, p + 1, p + 3, p, p + 3, p + 2); } }
    return { S, w, a, b, m: mesh([[0, 4, new Float32Array(A)], [1, 3, new Float32Array(B)]], new Uint32Array(I)), inst: instances(new Float32Array(4 * 9000), 4 / 4), buf: new Float32Array(4 * 9000) };
  });
  // meadow flowers
  const D = [], DI = [], N = 10; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, o = D.length / 4; for (const [v, s] of [[.22, -.5], [.22, .5], [.75, 1.1], [1, 0], [.75, -1.1]]) D.push(a, v, s, 0); DI.push(o, o + 1, o + 2, o, o + 2, o + 4, o + 4, o + 2, o + 3); } { const o = D.length / 4; D.push(0, 0, 0, 1); for (let i = 0; i < 8; i++) D.push(i / 8 * 6.2832, 1, 0, 1); for (let i = 0; i < 8; i++) DI.push(o, o + 1 + i, o + 1 + (i + 1) % 8); const p = D.length / 4; for (const v of [0, 1]) for (const s of [-1, 1]) D.push(0, v, s, 2); DI.push(p, p + 1, p + 3, p, p + 3, p + 2); }
  const P = []; for (let i = 0; i < 26000 && P.length < 4 * 9000; i++) { const d = 1.3 + 46 * pow(r(), .62), a = r() * 6.2832, x = d * cos(a), z = d * sin(a); if (noise2(x * .22 + 5, z * .22) * .6 + noise2(x * .9, z * .9 + 3) * .4 < .48) continue; P.push(x, z, r.r(.16, .34), r()); }
  FIELD.daisy = mesh([[0, 4, new Float32Array(D)]], new Uint16Array(DI)); FIELD.daisies = instances(new Float32Array(P), 1);
  // far trees: single ones, hedges along field borders, woods on the hills
  const Q = [], put = (x, z, s) => { if (hypot(x, z) > 34) Q.push([x, z, s, r()]); };
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 55 + 190 * r(); put(d * cos(a), d * sin(a), r.r(7, 12)); }
  for (let k = 0; k < 30; k++) { const a = r() * 6.28, d = r.r(120, 620), b = r() * 6.28, L = r.r(40, 190); for (let t = 0; t < L; t += r.r(4, 8)) put(d * cos(a) + cos(b) * t + 6 * sin(t * .05), d * sin(a) + sin(b) * t, r.r(5, 11)); }
  for (let i = 0; i < 5200; i++) { const a = r() * 6.28, d = 260 + 1000 * pow(r(), .8), x = d * cos(a), z = d * sin(a); if (fbm(x * .006 + 3, z * .006, 3) > .56) put(x, z, r.r(9, 16)); }
  FIELD.wild = Q.slice(); for (let i = 0, k = 0; i < 9000 && k < 1100; i++) { const a = r() * 6.28, d = 19 + 335 * pow(r(), .75), x = d * cos(a), z = d * sin(a); if (Q.some(q => hypot(q[0] - x, q[1] - z) < 6.5)) continue; Q.push([x, z, r.r(7.5, 11), r()]); k++; } FIELD.trees = Q; FIELD.imp = instances(new Float32Array(Q.length * 4), 1); FIELD.quad = mesh([[0, 3, new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0])]], new Uint16Array([0, 1, 2, 0, 2, 3]));
}
function gatherGrass(planes, eye) {
  for (const T of FIELD.tiles) { const S = T.S, R = T.b, x0 = floor((eye[0] - R) / S), x1 = floor((eye[0] + R) / S), z0 = floor((eye[2] - R) / S), z1 = floor((eye[2] + R) / S); let n = 0; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const cx = (i + .5) * S, cz = (j + .5) * S, d = hypot(cx - eye[0], cz - eye[2]), h = S * .72; if (d - h > T.b || d + h < T.a) continue; const y = landH(cx, cz); let ok = true; for (const p of planes) if (p[0] * cx + p[1] * y + p[2] * cz + p[3] < -h - .4) { ok = false; break; } if (!ok || n >= 9000) continue; T.buf.set([i * S, j * S, floor(hash(i, j, 3) * 4), 1], n * 4); n++; } T.inst.set(T.buf, n); }
}
function gatherTrees(planes, eye, keep = 1, near = 0, grove = 0) { const Q = grove ? FIELD.trees : FIELD.wild, o = []; for (const q of Q) { const y = landH(q[0], q[1]), r = q[2]; let ok = q[3] < keep && hypot(q[0] - eye[0], q[1] - eye[2]) > near; for (const p of planes) if (p[0] * q[0] + p[1] * (y + r / 2) + p[2] * q[1] + p[3] < -r) { ok = false; break; } if (ok) o.push([...q, hypot(q[0] - eye[0], q[1] - eye[2])]); } o.sort((a, b) => a[4] - b[4]); const a = new Float32Array(o.length * 4); o.forEach((q, i) => a.set(q.slice(0, 4), i * 4)); FIELD.imp.set(a, o.length); }
// pictures of two trees in four seasons, for the distance
function bakeFarTrees() {
  const n = 768, A = tex(n, n, 'RGBA8', null, { layers: 8, mip: 1 }), B = tex(n, n, 'RGBA8', null, { layers: 8, mip: 1 }), z = tex(n, n, 'D32', null, { near: 1 }), fb = gl.createFramebuffer(), f = [0, 0, -1], x = [1, 0, 0], y = [0, 1, 0];
  for (let k = 0; k < 8; k++) {
    const set = k >> 1, a = k % 2 ? 2.1 : .3, m = M4.mul(M4.ortho(4.9, 4.9, 0, 40), M4.view([0, 4.75, 20], x, y, f)); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, A.t, 0, k); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, B.t, 0, k); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, n, n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const U = { ...BLANK, uVP: m, uCam: [0, 4.75, 400], uAt: [0, 0, 0, a], uAge: 1, uIV: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), uSea: [[1, 0, 0, 0], [1, 1, 0, 0], [0, 0, 1.1, 0], [0, 0, 1.1, 0]][set], uBloom: [set === 2 ? 1 : 0, 0, .3, 0] };
    drawTree({ all: 1 }, U, 'IMP', { leaves: set < 2, bloom: set === 2, fruit: 0 });
  }
  gl.disable(gl.DEPTH_TEST); mipmaps(A); mipmaps(B); TX.impA = A; TX.impN = B; gl.deleteTexture(z.t);
}
