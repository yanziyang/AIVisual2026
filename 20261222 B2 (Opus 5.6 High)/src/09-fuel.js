// Fuel cells shaped to the wing, plus fuel, hydraulic and power lines along the spars.
function buildFuel(kit) {
  const R = kit.rand, L = LAYER.systems;
  const P = (m, paint, at, from, o = {}) => kit.add('fuel', m, { paint, at: clamp(at + R() * .03), from, layer: L, dur: .9, spin: [(R() - .5) * .3, (R() - .5) * .3, (R() - .5) * .3], ...o });
  const cell = (s, x0, x1, t0, t1, g) => {              // closed box that follows the wing's upper and lower surface
    const ax = x0 + g, bx = x1 - g, n = 5, rings = [], U = (x, f) => lerp(uAt(x, t0) + g * 1.3, uAt(x, t1) - g * 1.3, f);
    for (const x of [ax, ax, lerp(ax, bx, .5), bx, bx]) {
      const r = []; for (let k = 0; k < n; k++) { const u = U(x, k / (n - 1)); r.push([s * x, topIn(x, u) - .1, Z(u)]); } for (let k = n - 1; k >= 0; k--) { const u = U(x, k / (n - 1)); r.push([s * x, bot(x, u) + .1, Z(u)]); } rings.push(r);
    }
    for (const q of [0, 4]) { const r = rings[q], c = [0, 0, 0]; r.forEach(p => p.forEach((v, i) => c[i] += v / r.length)); rings[q] = r.map(() => c); }
    return flat(rings);
  };
  for (const s of [-1, 1]) for (let i = 0; i < RIBX.length - 1; i++) {
    const x = RIBX[i], x2 = RIBX[i + 1], q = i / RIBX.length;
    if (x2 < 23.5) for (let j = 0; j < 3; j++) if (!(i === 0 && j === 2)) P(cell(s, x, x2, SPART[j], SPART[j + 1], .055), 'orange', q * .6 + j * .03, [0, 2.4 + R() * 1.2, 0], { shade: .8 + hash1(i * 3 + j) * .35 });
    for (let k = 0; k < 4; k++) {
      const t = [.128, .345, .635, .838][k], u = uAt(x, t), v = uAt(x2, t), y = (a, b) => bot(a, b) + .15 + k % 2 * .05;
      P(rod([s * x, y(x, u), Z(u)], [s * x2, y(x2, v), Z(v)], .02, 6), k % 2 ? 'copper' : 'steel', .55 + q * .4, [s * 2, 1, 0]);
    }
    for (const t of [.128, .635]) { const u = uAt(x, t); P(cyl(.035, .035, .07, 8, M(s * x, bot(x, u) + .16, Z(u), 0, 0, Math.PI / 2)), 'dark', .6 + q * .4, [0, 1, 0]); }
  }
  // Feed lines from the wing roots to the engines, and power cables across the centre section
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) P(pipe([[s * 7.45, -.1 - k * .05, Z(8.9 + k * .09)], [s * 6.4, .3 - k * .04, Z(8.9 + k * .09)], [s * 5.6, .1 - k * .05, Z(9.3 + k * .1)], [s * 5.4, -.2, Z(10.3 + k * .15)]], .022, 6), ['orange', 'copper', 'steel'][k % 3], .78 + k * .02, [s, 1.6, 0]);
}
// Same as loft but with hard edges, for boxes.
function flat(rings) {
  const r = mesh(), m = rings[0].length, A = new V3(), B = new V3(), C = new V3();
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) {
    const q = [rings[i][j], rings[i][(j + 1) % m], rings[i + 1][j], rings[i + 1][(j + 1) % m]], b = r.p.length / 3;
    A.fromArray(q[3]).sub(C.fromArray(q[0])); B.fromArray(q[2]).sub(C.fromArray(q[1])); A.cross(B).normalize();
    for (const p of q) { r.p.push(...p); r.n.push(A.x, A.y, A.z); } r.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  return r;
}
