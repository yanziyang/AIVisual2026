// Box colliders in a hash grid: ray casts, character movement, navigation grid with A*.
const colliders = [], CELL = 4, cgrid = new Map(), ckey = (i, j) => i * 4096 + j;
function addCol(x0, y0, z0, x1, y1, z1, o = {}) {
  const c = Object.assign({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), kind: 'stone', cover: false, on: true, q: 0 }, o); colliders.push(c);
  for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++) for (let j = Math.floor(c.z0 / CELL); j <= Math.floor(c.z1 / CELL); j++) { const k = ckey(i, j); (cgrid.get(k) || cgrid.set(k, []).get(k)).push(c); } return c;
}
let qid = 0;
const rayHit = { t: 0, nx: 0, ny: 0, nz: 0, c: null };
// returns distance to the first solid box, or max. see=true ignores boxes that do not block sight or bullets
function raycast(ox, oy, oz, dx, dy, dz, max, see = false) {
  qid++; let best = max, i = Math.floor(ox / CELL), j = Math.floor(oz / CELL); rayHit.c = null; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  let tx = ((i + (dx > 0 ? 1 : 0)) * CELL - ox) * ix, tz = ((j + (dz > 0 ? 1 : 0)) * CELL - oz) * iz, t = 0; const ddx = Math.abs(CELL * ix), ddz = Math.abs(CELL * iz);
  while (t < best) {
    const list = cgrid.get(ckey(i, j));
    if (list) for (const c of list) { if (c.q === qid || !c.on || c.ghost) continue; c.q = qid; if (see && c.clear) continue;
      let a = (c.x0 - ox) * ix, b = (c.x1 - ox) * ix, ax = 0, n = a < b ? a : b, f = a < b ? b : a; a = (c.y0 - oy) * iy; b = (c.y1 - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > n) { n = a; ax = 1; } if (b < f) f = b;
      a = (c.z0 - oz) * iz; b = (c.z1 - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > n) { n = a; ax = 2; } if (b < f) f = b;
      if (n <= f && f > 0 && n < best && n > -1e-4) { best = Math.max(n, 0); rayHit.c = c; rayHit.nx = ax === 0 ? -sx : 0; rayHit.ny = ax === 1 ? (dy > 0 ? -1 : 1) : 0; rayHit.nz = ax === 2 ? -sz : 0; } }
    if (tx < tz) { t = tx; tx += ddx; i += sx; } else { t = tz; tz += ddz; j += sz; }
  }
  if (dy < 0) { const g = -oy / dy; if (g > 0 && g < best && groundAt(ox + dx * g, oz + dz * g) > -.5) { best = g; rayHit.c = GROUND; rayHit.nx = rayHit.nz = 0; rayHit.ny = 1; } }
  rayHit.t = best; return best;
}
const GROUND = { kind: 'snow' };
const landRects = [];   // [x0,z0,x1,z1] walkable ground at y=0; outside is water
function groundAt(x, z) { for (const r of landRects) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return 0; return -1.5; }
const _d = V3();
function los(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1e-6; return raycast(ax, ay, az, dx / d, dy / d, dz / d, d, true) >= d - .02; }
function near(x, z, r, fn) { qid++; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const l = cgrid.get(ckey(i, j)); if (l) for (const c of l) if (c.q !== qid && c.on) { c.q = qid; fn(c); } } }
// push a standing cylinder out of boxes, return floor height below it
function collide(p, r, h, step = .42) {
  for (let it = 0; it < 3; it++) { let hit = false; near(p.x, p.z, r, c => {
    if (c.y1 <= p.y + step || c.y0 >= p.y + h) return; const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > r * r) return; hit = true; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d + 1e-4; p.x += dx * k; p.z += dz * k; } else { const a = p.x - c.x0, b = c.x1 - p.x, e = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c.x0 - r; else if (m === b) p.x = c.x1 + r; else if (m === e) p.z = c.z0 - r; else p.z = c.z1 + r; } }); if (!hit) break; }
}
function floorAt(x, z, y, r = .2, step = .42) { let f = groundAt(x, z); near(x, z, r, c => { if (!c.ghost && c.y1 <= y + step && c.y1 > f && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) f = c.y1; }); return f; }

