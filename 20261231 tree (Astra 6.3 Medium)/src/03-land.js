// The land's height (same numbers as glsl/land.glsl) and the textures every surface uses.
const landH = (x, z) => { const r2 = x * x + z * z, r = sqrt(r2); let h = -13 * (1 - exp(-r2 / 9800)); const f = smooth(90, 520, r); h += f * (26 + 24 * sin(x * .0061 + 1.3) * cos(z * .0053 + .4) + 13 * sin(x * .013 + z * .009 + 2) + 7 * sin(x * .021 - z * .017)); h += smooth(600, 1500, r) * (70 + 60 * sin(x * .0021 + .6) * sin(z * .0019 + 2.2)); return h + smooth(.8, 6, r) * (.10 * sin(x * .41 + .7) * sin(z * .37 + 1.9) + .05 * sin(x * .93 + z * .71) + .35 * sin(x * .083 + 1) * sin(z * .071)); };
const TX = {};
function bakeTextures() {
  TX.n = tex(128, 128, 'RGBA8', null, { depth3: 128, mip: 1, repeat: 1 }); slices(TX.n, k => { use(prog('', 'noise bake_noise3'), { uZ: (k + .5) / 128 }); triangle(); }); mipmaps(TX.n);
  const w = window.LITE ? 1024 : 2048, h = w * 2, A = target(w, h, ['RGBA8'], null, { mip: 1 }), Hh = target(w, h, ['RGBA16F']), B = target(w, h, ['RGBA8'], null, { mip: 1 });
  pass(A, 'noise bake_leaf', { uK: 0 }); pass(Hh, 'noise bake_leaf', { uK: 1 }); pass(B, 'bake_leafn', { tH: Hh.c[0], tA: A.c[0], uE: [1 / w, 1 / h] }); mipmaps(A.c[0]); mipmaps(B.c[0]); gl.deleteTexture(Hh.t); TX.leafA = A.c[0]; TX.leafB = B.c[0];
}
// Meshes: named attributes as [location, size, Float32Array]; instance attributes come from another buffer
function mesh(attrs, index) {
  const v = attrs.map(([l, n, a]) => [l, n, buffer(a)]), ib = buffer(index, gl.ELEMENT_ARRAY_BUFFER), type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, vaos = new Map();
  return { n: index.length, draw(inst, count, first = 0, n = index.length) {
    let va = vaos.get(inst || 0); if (!va) {
      va = gl.createVertexArray(); gl.bindVertexArray(va); for (const [l, k, b] of v) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst.b); for (let i = 0; i < inst.v4; i++) { gl.enableVertexAttribArray(8 + i); gl.vertexAttribPointer(8 + i, 4, gl.FLOAT, false, inst.v4 * 16, i * 16); gl.vertexAttribDivisor(8 + i, 1); } } vaos.set(inst || 0, va);
    }
    gl.bindVertexArray(va); const c = inst ? count ?? inst.count : count || 1; if (c < 1) return; gl.drawElementsInstanced(gl.TRIANGLES, n, type, first * (type === gl.UNSIGNED_INT ? 4 : 2), c); stat.tris += n / 3 * c;
  } };
}
const instances = (data, v4) => ({ b: buffer(data, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), v4, count: data.length / (v4 * 4), set(a, n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * v4 * 4); this.count = n; } });
// a grid of nx by ny cells: f(u, v) gives the vertex values
function grid(nx, ny, f) { const a = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) a.push(...f(i / nx, j / ny)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + 1, p + nx + 2, p, p + nx + 2, p + nx + 1); } return { a, ix }; }
