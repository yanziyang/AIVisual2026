// The colony: each ant follows a few local rules. Nothing here is a recorded animation.
const colony = { t: 0, food: 80, water: 60, born: 0, laid: 0, loads: 0, meals: 0, greets: 0, need: {}, cap: 240, keeper: true, workers: 0, queen: null, foundT: -1e9 };
const ants = [], brood = [], foods = [], trail = new Float32Array(CX * CY);
// Two maps lead out of the nest, over the rim of the crater to the left or to the right
const OUT = [-1, 1].map(s => new ScentMap(() => { const o = []; for (const e of holes) for (let p = 7; p < 10; p++) { const x = e.x + s * p, g = Math.max(groundY(x, -3), groundY(x, -7)); for (let q = 0; q < 3; q++) o.push(cellOf(x, g + q + .3)); } return o; }));
const leave = (a, side) => { const m = OUT[side > 0 ? 1 : 0]; return follow(a, m) < 2.5; };
const T = { REST: 0, PATROL: 1, GOFACE: 2, BITE: 3, CARRY: 4, FORAGE: 5, FEED: 6, HOME: 7, NURSE: 8, FETCH: 9, PLACE: 10, ATTEND: 11, QUEEN: 12, FALL: 13, BURY: 14, DEAD: 15 };
let antId = 0;
class Ant {
  constructor(x, y, z, age, queen) {
    Object.assign(this, { id: ++antId, queen: !!queen, size: queen ? 1 : rr(.93, 1.08), x, y, z, nx: 0, ny: 1, nz: 0, hx: chance(.5) ? 1 : -1, hy: 0, hz: 0, dx: 1, dy: 0, dz: 0, v: 0, sp: 0, age, callow: 0,
      st: T.REST, sub: 0, t: rr(0, 30), to: null, reach: 3, load: 0, crop: 0, item: null, pieces: 0, face: null, side: -1, pairT: 0, pair: null, kind: 0, cd: rr(0, 8), wob: rnd() * 99, dist: 0, turned: 0,
      sx: x, sy: y, stuckT: 0, nudge: 0, stuck: 0, lift: 0, liftTo: 0, vy: 0, groom: 0, look: 0, life: 0 });
    land(this);
  }
}
const outside = (x, y) => { if (y < -4) return false; for (const e of holes) if (Math.abs(x - e.x) < e.r + .8) return y > -1; return y > groundY(x, -5) - 1.2; };
// Put a point onto the nearest walking surface
function settle(a, it = 3) {
  for (let i = 0; i < it; i++) {
    const f = sample(a.x, a.y, a.z), g = Math.hypot(S.x, S.y, S.z); if (g < .12) return false;
    const d = clamp((f - .5) / g, -.4, .4); a.x -= S.x / g * d; a.y -= S.y / g * d; a.z -= S.z / g * d; if (Math.abs(f - .5) < .04) break;
  }
  return S.f < .85;
}
function land(a) {
  a.x = clamp(a.x, XL + .5, -XL - .5); a.z = clamp(a.z, -9.5, -.5);
  for (let i = 0; i < 400 && sample(a.x, a.y, a.z) < .5 && a.y > YB; i++) a.y -= .25;
  for (let i = 0; i < 400 && sample(a.x, a.y, a.z) > .97; i++) a.y += .25;
  settle(a, 12); const g = Math.hypot(S.x, S.y, S.z) || 1; a.nx = -S.x / g; a.ny = -S.y / g; a.nz = -S.z / g; orient(a);
}
function orient(a) {                               // keep the heading at a right angle to the surface
  let d = a.hx * a.nx + a.hy * a.ny + a.hz * a.nz; a.hx -= d * a.nx; a.hy -= d * a.ny; a.hz -= d * a.nz; let l = Math.hypot(a.hx, a.hy, a.hz);
  if (l < .05) { a.hx = a.ny; a.hy = -a.nx; a.hz = .3; d = a.hx * a.nx + a.hy * a.ny + a.hz * a.nz; a.hx -= d * a.nx; a.hy -= d * a.ny; a.hz -= d * a.nz; l = Math.hypot(a.hx, a.hy, a.hz) || 1; }
  a.hx /= l; a.hy /= l; a.hz /= l;
}

