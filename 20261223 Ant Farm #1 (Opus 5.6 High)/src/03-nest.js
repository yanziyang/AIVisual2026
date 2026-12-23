// Digging fronts, chambers and the starting nest. A front only says where the ants are currently inclined to bite; every load is dug by an ant.
const faces = [], chambers = [], EX0 = -34, TZ = -2.3;
const boxed = (x, y, m = 5) => x < XL + m || x > -XL - m || y < YB + m || y > -m;
const stoneAt = (x, y, z) => mat[Math.round(gk(z)) * GXY + Math.round(gj(y)) * GX + Math.round(gi(x))] === STONE;
const openAt = (x, y) => open[cellOf(x, y)];
// Share of undug soil in a fan ahead: used to keep new tunnels away from old ones and from the frame
function room(x, y, th, len) {
  let s = 0, n = 0;
  for (let a = -.55; a <= .56; a += .275) for (let r = 5; r <= len; r += 1.5) { const px = x + Math.cos(th + a) * r, py = y + Math.sin(th + a) * r; n++; if (!boxed(px, py) && !openAt(px, py)) s++; }
  return s / n;
}
let faceId = 0;
function newFace(x, y, th, o = {}) {
  const f = { id: ++faceId, kind: 'tunnel', x, y, th, incl: th, r: rr(2.75, 3.25), len: 0, plan: rr(20, 42), ph: 1, miss: 0, bites: 0, n: 0, idle: 0, ...o };
  f.map = new ScentMap(() => {
    const out = [], R = f.kind === 'chamber' ? 5 : 4;
    for (let q = -R; q <= R; q++) for (let p = -R; p <= R; p++) if (p * p + q * q <= R * R && !boxed(f.x + p, f.y + q, 1.5)) { const c = cellOf(f.x + p, f.y + q); if (open[c]) out.push(c); }
    return out;
  }); f.map.update(); faces.push(f); return f;
}
// a low vault with a nearly flat floor that rises a little towards the back
const inChamber = (c, x, y, z) => { const u = (x - c.x) / c.hw, b = (noise(x * .35 + c.x, z * .3, c.y) - .5) * 1.5, v = (y - c.y - b) / (y - b > c.y ? c.hh * 1.25 : c.hh * .9 + Math.min(0, z + 1) * .2), w = (z + 2.6) / 5.2; return u * u + v * v + w * w * w * w < 1; };
function newChamber(x, y, hw, hh) {
  const c = { id: chambers.length, x, y, hw, hh, done: false, born: colony.t };
  c.map = new ScentMap(() => {
    const out = []; for (let q = -hh; q <= hh; q++) for (let p = -hw * .6; p <= hw * .6; p++) { const n = cellOf(x + p, y + q); if (open[n]) out.push(n); } return out;
  }); c.map.update(); chambers.push(c); return c;
}
// Find a bit of exposed soil inside the front's outline, near (hx,hy,hz)
const bite = { x: 0, y: 0, z: 0 };
function pickBite(f, hx, hy, hz) {
  let best = 1e9; const c = f.ch;
  for (let t = 0; t < 46; t++) {
    let x, y, z;
    if (c) { x = c.x + rr(-1, 1) * c.hw; y = c.y + rr(-1, 1.25) * c.hh; z = rr(-7.6, -.2); if (!inChamber(c, x, y, z)) continue; }
    else {
      const u = rr(-2, 2), a = rnd() * 6.2832, r = Math.sqrt(rnd()) * f.r, v = Math.cos(a) * r; z = TZ + Math.sin(a) * r * 1.25; if (z > -.15) continue;
      x = f.x + Math.cos(f.th) * u - Math.sin(f.th) * v; y = f.y + Math.sin(f.th) * u + Math.cos(f.th) * v;
    }
    if (z < DIGZ + .3) z = DIGZ + .3;
    if (sample(x, y, z) < .5 || Math.hypot(S.x, S.y, S.z) < .3 || stoneAt(x, y, z)) continue;
    const d = Math.hypot(x - hx, y - hy, z - hz) + rnd() * 1.5 - (z > -1.6 ? 1.6 : 0); if (d < best)   // clear the glass first
      { best = d; bite.x = x; bite.y = y; bite.z = z; }
  }
  return best < 1e9;
}
const tidy = f => f.ch ? clearIslands(f.ch.x - f.ch.hw - 4, f.ch.x + f.ch.hw + 4, f.ch.y - f.ch.hh - 5, f.ch.y + f.ch.hh + 6) : clearIslands(f.x - 9, f.x + 9, f.y - 9, f.y + 9);
function endFace(f) { const i = faces.indexOf(f); if (i >= 0) faces.splice(i, 1); f.dead = true; }
// Called when the current outline is dug clear: move on, bend, widen into a chamber, or stop
function advance(f) {
  f.miss = 0; if (f.ch || (f.adv = (f.adv || 0) + 1) % 5 === 0) tidy(f);
  if (f.ch) {
    const c = f.ch; c.done = true; c.t = colony.t; endFace(f);
    if (chance(.75)) { const s = chance(.5) ? 1 : -1; for (const q of [s, -s]) { const x = c.x + q * c.hw * .8, th = q > 0 ? rr(-1.1, -.35) : Math.PI + rr(.35, 1.1); if (room(x, c.y, th, 16) > .8) { newFace(x, c.y - c.hh * .2, th); break; } } }
    return;
  }
  let best = -1, bt = f.th;
  for (let a = -.6; a <= .61; a += .2) { const th = f.th + a, s = room(f.x, f.y, th, 13) - Math.abs(Math.sin((th - f.incl) / 2)) * .5 + rnd() * .16 - Math.abs(a) * .1; if (s > best) { best = s; bt = th; } }
  if (chance(.05)) f.incl = f.incl > -Math.PI / 2 ? rr(-1.25, -.15) : Math.PI + rr(.15, 1.25);
  if (stoneAt(f.x + Math.cos(bt) * 3, f.y + Math.sin(bt) * 3, TZ)) { bt += (f.turn ||= chance(.5) ? 1 : -1) * .5; if ((f.stone = (f.stone || 0) + 1) > 14) return endFace(f); }
  else f.turn = 0;
  f.th = bt; f.x += Math.cos(bt) * .9; f.y += Math.sin(bt) * .9; f.len += .9; f.map.version = -1;
  if (boxed(f.x, f.y, 6.5) || (f.len > 6 && room(f.x, f.y, f.th, 8) < .45)) return endFace(f);
  if (f.len > f.plan) {
    const s = Math.cos(f.th) > 0 ? 1 : -1, hw = rr(8.5, 13.5), hh = rr(3, 3.9), x = f.x + s * hw * .8, y = f.y + .3; let ok = y < -13;
    for (let a = 0; a < 6.28 && ok; a += .3) for (const m of [.75, 1.35]) { const px = x + Math.cos(a) * hw * m, py = y + Math.sin(a) * (hh + 3.5) * m; if (boxed(px, py, 4) || (openAt(px, py) && Math.hypot(px - f.x, py - f.y) > 7)) { ok = false; break; } }
    if (ok) { f.kind = 'chamber'; f.ch = newChamber(x, y, hw, hh); f.x = x - s * hw * .7; f.y = y; f.map.version = -1; }
    else if ((f.plan += 9) > 90) endFace(f);
  }
}
// A crowded ant starts a side tunnel where it stands, if there is undug soil beside it
function tryBranch(x, y) {
  if (y > -10 || boxed(x, y, 9)) return null;
  for (const f of faces) if (Math.hypot(f.x - x, f.y - y) < 18) return null;
  let best = .86, bt = null;
  for (let t = 0; t < 8; t++) { const right = chance(.5), th = right ? rr(-1.2, .12) : Math.PI - rr(-1.2, .12), s = room(x, y, th, 15); if (s > best) { best = s; bt = th; } }
  return bt === null ? null : newFace(x + Math.cos(bt) * 2, y + Math.sin(bt) * 2, bt);
}
// The nest the farm starts with is cut by the same rules, only at once
function autoDig(f, steps, fixed) {
  for (let s = 0; s < steps && !f.dead; s++) {
    for (let t = 0; t < 170; t++) {
      let x, y, z; const c = f.ch;
      if (c) { x = c.x + rr(-1, 1) * c.hw; y = c.y + rr(-1, 1.25) * c.hh; z = rr(-7.6, 0); if (!inChamber(c, x, y, z)) continue; }
      else { const u = rr(-1, 1), a = rnd() * 6.2832, r = Math.sqrt(rnd()) * f.r, v = Math.cos(a) * r; z = TZ + Math.sin(a) * r * 1.25; x = f.x + Math.cos(f.th) * u - Math.sin(f.th) * v; y = f.y + Math.sin(f.th) * u + Math.cos(f.th) * v; }
      f.vol = (f.vol || 0) + carve(x, y, z, .8, true);
    }
    if (f.ch) { if (s > 9) { hollow(f.ch); f.ch.done = true; f.ch.t = -1e4; endFace(f); } }
    else if (fixed) { f.th += rr(-.12, .12) - (f.th - f.incl) * .2; f.x += Math.cos(f.th) * .9; f.y += Math.sin(f.th) * .9; f.len += .9; } else advance(f);
  }
  return f.vol;
}
function hollow(c) { for (let k = COLZ; k < GZ - P; k++) for (let j = Math.floor(gj(c.y - 7)); j < gj(c.y + 8); j++) for (let i = Math.floor(gi(c.x - c.hw)); i < gi(c.x + c.hw); i++) { const n = k * GXY + j * GX + i; if (vox[n] && mat[n] !== STONE && inChamber(c, XL + (i - P + .5) * VS, YB + (j - P + .5) * VS, -DEPTH + (k - P + .5) * VS)) setVox(n, i, j, k, 0); } }
function startNest() {
  faces.length = chambers.length = 0; fillSoil(); let v = 0;
  for (let y = 5; y > -4; y -= .5) for (let t = 0; t < 40; t++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 3; carve(EX0 + Math.cos(a) * r, y, TZ + Math.sin(a) * r * 1.25, .8, true); }
  holes.push({ x: EX0, r: 3.4 });
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) scanTop(i, k);
  const shaft = newFace(EX0, -3, -1.5, { plan: 1e9, r: 3 }); v += autoDig(shaft, 52, true); const sx = shaft.x, sy = shaft.y; endFace(shaft);
  const dig = (x, y, hw, hh) => { const f = newFace(x, y, 0, { kind: 'chamber' }); f.ch = newChamber(x, y, hw, hh); v += autoDig(f, 12); return f.ch; };
  dig(sx - 9, sy - 1, 12.5, 4);
  const mid = shaftAt(-22), arm = newFace(mid, -21, -.25, { plan: 1e9, r: 2.9 }); v += autoDig(arm, 13, true); const ax = arm.x, ay = arm.y; endFace(arm); dig(ax + 8, ay, 10.5, 3.5);
  const arm2 = newFace(sx + 2, sy + 4, -.55, { plan: 26, r: 2.9 }); v += autoDig(arm2, 13, true);
  clearIslands(EX0 - 40, EX0 + 45, -66, -2, true);
  // the soil from that is already on the surface
  for (let n = Math.round(v / 1.1); n > 0; n--) { const s = chance(.5) ? 1 : -1; deposit(EX0 + s * (6 + Math.abs(gauss()) * 21), rr(-9.5, -.5), 1.1, true); }
  refreshAll(); clearIslands(EX0 - 40, EX0 + 45, -66, -2);
}
function shaftAt(y) { let s = 0, n = 0; for (let x = EX0 - 15; x < EX0 + 15; x++) if (openAt(x, y)) { s += x + .5; n++; } return n ? s / n : EX0; }
