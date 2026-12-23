// Geometry builder: everything ends up in merged buffers with (position, normal, uv, colour, material) and optional bone weights.
const hexRGB = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const S = (l, c, r = .7, s = 0, e = 0) => ({ l, c: hexRGB(c), r, s, e });   // layer, colour, roughness, snow, emissive
class Builder {
  constructor(bones = false) { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.b = bones ? [] : null; this.mat = new Matrix4(); this.stack = []; this.bone = [0, 0, 0]; this.boneFn = null; this._nm = new Matrix3(); this.uvk = 1; }
  push(m) { this.stack.push(this.mat.clone()); this.mat.multiply(m); return this; }
  pop() { this.mat = this.stack.pop(); return this; }
  at(x, y, z, ry = 0, fn, rx = 0, rz = 0, s = 1) { this.push(new Matrix4().compose(V3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), V3(s, s, s))); fn(this); return this.pop(); }
  vert(x, y, z, nx, ny, nz, u, v, st, sh = 1) {
    const e = this.mat.elements; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    let a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz; const l = 1 / (Math.hypot(a, b, c) || 1); this.n.push(a * l, b * l, c * l);
    this.u.push(u, v); this.c.push(st.c[0] * sh, st.c[1] * sh, st.c[2] * sh); this.m.push(st.l / 255, st.r, st.e || 0, st.s || 0);
    if (this.b) { const q = this.boneFn ? this.boneFn(x, y, z) : this.bone; this.b.push(q[0], q[1], q[2]); }
  }
  // flat quad a-b-c-d counter-clockwise; uv given or projected
  quad(a, b, c, d, st, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nx * nx + ny * ny + nz * nz < 1e-14) { const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; }
    const q = [a, b, c, a, c, d], U0 = uv ? [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]] : null;
    for (let i = 0; i < 6; i++) { const p = q[i], t = U0 ? U0[i] : this.proj(p, nx, ny, nz, st.l); this.vert(p[0], p[1], p[2], nx, ny, nz, t[0], t[1], st); }
  }
  proj(p, nx, ny, nz, l) { const k = LSCALE[l] * this.uvk, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); return ay > ax && ay > az ? [p[0] * k, p[2] * k] : ax > az ? [p[2] * k, p[1] * k] : [p[0] * k, p[1] * k]; }
  // axis aligned box by min/max; skip is a string of faces to leave out: x X y Y z Z
  box(x0, y0, z0, x1, y1, z1, st, skip = '') {
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], st);
    if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], st);
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], st);
    if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], st);
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], st);
    if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], st);
    return this;
  }
  cbox(x, y, z, w, h, d, st, skip) { return this.box(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, st, skip); }
  // box with chamfered edges
  bbox(x, y, z, w, h, d, st, b = .01) {
    const X = w / 2, Y = h / 2, Z = d / 2, xi = X - b, yi = Y - b, zi = Z - b, o = (a, c, e) => [x + a, y + c, z + e];
    for (const s of [1, -1]) {
      const f = (a, c, e, g) => s > 0 ? this.quad(a, c, e, g, st) : this.quad(g, e, c, a, st);
      f(o(s * X, -yi, zi), o(s * X, -yi, -zi), o(s * X, yi, -zi), o(s * X, yi, zi)); f(o(-xi, s * Y, zi), o(xi, s * Y, zi), o(xi, s * Y, -zi), o(-xi, s * Y, -zi)); f(o(-xi, -yi, s * Z), o(xi, -yi, s * Z), o(xi, yi, s * Z), o(-xi, yi, s * Z));
      for (const t of [1, -1]) {
        const g = (a, c, e, h2) => s * t > 0 ? this.quad(a, c, e, h2, st) : this.quad(h2, e, c, a, st);
        g(o(s * X, t * yi, zi), o(s * X, t * yi, -zi), o(s * xi, t * Y, -zi), o(s * xi, t * Y, zi)); g(o(s * xi, -yi, t * Z), o(s * X, -yi, t * zi), o(s * X, yi, t * zi), o(s * xi, yi, t * Z)); g(o(-xi, s * yi, t * Z), o(xi, s * yi, t * Z), o(xi, s * Y, t * zi), o(-xi, s * Y, t * zi));
        for (const q of [1, -1]) { const a = o(s * X, t * yi, q * zi), c = o(s * xi, t * Y, q * zi), e = o(s * xi, t * yi, q * Z); if (s * t * q > 0) this.quad(a, c, e, e, st); else this.quad(e, c, a, a, st); }
      }
    } return this;
  }
  geo(g, st) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position.array, n = q.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { const t = this.proj([p[i], p[i + 1], p[i + 2]], n[i], n[i + 1], n[i + 2], st.l); this.vert(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], t[0], t[1], st); } return this; }
  cyl(x, y, z, r0, r1, h, st, seg = 12, axis = 'y', open = false) { return this.at(x, y, z, 0, b => b.geo(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), st), axis === 'z' ? PI / 2 : 0, axis === 'x' ? PI / 2 : 0); }
  sph(x, y, z, rx, ry, rz, st, a = 12, b = 8) { const g = new THREE.SphereGeometry(1, a, b); g.scale(rx, ry, rz); g.computeVertexNormals(); return this.at(x, y, z, 0, q => q.geo(g, st)); }
  torus(x, y, z, r, t, st, a = 6, b = 16, rx = 0, ry = 0) { return this.at(x, y, z, ry, q => q.geo(new THREE.TorusGeometry(r, t, a, b), st), rx); }
  // extrude an x-y outline along z (centred), with bevel and creased normals
  ext(pts, depth, bevel, st, crease = .6, seg = 1, holes) {
    const sh = new THREE.Shape(pts.map(p => new Vector2(p[0], p[1]))); if (holes) for (const h of holes) sh.holes.push(new THREE.Path(h.map(p => new Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 6 }); g.translate(0, 0, -(depth / 2 - bevel)); creased(g, crease); return this.geo(g, st);
  }
  // tube through rings {x,y,z,rx,rz,(w)} mostly along y, elliptical sections; caps closed
  loft(rings, st, seg = 10, pw = 2, stFn) {
    const pt = (r, a) => { const c = Math.cos(a), s = Math.sin(a), q = 2 / pw; return [r[0] + Math.sign(c) * Math.pow(Math.abs(c), q) * r[3], r[1], r[2] + Math.sign(s) * Math.pow(Math.abs(s), q) * r[4]]; };
    const P = rings.map(r => [...Array(seg)].map((_, i) => pt(r, i / seg * TAU))), Nn = P.map((ring, j) => ring.map((p, i) => {
      const a = ring[(i + 1) % seg], b = ring[(i + seg - 1) % seg], u = P[Math.min(j + 1, P.length - 1)][i], d = P[Math.max(j - 1, 0)][i];
      const tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2], wx = u[0] - d[0], wy = u[1] - d[1], wz = u[2] - d[2]; let nx = wy * tz - wz * ty, ny = wz * tx - wx * tz, nz = wx * ty - wy * tx; const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }));
    const up = rings[rings.length - 1][1] > rings[0][1] ? 1 : -1, k = LSCALE[st.l] * this.uvk;
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < seg; i++) { const i2 = (i + 1) % seg, s2 = stFn ? stFn(j, i) : st, f = (a, b) => { const p = P[a][b % seg], n = Nn[a][b % seg]; this.vert(p[0], p[1], p[2], n[0] * up, n[1] * up, n[2] * up, b / seg * TAU * .5 * (rings[a][3] + rings[a][4]) * k, p[1] * k, s2); }; const o = up > 0 ? [[j, i], [j + 1, i + 1], [j, i + 1], [j, i], [j + 1, i], [j + 1, i + 1]] : [[j, i], [j, i + 1], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j + 1, i]]; for (const q of o) f(q[0], q[1]); }
    for (const [j, d] of [[0, -up], [P.length - 1, up]]) { const c = rings[j]; for (let i = 0; i < seg; i++) { const a = P[j][i], b = P[j][(i + 1) % seg], cc = [c[0], c[1], c[2]]; for (const p of d > 0 ? [cc, b, a] : [cc, a, b]) this.vert(p[0], p[1], p[2], 0, d, 0, p[0] * k, p[2] * k, st); } }
    return this;
  }
  // round tube through arbitrary points with a radius at each
  tube(pts, rad, st, seg = 8, cap = true) {
    const P = pts.map(p => V3(...p)), T = P.map((p, i) => P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize()); let nrm = Math.abs(T[0].y) < .9 ? V3(0, 1, 0) : V3(1, 0, 0); const k = LSCALE[st.l] * this.uvk; let len = 0;
    const R = P.map((p, i) => { nrm = nrm.clone().addScaledVector(T[i], -nrm.dot(T[i])).normalize(); const bi = T[i].clone().cross(nrm), r = Array.isArray(rad) ? rad[i] : rad; if (i) len += p.distanceTo(P[i - 1]); const L0 = len; return [...Array(seg)].map((_, j) => { const a = j / seg * TAU, n = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(bi, Math.sin(a)); return { p: p.clone().addScaledVector(n, r), n, u: j / seg * TAU * r * k, v: L0 * k }; }); });
    const e = q => this.vert(q.p.x, q.p.y, q.p.z, q.n.x, q.n.y, q.n.z, q.u, q.v, st);
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg, a = R[i][j], b = R[i][j2], c = R[i + 1][j2], d = R[i + 1][j]; e(a); e(b); e(c); e(a); e(c); e(d); }
    if (cap) for (const [i, s] of [[0, -1], [R.length - 1, 1]]) { const r = Array.isArray(rad) ? rad[i] : rad, tip = P[i].clone().addScaledVector(T[i], s * r * .7), n = T[i].clone().multiplyScalar(s); for (let j = 0; j < seg; j++) { const a = R[i][j], b = R[i][(j + 1) % seg], q = { p: tip, n, u: 0, v: 0 }; if (s > 0) { e(a); e(b); e(q); } else { e(b); e(a); e(q); } } }
    return this;
  }
  build() {
    const g = new BufferGeometry(), u8 = a => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = clamp(a[i]) * 255 + .5; return o; };
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); const nn = new Int8Array(this.n.length); for (let i = 0; i < nn.length; i++) nn[i] = Math.round(clamp(this.n[i], -1, 1) * 127); g.setAttribute('normal', new BufferAttribute(nn, 3, true)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new BufferAttribute(u8(this.c), 3, true)); g.setAttribute('mat', new BufferAttribute(u8(this.m), 4, true));
    if (this.b) g.setAttribute('bone', new BufferAttribute(new Float32Array(this.b), 3));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  mesh(mat = matProp, shadow = true) { const m = new Mesh(this.build(), mat); m.userData.shadow = shadow; return m; }
}
function creased(g, ang) {
  const p = g.attributes.position.array, n = p.length / 3, fn = new Float32Array(p.length), map = new Map(), key = i => Math.round(p[i * 3] * 2e4) + ',' + Math.round(p[i * 3 + 1] * 2e4) + ',' + Math.round(p[i * 3 + 2] * 2e4);
  for (let i = 0; i < n; i += 3) { const a = i * 3, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { fn[a + k * 3] = x; fn[a + k * 3 + 1] = y; fn[a + k * 3 + 2] = z; const q = key(i + k); (map.get(q) || map.set(q, []).get(q)).push(i + k); } }
  const out = new Float32Array(p.length), c = Math.cos(ang), len = i => Math.hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]) || 1e-9;
  for (const list of map.values()) for (const i of list) { const li = len(i); let x = 0, y = 0, z = 0; for (const j of list) if ((fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]) / (li * len(j)) > c) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
  g.setAttribute('normal', new BufferAttribute(out, 3)); return g;
}