// ---- walking on any surface
function walk(a, dt) {
  let { nx, ny, nz } = a, ux = a.dx + a.px, uy = a.dy + a.py, uz = a.dz + a.pz; if (a.queen) uz = uz * .3 + clamp(-4.2 - a.z, -1, 1) * .3;   // too long to turn her side to the pane
  // outside, up on a pane: come straight down, an ant there seems to hang in the air
  if (a.y > -2 && (nz > .5 || nz < -.5) && holes.every(e => Math.abs(a.x - e.x) > e.r + 3) && a.y > groundY(a.x, clamp(a.z, -9, -1)) + .9) { ux *= .25; uy = -2.4; uz = 0; }
  else if (a.y > -1 && ny > .5 && (a.z > -2.2 || a.z < -7.8) && holes.every(e => Math.abs(a.x - e.x) > e.r + 3)) uz += a.z > -5 ? -.8 : .8;
  let up = ux * nx + uy * ny + uz * nz;
  let tx = ux - up * nx, ty = uy - up * ny, tz = uz - up * nz;
  if (up > .3) { const s = a.side * up * 1.3; tx -= s * nz * nx; ty -= s * nz * ny; tz += s * (1 - nz * nz); }   // goal is across the gap: walk round the tube
  if (nz < -.55) { const s = a.queen ? 1 : .5; tx += s * ny * nx; ty -= s * (1 - ny * ny); tz += s * ny * nz; }   // rather not on the front glass
  if (a.nudge > 0) { a.nudge -= dt; const c = Math.cos(a.id + a.stuck * 2.4), s = Math.sin(a.id + a.stuck * 2.4), qx = ny * a.hz - nz * a.hy, qy = nz * a.hx - nx * a.hz, qz = nx * a.hy - ny * a.hx; tx = tx * .3 + a.hx * c + qx * s; ty = ty * .3 + a.hy * c + qy * s; tz = tz * .3 + a.hz * c + qz * s; }
  const l = Math.hypot(tx, ty, tz); let ang = 0;
  if (l > .08) {
    tx /= l; ty /= l; tz /= l; const cos = a.hx * tx + a.hy * ty + a.hz * tz, sin = nx * (a.hy * tz - a.hz * ty) + ny * (a.hz * tx - a.hx * tz) + nz * (a.hx * ty - a.hy * tx);
    ang = Math.atan2(sin, cos); if (ang > 3) ang = a.id & 1 ? 3 : -3;
  }
  const rate = (a.queen ? 1.2 : 7) * dt, turn = clamp(ang, -rate, rate) + (a.sp > 1 ? Math.sin(a.wob += dt * 5) * dt * .9 : 0); a.turned += Math.abs(turn);
  { const c = Math.cos(turn), s = Math.sin(turn), qx = ny * a.hz - nz * a.hy, qy = nz * a.hx - nx * a.hz, qz = nx * a.hy - ny * a.hx; a.hx = a.hx * c + qx * s; a.hy = a.hy * c + qy * s; a.hz = a.hz * c + qz * s; }
  const want = a.pairT > 0 ? 0 : a.v * Math.max(.2, Math.cos(ang)); a.sp += (want - a.sp) * Math.min(1, dt * 9);
  let move = a.sp * dt; if (move < 1e-4) { if (a.life++ % 8) return; move = 1e-4; }
  a.dist += move; const n = Math.ceil(move / .3), st = move / n;
  for (let i = 0; i < n; i++) {
    a.x += a.hx * st; a.y += a.hy * st; a.z += a.hz * st;
    if (!settle(a, 2)) { if (S.f < .5) { a.back = a.st; a.st = T.FALL; a.vy = 0; } else if (a.gx !== undefined && sample(a.gx, a.gy, a.gz) < .8) { a.x = a.gx; a.y = a.gy; a.z = a.gz; a.nudge = .4; a.stuck++; } else { a.y += .3; colony.dugOut = (colony.dugOut || 0) + 1; } return; }
    const g = Math.hypot(S.x, S.y, S.z) || 1, k = .45; a.nx += (-S.x / g - a.nx) * k; a.ny += (-S.y / g - a.ny) * k; a.nz += (-S.z / g - a.nz) * k;
    const m = Math.hypot(a.nx, a.ny, a.nz) || 1; a.nx /= m; a.ny /= m; a.nz /= m; orient(a);
  }
  a.gx = a.x; a.gy = a.y; a.gz = a.z;
}
// Heading left or right over the ground outside: climb what is in the way, come down off the glass
function along(a, dir, z) { a.dx = dir; a.dy = 0; a.dz = a.z > -1.9 ? -.9 : a.z < -8.1 ? .9 : z; if (a.nx * dir < -.35) a.dy = 1.2; else if (Math.abs(a.nz) > .6) a.dy = -2.6; }
const toward = (a, x, y, z) => { const ex = x - a.x, ey = y - a.y, ez = z - a.z, l = Math.hypot(ex, ey, ez) || 1; a.dx = ex / l; a.dy = ey / l; a.dz = ez / l; return l; };
const D_ = { x: 0, y: 0 };
function follow(a, map) { const d = map.dir(a.x, a.y, D_); if (d < INF) { a.dx = D_.x; a.dy = D_.y; a.dz = 0; } return d; }