// ---- navigation
const NAV = { x: -30, z: -180, s: .5, w: 264, h: 392 }; const navBlock = new Uint8Array(NAV.w * NAV.h), navCost = new Uint8Array(NAV.w * NAV.h);
const navI = x => Math.floor((x - NAV.x) / NAV.s), navJ = z => Math.floor((z - NAV.z) / NAV.s), navX = i => NAV.x + (i + .5) * NAV.s, navZ = j => NAV.z + (j + .5) * NAV.s;
function buildNav() {
  navBlock.fill(1); for (const r of landRects) for (let j = Math.max(0, navJ(r[1] + .3)); j < Math.min(NAV.h, navJ(r[3] - .1)); j++) for (let i = Math.max(0, navI(r[0] + .3)); i < Math.min(NAV.w, navI(r[2] - .1)); i++) navBlock[j * NAV.w + i] = 0;
  const R = .34; for (const c of colliders) { if (!c.on || c.y0 > 1.6 || c.y1 < .45) continue; for (let j = Math.max(0, navJ(c.z0 - R)); j <= Math.min(NAV.h - 1, navJ(c.z1 + R)); j++) for (let i = Math.max(0, navI(c.x0 - R)); i <= Math.min(NAV.w - 1, navI(c.x1 + R)); i++) { const x = navX(i), z = navZ(j); if (x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R) navBlock[j * NAV.w + i] = 1; } }
  navCost.fill(0); for (let j = 1; j < NAV.h - 1; j++) for (let i = 1; i < NAV.w - 1; i++) { const k = j * NAV.w + i; if (!navBlock[k] && (navBlock[k - 1] || navBlock[k + 1] || navBlock[k - NAV.w] || navBlock[k + NAV.w])) navCost[k] = 1; }
}
const navFree = (x, z) => { const i = navI(x), j = navJ(z); return i >= 0 && j >= 0 && i < NAV.w && j < NAV.h && !navBlock[j * NAV.w + i]; };
function nearestFree(x, z, R = 8) { let i0 = navI(x), j0 = navJ(z), best = -1, bd = 1e9; for (let r = 0; r <= R; r++) { for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= NAV.w || j >= NAV.h) continue; if (navBlock[j * NAV.w + i]) continue; const d = (navX(i) - x) ** 2 + (navZ(j) - z) ** 2; if (d < bd) { bd = d; best = j * NAV.w + i; } } if (best >= 0) return best; } return -1; }
const nG = new Float32Array(NAV.w * NAV.h), nFrom = new Int32Array(NAV.w * NAV.h), nStamp = new Uint32Array(NAV.w * NAV.h), nClosed = new Uint32Array(NAV.w * NAV.h); let nRun = 0;
const heap = []; const hpush = (k, f) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, hpop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let a = 2 * i + 1, m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; a++; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
function findPath(ax, az, bx, bz, avoid) {
  const s = nearestFree(ax, az), e = nearestFree(bx, bz); if (s < 0 || e < 0) return null; if (s === e) return [[bx, bz]];
  nRun++; heap.length = 0; const W = NAV.w, ei = e % W, ej = (e / W) | 0; nG[s] = 0; nStamp[s] = nRun; nFrom[s] = -1; hpush(s, 0); let n = 0;
  while (heap.length && n++ < 40000) { const k = hpop()[1]; if (nClosed[k] === nRun) continue; nClosed[k] = nRun; if (k === e) break; const i = k % W, j = (k / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= NAV.h) continue; const q = b * W + a; if (navBlock[q] || nClosed[q] === nRun) continue; if (di && dj && (navBlock[j * W + a] || navBlock[b * W + i])) continue;
      let g = nG[k] + (di && dj ? 1.414 : 1) + navCost[q] * .9; if (avoid) { const x = navX(a) - avoid.x, z = navZ(b) - avoid.z, d = x * x + z * z; if (d < avoid.r * avoid.r) g += 3; }
      if (nStamp[q] !== nRun || g < nG[q]) { nStamp[q] = nRun; nG[q] = g; nFrom[q] = k; const hx = Math.abs(a - ei), hy = Math.abs(b - ej); hpush(q, g + Math.max(hx, hy) + .414 * Math.min(hx, hy)); } } }
  if (nClosed[e] !== nRun) return null; const c = []; for (let k = e; k >= 0; k = nFrom[k]) c.push([navX(k % W), navZ((k / W) | 0)]); c.reverse();
  const out = []; let a = 0; while (a < c.length - 1) { let b = Math.min(c.length - 1, a + 24); while (b > a + 1 && !navLine(c[a], c[b])) b--; out.push(c[b]); a = b; } return out;
}
function navLine(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .22); for (let i = 1; i < n; i++) { const t = i / n; if (!navFree(lerp(a[0], b[0], t), lerp(a[1], b[1], t))) return false; } return true; }
// ---- cover points around boxes marked as cover
const covers = [];
function buildCovers() {
  covers.length = 0; for (const c of colliders) { if (!c.cover || !c.on) continue; const low = c.y1 < 1.65, o = .5;
    const side = (nx, nz, a0, a1, fx) => { const len = a1 - a0, n = Math.max(1, Math.round(len / 1.3)); for (let i = 0; i < n; i++) { if (!low && n > 2 && i > 0 && i < n - 1) continue; const t = n === 1 ? (a0 + a1) / 2 : lerp(a0 + .25, a1 - .25, i / (n - 1)); const x = fx ? (nx > 0 ? c.x1 + o : c.x0 - o) : t, z = fx ? t : (nz > 0 ? c.z1 + o : c.z0 - o); if (navFree(x, z)) covers.push({ x, z, nx: -nx, nz: -nz, low, h: c.y1, user: null, c }); } };
    side(1, 0, c.z0, c.z1, true); side(-1, 0, c.z0, c.z1, true); side(0, 1, c.x0, c.x1, false); side(0, -1, c.x0, c.x1, false); }
}
