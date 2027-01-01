// The valley: its height (same numbers as glsl/land.glsl), baked noise and mountains, and small mesh helpers.
const LAKE = [-230, -250, 105], WATER = -5.0;
const landH = (x, z) => {
  const r = hypot(x, z); let h = 1.9 * sin(x * .021 + 1) * cos(z * .017 + .4) + 1.1 * sin(x * .043 - z * .031) + .35 * sin(x * .083 + 1) * sin(z * .071 + 2) + .10 * sin(x * .41 + .7) * sin(z * .37 + 1.9) + .05 * sin(x * .93 + z * .71);
  h += smooth(110, 620, r) * (20 + 22 * sin(x * .0061 + 1.3) * cos(z * .0053 + .4) + 12 * sin(x * .013 + z * .009 + 2) + 6 * sin(x * .021 - z * .017));
  const d = hypot(x - LAKE[0], z - LAKE[1]) + 9 * sin(x * .06) * cos(z * .05), b = WATER + clamp((d - LAKE[2]) * .05, -4, 40) + .10 * sin(x * .41 + .7) * sin(z * .37 + 1.9); return lerp(b, h, smooth(LAKE[2] + 6, LAKE[2] + 130, d));
};
const TX = {}, MTN = 7000;
function bakeTextures() {
  TX.n = tex(128, 128, 'RGBA8', null, { depth3: 128, mip: 1, repeat: 1 }); slices(TX.n, k => { use(prog('', 'noise bake_noise3'), { uZ: (k + .5) / 128 }); triangle(); }); mipmaps(TX.n);
  const n = window.LITE ? 512 : 1536, A = target(n, n, ['RGBA32F']), B = target(n, n, ['RGBA16F'], null, { mip: 1 }); pass(A, 'noise bake_mtn', { uK: 0, tH: TX.n, uE: 1 / n }); pass(B, 'noise bake_mtn', { uK: 1, tH: A.c[0], uE: 1 / n }); gl.deleteTexture(A.t); mipmaps(B.c[0]); TX.mtn = B.c[0];
}
// Meshes: named attributes as [location, size, Float32Array]; instance attributes come from another buffer
const stat = { tris: 0 };
function mesh(attrs, index) {
  const v = attrs.map(([l, n, a]) => [l, n, buffer(a)]), ib = buffer(index, gl.ELEMENT_ARRAY_BUFFER), type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, vaos = new Map();
  return { n: index.length, v, ib, draw(inst, count, first = 0, n = this.n) {
    let va = vaos.get(inst || 0); if (!va) {
      va = gl.createVertexArray(); gl.bindVertexArray(va); for (const [l, k, b] of v) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); for (let i = 0; i < inst.v4; i++) { gl.enableVertexAttribArray(8 + i); gl.vertexAttribPointer(8 + i, 4, gl.FLOAT, false, inst.v4 * 16, i * 16); gl.vertexAttribDivisor(8 + i, 1); } } vaos.set(inst || 0, va);
    }
    gl.bindVertexArray(va); const c = inst ? count ?? inst.count : count || 1; if (c < 1 || n < 1) return; gl.drawElementsInstanced(gl.TRIANGLES, n, type, first * (type === gl.UNSIGNED_INT ? 4 : 2), c); stat.tris += n / 3 * c;
  }, update(arrs, idx) { arrs.forEach((a, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, v[i][2]); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); }); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW); this.n = idx.length; } };
}
const instances = (data, v4) => ({ b: buffer(data, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), v4, count: data.length / (v4 * 4), cap: data.length, set(a, n) { if (n * v4 * 4 > this.cap) throw Error('instance buffer too small ' + n); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * v4 * 4); this.count = n; } });
function grid(nx, ny, f) { const a = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) a.push(...f(i / nx, j / ny)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + 1, p + nx + 2, p, p + nx + 2, p + nx + 1); } return { a, ix }; }
const sphereMesh = (nx, ny) => { const g = grid(nx, ny, (u, v) => { const a = u * PI * 2, b = v * PI; return [cos(a) * sin(b), cos(b), sin(a) * sin(b)]; }); return mesh([[0, 3, new Float32Array(g.a)]], new Uint32Array(g.ix)); };
const LAND = {};
function buildLand() {
  // near ground: rings around a centre that each shot chooses
  { const na = 280, nr = 230, g = [], ix = []; for (let j = 0; j <= nr; j++) { const r = j ? .012 * pow(900 / .012, (j - 1) / (nr - 1)) : 0; for (let i = 0; i <= na; i++) { const a = i / na * PI * 2 + (j % 2) * PI / na; g.push(r * cos(a), 0, r * sin(a)); } } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i; ix.push(p, p + na + 1, p + na + 2, p, p + na + 2, p + 1); } LAND.ground = mesh([[0, 3, new Float32Array(g)]], new Uint32Array(ix)); }
  // mountains: 32 wedges, only those in view are drawn
  { const w = 32, na = 30, nr = window.LITE ? 90 : 170, g = [], ix = []; LAND.wedge = []; for (let k = 0; k < w; k++) { const o = g.length / 3, f = ix.length; for (let j = 0; j <= nr; j++) { const r = 560 * pow(6600 / 560, j / nr); for (let i = 0; i <= na; i++) { const a = (k + i / na) / w * PI * 2; g.push(r * cos(a), 0, r * sin(a)); } } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const p = o + j * (na + 1) + i; ix.push(p, p + na + 1, p + na + 2, p, p + na + 2, p + 1); } LAND.wedge.push([(k + .5) / w * PI * 2, f, ix.length - f]); } LAND.mtn = mesh([[0, 3, new Float32Array(g)]], new Uint32Array(ix)); }
  LAND.quad = mesh([[0, 3, new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0])]], new Uint16Array([0, 1, 2, 0, 2, 3]));
}