// ---- choosing what to do
const broodChamber = kind => { const c = colony.rooms; return chambers[kind === 2 ? c.pupae : kind === 1 ? c.larvae : c.queen]; };
function assignRooms() {
  const r = colony.rooms || (colony.rooms = { queen: 0, larvae: 0, pupae: 1 }), done = chambers.filter(c => c.done); if (done.length < 3) return;
  const q = chambers[r.queen], deep = done.filter(c => colony.t - c.t > 150 && c.y < q.y - 22 && c.hw > 9.5).sort((a, b) => a.y - b.y)[0]; if (deep) r.queen = deep.id;
  const now = chambers[r.queen], near = done.filter(c => c.id !== r.queen && c.id !== r.pupae && colony.t - c.t > 90).sort((a, b) => Math.hypot(a.x - now.x, a.y - now.y) - Math.hypot(b.x - now.x, b.y - now.y))[0];
  if (near && Math.hypot(near.x - now.x, near.y - now.y) < 70) r.larvae = near.id; else if (deep) r.larvae = r.queen;
}
function set(a, st, t = 0) { a.st = st; a.sub = 0; a.t = t; a.tt = 0; a.face = null; a.side = chance(.88) ? -1 : 1; if (a.corpse && st !== T.BURY) { a.corpse.want = null; if (a.corpse.by === a) { a.corpse.by = null; a.corpse.x = a.x; a.corpse.y = a.y + .4; a.corpse.z = a.z; land(a.corpse); } a.corpse = null; } if (a.item && st !== T.PLACE) { a.item.by = null; dropBrood(a.item, a.x + a.hx, a.y + a.hy, a.z + a.hz); a.item = null; } }
function decide(a) {
  if (!a.queen && a.callow < .3 && chance(.4)) { const d = ants.find(b => b.st === T.DEAD && !b.want && !b.done); if (d) { set(a, T.BURY); a.corpse = d; d.want = a; d.map = new ScentMap(() => [cellOf(d.x, d.y), cellOf(d.x, d.y + 1), cellOf(d.x + 1, d.y), cellOf(d.x - 1, d.y)]); d.map.update(); return; } }
  const n = colony.need, g = a.age, young = 1 - smooth(.28, .55, g), old = smooth(.42, .75, g);
  const w = [.85, .3, n.dig * 3 * (1 - Math.abs(g - .52) * 1.3), n.forage * 2 * old, n.nurse * 2.6 * young, n.attend * young];
  if (a.callow > .3) w[2] = w[3] = 0;
  let s = 0; for (const v of w) s += Math.max(0, v); s *= rnd(); let c = 0; while (c < 5 && (s -= Math.max(0, w[c])) > 0) c++;
  if (c === 0) { set(a, T.REST, rr(15, 80)); const l = chambers.filter(c => c.done); a.to = pick(l); a.reach = rr(.5, 7); }
  else if (c === 1) { set(a, T.PATROL, rr(15, 50)); a.to = chance(.3) && faces.length ? pick(faces) : pick(chambers); }
  else if (c === 2) goDig(a); else if (c === 3) set(a, T.FORAGE, rr(70, 150)); else if (c === 4) set(a, T.NURSE, rr(40, 100)); else set(a, T.ATTEND, rr(15, 60));
}
function goDig(a) {                                // choose a digging front by how strongly it smells of recent digging
  let s = 0; for (const f of faces) s += f.n < 11 ? .15 + f.ph : 0; if (!s) { set(a, T.PATROL, 15); a.to = pick(chambers); return; }
  s *= rnd(); let f = null; for (const g of faces) if (g.n < 11 && (s -= .15 + g.ph) <= 0) { f = g; break; } f ||= faces[0]; set(a, T.GOFACE); a.face = f;
}
// ---- brood and food
const KIND = ['egg', 'larva', 'pupa', 'morsel'];
function dropBrood(b, x, y, z) {
  b.x = x; b.y = y; b.z = clamp(z, -7, -1.2);
  for (let i = 0; i < 80 && sample(b.x, b.y, b.z) > .5; i++) b.y += .2;
  for (let i = 0; i < 200 && sample(b.x, b.y, b.z) < .5; i++) b.y -= .2;
  let h = 0; for (const o of brood) if (o !== b && !o.by && Math.abs(o.x - b.x) < .8 && Math.abs(o.z - b.z) < .8 && Math.abs(o.y - b.y) < 2.4) h += o.kind === 0 ? .16 : .38;
  b.y += Math.min(h, 1.9); b.rot = rnd() * 6.28; b.tilt = rr(-.35, .35);
}
function addBrood(kind, x, y, z, age = 0) { const b = { kind, age, fed: kind ? 1 : 0, x, y, z, rot: 0, tilt: 0, by: null, want: null, id: ++antId }; dropBrood(b, x, y, z); brood.push(b); return b; }
const pileOf = kind => { const c = broodChamber(kind), s = kind === 0 ? -.3 : kind === 1 ? (colony.rooms.larvae === colony.rooms.queen ? .42 : 0) : -.1; return { c, x: c.x + s * c.hw, y: c.y, w: kind === 0 ? 1.3 : 2.6 }; };
const misplaced = b => { if (b.kind > 2) return false; const p = pileOf(b.kind); return Math.abs(b.x - p.x) > p.w * 2.6 + 1.5 || Math.abs(b.y - p.y) > p.c.hh * 2 + 2; };
const LIFE = [500, 1000, 850];                      // seconds in each stage at normal speed: far faster than in life
function addFood(type, x, big = 1) {
  const x0 = x, free = q => q > XL + 8 && q < -XL - 8 && holes.every(e => Math.abs(q - e.x) >= 13) && foods.every(f => Math.abs(q - f.x) >= 8.5);
  for (let d = 0; d < 260 && !free(x); d++) x = x0 + (d >> 1) * (d & 1 ? -1 : 1);
  const z = -4.6, f = { type, x, z, y: 30, vy: 0, r: type === 'fly' ? 1.7 : type === 'water' ? 3.2 : 2.7, full: type === 'fly' ? 34 : type === 'water' ? 45 : 70, id: ++antId, seed: rnd() }; f.left = f.full *= big; f.rest = false; foods.push(f); return f;
}
const foodR = f => f.r * Math.cbrt(Math.max(.02, f.left / f.full));
const wants = f => f.left > .5 && f.rest && (f.type === 'honey' || f.type === 'fly' || (f.type === 'water' && colony.water < 75));

