// The anatomy of the trunk as data: growth rings, then the wood cells of a ring as exact polygons.
// Lengths: rings in millimetres, cells in micrometres. Radial direction = +a, along the ring = +b.
const WOOD = { R: 1450, bark: 175, pith: [-.382, -.357] };   // wood radius mm, bark mm, pith position in metres (the target is 0,0)
WOOD.R0 = Math.hypot(...WOOD.pith) * 1000; WOOD.angle = Math.atan2(-WOOD.pith[1], -WOOD.pith[0]);
const wobble = th => .010 * Math.sin(2 * th + 1) + .006 * Math.sin(3 * th + 4) + .0035 * Math.sin(5 * th + 2);
const WOBBLE_GLSL = `float wobble(float t){return .010*sin(2.*t+1.)+.006*sin(3.*t+4.)+.0035*sin(5.*t+2.);}`;
const barkAt = th => WOOD.bark + 22 * Math.sin(7 * th + 1.3) + 14 * Math.sin(13 * th + .4);
const lateness = p => smooth(.5, .92, p);   // 0 earlywood, 1 latewood

const CELLS = (() => {
  const files = 64, pitch = 52, period = files * pitch, variants = [1240, 860, 1720], cells = [], first = [];
  const tile = variants.map((Lr, v) => {
    const R = rng(101 + v * 7), seeds = [], rays = []; first.push(cells.length);
    for (let j = R.range(3, 8) | 0; j < files - 2; j += R.range(6, 13) | 0) if (!(v === 0 && Math.abs(j - 32) < 4)) rays.push(j * pitch);
    for (let j = 0; j < files; j++) {
      const list = []; let q = 0; while (q < Lr) { const p = q / Lr, l = mix(61, 18, lateness(p)) * R.range(.84, 1.16) * (q ? 1 : R.range(.35, 1)); list.push(l); q += l; }
      const k = Lr / q; q = 0; for (const l0 of list) { const l = l0 * k; seeds.push({ s: (j + .5) * pitch + R.range(-3.2, 3.2) * (1 - lateness(q / Lr)), j, q: q + l / 2, l, h: R(), late: lateness((q + l / 2) / Lr) }); q += l; }
    }
    const cellsHere = [], clip = (poly, nx, ny, c, tag) => {   // keep the side where n.x <= c
      const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a.x + ny * a.y - c, db = nx * b.x + ny * b.y - c; if (da <= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tag: da <= 0 ? tag : a.tag }); } }
      return o;
    };
    // grid for neighbour search
    const G = 78, gx = Math.ceil(period / G), grid = new Map(), key = (x, y) => ((x % gx + gx) % gx) + y * 1000; seeds.forEach((s, i) => { const k = key(Math.floor(s.s / G), Math.floor(s.q / G)); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
    seeds.forEach((s, i) => {
      let poly = [{ x: -90, y: -90, tag: -1 }, { x: 90, y: -90, tag: -1 }, { x: 90, y: 90, tag: -1 }, { x: -90, y: 90, tag: -1 }];
      const near = []; for (let X = -2; X <= 2; X++) for (let Y = -2; Y <= 2; Y++) for (const j of grid.get(key(Math.floor(s.s / G) + X, Math.floor(s.q / G) + Y)) || []) if (j !== i) { let dx = seeds[j].s - s.s; dx -= period * Math.round(dx / period); const dy = seeds[j].q - s.q, d = Math.hypot(dx, dy); near.push([d, dx, dy, j]); }
      near.sort((a, b) => a[0] - b[0]); for (const [d, dx, dy, j] of near) if (d < 150) { const o = seeds[j], k = o.j === s.j ? 0 : (o.late + s.late) / 2, nx = mix(dx / d, Math.sign(dx), k * .93), ny = mix(dy / d, 0, k * .93), l = Math.hypot(nx, ny); poly = clip(poly, nx / l, ny / l, (nx * dx + ny * dy) / 2 / l, j); }
      poly = clip(poly, 0, 1, Lr - s.q, -1); poly = clip(poly, 0, -1, s.q, -1);
      for (const r of rays) { let dx = r - s.s; dx -= period * Math.round(dx / period); if (Math.abs(dx) < 90) poly = clip(poly, Math.sign(dx), 0, Math.abs(dx) - 7.5, -1); }
      const p = s.q / Lr, late = lateness(p); let type = 0; if (s.h < .03 && p > .12 && p < .9) type = 1;
      cellsHere.push({ x: s.s, y: s.q, type, h: R(), tw: (2.2 + 3.6 * late) * R.range(.9, 1.1), poly, len: s.l });
    });
    // rays: a line of long narrow cells running outwards from the pith
    for (const r of rays) { let q = 0; while (q < Lr) { let l = R.range(90, 190); if (Lr - q - l < 60) l = Lr - q; cellsHere.push({ x: r, y: q + l / 2, type: 2, h: R(), tw: 1.7, len: l, poly: [{ x: -7.5, y: -l / 2, tag: -1 }, { x: 7.5, y: -l / 2, tag: -1 }, { x: 7.5, y: l / 2, tag: -1 }, { x: -7.5, y: l / 2, tag: -1 }] }); q += l; } }
    cells.push(...cellsHere); return { L: Lr, cells: cellsHere, rays, seeds: seeds.length };
  });
  // the target: middle of a long wall between two files, inside the thick S2 layer of the cell on one side
  const T = tile[0].cells; let best = null;
  T.forEach((c, i) => { if (c.type || c.y / 1240 < .55 || c.y / 1240 > .68 || Math.abs(c.x - 32 * pitch) > 90) return; c.poly.forEach((a, k) => { const b = c.poly[(k + 1) % c.poly.length], l = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / l; if (nx < -.8 && a.tag >= 0 && !T[a.tag].type && (!best || l > best.l)) best = { l, i, c, k, a, b, nx, ny: -(b.x - a.x) / l, other: a.tag }; }); });
  const depth = 1.55; best.c.tw = 3.1; T[best.other].tw = 3.0;
  const tx = best.c.x + (best.a.x + best.b.x) / 2 - best.nx * depth, ty = best.c.y + (best.a.y + best.b.y) / 2 - best.ny * depth;
  // rows: [centre b, centre a, type, hash] [wall, edges, length, -] then edges [nb, na, c, neighbour row]
  const W = 12, rows = cells.length, data = new Float32Array(W * rows * 4); let most = 0;
  tile.forEach((t, v) => t.cells.forEach((c, i) => {
    const o = (first[v] + i) * W * 4; let e = []; c.poly.forEach((a, k) => { const b = c.poly[(k + 1) % c.poly.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > .02) e.push([(b.y - a.y) / l, -(b.x - a.x) / l, ((b.y - a.y) * a.x - (b.x - a.x) * a.y) / l, a.tag >= 0 ? first[v] + a.tag : -1, l]); });
    e.sort((a, b) => b[4] - a[4]); most = Math.max(most, e.length); c.edges = e = e.slice(0, 10);
    data.set([v ? c.x : c.x - tx, v ? c.y : c.y - ty, c.type, c.h, c.tw, e.length, c.len, 0], o);
    for (let k = 0; k < 10; k++) data.set(k < e.length ? e[k].slice(0, 4) : [0, 0, 1e6, -1], o + 8 + k * 4);
  }));
  // a map from position to cell number; the shader then finds the exact cell by its edges
  const mw = 2048, mh = 1024, map = new Uint16Array(mw * mh * 3);
  tile.forEach((t, v) => t.cells.forEach((c, i) => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of c.poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const sx = period / mw, sy = t.L / mh; for (let y = Math.max(0, Math.floor((c.y + y0) / sy)); y <= Math.min(mh - 1, Math.ceil((c.y + y1) / sy)); y++) for (let x = Math.floor((c.x + x0) / sx); x <= Math.ceil((c.x + x1) / sx); x++) {
      const px = (x + .5) * sx - c.x, py = (y + .5) * sy - c.y; let ok = true; for (const e of c.edges) if (e[0] * px + e[1] * py > e[2]) { ok = false; break; } if (ok) map[(v * mh + y) * mw + (x % mw + mw) % mw] = first[v] + i;
    }
  }));
  return { files, pitch, period, variants, rows, W, data, map, mw, mh: mh * 3, tx, ty, target: best, depth, most, tile, first };
})();

