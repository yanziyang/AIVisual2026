// Modelling tools: solids from distance fields, bent panels, swept tubes, turned parts, and a kit that joins parts per moving group.
const Shape = (() => {
  // distance-field pieces
  const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
  const cap = (x, y, z, a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; x -= a[0]; y -= a[1]; z -= a[2]; const h = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)); x -= bx * h; y -= by * h; z -= bz * h; return sqrt(x * x + y * y + z * z) - ra - (rb - ra) * h; };
  const box = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { x = abs(x - cx) - hx + r; y = abs(y - cy) - hy + r; z = abs(z - cz) - hz + r; const a = max(x, 0), b = max(y, 0), c = max(z, 0); return sqrt(a * a + b * b + c * c) + min(max(x, y, z), 0) - r; };
  const su = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
  const ss = (a, b, k) => -su(-a, b, k);      // a with b cut away

  // surface nets: a distance field becomes a smooth mesh
  function solid(f, lo, hi, step) {
    const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / step) + 1), [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz), ix = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
    // coarse look first, so empty space is skipped
    const B = 4, far = B * step * 1.9, big = 9;
    v.fill(big);
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const m = B / 2 * step, d = f(lo[0] + i * step + m, lo[1] + j * step + m, lo[2] + k * step + m), skip = abs(d) > far;
      for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) v[(c * ny + b) * nx + a] = skip ? d : f(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step);
    }
    const at = (i, j, k) => (k * ny + j) * nx + i, C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], d = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let m = 0; for (let c = 0; c < 8; c++) { d[c] = v[at(i + C[c][0], j + C[c][1], k + C[c][2])]; if (d[c] < 0) m |= 1 << c; }
      if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, w = 0;
      for (const [a, b] of ED) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); w++; }
      ix[at(i, j, k)] = pos.length / 3; const X = lo[0] + (i + x / w) * step, Y = lo[1] + (j + y / w) * step, Z = lo[2] + (k + z / w) * step; pos.push(X, Y, Z);
      const e = step * .6, gx = f(X + e, Y, Z) - f(X - e, Y, Z), gy = f(X, Y + e, Z) - f(X, Y - e, Z), gz = f(X, Y, Z + e) - f(X, Y, Z - e), l = hypot(gx, gy, gz) || 1; nor.push(gx / l, gy / l, gz / l);
    }
    const face = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; flip ? idx.push(a, b, c, a, c, e) : idx.push(a, c, b, a, e, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = v[at(i, j, k)] < 0;
      if (a !== v[at(i + 1, j, k)] < 0) face(ix[at(i, j - 1, k - 1)], ix[at(i, j, k - 1)], ix[at(i, j, k)], ix[at(i, j - 1, k)], a);
      if (a !== v[at(i, j + 1, k)] < 0) face(ix[at(i - 1, j, k - 1)], ix[at(i - 1, j, k)], ix[at(i, j, k)], ix[at(i, j, k - 1)], a);
      if (a !== v[at(i, j, k + 1)] < 0) face(ix[at(i - 1, j - 1, k)], ix[at(i, j - 1, k)], ix[at(i, j, k)], ix[at(i - 1, j, k)], a);
    }
    for (let t = 0; t < idx.length; t += 3) {   // every triangle faces the way the field slopes
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      if ((uy * wz - uz * wy) * nor[a] + (uz * wx - ux * wz) * nor[a + 1] + (ux * wy - uy * wx) * nor[a + 2] < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
    }
    return geo(pos, nor, null, idx);
  }
  function geo(pos, nor, uv, idx) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || new Float32Array(pos.length / 3 * 2), 2)); if (idx) g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g;
  }
  const cr = (p0, p1, p2, p3, t) => .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  // a bent panel through a grid of points [row][column], with thickness and rounded-off edges. uv runs 0..1 over the grid
  function patch(G, thick = .003, nu = 6, nv = 5, uvr = [0, 0, 1, 1]) {
    const R = G.length, Q = G[0].length, U_ = (R - 1) * nu, V_ = (Q - 1) * nv, P = [], cl = (i, n) => clamp(i, 0, n - 1), W = V_ + 1;
    const gp = (i, j, a) => { const ii = cl(i, R), jj = cl(j, Q); let v = G[ii][jj][a]; if (i < 0) v = 2 * v - G[1][jj][a]; if (i >= R) v = 2 * v - G[R - 2][jj][a]; if (j < 0) v = 2 * v - G[ii][1][a]; if (j >= Q) v = 2 * v - G[ii][Q - 2][a]; return v; };
    for (let u = 0; u <= U_; u++) for (let v = 0; v <= V_; v++) { const fi = min(floor(u / nu), R - 2), fj = min(floor(v / nv), Q - 2), tu = u / nu - fi, tv = v / nv - fj, o = []; for (let a = 0; a < 3; a++) { const r = []; for (let k = -1; k < 3; k++) r.push(cr(gp(fi + k, fj - 1, a), gp(fi + k, fj, a), gp(fi + k, fj + 1, a), gp(fi + k, fj + 2, a), tv)); o.push(cr(r[0], r[1], r[2], r[3], tu)); } P.push(o); }
    const nrm = []; for (let u = 0; u <= U_; u++) for (let v = 0; v <= V_; v++) { const a = P[min(u + 1, U_) * W + v], b = P[max(u - 1, 0) * W + v], c = P[u * W + min(v + 1, V_)], d = P[u * W + max(v - 1, 0)], x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n) || 1; nrm.push(n.map(q => q / l)); }
    const pos = [], nor = [], uv = [], idx = [], side = s => { for (let u = 0; u <= U_; u++) for (let v = 0; v <= V_; v++) { const k = u * W + v, e = (u === 0 || v === 0 || u === U_ || v === V_) ? .35 : 1; for (let a = 0; a < 3; a++) { pos.push(P[k][a] + nrm[k][a] * s * thick / 2 * e); nor.push(nrm[k][a] * s); } uv.push(lerp(uvr[0], uvr[2], u / U_), lerp(uvr[1], uvr[3], v / V_)); } };
    side(1); side(-1); const o = (U_ + 1) * W; for (let u = 0; u < U_; u++) for (let v = 0; v < V_; v++) { const a = u * W + v, b = a + W; idx.push(a, b, a + 1, b, b + 1, a + 1, o + a, o + a + 1, o + b, o + b, o + a + 1, o + b + 1); }
    const rim = (a, b) => idx.push(a, a + o, b, b, a + o, b + o); for (let u = 0; u < U_; u++) { rim((u + 1) * W, u * W); rim(u * W + V_, (u + 1) * W + V_); } for (let v = 0; v < V_; v++) { rim(v, v + 1); rim(U_ * W + v + 1, U_ * W + v); }
    return geo(pos, nor, uv, idx);
  }
  const mirror = (g, flipU) => { const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, i = m.index && m.index.array; for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); n.setX(k, -n.getX(k)); } if (i) for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } else throw 1; if (flipU) { const u = m.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, flipU - u.getX(k)); } return m; };
  // a smooth sweep; each station is [x, y, z, half width, half height, squareness]
  function sweep(st, seg = 6, rad = 12, caps = true, uvr = null) {
    const n = st.length, P = [], pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg + (i === n - 2 ? 1 : 0); k++) { const t = k / seg, q = []; for (let a = 0; a < 6; a++) { const g = j => { const s = st[clamp(j, 0, n - 1)], v = a === 4 ? (s[4] ?? s[3]) : a === 5 ? (s[5] ?? 2) : s[a]; return v; }; q.push(cr(g(i - 1), g(i), g(i + 1), g(i + 2), t)); } P.push(q); }
    const m = P.length; let up = V3(0, 1, 0), T = V3(), S_ = V3(), prev = null;
    for (let i = 0; i < m; i++) { const a = P[max(i - 1, 0)], b = P[min(i + 1, m - 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (!prev) { up.set(0, 1, 0); if (abs(T.y) > .93) up.set(0, 0, 1); } S_.crossVectors(up, T).normalize(); up.crossVectors(T, S_).normalize(); prev = 1; const [x, y, z, w, h, e] = P[i];
      for (let j = 0; j <= rad; j++) { const t = j / rad * TAU, c = cos(t), s = sin(t), p = 2 / e, cx = sign(c) * pow(abs(c), p) * w, sy = sign(s) * pow(abs(s), p) * h; pos.push(x + S_.x * cx + up.x * sy, y + S_.y * cx + up.y * sy, z + S_.z * cx + up.z * sy); uv.push(uvr ? lerp(uvr[0], uvr[2], i / (m - 1)) : 0, uvr ? lerp(uvr[1], uvr[3], j / rad) : 0); if (i < m - 1 && j < rad) { const k = i * (rad + 1) + j; idx.push(k, k + rad + 1, k + 1, k + 1, k + rad + 1, k + rad + 2); } } }
    const g = geo(pos, null, uv, idx), N = g.attributes.normal; for (let i = 0; i < m; i++) { const a = i * (rad + 1), b = a + rad; const v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = hypot(...v) || 1; N.setXYZ(a, v[0] / l, v[1] / l, v[2] / l); N.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); }
    if (!caps) return g; const parts = [g];
    for (const e of [0, m - 1]) { const o = e * (rad + 1) * 3, p2 = [], id = [], c = [P[e][0], P[e][1], P[e][2]]; p2.push(...c); for (let j = 0; j <= rad; j++) p2.push(pos[o + j * 3], pos[o + j * 3 + 1], pos[o + j * 3 + 2]); for (let j = 1; j <= rad; j++) e ? id.push(0, j, j + 1) : id.push(0, j + 1, j); parts.push(geo(p2, null, null, id)); }
    return join(parts);
  }
  const tube = (pts, r, seg = 6, rad = 10) => sweep(pts.map(p => [p[0], p[1], p[2], p[3] || r, p[3] || r, 2]), seg, rad, true);
  const rod = (a, b, r0, r1 = r0, n = 14) => { const A = V3(...a), B = V3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), n); g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.sub(A).normalize()), V3(1, 1, 1))); return g; };
  const lathe = (p, n = 32, axisX = true) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(max(q[0], 1e-4), q[1])), n); if (axisX) g.rotateZ(-PI / 2); return g; };   // profile of [radius, along x]
  const rbox = (w, h, d, r = .004, n = 2) => { const g = new THREE.BoxGeometry(w, h, d, n * 2 + 1, n * 2 + 1, n * 2 + 1), p = g.attributes.position, N = g.attributes.normal, H_ = [w / 2, h / 2, d / 2]; const q = [0, 0, 0], snap = (v, H, S) => { const k = round((v / (2 * H) + .5) * S), hf = S >> 1, i = k <= hf ? k / hf : (S - k) / hf, s = k <= hf ? -1 : 1; return [s * (H - r), s * (1 - i)]; }; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; let e = [0, 0, 0]; for (let a = 0; a < 3; a++) { const [c, o] = snap(v[a], H_[a], n * 2 + 1); q[a] = c; e[a] = tan(o * PI / 4); } const l = hypot(...e) || 1; p.setXYZ(i, q[0] + e[0] / l * r, q[1] + e[1] / l * r, q[2] + e[2] / l * r); N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } return g; };
  const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s));
  function join(list) {
    const flat = list.map(g => g.index ? g : (g = g.clone(), g.setIndex([...Array(g.attributes.position.count).keys()]), g)), names = Object.keys(flat[0].attributes), out = new THREE.BufferGeometry(), nv = flat.reduce((s, g) => s + g.attributes.position.count, 0), ni = flat.reduce((s, g) => s + g.index.count, 0);
    for (const k of names) { const a0 = flat[0].attributes[k], arr = new a0.array.constructor(nv * a0.itemSize); let o = 0; for (const g of flat) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, a0.itemSize, a0.normalized)); }
    const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let o = 0, b = 0; for (const g of flat) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[o + i] = a[i] + b; o += a.length; b += g.attributes.position.count; } out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
  }
  // fewer triangles for shadows and reflections: corners that share a small cell become one
  function lite(g, cell) {
    const p = g.attributes.position, m = new Map(), map = new Uint32Array(p.count), keep = [], ix = g.index.array, id = [];
    for (let i = 0; i < p.count; i++) { const k = (round(p.getX(i) / cell) + 4096) * 67108864 + (round(p.getY(i) / cell) + 4096) * 8192 + round(p.getZ(i) / cell) + 4096; let v = m.get(k); if (v === undefined) { v = keep.length; m.set(k, v); keep.push(i); } map[i] = v; }
    for (let i = 0; i < ix.length; i += 3) { const a = map[ix[i]], b = map[ix[i + 1]], c = map[ix[i + 2]]; if (a !== b && b !== c && a !== c) id.push(a, b, c); }
    const o = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { if (a.isInstancedBufferAttribute) { o.setAttribute(n, a); continue; } const s = a.itemSize, r = new a.array.constructor(keep.length * s); keep.forEach((v, i) => { for (let q = 0; q < s; q++) r[i * s + q] = a.array[v * s + q]; }); o.setAttribute(n, new THREE.BufferAttribute(r, s, a.normalized)); }
    o.setIndex(id); if (g.boundingSphere) o.boundingSphere = g.boundingSphere.clone(); else o.computeBoundingSphere(); return o;
  }
  // gives a shape its colour, roughness, metalness, kind, mud and shade per vertex. ao may be a function of position
  function paint(g, m, ao = 1) {
    const n = g.attributes.position.count, p = g.attributes.position, c = new Uint8Array(n * 4), t = new Uint8Array(n * 4), col = m.c;
    for (let i = 0; i < n; i++) { const a = typeof ao === 'function' ? ao(p.getX(i), p.getY(i), p.getZ(i)) : ao, q = typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col; for (let k = 0; k < 3; k++) c[i * 4 + k] = sqrt(q[k]) * 255; c[i * 4 + 3] = clamp(a) * 255; t[i * 4] = m.r * 255; t[i * 4 + 1] = (m.m || 0) * 255; t[i * 4 + 2] = (m.k || 0) * 16; t[i * 4 + 3] = (m.d ?? .5) * 255; }
    g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(t, 4, true)); return g;
  }
  class Kit {
    constructor(ao = 1) { this.list = []; this.ao = ao; }
    add(m, g, mat, ao) { g = g.clone(); if (mat) g.applyMatrix4(mat); this.list.push(paint(g, m, ao ?? this.ao)); return this; }
    both(m, g, mat, ao) { this.add(m, g, mat, ao); const h = g.clone(); if (mat) h.applyMatrix4(mat); if (!h.index) h.setIndex([...Array(h.attributes.position.count).keys()]); return this.add(m, mirror(h), null, ao); }
    done() { const g = join(this.list); this.list = null; return g; }
  }
  return { lite, ell, cap, box, su, ss, solid, geo, patch, mirror, sweep, tube, rod, lathe, rbox, M, join, paint, Kit };
})();