// ---- one ant, one moment
function think(a, dt) {
  a.t -= dt; a.tt = (a.tt || 0) + dt; a.v = 0; const sp = a.size * (a.callow > .3 ? 6 : 10.5);
  switch (a.st) {
    case T.REST:
      if (!a.to) a.to = chambers[0];
      if (a.sub === 0) { a.v = sp * .8; if (follow(a, a.to.map) < a.reach || a.tt > 60) { a.sub = 1; a.t = rr(20, 90); } a.t += dt; }
      else { if (a.groom > 0) a.groom -= dt; else if (chance(dt * .035)) a.groom = rr(3, 7); if (a.shift > 0) { a.shift -= dt; a.v = 3; } else if (chance(dt * .05)) { a.shift = rr(.3, .8); a.dx = rr(-1, 1); a.dy = rr(-1, .3); a.dz = rr(-1, 1); } if (a.t < 0) { a.groom = 0; decide(a); } }
      break;
    case T.PATROL: {
      a.v = sp * .85; const d = follow(a, a.to.map); if (a.to.dead) a.to = pick(chambers); if (d < 4) a.to = pick(chambers); if (a.t < 0) decide(a);
      if (colony.need.branch && chance(dt * .06) && tryBranch(a.x, a.y)) goDig(a);
      break; }
    case T.GOFACE: {
      const f = a.face; if (!f || f.dead) { decide(a); break; } a.v = sp; const d = follow(a, f.map);
      if (d < (f.ch ? 7 : 2.5)) {
        if (pickBite(f, a.x + a.hx * 1.5, a.y + a.hy * 1.5, a.z + a.hz * 1.5)) { f.miss = 0; const q = { x: bite.x, y: bite.y, z: bite.z }; set(a, T.BITE); a.face = f; a.q = q; }
        else if (++f.miss > (f.ch ? 5 : 2)) advance(f); else { a.nudge = .4; a.stuck++; }
      }
      if (a.tt > 90) decide(a); break; }
    case T.BITE: {
      const q = a.q, f = a.face; if (f.dead) { decide(a); break; }
      if (a.sub === 0) { a.v = 6; const d = toward(a, q.x, q.y, q.z), e = Math.hypot(a.x + a.hx * 1.5 * a.size - q.x, a.y + a.hy * 1.5 * a.size - q.y, a.z + a.hz * 1.5 * a.size - q.z);
        if (e < 1.25 || d < 1.5) { a.sub = 1; a.t = rr(1.6, 4.2); } else if (a.tt > 5) { set(a, T.GOFACE); a.face = f; } }
      else { toward(a, q.x, q.y, q.z); if (a.t < 0) {
        const v = carve(q.x, q.y, q.z, rr(.66, .82)); bitten.push(q.x, q.y); if (bitten.length > 400) bitten.splice(0, 2); f.ph = Math.min(3, f.ph + .1); f.idle = 0;
        if (v > .12) { if (++f.bites % 14 === 0) tidy(f); set(a, T.CARRY); a.load = v; a.tint = hash(q.x * 9 | 0, q.y * 9 | 0, 3); a.ly = q.y; const e = holes[0]; let b = 1e9; for (let t = 0; t < 4; t++) { const x = e.x + (chance(.5) ? 1 : -1) * (e.r + 5 + Math.abs(gauss()) * 34); if (Math.abs(x) > 134 || foods.some(o => Math.abs(o.x - x) < o.r + 4)) continue; const s = groundY(x, -5) + Math.abs(x - e.x) * .035; if (s < b) { b = s; a.q = x; } } if (b === 1e9) a.q = e.x + 20; }
        else { set(a, T.GOFACE); a.face = f; } } }
      break; }
    case T.CARRY:
      a.v = sp * .72;
      if (!a.sub) { if (leave(a, a.q - holes[0].x)) a.sub = 1; }
      else {
        const e = a.q - a.x; if (Math.abs(e) < 2 && holeCap(a.x) <= 1) a.q = clamp(a.q + (a.q > holes[0].x ? 7 : -7), -134, 134); if (a.tt > 60 && Math.abs(a.q) > 125) a.q *= .8; along(a, Math.sign(e), Math.sin(a.wob * .3) * .5);
        if ((Math.abs(e) < 1.5 || a.tt > 80) && a.ny > .3 && holeCap(a.x) > 1) { deposit(a.x + a.hx * 1.9, a.z + a.hz * 1.9, a.load); colony.loads++; a.load = 0; const f = a.face; if (colony.need.dig > .05 && chance(.8)) goDig(a); else decide(a); a.nudge = .3; }
      }
      break;
    case T.FORAGE: {
      a.v = sp * 1.3;
      if (!a.sub) {
        if (a.tt <= dt) {                          // leaving: left or right, by the scent on each side
          const x = holes[0].x, l = trailSum(x - 6, -1), r = trailSum(x + 6, 1), k = 4; a.fd = chance((k + l) ** 2 / ((k + l) ** 2 + (k + r) ** 2)) ? -1 : 1;
        }
        a.t += dt; if (leave(a, a.fd)) a.sub = 1; if (a.tt > 90) decide(a); break;
      }
      if ((a.scan = (a.scan || 0) - dt) < 0) {
        a.scan = rr(.5, 1); a.fz = clamp((a.fz || 0) * .6 + rr(-.6, .6), -.8, .8);
        const h = trailSum(a.x, a.fd), b = trailSum(a.x, -a.fd); if (b > 6 && h < b * .3 && chance(.25) || chance(.018)) a.fd = -a.fd;
        if (a.x < XL + 5) a.fd = 1; if (a.x > -XL - 5) a.fd = -1;
        a.aim = null; let bd = 15; for (const f of foods) { const d = Math.abs(f.x - a.x); if (d < bd && wants(f)) { bd = d; a.aim = f; } }
      }
      if (a.aim && a.aim.left > .5) { const f = a.aim, d = toward(a, f.x, f.y, f.z); if (Math.abs(a.nz) > .6) a.dy -= .8; if (d < foodR(f) + 2.1 * a.size) { set(a, T.FEED, f.type === 'fly' ? rr(4, 9) : rr(8, 18)); a.food = f; } }
      else along(a, a.fd, a.fz);
      if (a.t < 0) { set(a, T.REST, 40); a.to = pick(chambers); a.reach = 5; } break; }
    case T.FEED: {
      const f = a.food; if (!f || f.left <= 0) { set(a, T.FORAGE, 60); a.sub = 1; a.fd = chance(.5) ? 1 : -1; break; }
      const d = toward(a, f.x, f.y + (f.type === 'fly' ? .4 : 0), f.z), want = foodR(f) + 1.75 * a.size; a.v = d > want + .3 ? 5 : 0; if (d < want - .4) { a.dx *= -1; a.dy *= -1; a.dz *= -1; a.v = 1.5; }
      if (f.type !== 'fly') a.crop = Math.min(1, a.crop + dt / 12);
      if (a.t < 0) { f.left -= 1; if (f.left <= .5) f.left = 0; const ty = f.type; set(a, T.HOME); a.got = ty; if (ty === 'fly') a.pieces = 1; else a.crop = 1; colony.meals++; a.lay = ty === 'water' ? .5 : 1; }
      break; }
    case T.HOME: {
      a.v = sp * (a.pieces ? 1 : 1.2); const c = broodChamber(1);
      if (a.sub === 0) {
        const d = follow(a, c.map), n = cellOf(a.x, a.y), out = outside(a.x, a.y); if (out && Math.abs(a.nz) > .6) a.dy -= .8; trail[n] = Math.min(60, trail[n] + dt * a.lay * (out ? 7 : 2.5));
        if (d < 3) { a.sub = 1; a.t = a.pieces ? rr(1, 5) : rr(16, 34); a.to = c; }
      } else {
        a.v = sp * .5; if (follow(a, a.to.map) < 2) { a.dx = Math.sin(a.wob * .23 + a.id); a.dy = -.3; a.dz = Math.cos(a.wob * .31); }
        if (a.t < 0 || (a.crop < .15 && !a.pieces)) {
          if (a.pieces) { a.pieces = 0; colony.food = Math.min(600, colony.food + 9); addBrood(3, a.x + a.hx, a.y + a.hy + .3, a.z + a.hz); }
          else { if (a.got === 'water') colony.water = Math.min(100, colony.water + 3); else colony.food = Math.min(600, colony.food + 5); a.crop *= .2; }
          if (chance(.75) && colony.food < colony.workers * 2.2) set(a, T.FORAGE, rr(60, 120)); else decide(a);
        }
      }
      break; }
    case T.NURSE: {
      a.v = sp * .7; const pu = a.pu ?? 0, c = broodChamber(pu), d = follow(a, c.map);
      if (a.tt > 40 && d > 12) { a.tt = 0; decide(a); break; }
      if (d < 5) {
        if (a.sub === 0) {
          const m = brood.find(b => !b.by && !b.want && misplaced(b) && c.map.at(b.x, b.y) < 30);
          if (m) { set(a, T.FETCH); a.item = null; a.goal = m; m.want = a; break; }
          let best = null, bd = 1e9; for (let i = 0; i < 6; i++) { const b = pick(brood); if (!b || b.by || b.kind > 2 || Math.abs(b.y - a.y) > 9) continue; const e = Math.hypot(b.x - a.x, b.y - a.y) + rr(0, 8); if (e < bd) { bd = e; best = b; } }
          if (best && bd < 26) { a.goal = best; a.sub = 1; a.tt = 0; } else { a.dx = Math.sin(a.wob * .3 + a.id); a.dy = -.3; a.dz = Math.cos(a.wob * .2); if (a.t < 0 || a.tt > 14) { a.pu = chance(.55) ? 1 : chance(.5) ? 0 : 2; a.tt = 0; if (a.t < 0) { a.pu = 0; decide(a); } } }
        } else {
          const b = a.goal, e = toward(a, b.x, b.y, b.z); if (b.by || b.gone) { a.sub = 0; break; }
          if (a.sub === 1) { a.v = e > 1.9 * a.size ? 6 : 0; if (e < 2.1 * a.size) { a.sub = 2; a.wait = rr(2.5, 6); } else if (a.tt > 9) { a.sub = 0; a.tt = 0; } }
          else { a.v = 0; if ((a.wait -= dt) < 0) { if (b.kind === 1 && colony.food > .5 && b.fed < 9) { b.fed += .8; colony.food -= .25; } a.sub = 0; a.tt = 0; if (chance(.25)) a.pu = pick([0, 1, 1, 2]); if (a.t < 0) { a.pu = 0; decide(a); } } }
        }
      }
      break; }
    case T.FETCH: {
      const b = a.goal; if (b.by || b.gone) { b.want = null; decide(a); break; } a.v = sp * .7; let e = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (e > 13) { let c = chambers[0], bd = 1e9; for (const h of chambers) { const d = Math.hypot(h.x - b.x, h.y - b.y); if (d < bd) { bd = d; c = h; } } if (follow(a, c.map) < 2) toward(a, b.x, b.y, b.z); } else toward(a, b.x, b.y, b.z);
      if (e < 2.1 * a.size) { a.v = 0; if ((a.wait = (a.wait > 0 ? a.wait : 1.2) - dt) <= 0) { b.want = null; set(a, T.PLACE); a.item = b; b.by = a; } } else a.wait = 0;
      if (a.tt > 45) { b.want = null; decide(a); } break; }
    case T.PLACE: {
      const p = pileOf(a.item.kind); a.v = sp * .62; const d = follow(a, p.c.map);
      if (d < 4) { const e = toward(a, p.x + Math.sin(a.id) * p.w, p.y - p.c.hh * .6, -4); if ((e < 2.6 || a.tt > 60) && a.ny > .2) { const b = a.item; b.by = null; a.item = null; dropBrood(b, clamp(a.x + a.hx * 1.2, p.x - p.w * 2.2, p.x + p.w * 2.2), a.y + .8, a.z + a.hz); set(a, T.NURSE, rr(20, 60)); } }
      if (a.tt > 120) decide(a); break; }
    case T.ATTEND: {
      const q = colony.queen, d = Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z); a.v = sp * .7;
      if (d > 11) { follow(a, chambers[colony.rooms.queen].map); if (a.tt > 40) decide(a); break; }
      const g = a.id * 2.4, r = 1.6 + 1.9 * Math.abs(Math.sin(g)); toward(a, q.x + q.hx * Math.cos(g) * 2.2, q.y + q.hy * Math.cos(g) * 2.2 + .5, q.z + Math.sin(g)); a.v = d > r + 1.7 ? 6 : 0; if (a.t < 0) decide(a); break; }
    case T.BURY: {                                 // carry a dead nestmate out to the rubbish heap at the far end
      const b = a.corpse; if (!b || b.done || (b.by && b.by !== a)) { a.corpse = null; decide(a); break; }
      if (a.sub === 0) { a.v = sp; const d = follow(a, b.map); if (d < 3) { a.v = 6; if (toward(a, b.x, b.y, b.z) < 2.2) { a.sub = 1; a.t = 1.5; } } if (a.tt > 90) decide(a); }
      else if (a.sub === 1) { a.v = 0; toward(a, b.x, b.y, b.z); if (a.t < 0) { b.by = a; a.sub = 2; } }
      else if (a.sub === 2) { a.v = sp * .62; if (leave(a, 1)) a.sub = 3; if (a.tt > 300) decide(a); }
      else { a.v = sp * .62; const e = 124 + (b.id % 9) - a.x; along(a, Math.sign(e), Math.sin(a.wob * .3) * .4); if (Math.abs(e) < 2 && a.ny > .4 || a.tt > 400) { b.done = true; b.left = 1500; colony.buried = (colony.buried || 0) + 1; set(a, T.PATROL, 10); a.to = pick(chambers); } }
      break; }
    case T.QUEEN: {
      const c = chambers[colony.rooms.queen], d = c.map.at(a.x, a.y);
      if (d > 5) { a.v = 3.4; follow(a, c.map); } else if (a.y < c.y - 3.2) { a.v = 3; a.dx = Math.sign(c.x - a.x) * .5; a.dy = 1; a.dz = 0; } else if (a.ny < .45) { a.v = 2.5; a.dx = Math.sign(c.x - a.x) * .3; a.dy = -1; a.dz = a.nz < 0 ? -.5 : .4; }
      else if (a.shift > 0) { a.shift -= dt; a.v = 1.8; } else if (chance(dt * .02)) { a.shift = rr(.6, 2); a.dx = rr(-1, 1) + (c.x - a.x) * .12; a.dy = 0; a.dz = rr(-.6, .4); }
      if ((a.lay2 = (a.lay2 ?? 8) - dt) < 0) {
        a.lay2 = rr(15, 30) * (colony.workers > colony.cap * .85 ? 2 : 1); const b = brood.reduce((s, b) => s + (b.kind < 3), 0);
        if (colony.food > 3 && b < Math.min(110, colony.workers * .8) && d < 6) { addBrood(0, a.x - a.hx * 4.3, a.y - a.hy * 4.3 + .6, a.z - a.hz * 4.3); colony.laid++; }
      } break; }
  }
}
function trailSum(x, d) { let s = 0; for (let r = 2; r < 15; r += 2) { const px = x + d * r; if (px < XL || px > -XL) break; const g = groundY(px, -5); for (let y = -1; y < 3; y++) s += trail[cellOf(px, g + y)]; } return s; }

