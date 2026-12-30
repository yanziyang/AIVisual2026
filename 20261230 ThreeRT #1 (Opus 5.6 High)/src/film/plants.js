// Trees and grass, grown from numbers. Twigs are cutout cards, everything else is real geometry.
import * as THREE from 'three';
import { rng, noise, fbm, mix, clamp, smooth, TAU } from './util.js';

/** Collects vertices of one mesh. */
export class Build {
  p = []; n = []; uv = []; c = []; i = [];
  v(p, n, u, v, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(u, v); if (c) this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), arr = v => [v.x, v.y, v.z];

/** A trunk that is never quite round nor straight, with a flared foot. Origin on the ground. */
export function trunk({ seed, tall, radius, sides = 26, bark = 1, flare = 1, tile = 1.1 }) {
  const b = new Build(), rows = Math.round(22 + tall * 1.6), around = Math.max(1, Math.round(TAU * radius / tile)), pos = [];
  const mid = y => [.22 * fbm(y * .09, seed, 2) * smooth(0, 5, y), .22 * fbm(y * .09, seed + 9, 2) * smooth(0, 5, y)];
  const at = (a, y) => { const yy = Math.max(y, 0), roots = Math.pow(Math.max(0, Math.sin(a * 5 + seed) * .5 + .5), 2) * Math.exp(-yy * 3.2) * .9 * flare, r = radius * (1 - .88 * yy / tall) * (1 + .35 * flare * Math.exp(-yy * 2.6) + roots) + bark * radius * .12 * fbm(Math.cos(a) * 2.6 + seed, Math.sin(a) * 2.6 + yy * .9, 3), m = mid(yy); return [m[0] + Math.cos(a) * r, y, m[1] + Math.sin(a) * r]; };
  for (let j = 0; j <= rows; j++) { const y = -.35 + (tall + .35) * Math.pow(j / rows, 1.6); for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, p = at(a, y), pa = at(a + .02, y), py = at(a, y + .02), n = V(py[0] - p[0], py[1] - p[1], py[2] - p[2]).cross(V(pa[0] - p[0], pa[1] - p[1], pa[2] - p[2])).normalize(); b.v(p, arr(n), k / sides * around, y / tile); } }
  for (let j = 0; j < rows; j++) for (let k = 0; k < sides; k++) { const q = j * (sides + 1) + k; b.i.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2); }
  return { geometry: b.geometry(), mid };
}
/** A thin round stick from `a` along `dir`, bending by `sag`. */
function stick(b, a, dir, len, r, sag, sides = 4, segs = 3) {
  const up = Math.abs(dir.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), s = V(0, 0, 0).crossVectors(dir, up).normalize(), t = V(0, 0, 0).crossVectors(s, dir).normalize(), first = b.p.length / 3;
  for (let j = 0; j <= segs; j++) { const f = j / segs, c = a.clone().addScaledVector(dir, len * f); c.y -= sag * f * f * len; const rr = r * (1 - .8 * f); for (let k = 0; k <= sides; k++) { const g = k / sides * TAU, n = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(t, Math.sin(g)); b.v([c.x + n.x * rr, c.y + n.y * rr, c.z + n.z * rr], arr(n), k / sides * .3, f * len * .9); } }
  for (let j = 0; j < segs; j++) for (let k = 0; k < sides; k++) { const q = first + j * (sides + 1) + k; b.i.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
}
/** One twig card: foot at `o`, growing along `dir`, `side` its width; bent a little. `cell` picks a picture of a 2 x 2 sheet (-1: the whole sheet). */
function card(b, o, dir, side, len, wide, cell, bend = .12) {
  const n = V(0, 0, 0).crossVectors(side, dir).normalize(), u0 = cell < 0 ? 0 : (cell % 2) * .5, v0 = cell < 0 ? 0 : (1 - (cell >> 1)) * .5, k = cell < 0 ? 1 : .5, first = b.p.length / 3;
  for (let j = 0; j <= 2; j++) { const f = j / 2, c = o.clone().addScaledVector(dir, len * f).addScaledVector(n, -bend * len * f * f); for (const s of [-1, 1]) b.v(arr(c.clone().addScaledVector(side, s * wide * .5)), arr(n), u0 + k * (s * .5 + .5) * .998 + .001, v0 + k * f * .998 + .001); }
  for (let j = 0; j < 2; j++) { const q = first + j * 2; b.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
}
/** A fir: trunk with dead sticks below, whorls of hanging branches above. */
export function fir({ seed, tall, radius, live, reach, rise = .55, whorl = 6, twig = .95, dead = 26 }) {
  const R = rng(seed), t = trunk({ seed, tall, radius }), wood = new Build(), needles = new Build();
  for (let k = 0; k < dead; k++) { const y = R.range(1.6, live + 1.5), a = R() * TAU, m = t.mid(y), d = V(Math.cos(a), R.range(-.25, .3), Math.sin(a)).normalize(); stick(wood, V(m[0], y, m[1]).addScaledVector(d, radius * .7), d, R.range(.35, 1.7), R.range(.008, .02), R.range(0, .25)); }
  for (let y = live; y < tall - .3; y += rise * mix(1, .6, (y - live) / (tall - live))) { const f = (y - live) / (tall - live), L0 = reach * Math.pow(1 - f, .75) * smooth(-.22, .12, f + .02) + .25, n = Math.round(whorl * mix(1, .75, f)), a0 = R() * TAU, m = t.mid(y);
    for (let k = 0; k < n; k++) { const a = a0 + (k + R.range(-.3, .3)) / n * TAU, L = L0 * R.range(.72, 1.12), rise0 = mix(-.18, .55, f) + R.range(-.1, .1), d = V(Math.cos(a), rise0, Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)), sag = mix(.34, .1, f), at = q => { const c = V(m[0], y, m[1]).addScaledVector(d, L * q); c.y -= sag * q * q * L; return c; };
      stick(wood, V(m[0], y, m[1]), d, L * .95, .012 + .012 * L, sag, 4, 3);
      for (let q = .22; q < 1; q += (twig * .30) / Math.max(L, .6)) for (const e of [-1, 1]) { if (R() < .1) continue; const w = twig * R.range(.75, 1.15) * mix(1, .7, q), dd = d.clone().multiplyScalar(.75).addScaledVector(s, e * R.range(.55, 1)).add(V(0, R.range(-.5, -.05), 0)).normalize(), side = V(0, 0, 0).crossVectors(dd, V(R.range(-.35, .35), 1, R.range(-.35, .35))).normalize(); card(needles, at(q), dd, side, w, w * .92, (R() * 4) | 0, R.range(.1, .3)); }
      const dd = d.clone().add(V(0, -.35, 0)).normalize(); card(needles, at(.9), dd, V(0, 0, 0).crossVectors(dd, V(0, 1, 0)).normalize(), twig, twig * .92, 0); } }
  return { trunk: t.geometry, wood: wood.geometry(), leaves: needles.geometry() };
}
/** An aspen: slim, pale, its leaves in loose clouds. */
export function aspen({ seed, tall, radius, live, reach, twigs = 520 }) {
  const R = rng(seed), t = trunk({ seed, tall, radius, sides: 18, bark: .35, flare: .5, tile: .75 }), wood = new Build(), leaves = new Build();
  for (let k = 0, n = Math.round(twigs / 14); k < n; k++) { const f = Math.pow(R(), .85), y = mix(live, tall * .97, f), a = R() * TAU, L = reach * Math.sin(Math.PI * clamp(.18 + f * .78)) * R.range(.6, 1.1) + .3, m = t.mid(y), d = V(Math.cos(a), R.range(.25, .9), Math.sin(a)).normalize(), o = V(m[0], y, m[1]); stick(wood, o, d, L, .008 + L * .009, .1, 4, 3);
    for (let j = 0; j < 14; j++) { const q = R.range(.3, 1.05), c = o.clone().addScaledVector(d, L * q); c.y -= .1 * q * q * L; const g = R() * TAU, dd = V(Math.cos(g) * .8, R.range(-.6, .9), Math.sin(g) * .8).addScaledVector(d, .5).normalize(), h = R() * TAU, side = V(0, 0, 0).crossVectors(dd, V(Math.cos(h), .3, Math.sin(h))).normalize(), w = R.range(.55, .95); card(leaves, c, dd, side, w, w, -1, R.range(-.15, .25)); } }
  return { trunk: t.geometry, wood: wood.geometry(), leaves: leaves.geometry() };
}
/** A patch of tall grass `size` metres square.  */
export class Grass {
  constructor({ seed, size, blades, height, width = .006, heads = .25, segs = 4, spread = 1 }) {
    const R = rng(seed); this.segs = segs; this.blades = []; this.time = seed * 1.7;
    for (let k = 0; k < blades; k++) { const clump = R() < .7, cx = R.range(-.5, .5) * size, cz = R.range(-.5, .5) * size; this.blades.push({ x: cx, z: cz, a: R() * TAU, h: height * R.range(.45, 1.1) * (clump ? 1 : .7), w: width * R.range(.7, 1.4), lean: R.range(.08, .42) * spread, face: R() * TAU, head: R() < heads, tone: R(), ph: R() * TAU, soft: R.range(.6, 1.3) }); }
    const n = blades * (segs + 1) * 2 + this.blades.filter(b => b.head).length * 8; this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); const uv = new Float32Array(n * 2), col = new Float32Array(n * 3), idx = []; let q = 0;
    for (const b of this.blades) { const first = q; for (let j = 0; j <= segs; j++) for (const s of [0, 1]) { const f = j / segs; uv[q * 2] = s; uv[q * 2 + 1] = f; this.tone(col, q, b, f); q++; } for (let j = 0; j < segs; j++) { const k = first + j * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      if (b.head) { const k = q; for (let j = 0; j < 8; j++) { uv[q * 2] = j & 1; uv[q * 2 + 1] = 1; const c = .75 + .35 * b.tone; col.set([.60 * c, .43 * c, .24 * c], q * 3); q++; } for (let c = 0; c < 2; c++) idx.push(k + c * 4, k + c * 4 + 1, k + c * 4 + 2, k + c * 4 + 1, k + c * 4 + 3, k + c * 4 + 2); } }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); this.g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.g.setIndex(idx); this.bend(0, 0);
  }
  tone(col, q, b, f) { const k = .7 + .5 * b.tone, g = clamp(1.15 - f * 1.5 + (b.tone - .6) * .5); col.set([mix(.50, .15, g) * k, mix(.36, .19, g) * k, mix(.17, .055, g) * k], q * 3); }
  /** Gives every blade its bend: `gust` a lean towards +x that all share. Called once; the wind is in the instances (world.js `Meadow`). */
  bend(t, gust) {
    const { pos, nor, segs } = this; let q = 0;
    for (const b of this.blades) { const sway = (.10 + .5 * gust) * b.soft + .09 * Math.sin(t * 2.6 + b.ph) * (.35 + gust) + .03 * Math.sin(t * 6.1 + b.ph * 3), lx = Math.cos(b.a) * b.lean + sway, lz = Math.sin(b.a) * b.lean + .25 * sway, cx = Math.cos(b.face), cz = Math.sin(b.face); let x = b.x, y = -.03, z = b.z, tx = 0, ty = 1, tz = 0; const step = b.h / segs;
      for (let j = 0; j <= segs; j++) { const f = j / segs, w = b.w * (1 - f * f * .85); if (j) { const m = f * 1.35; tx = lx * m; tz = lz * m; ty = 1; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; x += tx * step; y += ty * step; z += tz * step; } let nx = -cz * ty, ny = cz * tx - cx * tz, nz = cx * ty; const nl = Math.hypot(nx, ny, nz) || 1; for (const s of [-1, 1]) { pos[q * 3] = x + cx * w * s; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z + cz * w * s; nor[q * 3] = nx / nl; nor[q * 3 + 1] = ny / nl; nor[q * 3 + 2] = nz / nl; q++; } }
      if (b.head) for (let c = 0; c < 2; c++) { const ax = c ? cx : -cz, az = c ? cz : cx, L = .10 + .05 * b.tone, w = .0055 + .004 * b.tone; for (const [u, s] of [[-.6, -1], [-.6, 1], [.4, -1], [.4, 1]]) { const ww = u < 0 ? w : w * .35; pos[q * 3] = x + tx * L * u + ax * ww * s; pos[q * 3 + 1] = y + ty * L * u; pos[q * 3 + 2] = z + tz * L * u + az * ww * s; nor[q * 3] = -az; nor[q * 3 + 1] = 0; nor[q * 3 + 2] = ax; q++; } } }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.normal.needsUpdate = true;
  }
}
