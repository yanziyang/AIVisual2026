// Ground, water, the cliff with its tunnel, boulders, distant ridges, sky, and the planting outside the mountain.
const Land = (() => {
  const outer = [], inner = [], both = []; // which side of the mountain a mesh belongs to
  const mesh = (g, m, side, scene) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; scene.add(o); (side === 0 ? outer : side === 1 ? inner : both).push(o); return o; };
  function gridGeo(rows, cols, at, attrs, skip) { // at(r,c) -> [x,y,z]; attrs {name:[size, fn(x,y,z,r,c)]}
    const nr = rows, nc = cols, P = new Float32Array(nr * nc * 3), g = new THREE.BufferGeometry(), I = [];
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) P.set(at(r, c), (r * nc + c) * 3);
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + 1, d = a + nc, e = d + 1; if (skip && skip(P, a, b, d, e)) continue; I.push(a, b, d, b, e, d); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
    for (const k in attrs) { const [n, f] = attrs[k], A = new Float32Array(nr * nc * n); for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const i = r * nc + c; A.set(f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], r, c), i * n); } g.setAttribute(k, new THREE.BufferAttribute(A, n)); }
    return g;
  }
  const hNormal = (x, z, e = .6) => { const a = H(x + e, z) - H(x - e, z), b = H(x, z + e) - H(x, z - e), l = hypot(a, 2 * e, b); return [-a / l, 2 * e / l, -b / l]; };
  const span = (list) => { const o = []; for (const [a, b, s] of list) for (let x = a; x < b - 1e-6; x += s) o.push(x); o.push(list[list.length - 1][1]); return o; };

  function ground(scene) {
    const cols = span([[-150, -70, 8], [-70, -30, 4], [-30, -14, 2], [-14, 14, .8], [14, 30, 2], [30, 70, 4], [70, 150, 8]]), chunk = (z0, z1, step, cs, cen, side, mask, skip) => {
      for (let z = z0; z < z1 - .01; z += 32) { const e = min(z1, z + 32), rows = span([[z, e, step]]); const g = gridGeo(rows.length, cs.length, (r, c) => { const zz = rows[r], x = (cen ? cen(zz) : 0) + cs[c]; return [x, H(x, zz), zz]; }, { normal: [3, (x, y, zz) => hNormal(x, zz)], aM: [4, mask] }, skip); g.index.array.reverse(); g.computeBoundingSphere(); mesh(g, Mats.land, side, scene); }
    };
    const sideM = (x, y, z) => { const d = abs(x - cx(z)), w = hw(z); return [smooth(1.6, .5, abs(x - .15) + max(0, z - 5) * 2) * smooth(6, 4.6, z), peachMask(z) * smooth(w + 48, w + 20, d) * smooth(-.1, .15, y), z < 5 ? smooth(4, 9, abs(x)) * .5 : 0, smooth(.32, .02, y)]; };
    chunk(-1.2, 246, 1, cols, z => cx(max(0, z)), 0, sideM);
    { const cs = span([[-30, -4, 1], [-4, 4, .4], [4, 30, 1]]), rows = [-4, -2.6, -2, -1.65, -1.2, -.8, -.4, 0, .4, .8]; // the threshold: ground carried on under the cliff foot and into the mouth
      const g = gridGeo(rows.length, cs.length, (r, c) => { const x = cs[c], z = rows[r]; return [x, H(x, max(-1.19, z)) - (z < -1.7 && abs(x) < 2 ? .35 : z > 0 ? .03 : .003), z]; }, { normal: [3, () => [0, 1, 0]], aM: [4, (x, y) => sideM(x, y, -1)] }); g.index.array.reverse(); g.computeBoundingSphere(); mesh(g, Mats.land, 0, scene); }
    const mc = span([[-150, 150, 5]]);
    { const rows = span([[-60, -1.2, 2.45]]), g = gridGeo(rows.length, mc.length, (r, c) => { const x = mc[c], z = rows[r]; return [x, H(x, z - 1e-4), z]; }, { normal: [3, (x, y, z) => hNormal(x, z - .7)], aM: [4, () => [0, 0, .2, 0]] }, (P, a, b, d) => (P[a * 3] > -13 && P[a * 3] < 11 && min(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1]) < (P[a * 3 + 2] > -30 ? 4.5 : 15))); g.index.array.reverse(); mesh(g, Mats.land, 2, scene); }
    const ic = span([[-160, -72, 8], [-72, -20, 2], [-20, 24, .8], [24, 72, 2], [72, 160, 8]]), vm = (x, y, z) => { const pd = pathDist(x, z), yd = Village.dirt(x, z); return [max(smooth(1.35, .75, pd), yd), Village.petal(x, z), max(0, smooth(-76, -64, z) * .75 * smooth(1.6, 4, pd)), max(smooth(.35, .05, y) * .85, 0)]; };
    chunk(-156, -60, 1, ic, null, 1, vm); chunk(-316, -156, 4, ic, null, 1, vm);
  }

  function water(scene) {
    const cs = []; for (let i = -16; i <= 16; i++) cs.push(i / 16); const arc = {}; let L = 0; for (let z = -2; z <= 247; z++) { arc[z] = L; L += hypot(1, cx(z + 1) - cx(z)); }
    for (let z = -1; z < 246; z += 32) { const e = min(246, z + 32), n = e - z + 1, g = gridGeo(n, cs.length, (r, c) => { const zz = z + r; return [cx(max(0, zz)) + cs[c] * (hw(zz) + 2), 0, zz]; }, { aW: [4, (x, y, zz) => [-H(x, zz), x - cx(max(0, zz)), -(arc[round(zz)] || 0), lerp(1, .35, smooth(178, 205, zz)) * lerp(.35, 1, smooth(4, 22, zz))]] }); g.index.array.reverse(); mesh(g, Mats.water, 0, scene).renderOrder = 5; }
    const xs = span([[-74, 74, 1.5]]), zs = span([[-153, -84, 1.5]]), g = gridGeo(zs.length, xs.length, (r, c) => [xs[c], 0, zs[r]], { aW: [4, (x, y, z) => [-H(x, z), x, z, 0]] }, (P, a, b, d, e) => max(-H(P[a * 3], P[a * 3 + 2]), -H(P[b * 3], P[b * 3 + 2]), -H(P[d * 3], P[d * 3 + 2]), -H(P[e * 3], P[e * 3 + 2])) < 0); g.index.array.reverse(); mesh(g, Mats.water, 1, scene).renderOrder = 5;
  }

  // ---- cliff and tunnel share one outline, so the rock face runs into the passage without a seam
  const NA = 72, ang = i => i / NA * PI * 2;
  function ringPt(d, i) {
    const a = ang(i % NA), t = tunAt(d), w = t[3], h = t[4], c = cos(a), s = sin(a), big = smooth(.6, 2, w), k = .97 + (.55 + .35 * big) * max(0, fbm3(c * 1.7 + 5, s * 1.7 + d * .45, d * .5, 4) - .40) + .22 * max(0, fbm3(c * 4 + 9, s * 4, d * 1.7, 2) - .45);
    let x = t[0] + sin((s * .5 + .5) * 2.2 + d * .3) * .10 * w + c * w * k * (1 - .22 * max(0, s)) * pow(abs(c) + 1e-6, -.12), y = t[1] + h * .5 + s * h * .5 * k;
    const fl = t[1] - .02 + (fbm(x * 1.3 + 7, d * 1.3, 3) - .5) * .16 + pow(clamp(abs(x - t[0]) / w), 3) * .28; if (s < 0 && y < fl) y = fl; return [x, y, -d];
  }
  function light() { // how much of each mouth every wall point can see, then five bounces between wall patches
    const N = 260, tb = []; for (let i = 0; i <= N; i++) tb.push(tunAt(lerp(TUN0, TUN1, i / N))); const idx = d => clamp((d - TUN0) / (TUN1 - TUN0) * N, 0, N) | 0;
    const see = (p, q) => { const n = min(60, 2 + abs(q[2] - p[2]) * 2.2 | 0); for (let i = 1; i < n; i++) { const f = i / n, x = lerp(p[0], q[0], f), y = lerp(p[1], q[1], f), t = tb[idx(-lerp(p[2], q[2], f))], a = (x - t[0]) / (t[3] * 1.06), b = (y - t[1] - t[4] * .5) / (t[4] * .55); if (a * a + b * b > 1) return false; } return true; };
    const src = [TUN0, TUN1].map(d => { const t = tunAt(d), o = []; for (let i = 0; i < 14; i++) { const r = sqrt((i + .5) / 14) * .9, a = i * 2.4; o.push([t[0] + cos(a) * r * t[3], t[1] + t[4] * .5 + sin(a) * r * t[4] * .5, -d]); } return { o, area: PI * t[3] * t[4] * .5 }; });
    const direct = (p, n, k) => { let e = 0, dx = 0, dy = 0, dz = 0; for (const q of src[k].o) { const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + .05, r = sqrt(r2), c = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / r; if (c <= 0) continue; const c2 = abs(v[2]) / r, g = c * c2 / (PI * r2); if (g < 1e-7 || !see([p[0] + n[0] * .06, p[1] + n[1] * .06, p[2]], q)) continue; e += g; dx += v[0] / r * g; dy += v[1] / r * g; dz += v[2] / r * g; } const f = src[k].area / 14; return [e * f, dx, dy, dz]; };
    const PR = 60, PA = 8, pt = []; for (let r = 0; r < PR; r++) for (let a = 0; a < PA; a++) { const d = lerp(TUN0 + .4, TUN1 - .4, r / (PR - 1)), p = ringPt(d, (a + .5) / PA * NA), t = tunAt(d), n0 = [t[0] - p[0], (t[1] + t[4] * .5 - p[1]) * .6, 0], l = hypot(...n0), n = n0.map(v => v / l); pt.push({ p, n, ar: 2 * PI * t[3] * .9 / PA * 1.02 * 1.3 }); }
    const E = [0, 1].map(k => { let e = pt.map(q => direct(q.p, q.n, k)[0]); const base = e.slice(), F = pt.map((q, i) => { const o = []; for (let j = max(0, i - 11 * PA); j < min(pt.length, i + 11 * PA); j++) { if (j === i) continue; const s = pt[j], v = [s.p[0] - q.p[0], s.p[1] - q.p[1], s.p[2] - q.p[2]], r2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + .12, r = sqrt(r2), c = (v[0] * q.n[0] + v[1] * q.n[1] + v[2] * q.n[2]) / r, c2 = -(v[0] * s.n[0] + v[1] * s.n[1] + v[2] * s.n[2]) / r; if (c <= 0 || c2 <= 0) continue; const g = c * c2 / (PI * r2) * s.ar; if (g < 2e-4) continue; if (abs(v[2]) > 2 && !see(q.p.map((x, m) => x + q.n[m] * .1), s.p.map((x, m) => x + s.n[m] * .1))) continue; o.push(j, g); } return o; }); for (let b = 0; b < 6; b++) e = base.map((v, i) => { let s = v; const f = F[i]; for (let m = 0; m < f.length; m += 2) s += .42 * min(.6, f[m + 1]) * e[f[m]]; return s; }); return e.map((v, i) => max(0, v - base[i])); });
    return (p, n, d, i, k) => { const D = direct(p, n, k), r = clamp((d - TUN0 - .4) / (TUN1 - TUN0 - .8), 0, 1) * (PR - 1.001), r0 = floor(r), fr = r - r0, a = (i / NA * PA - .5 + PA) % PA, a0 = floor(a), fa = a - a0, g = (rr, aa) => E[k][rr * PA + aa % PA], ind = lerp(lerp(g(r0, a0), g(r0, a0 + 1), fa), lerp(g(r0 + 1, a0), g(r0 + 1, a0 + 1), fa), fr), t = tunAt(clamp(d + (k ? 3 : -3), TUN0, TUN1)), ax = [t[0] - p[0], t[1] + t[4] * .5 - p[1], -t[2] * 0 - (k ? 3 : -3)], l = hypot(...ax), dl = hypot(D[1], D[2], D[3]) || 1, u = [0, 1, 2].map(q => D[q + 1] / dl * D[0] + ax[q] / l * ind + n[q] * ind * .3), ul = hypot(...u) || 1; return [u[0] / ul, u[1] / ul, u[2] / ul, pow(D[0] + ind, .33) * .66]; };
  }
  function cliff(scene) {
    const ds = span([[TUN0, TUN1, .2]]), g = new THREE.BufferGeometry(), P = [], I = []; ds.forEach(d => { for (let i = 0; i < NA; i++) P.push(...ringPt(d, i)); });
    for (let r = 0; r < ds.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, d = b + NA; I.push(a, b, c, b, d, c); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array, E = [], X = [], L = light();
    ds.forEach((d, r) => { const t = tunAt(d); for (let i = 0; i < NA; i++) { const k = (r * NA + i) * 3, p = [P[k], P[k + 1], P[k + 2]]; let n = [N[k], N[k + 1], N[k + 2]]; if (n[0] * (t[0] - p[0]) + n[1] * (t[1] + t[4] / 2 - p[1]) < 0) { n = n.map(v => -v); N.set(n, k); } E.push(...L(p, n, d, i, 0)); X.push(...L(p, n, d, i, 1)); } });
    g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); g.setAttribute('aX', new THREE.Float32BufferAttribute(X, 4)); mesh(g, Mats.cave, 2, scene);
    for (const side of [0, 1]) {
      const d0 = side ? TUN1 : TUN0, K = 62, sg = side ? -1 : 1, P = [], I = [], A = [], c0 = tunAt(d0), cy = c0[1] + c0[4] / 2, mo = []; for (let i = 0; i < NA; i++) mo.push(ringPt(d0, i));
      const NB = NA * 2; for (let k = 0; k <= K; k++) { const q = k / K, rho = k === 0 ? 0 : .22 * k + 72 * pow(q, 2.6); for (let j = 0; j < NB; j++) { const i = j / 2, a0 = mo[floor(i) % NA], a1 = mo[Math.ceil(i) % NA], m = [0, 1, 2].map(v => (a0[v] + a1[v]) / 2), a = i / NA * PI * 2; let x = m[0] + cos(a) * rho * 1.15, y = m[1] + sin(a) * rho * .85; y = max(y, side ? 5 : -2.5); const away = smooth(0, 5, rho), up = max(0, y - cy);
        const cr = fbm3(x * .11 + 3 + side * 50, y * .05, side * 9, 4), cr2 = fbm3(x * .5, y * .16, 4 + side, 3), cr3 = 1 - abs(fbm3(x * .23 + 20, y * .06, 7 + side, 3) * 2 - 1), lq = y * .17 + cr * 2.2 + 20, le = smooth(0, .75, lq % 1) - smooth(.75, 1, lq % 1); let z = -d0 + sg * (((cr - .5) * 8 + (cr2 - .5) * 3.4 + (cr3 - .7) * 5.5 - le * 1.7 + .9) * away - up * lerp(.10, .34, smooth(6, 40, y)) + x * x * (side ? .0009 : .0022) * away + smooth(0, 1.6, rho) * .35 - smooth(34, 62, y) * 14); if (rho < 3) z = lerp(-d0, z, smooth(0, 3, rho)) + sg * .12 * sin(rho * 2) * (cr2 + .3); if (abs(x - c0[0]) < 9) z -= sg * 2.4 * smooth(c0[1] + .5, c0[1] - .6, y) * smooth(0, .6, rho);
        P.push(x + (cr2 - .5) * away * 1.2, y, z); A.push(clamp(.35 + rho * .22, 0, 1) * lerp(.75, 1, cr), smooth(1.3, .2, y - (side ? 9 : .6)) * .6); } }
      for (let k = 0; k < K; k++) for (let j = 0; j < NB; j++) { const a = k * NB + j, b = k * NB + (j + 1) % NB, c = a + NB, d = b + NB; if (side) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal.array; let s = 0; for (let i = 0; i < n.length; i += 3) s += n[i + 2] * sg; if (s < 0) for (let i = 0; i < n.length; i++) n[i] *= -1; mesh(g, Mats.rock, side, scene).userData.cliff = 1; cliffs[side] = P;
    }
  }
  const cliffs = [];
  function boulders(list, side, scene) { // [x, y, z, size, flatness]
    const base = new THREE.IcosahedronGeometry(1, 4); const key = new Map(), bp = base.attributes.position.array, idx = [], vs = []; for (let i = 0; i < bp.length; i += 3) { const k = [bp[i], bp[i + 1], bp[i + 2]].map(v => v.toFixed(3)).join(); if (!key.has(k)) { key.set(k, vs.length); vs.push([bp[i], bp[i + 1], bp[i + 2]]); } idx.push(key.get(k)); }
    const planes = Array.from({ length: 40 }, (_, i) => { const z = hash(i, 5) * 2 - 1, a = hash(i, 6) * 6.283, s = sqrt(1 - z * z); return [cos(a) * s, z, sin(a) * s]; });
    const groups = new Map(); list.forEach(b => { const k = floor(b[2] / 30); (groups.get(k) || groups.set(k, []).get(k)).push(b); });
    for (const l of groups.values()) { const P = [], I = [], A = []; for (const [x, y, z, s, f = .7] of l) { const o = P.length / 3, r = hash(x * 91, z * 37, 3) * 50, ca = cos(r), sa = sin(r); for (const v of vs) { const n = fbm3(v[0] * 1.1 + r, v[1] * 1.1, v[2] * 1.1, 3), n2 = fbm3(v[0] * 3.4 + r, v[1] * 3.4, v[2] * 3.4, 2), pl = planes.reduce((m, q, i) => { if ((i * 7 + floor(r)) % 4) return m; const d = v[0] * q[0] + v[1] * q[1] + v[2] * q[2]; return d > .3 ? min(m, .80 / d) : m; }, 1.15), k = s * (pl * .82 + (n - .5) * .55 + (n2 - .5) * .20), X = v[0] * k * 1.15, Z = v[2] * k * .9; P.push(x + ca * X - sa * Z, y + v[1] * k * f, z + sa * X + ca * Z); A.push(clamp(.62 + v[1] * .5, .35, 1), smooth(.22, .0, y + v[1] * k * f) * .8); } idx.forEach(i => I.push(i + o)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); mesh(g, Mats.rock, side, scene); }
  }
  function ridges(scene) {
    const R = Rng(5), P = [], F = [], I = [], N = 420; [[430, 95, 0], [610, 165, .5], [900, 250, 1]].forEach(([rad, amp, dep], li) => {
      const pk = []; for (let i = 0; i < 46; i++) pk.push([R() * 6.283, R.r(.3, 1), R.r(.022, .075)]); const o = P.length / 3;
      for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, h0 = .22 + .25 * fbm(cos(a) * 3 + 9 + li, sin(a) * 3, 3); let h = h0; for (const p of pk) { let d = abs(a - p[0]); d = min(d, 6.28318 - d); h = max(h, h0 + p[1] * .75 * exp(-pow(d / p[2], 2.6))); } h += (fbm(a * 60, li * 9, 3) - .5) * .10; const x = cos(a) * rad, z = sin(a) * rad - 50; P.push(x, -6, z, x * 1.02, h * amp, z * 1.02); F.push(a * 1.2, 0, dep, a * 1.2, 1, dep); if (i < N) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); mesh(g, Mats.far, 2, scene).frustumCulled = false;
    const s = mesh(new THREE.SphereGeometry(1, 32, 20), Mats.sky, 2, scene); s.frustumCulled = false; s.renderOrder = 2; s.userData.sky = 1;
  }
  function petals(scene, n = 5200) {
    const g = new THREE.InstancedBufferGeometry(), v = [0, -1, 0, .62, -.25, .18, .5, .75, .30, 0, .55, .12, -.5, .75, .30, -.62, -.25, .18]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]); const R = Rng(8), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = mesh(g, Mats.petal, 2, scene); m.frustumCulled = false; m.userData.petal = 1; m.renderOrder = 3; return m;
  }
  function spring(scene) {
    const P = [], T = [], I = []; for (const [x0, w, zf] of [[-4.5, .42, .25], [-5.25, .22, 0]]) { const o = P.length / 3; for (let i = 0; i <= 14; i++) { const f = i / 14, y = lerp(3.7, -.1, f * f * .6 + f * .4), z = -.2 + zf + sqrt(f) * 2.6; for (const s of [-1, 1]) { P.push(x0 + s * w * (.55 + f * .5) + f * .6, y, z); T.push((s + 1) / 2, f * 6); } if (i < 14) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); mesh(g, Mats.fall, 0, scene).renderOrder = 6;
  }

  function plantOutside(scene) {
    const R = Rng(2026), rocks = [];
    for (let z = 4; z < 122; z += 4.7) for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 9; k++) { // peach forest
      const zz = z + R.r(-1.7, 1.7), d = hw(zz) + (k ? 1.6 + k * 4.7 + R.r(-1.6, 1.6) : R.r(1.1, 2.4)), x = cx(zz) + s * d; if (k > 6 && R() < .35) continue; if (zz < 12 && (abs(x) < 9 || zz < 7)) continue; const edge = smooth(124, 112, zz); if (R() > edge + .15) continue; Plants.add('peach', x, H(x, zz), zz, R.r(.92, 1.32), R, 55, R() * .8, undefined); }
    for (let z = 114; z < 240; z += 3.4) for (let s = -1; s <= 1; s += 2) { // ordinary banks below the forest
      const w = hw(z), f = n => { const zz = z + R.r(-2, 2), x = cx(zz) + s * (w + n); return [x, H(x, zz), zz]; }; if (z > 188 && s > 0 && z < 222) continue; const far = smooth(118, 126, z); if (R() > far) continue;
      if (R() < .30) { const p = f(R.r(1.5, 3)); Plants.add('willow', ...p, R.r(.9, 1.25), R); } if (R() < .22) { const p = f(R.r(3, 7)); Plants.add('bamboo', ...p, R.r(.85, 1.15), R); } if (R() < .4) { const p = f(R.r(6, 14)); Plants.add('broad', ...p, R.r(.9, 1.4), R); } for (let q = 0; q < 3; q++) if (R() < .7) { const p = f(R.r(1.2, 12)); Plants.add('shrub', ...p, R.r(.6, 1.2), R); } for (let q = 0; q < 2; q++) { const p = f(R.r(14, 40)); Plants.add(R() < .3 ? 'bamboo' : 'broad', ...p, R.r(1, 1.6), R); } }
    for (let z = 2; z < 240; z += 9) for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 6; k++) { const zz = z + R.r(-4, 4), x = cx(zz) + s * (hw(zz) + 52 + k * 9 + R.r(-4, 4)), y = H(x, zz); if (abs(x) > 148 || (z > 160 && y < 6)) continue; Plants.add(R() < .25 ? 'pine' : 'broad', x, y - .3, zz, R.r(1.3, 2), R, 48); }
    for (let i = 0; i < 17000; i++) { const z = R.r(3, 168), s = R() < .5 ? -1 : 1, d = .05 + pow(R(), 1.7) * 19, x = cx(z) + s * (hw(z) + d); if (z < 6 && abs(x) < 1.3) continue; const y = H(x, z); if (y < .06) continue; Plants.add('grass', x, y, z, R.r(.75, 1.35), R, 52); }
    for (let i = 0; i < 520; i++) { const z = i < 330 ? R.r(124, 200) : R.r(10, 124), s = R() < .5 ? -1 : 1, x = cx(z) + s * (hw(z) + R.r(-.7, .5)); if (i >= 330 && R() < .75) continue; if (noise2(z * .12, s * 9) < .42) continue; Plants.add('reed', x, max(-.35, H(x, z)), z, R.r(.7, 1.15), R, 80); }
    for (let i = 0; i < 170; i++) { const z = R.r(5, 200), s = R() < .5 ? -1 : 1, x = cx(z) + s * (hw(z) + R.r(-.8, 1.4)); if (z < 13 && abs(x) < 2.6) continue; { const s = R.r(.18, .62); rocks.push([x, H(x, z) - s * .22, z, s]); } }
    for (let i = 0; i < 40; i++) { const x = R.r(-13, 13), z = R.r(-.5, 7); if (abs(x) < 1.9 || (abs(x) < 4 && z > 4.4)) continue; rocks.push([x, H(x, z), z, R.r(.35, 1.35), .8]); }
    [[-1.75, .9, .2, .75], [1.7, .8, .1, .62], [-3.3, .6, .9, 1.1], [3.2, .5, .7, 1.2], [-4.9, .2, 2.3, .9], [-3.7, .1, 3.2, .5], [-5.7, 3.5, -.2, .8], [-3.6, 3.4, -.3, .75], [-4.7, 3.2, -.7, .7], [-6.2, 1.6, .8, .9], [-3.3, 1.5, .3, .7], [2.2, .3, 3.4, .5]].forEach(r => rocks.push(r)); boulders(rocks, 0, scene);
    for (const side of [0, 1]) { const P = cliffs[side], sg = side ? -1 : 1; for (let i = 0; i < 900; i++) { const j = (R() * P.length / 3 | 0) * 3, x = P[j], y = P[j + 1], z = P[j + 2], c0 = tunAt(side ? TUN1 : TUN0), dm = hypot(x - c0[0], y - c0[1] - c0[4]); if (y < (side ? 10 : 2)) { if (y > (side ? 8.5 : .8) && abs(x - c0[0]) > c0[3] + .35 && R() < .8) Plants.add('fern', x, y, z + sg * .1, R.r(.5, .9), R); continue; } if (dm < 1.1) continue; if (y > c0[1] + c0[4] + .5 && dm < 12 && R() < .24) Plants.add('hang', x, y, z + sg * .22, R.r(.5, 1.25), R, 55, R(), side ? PI : 0); else if (R() < .6) Plants.add('fern', x, y, z + sg * .1, R.r(.6, 1.2), R); else if (dm > 5) Plants.add('shrub', x, y - .15, z + sg * .1, R.r(.6, 1.3), R); if (dm > 11 && R() < .16) Plants.add('pine', x, y - .3, z, R.r(.55, 1), R); }
      // vines over the lintel
      for (let i = 0; i < 26; i++) { const a = PI * (.06 + .86 * i / 25), t = tunAt(side ? TUN1 : TUN0), q = R.r(.28, .75), X = t[0] + cos(a) * (t[3] + q), Y = t[1] + t[4] * .5 + sin(a) * (t[4] * .5 + q + .1), Z = -(side ? TUN1 : TUN0) + sg * R.r(.2, .42), k = side ? 1.6 : 1; Plants.add('hang', X, Y, Z, R.r(.24, .62) * k, R, 55, R(), side ? PI : R.r(-.5, .5)); if (i % 2) Plants.add('fern', X, Y + .06, Z + sg * .05, R.r(.3, .55) * k, R); } }
    for (let i = 0; i < 640; i++) { const x = R.r(-140, 140), z = R.r(-57, -7), y = H(x, z); if (y < 16) continue; Plants.add(R() < .45 ? 'pine' : 'broad', x, y - .4, z, R.r(1, 1.7), R, 60); }
  }
  return { ground, water, cliff, ridges, petals, spring, plantOutside, boulders, mesh, gridGeo, outer, inner, both, span };
})();