// ---- crowding, meetings
const HX = Math.ceil(W / 4), HY = Math.ceil((SOIL + AIR) / 4), head = new Int32Array(HX * HY), next = new Int32Array(1024);
function neighbours(dt) {
  head.fill(-1); const N = ants.length;
  for (let i = 0; i < N; i++) { const a = ants[i], c = clamp((a.y - YB) / 4 | 0, 0, HY - 1) * HX + clamp((a.x - XL) / 4 | 0, 0, HX - 1); a.c = c; if (a.st !== T.DEAD) { next[i] = head[c]; head[c] = i; } a.px = a.py = a.pz = 0; a.liftTo = 0; }
  for (let i = 0; i < N; i++) {
    const a = ants[i]; if (a.st === T.DEAD) continue; const cx = a.c % HX, cy = a.c / HX | 0, ax = a.x, ay = a.y, az = a.z;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      if (cx + p < 0 || cx + p >= HX || cy + q < 0 || cy + q >= HY) continue;
      for (let j = head[a.c + q * HX + p]; j >= 0; j = next[j]) {
        if (j === i) continue; const b = ants[j], ex = ax - b.x, ey = ay - b.y, ez = az - b.z, d2 = ex * ex + ey * ey + ez * ez; if (d2 > (b.queen ? 18 : 15.3)) continue; const d = Math.sqrt(d2) || .01, R = b.queen ? 4.2 : a.queen ? 1 : 2.7;
        if (d < R && !(a.st === T.FEED && b.st === T.FEED && d > 1.2)) { const w = (1 - d / R) * (a.st === T.CARRY ? .7 : 1.15) / d; a.px += ex * w; a.py += ey * w; a.pz += ez * w; }
        if (d < 1.7 && a.nx * b.nx + a.ny * b.ny + a.nz * b.nz > .4 && (b.queen || (a.id > b.id && !a.queen))) a.liftTo = Math.max(a.liftTo, (1.7 - d) * .55 * (b.queen ? 1.5 : 1));
        if (j > i && a.cd <= 0 && b.cd <= 0 && d < 3.9 && d > 1.8 && !a.pairT && !b.pairT && a.st !== T.FALL && b.st !== T.FALL) {
          const f1 = -(a.hx * ex + a.hy * ey + a.hz * ez) / d, f2 = (b.hx * ex + b.hy * ey + b.hz * ez) / d; if (f1 < .45 || f2 < .3) continue;
          meet(a, b);
        }
      }
    }
    if (a.cd > 0) a.cd -= dt; if (a.pairT > 0 && (a.pairT -= dt) <= 0) { a.pairT = 0; a.cd = rr(6, 16); a.pair = null; a.kind = 0; }
  }
}
function meet(a, b) {
  if (a.queen || b.queen) { (a.queen ? b : a).cd = 5; return; }
  let t = rr(.5, 1.5), kind = 1; const giver = a.crop > .3 && a.st === T.HOME && a.sub ? a : b.crop > .3 && b.st === T.HOME && b.sub ? b : null, home = a.st === T.HOME ? a : b.st === T.HOME ? b : null, o = home === a ? b : a;
  if (giver) { const r = giver === a ? b : a; if (!r.load && !r.item && !r.pieces && r.st !== T.HOME) { t = rr(4, 9); kind = 2; giver.crop -= .4; r.crop = Math.min(1, r.crop + .3); if (giver.got === 'water') colony.water = Math.min(100, colony.water + 2); else colony.food = Math.min(600, colony.food + 2.5); } }
  // a successful forager stirs up others to go out
  if (home && o.st <= T.PATROL && o.age > .4 && home.got !== 'water' && chance(.55 * clamp(2 - colony.food / (colony.workers * 1.6), 0, 1))) { set(o, T.FORAGE, rr(70, 140)); }
  a.pairT = b.pairT = t; a.pair = b; b.pair = a; a.kind = b.kind = kind; colony.greets++;
}

