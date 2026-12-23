// Modelling tools: solid shapes from distance fields (helmet, gloves, driver, seat) and swept or cut metalwork.
const Shape = (() => {
  // distance-field pieces
  const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = hypot(x, y, z), k1 = hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1; };
  const cap = (p, a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], ax = p[0] - a[0], ay = p[1] - a[1], az = p[2] - a[2], h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz)); return hypot(ax - bx * h, ay - by * h, az - bz * h) - lerp(ra, rb, h); };
  const box = (p, c, h, r) => { const x = abs(p[0] - c[0]) - h[0] + r, y = abs(p[1] - c[1]) - h[1] + r, z = abs(p[2] - c[2]) - h[2] + r; return hypot(max(x, 0), max(y, 0), max(z, 0)) + min(max(x, y, z), 0) - r; };
  const su = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
  const ss = (a, b, k) => -su(-a, b, k);      // a minus b

  // surface nets: turns a distance field into a smooth mesh
  function solid(f, lo, hi, step) {
    const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1, n = nx * ny * nz;
    const v = new Float32Array(n), ix = new Int32Array(n).fill(-1), pos = [], nor = [], idx = []; let q = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[q++] = f([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]);
    const at = (i, j, k) => (k * ny + j) * nx + i, C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const d = C.map(c => v[at(i + c[0], j + c[1], k + c[2])]); let m = 0; for (let c = 0; c < 8; c++) if (d[c] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, w = 0;
      for (const [a, b] of ED) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); w++; }
      ix[at(i, j, k)] = pos.length / 3; const p = [lo[0] + (i + x / w) * step, lo[1] + (j + y / w) * step, lo[2] + (k + z / w) * step]; pos.push(...p);
      const e = step * .7, g = [f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])], l = hypot(...g) || 1;
      nor.push(g[0] / l, g[1] / l, g[2] / l);
    }
    const face = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = v[at(i, j, k)] < 0;
      if (a !== v[at(i + 1, j, k)] < 0) face(ix[at(i, j - 1, k - 1)], ix[at(i, j, k - 1)], ix[at(i, j, k)], ix[at(i, j - 1, k)], !a);
      if (a !== v[at(i, j + 1, k)] < 0) face(ix[at(i - 1, j, k - 1)], ix[at(i - 1, j, k)], ix[at(i, j, k)], ix[at(i, j, k - 1)], !a);
      if (a !== v[at(i, j, k + 1)] < 0) face(ix[at(i - 1, j - 1, k)], ix[at(i, j - 1, k)], ix[at(i, j, k)], ix[at(i - 1, j, k)], !a);
    }
    for (let t = 0; t < idx.length; t += 3) {   // make every triangle face the way the field's slope points
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      if ((uy * wz - uz * wy) * nor[a] + (uz * wx - ux * wz) * nor[a + 1] + (ux * wy - uy * wx) * nor[a + 2] < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
  }
  const mirror = (g, axis) => {
    const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, i = m.index.array, s = ['X', 'Y', 'Z'][axis];
    for (let k = 0; k < p.count; k++) { p['set' + s](k, -p['get' + s](k)); n['set' + s](k, -n['get' + s](k)); }
    for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return m;
  };
  const tube = (pts, r, seg = 0, rad = 10, closed = false, tension = .5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed, 'catmullrom', tension), seg || pts.length * 8, r, rad, closed);
  // straight tubes with rounded corners, like bent roll-cage steel
  const pipe = (pts, r, bend = .07) => {
    const path = new THREE.CurvePath(), P = pts.map(p => V3(...p)); let a = P[0];
    for (let i = 1; i < P.length - 1; i++) { const u = P[i].clone().sub(P[i - 1]).normalize(), w = P[i + 1].clone().sub(P[i]).normalize(), b = P[i].clone().addScaledVector(u, -bend), c = P[i].clone().addScaledVector(w, bend); path.add(new THREE.LineCurve3(a, b)); path.add(new THREE.QuadraticBezierCurve3(b, P[i], c)); a = c; }
    path.add(new THREE.LineCurve3(a, P[P.length - 1])); return new THREE.TubeGeometry(path, max(1, (pts.length - 2) * 14 + 2), r, 12);
  };
  const cyl = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n);
  const rbox = (w, h, d, r = .003) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, PI / 2); s.absarc(-x, y, r, PI / 2, PI); s.absarc(-x, -y, r, PI, PI * 1.5); s.absarc(x, -y, r, PI * 1.5, TAU); const g = new THREE.ExtrudeGeometry(s, { depth: max(1e-4, d - 2 * r * .6), bevelEnabled: true, bevelThickness: r * .6, bevelSize: 0.0001 + r * .0, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -(d - 2 * r * .6) / 2); return g; };
  // a profile swept across the car; prof is a list of [z, y], warp(x, z, y) may bend it
  const loft = (prof, x0, x1, nx, warp) => {
    const c = new THREE.CatmullRomCurve3(prof.map(p => V3(0, p[1], p[0])), false, 'catmullrom', .35).getPoints(prof.length * 5), pos = [], uv = [], idx = [], m = c.length;
    for (let i = 0; i <= nx; i++) for (let j = 0; j < m; j++) { const x = lerp(x0, x1, i / nx), q = warp ? warp(x, c[j].z, c[j].y, j / (m - 1)) : [x, c[j].y, c[j].z]; pos.push(...q); uv.push(i / nx, j / (m - 1)); if (i < nx && j < m - 1) { const a = i * m + j; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s));

  // collects shapes per material and joins them, so the whole interior needs few draw calls
  class Kit {
    constructor() { this.bags = {}; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; }
    add(mat, geo, m) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m); (this.bags[mat] ||= []).push(g); return this; }
    done(mats, flags = {}) {
      for (const [name, list] of Object.entries(this.bags)) {
        const out = new THREE.BufferGeometry();
        for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const t = list.reduce((s, g) => s + g.attributes.position.count, 0), a = new Float32Array(t * n); let o = 0; for (const g of list) { const at = g.attributes[k]; if (at) a.set(at.array, o); o += g.attributes.position.count * n; } out.setAttribute(k, new THREE.BufferAttribute(a, n)); }
        const mesh = new THREE.Mesh(out, mats[name]); mesh.name = name; mesh.frustumCulled = false; Object.assign(mesh.userData, flags); this.group.add(mesh); list.forEach(g => g.dispose());
      }
      this.bags = null; return this.group;
    }
  }
  return { ell, cap, box, su, ss, solid, mirror, tube, pipe, cyl, rbox, loft, M, Kit };
})();