// Ring by ring, from the pith to the bark. The ring that holds the target has exactly the width of cell pattern 0.
const RINGS = (() => {
  const R = rng(77), r0 = WOOD.R0, w = []; let slow = 0; const width = r => { slow = slow * .86 + R.gauss() * .16; return Math.max(.45, (.88 + 1.7 * Math.exp(-r / 90)) * Math.exp(slow + R.gauss() * .13)); };
  const start = r0 - CELLS.ty / 1000, end = start + CELLS.variants[0] / 1000; let r = 0; while (r < start) { const x = width(r); w.push(x); r += x; }
  const k = start / r; for (let i = 0; i < w.length; i++) w[i] *= k; const targetRing = w.length; w.push(CELLS.variants[0] / 1000); r = end; while (r < 1500) { const x = width(r); w.push(x); r += x; }
  const n = w.length, data = new Float32Array(2048 * 4), idx = new Float32Array(8192), tone = new Uint8Array(16384); let b = -r0, wood = 0; const bounds = [];
  for (let i = 0; i < n; i++) { if (i === targetRing) b = -CELLS.ty / 1000; if (i === targetRing + 1) b = (CELLS.variants[0] - CELLS.ty) / 1000; bounds.push(b); if (b + r0 < WOOD.R) wood = i + 1; let v = 0, s = 9; CELLS.variants.forEach((L, j) => { const d = Math.abs(Math.log(w[i] * 1000 / L)); if (d < s) { s = d; v = j; } }); data.set([b, w[i], i === targetRing ? 0 : v, i === targetRing ? 0 : Math.floor(R() * CELLS.files) * CELLS.pitch], i * 4); b += w[i]; }
  let j = 0; for (let i = 0; i < 8192; i++) { const r = (i + .5) / 8192 * 1500 - r0; while (j < n - 1 && bounds[j + 1] < r) j++; idx[i] = j; }
  j = 0; const dark = w.map(() => R.range(.75, 1)); for (let i = 0; i < 16384; i++) { const r = (i + .5) / 16384 * 1500 - r0; while (j < n - 1 && bounds[j + 1] < r) j++; tone[i] = 255 * lateness((r - bounds[j]) / w[j]) * dark[j]; }
  return { n, wood, targetRing, w, bounds, data, idx, tone };
})();