// ---- the world, one step
let slow = 0, slower = 0, mapTurn = 0;
function tick(dt) {
  colony.t += dt; slow += dt;
  const maps = [...OUT, ...chambers.map(c => c.map), ...faces.map(f => f.map)];
  for (let i = 0, done = 0; i < maps.length && done < 1; i++) { const m = maps[mapTurn++ % maps.length]; if (m.version !== soil.version) { m.update(); done++; } }
  neighbours(dt);
  for (const a of ants) {
    if (a.st === T.DEAD) { if (a.by) { a.x = a.by.x; a.y = a.by.y; a.z = a.by.z; } else if (sample(a.x, a.y, a.z) < .1) land(a); continue; }
    if (a.st === T.FALL) { a.vy -= 60 * dt; const s = Math.max(-.4, a.vy * dt); a.y += s; if (sample(a.x, a.y, a.z) > .4 || a.y < YB) { land(a); a.st = a.back === undefined || a.back === T.FALL ? T.REST : a.back; if (a.st === T.REST) a.sub = 0; } continue; }
    if (a.pairT > 0 && a.pair) { toward(a, a.pair.x, a.pair.y, a.pair.z); a.v = 0; a.px = a.py = a.pz = 0; if (a.t !== undefined) a.t += 0; } else think(a, dt);
    if (a.st === T.FALL) continue;
    walk(a, dt); a.lift += (a.liftTo - a.lift) * Math.min(1, dt * 6);
    a.callow = Math.max(0, a.callow - dt / 700); if (!a.queen) a.age = Math.min(1, a.age + dt / 9000);
    // give up and try another way when walking gets nowhere
    if (a.v > 2 && !a.pairT) { if ((a.stuckT += dt) > 3) { if (Math.hypot(a.x - a.sx, a.y - a.sy) < 1.5) { a.stuck++; a.nudge = rr(.5, 1.2); a.side = -a.side; a.jam = (a.jam || 0) + 1; if (a.jam === 3 || a.jam === 5) { a.x += a.nx * .9 + a.hx * .6; a.y += a.ny * .9 + a.hy * .6; a.z = clamp(a.z + a.nz * .9 + a.hz * .6, -9, -1); a.back = a.st; a.st = T.FALL; a.vy = 0; colony.letGo = (colony.letGo || 0) + 1; } if (a.jam > 5 && a.st !== T.CARRY && a.st !== T.PLACE && !a.queen) { a.jam = 0; colony.gaveUp = (colony.gaveUp || 0) + 1; decide(a); } } else a.jam = 0; a.sx = a.x; a.sy = a.y; a.stuckT = 0; } } else { a.stuckT = 0; a.sx = a.x; a.sy = a.y; }
  }
  if (slow > .5) { everyHalf(slow); slow = 0; }
}
function dieOldest() { let o = null; for (const a of ants) if (!a.queen && a.st <= T.PATROL && (!o || a.id < o.id)) o = a; if (o) { set(o, T.DEAD); o.crop = 0; o.pairT = 0; o.sp = o.v = 0; colony.died = (colony.died || 0) + 1; } }
const bitten = [];                                 // recent bites: crumbs left hanging there are swept away a little later
function everyHalf(dt) {
  for (let i = 0; i < 2 && bitten.length > 24; i++) { const x = bitten.shift(), y = bitten.shift(); clearIslands(x - 5, x + 5, y - 5, y + 5); }
  let w = 0, at = 0; for (const f of faces) f.n = 0;
  for (let i = ants.length - 1; i >= 0; i--) if (ants[i].done && (ants[i].left -= dt) < 0) ants.splice(i, 1);
  for (const a of ants) { if (a.st === T.DEAD) continue; if (!a.queen) w++; if (a.st === T.ATTEND) at++; if (a.face && !a.face.dead) a.face.n++; } colony.workers = w;
  const n = colony.need, target = 420 + 21 * w, larvae = brood.reduce((s, b) => s + (b.kind === 1), 0);
  n.dig = clamp((target - soil.area) / target * 2.2, .03, 1); n.forage = clamp(1.5 - colony.food / (w * 1.5), .1, 1); if (colony.water < 35) n.forage = Math.max(n.forage, .5); n.nurse = clamp(brood.length / w, .15, 1); n.attend = at < 6 ? .7 : 0;
  n.branch = faces.length < (n.dig > .6 ? 3 : n.dig > .25 ? 2 : 1);
  for (const f of [...faces]) { f.ph *= Math.exp(-dt / 240); if ((f.idle += dt) > 1500) endFace(f); }
  colony.food = Math.max(0, colony.food - w * dt * .0005); colony.water = Math.max(0, colony.water - dt * .012);
  if ((slower += dt) > 2) { const k = Math.exp(-slower / 260); for (let i = 0; i < trail.length; i++) if (trail[i] > .02) { trail[i] *= k; } else trail[i] = 0; seep(slower); slower = 0; }
  for (let i = brood.length - 1; i >= 0; i--) {
    const b = brood[i]; b.age += dt * (b.kind === 1 ? clamp(b.fed / 2, .05, 1) : 1); if (b.kind === 1) b.fed = Math.max(0, b.fed - dt * .012);
    if (b.kind === 3) { if (b.age > 90) { b.gone = true; brood.splice(i, 1); } continue; }
    if (b.age > LIFE[b.kind] && !b.by) {
      b.age = 0; if (b.kind < 2) { b.kind++; b.fed = 2; }
      else { b.gone = true; if (b.want) b.want = null; brood.splice(i, 1); const a = new Ant(b.x, b.y + .5, b.z, .02); a.callow = 1; ants.push(a); colony.born++; if (colony.workers >= colony.cap) dieOldest(); }
    } else if (!b.by && sample(b.x, b.y - .5, b.z) < .05 && sample(b.x, b.y - 2.6, b.z) < .3) dropBrood(b, b.x, b.y, b.z);
  }
  for (let i = foods.length - 1; i >= 0; i--) { const f = foods[i]; if (f.type === 'water') { f.left -= dt * .03; } if (f.rest) { f.y += (groundY(f.x, f.z) - f.y) * .5; } if (f.left <= .5) foods.splice(i, 1); }
  keep.length = 0; for (const f of foods) keep.push(f);
  assignRooms();
  if (colony.keeper && !foods.some(f => f.type === 'honey') && colony.t - colony.foundT > 90) { colony.foundT = colony.t; if (!foods.some(f => f.type === 'fly')) addFood('fly', holes[0].x + rr(35, 95) * (chance(.5) ? 1 : -1)); addFood('honey', holes[0].x + (chance(.5) ? 1 : -1) * rr(35, 95)); }
  if (foods.some(f => f.type === 'honey')) colony.foundT = colony.t;
  if (colony.keeper && colony.water < 25 && !foods.some(f => f.type === 'water')) addFood('water', holes[0].x + rr(40, 90));
}
// Damp soil: water sinks in, spreads and slowly dries
const MX = 140, MY = 80, wet = new Float32Array(MX * MY), wet2 = new Float32Array(MX * MY);
const baseWet = y => smooth(-20, -115, y) * .75;
function startWet() { for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) wet[j * MX + i] = baseWet(YB + j * 2 + 1); }
function seep(dt) {
  for (const f of foods) if (f.type === 'water' && f.rest) { const g = f.y; for (let q = -4; q <= 0; q++) for (let p = -2; p <= 2; p++) { const n = clamp(((g - YB) / 2 | 0) + q, 0, MY - 1) * MX + clamp(((f.x - XL) / 2 | 0) + p, 0, MX - 1); wet[n] = Math.min(1, wet[n] + dt * .05); } }
  const k = Math.min(.2, dt * .035);
  for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) { const n = j * MX + i, l = wet[i ? n - 1 : n], r = wet[i < MX - 1 ? n + 1 : n], d = wet[j ? n - MX : n], u = wet[j < MY - 1 ? n + MX : n], c = wet[n]; wet2[n] = c + k * (l + r + d * .75 + u * 1.25 - 4 * c) + (baseWet(YB + j * 2 + 1) - c) * dt * .0025; }
  wet.set(wet2);
}
function dropFoods(dt) { for (const f of foods) if (!f.rest) { f.vy -= 900 * dt; f.y += f.vy * dt; const g = groundY(f.x, f.z); if (f.y <= g) { f.y = g; f.rest = true; } } }
function startColony(n = 90) {
  ants.length = brood.length = foods.length = bitten.length = 0; trail.fill(0); Object.assign(colony, { t: 0, food: n * .8, water: 60, born: 0, laid: 0, loads: 0, meals: 0, greets: 0, gaveUp: 0, died: 0, buried: 0, letGo: 0, dugOut: 0, rooms: { queen: 0, larvae: 0, pupae: 1 } }); colony.foundT = 0; antId = 0;
  startNest(); startWet(); for (const m of OUT) m.update(); for (const c of chambers) c.map.update(); for (const f of faces) f.map.update();
  const q = chambers[0], p = chambers[1], put = (c, s) => [c.x + rr(-s, s) * c.hw, c.y, rr(-6, -1.5)];
  colony.queen = new Ant(q.x + 1, q.y, -4, .5, true); colony.queen.st = T.QUEEN; ants.push(colony.queen);
  for (let i = 0; i < n; i++) { const a = new Ant(...(i % 7 === 0 ? [holes[0].x + rr(-60, 60), 14, rr(-8, -2)] : i % 6 === 1 ? [shaftAt(-34), rr(-40, -8), rr(-5, -1.5)] : put(chance(.6) ? q : p, .75)), rnd()); a.t = rr(0, 12); a.sub = 1; if (a.age < .12) a.callow = 1 - a.age * 8; ants.push(a); }
  for (let k = 0; k < 3; k++) { const P_ = pileOf(k); for (let i = 0; i < [26, 24, 18][k]; i++) addBrood(k, P_.x + gauss() * P_.w * .6, P_.y + .5, -4 + gauss() * 1.3, rnd() * LIFE[k]); }
  addFood('honey', holes[0].x + 58); addFood('fly', holes[0].x - 47); for (const f of foods) { f.y = groundY(f.x, f.z); f.rest = true; }
  everyHalf(.5);
}
