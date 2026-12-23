// Checks the scale bar against objects of known size, run inside the page by tools/shot.mjs:
//   "tree=@run tools/scale.js SCALE('tree')"   also: trunk rings cell layers bundle fibril bond
// Yellow crosses go where the data says a feature should be; look at the saved picture to see that they sit on it.
// The numbers compare the size measured on the screen with the scale bar against the size in the data.
window.SCALE = async name => {
  const { WOOD, RINGS, CELLS, NANO, FIBRIL, state } = ZOOM, A = WOOD.angle, U = [Math.cos(A), Math.sin(A)], Q = [-U[1], U[0]], wob = th => .010 * Math.sin(2 * th + 1) + .006 * Math.sin(3 * th + 4) + .0035 * Math.sin(5 * th + 2);
  const rim = th => { const r = WOOD.R / 1000 / (1 + wob(th)); return [WOOD.pith[0] + r * Math.cos(th), WOOD.pith[1] + r * Math.sin(th), 0]; }, um = (b, a) => [(Q[0] * b + U[0] * a) * 1e-6, (Q[1] * b + U[1] * a) * 1e-6, 0], mm = a => [U[0] * a * 1e-3, U[1] * a * 1e-3, 0];
  const T = CELLS.target, cen = [T.c.x - CELLS.tx, T.c.y - CELLS.ty], layer = e => um(T.nx * (CELLS.depth - e), T.ny * (CELLS.depth - e));
  const rod = r => [r.x * 1e-9, r.y * 1e-9, r.z * 1e-9], F = NANO.frame(NANO.target.rot), o = NANO.target, atom = p => [0, 1, 2].map(i => ([o.x, o.y, o.z][i] + F[0][i] * p[0] + F[1][i] * p[1] + F[2][i] * p[2]) * 1e-9), find = (a, u) => FIBRIL.atoms.find(p => p[6] === a && p[5] === u && p[7] === o.atom[7] && p[8] === o.atom[8]);
  const set = {
    trunk: [.95, () => { const p = [0, 1, 2, 3, 4, 5].map(i => rim(i * Math.PI / 3)); return { points: p, pairs: [[p[0], p[3], 'wood across, left to right'], [p[1], p[4], 'wood across, diagonal']] }; }],
    rings: [-2, () => { const k = RINGS.targetRing, p = [-2, -1, 0, 1, 2, 3].map(i => mm(RINGS.bounds[k + i])); return { points: p, pairs: [[p[2], p[3], 'the target ring, ' + (RINGS.w[k]).toFixed(2) + ' mm wide'], [p[0], p[5], 'five rings']] }; }],
    cell: [-3.7, () => { const p = T.c.poly.map(q => um(cen[0] + q.x, cen[1] + q.y)); return { points: p, pairs: [[p[0], p[p.length >> 1], 'across the target cell']] }; }],
    layers: [-4.95, () => { const p = [0, CELLS.depth, T.c.tw].map(layer); return { points: p, pairs: [[p[0], p[2], 'one cell wall, ' + T.c.tw + ' um']] }; }],
    bundle: [-6.75, () => { const c = NANO.rods.filter(r => Math.hypot(r.x - 30, r.y + 10) < 42).slice(0, 60), p = c.map(rod), s = c.map(r => [r, Math.min(...c.filter(q => q !== r).map(q => Math.hypot(q.x - r.x, q.y - r.y)))]).sort((a, b) => a[1] - b[1])[30][0], q = c.filter(k => k !== s).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; return { points: p, pairs: [[rod(s), rod(q), 'neighbouring microfibrils']] }; }],
    bond: [-8.85, () => { const p = ['C6', 'C5', 'O6', 'C4', 'O5', 'C1'].map(k => atom(find(k, o.atom[5]))), q = atom(find('C6', o.atom[5] + 2)); return { points: [...p, q], pairs: [[p[0], p[1], 'C6-C5 bond'], [p[0], p[2], 'C6-O6 bond'], [p[0], q, 'two glucose units along the chain']] }; }],
    tree: [2.42, () => { const c = ZOOM.cameraAt(2.42), t = ZOOM.trees.filter(t => t.H > 80 && t.z > 60 && Math.abs(t.x) < 60).slice(0, 4), p = t.flatMap(t => [[t.x, t.y + .25, t.z], [t.x, t.y + t.H, t.z]]); return { points: p, pairs: t.map((t, i) => [p[i * 2], p[i * 2 + 1], 'tree ' + t.H.toFixed(0) + ' m high']) }; }],
  }[name];
  await ZOOM.at(set[0], 24); const { points, pairs } = set[1](), cam = ZOOM.info.cam, bar = ZOOM.bar, el = document.getElementById('bar').getBoundingClientRect(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  document.getElementById('marks')?.remove(); const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'marks'; s.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; s.innerHTML = points.map(p => { const [x, y] = ZOOM.project(p); return `<path d="M${x - 7} ${y}h14M${x} ${y - 7}v14" stroke="#ff0" stroke-width="1.6"/>`; }).join(''); document.body.append(s);
  const out = { bar: `${bar.text} drawn ${el.width.toFixed(1)} px` };
  for (const [a, b, label] of pairs) { const d = a.map((x, i) => x - b[i]), real = Math.hypot(...d), depth = p => dot(p.map((x, i) => x / cam.d - cam.dir[i]), cam.f) / -dot(cam.dir, cam.f), flat = Math.hypot(dot(d, cam.r), dot(d, cam.u)), [x0, y0] = ZOOM.project(a), [x1, y1] = ZOOM.project(b), px = Math.hypot(x1 - x0, y1 - y0), read = px / el.width * bar.metres; out[label] = `real ${real.toExponential(3)} m, seen from this angle ${flat.toExponential(3)}, read off with the bar ${read.toExponential(3)}, depth ${depth(a).toFixed(3)} and ${depth(b).toFixed(3)} (1 = where the bar is exact)`; }
  return out;
};
