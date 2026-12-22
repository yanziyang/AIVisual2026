// ---------------------------------------------------------------------------
// Rules and physics. No drawing in here, so it also runs headless in Node
// (see tools/simulate.mjs).
//
// The wave travels toward +x at speed C. Seen from the moving wave, water
// streams up the face and over the back, and the surfer is a sliding body with
// a board that resists sideways motion. Trim, bottom turns and airs come from that.
// ---------------------------------------------------------------------------
const C = 13, G = 9.8, G_AIR = 8.4, WAVES = 9, WAVE_LIFE = 30;
const WAVE_NAMES = ['First light', 'Second', 'Third', 'Fourth', 'The middle', 'Sixth', 'Seventh', 'The elder', 'The Ninth'];

class Game {
  constructor(seed) { this.rnd = seed ? (() => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; })() : Math.random; this.reset('demo'); }

  reset(mode) {
    this.mode = mode;              // demo | set | free
    this.t = 0; this.waves = new Map(); this.k0 = 0; this.n = 1; this.k = 0; this.over = false;
    this.score = 0; this.best = { air: 0, tube: 0, trick: '', trickPts: 0 }; this.combo = 0; this.pending = 0; this.falls = 0; this.tubeTotal = 0;
    this.ev = []; this.waveT = 0;
    this.p = [0, 0, 0]; this.v = [C, 0, 8]; this.yaw = Math.PI / 2; this.st = 'water';
    this.turn = 0; this.lean = 0; this.crouch = .3; this.charge = 0; this.spin = 0; this.flip = 0; this.spinV = 0; this.flipV = 0; this.airT = 0; this.airTop = 0; this.airFrom = 0;
    this.grab = 0; this.tube = 0; this.tubeT = 0; this.wipeT = 0; this.slip = 0; this.spd = 10; this.up = [0, 1, 0]; this.fwd = [0, 0, 1]; this.air = 0; this.safe = 2; this.switch = false; this.aiS = 'down'; this.aiT = 0; this.engulf = 0; this.idle = 0; this.landT = 9; this.hx = 0;
    const w = this.wave(0); w.dir = 1; w.zb = -34; w.h = w.H; this.p[0] = w.xc + wF_(this, w, 0) * .55; this.p[2] = 0; this.s = this.surf(this.p[0], this.p[2]); this.p[1] = this.s.y;
  }

  wave(i) {
    let w = this.waves.get(i);
    if (!w) {
      const n = i - this.k0 + 1, m = this.mode === 'set' ? clamp((n - 1) / (WAVES - 1), 0, 1) : .35 + .5 * this.rnd();
      w = { i, n, H: lerp(7.2, 14.5, Math.pow(m, 1.15)) * (.96 + .08 * this.rnd()), h: 0, dir: this.rnd() < .5 ? 1 : -1, zb: 0, seed: this.rnd() * 6.28, xc: 0, life: 0, close: false };
      w.h = w.H * .35; w.zb = this.p ? this.p[2] - w.dir * 90 : -90; this.waves.set(i, w);
    }
    w.xc = C * this.t - i * Wave.LAM;
    return w;
  }

  // water surface under a point: height, normal, and where on the wave it is
  surf(x, z) {
    const W = Wave, i = Math.round((C * this.t - x) / W.LAM), w = this.wave(i), ph = W.wPh(z, w.zb, w.dir), He = W.wHe(ph, w.h), F = W.wF(ph, w.h), st = Math.min(W.wSt(ph), .87);
    const off = W.crestOff(z, w.seed), u0 = x - w.xc; let u = u0 - off * W.offW(u0); u = u0 - off * W.offW(u);
    let y, dx, q = 0, m;
    if (u < 0) { y = W.backY(u, He); dx = (W.backY(u + .02, He) - W.backY(u - .02, He)) / .04; m = W.matBack(u, F); }
    else if (u < F) {
      let a = 0, b = 1; for (let n = 0; n < 22; n++) { q = (a + b) / 2; W.wallX(q, F, st) < u ? a = q : b = q; }
      y = W.wallY(q, He, st) + W.dipY(u, F, He); const e = .004, q0 = Math.max(0, q - e), q1 = Math.min(1, q + e), x0 = W.wallX(q0, F, st), x1 = W.wallX(q1, F, st);
      dx = (W.wallY(q1, He, st) + W.dipY(x1, F, He) - W.wallY(q0, He, st) - W.dipY(x0, F, He)) / (x1 - x0); m = W.matWall(q, F);
      const br = W.smoothstep_(1.8, 2.5, ph); if (br > 0 && u < W.lipXL(F)) { const yl = W.lipY(u, F, He), dl = (W.lipY(u + .05, F, He) - yl) / .05; if (yl > y) { y = lerp(y, yl, br); dx = lerp(dx, dl, br); } }
    } else { y = W.dipY(u, F, He); dx = (W.dipY(u + .05, F, He) - y) / .05; m = u; q = 1; }
    m += w.xc + 0; const hr = clamp(y / He, 0, 1), calm = 1 - .55 * hr, ch = W.chopY(m, z, this.t);
    const hol = u > 0 && u < F && ph > .1 ? .10 * F * Math.sin(Math.PI * clamp((q - W.lipQs(ph)) / (1 - W.lipQs(ph)), 0, 1)) * W.smoothstep_(.1, .8, ph) * (1 - W.smoothstep_(2, 2.6, ph)) * (1 - q) : 0;
    return { x, z, y: y + ch * calm, dx: clamp(dx, -14, 14) + (W.chopY(m + .5, z, this.t) - ch) * calm * 1.2, ph, He, F, u, q, m, hr, w, hol, Xt: W.lipXt(ph, F) };
  }
  normal(s) { const e = .6, a = this.surf(s.x, s.z + e), b = this.surf(s.x, s.z - e), dz = clamp((a.y - b.y) / (2 * e), -2.5, 2.5) * (Math.abs(s.dx) > 4 ? 4 / Math.abs(s.dx) : 1); return V.norm([-s.dx, 1, -dz]); }

  emit(type, o) { this.ev.push({ type, ...o }); }

  update(dt, inp) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    if (this.mode === 'demo') inp = this.pilot(dt);
    this.inp = inp;
    for (let i = 0; i < n; i++) this.step(h, inp);
    this.waveLogic(dt);
    return this.ev;
  }

  waveLogic(dt) {
    const k = this.s.w.i;
    if (k > this.k) { // the rider dropped behind: the next wave of the set is now the one to ride
      this.k = k; this.bank(); this.waveT = 0;
      const n = k - this.k0 + 1; if (n > this.n) { this.n = n; if (this.mode === 'set' && n > WAVES) { this.over = true; this.emit('over'); } else this.emit('wave', { n }); }
    }
    this.waveT += dt;
    for (let i = this.k - 7; i <= this.k + 14; i++) this.wave(i);
    for (const [i, w] of this.waves) {
      const r = i - this.k; if (r < -8) { this.waves.delete(i); continue; }
      const goal = w.H * (r < 0 ? .75 : [1, .82, .6, .48][r] || .36); w.h = damp(w.h, goal, r === 0 ? .9 : .5, dt);
      const pz = this.p[2], d = w.dir * (pz - w.zb); // metres the rider is ahead of the breaking point
      if (r > 0) w.zb = damp(w.zb, pz - w.dir * (r === 1 ? 46 : r === 2 ? 80 : 130), 1.2, dt);
      else if (r === 0) {
        w.life += dt; if (w.life > WAVE_LIFE && !w.close) { w.close = true; this.emit('close'); }
        let sp = d > 13 ? clamp(Math.max(12, this.v[2] * w.dir + (d - 15) * .8), 0, 26) : d > -5 ? 10 : d > -18 ? 8 : 5; if (this.inp && this.inp.brake && this.st === 'water' && d > -15) sp += 4.5; /* stalling lets the curl catch up */ if (w.close) sp = 24; w.zb += w.dir * sp * dt;
      } else w.zb += w.dir * 45 * dt;
    }
  }

  step(dt, inp) {
    this.t += dt; const p = this.p, v = this.v; this.landT += dt; this.safe = Math.max(0, this.safe - dt);
    if (this.st === 'wipe') return this.stepWipe(dt);
    if (this.st === 'air') return this.stepAir(dt, inp);
    let s = this.surf(p[0], p[2]); const N = this.normal(s); this.s = s; this.n3 = N;
    // steering
    const front = s.u > 0 && s.hr > .1; this.turn = damp(this.turn, inp.turn, 9, dt);
    const spd = this.spd; this.yaw += this.turn * dt * lerp(2.9, 2.2, clamp(spd / 25, 0, 1)) * (inp.brake ? 1.25 : 1);
    // seen from the wave
    let r = [v[0] - C, v[1] - G * dt, v[2]]; const T = V.norm([N[1], -N[0], 0]), wf = Math.max(4.5, Math.sqrt(Math.max(0, C * C - 15 * Math.max(0, s.y)))), hold = front ? lerp(.62, 1, clamp(Math.abs(this.turn) * 1.2, 0, 1)) : 1;
    const water = V.mul(T, -wf * hold); if (front) water[0] = -C * lerp(1, .0, clamp(s.hr * 3, 0, 1)) + water[0] * clamp(s.hr * 3, 0, 1);
    let hd = [Math.cos(this.yaw), 0, Math.sin(this.yaw)]; hd = V.norm(V.mad(hd, N, -V.dot(hd, N))); const sd = V.cross(hd, N);
    const rel = V.sub(r, water); let vf = V.dot(rel, hd), vl = V.dot(rel, sd); const vl0 = vl;
    const grip = inp.brake ? 2.2 : 5.2; vl *= Math.exp(-grip * dt); vf += Math.sign(vf || 1) * (Math.sqrt(vf * vf + (vl0 * vl0 - vl * vl) * .86) - Math.abs(vf));
    this.slip = damp(this.slip, vl0, 14, dt);
    const cruise = inp.pump ? 17.5 : inp.brake ? 5.5 : 11.5; if (vf < cruise) vf += (inp.pump ? 9 : 6) * dt; vf -= vf * Math.abs(vf) * .0085 * dt * (inp.brake ? 3.2 : 1); if (vf > 27) vf -= (vf - 27) * 2 * dt;
    const foamy = smooth(1.9, 2.6, s.ph) * (s.u > -6 && s.u < s.F * 1.5 ? 1 : 0); vf -= vf * foamy * 1.4 * dt;
    r = V.add(water, V.add(V.mul(hd, vf), V.mul(sd, vl)));
    const rn = V.dot(r, N); r = V.mad(r, N, -rn);
    if (s.u > 30) r[0] = Math.min(r[0], (s.F + 34 - s.u) * .4);     // stay with the set
    v[0] = r[0] + C; v[1] = r[1]; v[2] = r[2]; this.spd = damp(this.spd, Math.hypot(v[0], v[1], v[2]), 12, dt); this.vf = vf;
    // charge and pop
    let pop = 0; if (inp.jump) this.charge = Math.min(1, this.charge + dt * 1.8); else if (this.charge > 0) { pop = 2.6 + 4.2 * this.charge; this.charge = 0; }
    const np = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2] + v[2] * dt]; const T1 = this.t; const s2 = this.surf(np[0], np[2]), N2 = this.normal(s2), gap = np[1] - s2.y, vn = V.dot([v[0] - C, v[1], v[2]], N2);
    if (pop || (gap > .0 && vn > (s.hr > .7 ? 2.6 : 4.4))) {
      if (pop) V_addTo(v, N, pop * .55), v[1] += pop * .6;
      const lip = s.u > -2 && s.hr > .7 && v[1] > 2; if (lip) { v[1] = clamp(v[1] * .92 + 1.2, 3, 13.5); const over = Math.cos(this.yaw) < -.86; v[0] = C + (over ? -5.5 : Math.max(2.4, Math.min(4, s.Xt * .5 + 2))); v[2] = clamp(v[2], -17, 17); }
      v[1] = Math.min(v[1], 13.5); this.st = 'air'; this.air = 1; this.airT = 0; this.spin = 0; this.flip = 0; this.spinV = this.turn * 2.2; this.flipV = 0; this.grabT = 0; this.airTop = p[1]; this.airFrom = p[1]; this.airY0 = this.yaw; this.fromLip = lip; this.airUp = N;
      this.p = np; if (this.p[1] < s2.y) this.p[1] = s2.y + .02; this.emit('launch', { lip, v: v[1] }); this.tubeEnd(); return;
    }
    np[1] = s2.y; this.p = np;
    // pose
    this.fwd = hd; const g = clamp(this.turn * .55 + this.slip * .018, -.95, .95); this.lean = damp(this.lean, g * clamp(spd / 9, .3, 1.1), 10, dt); this.upN = N;
    this.crouch = damp(this.crouch, clamp(.42 + Math.abs(this.turn) * .3 + this.charge * .5 + (inp.pump ? .18 : 0) + (this.tube ? .35 : 0) + smooth(.5, 0, this.landT) * .5, 0, 1), 9, dt);
    this.hx = damp(this.hx, s2.hol, 12, dt);
    // tube, foam and lip
    const inTube = s.u > 0 && s.ph > .42 && s.ph < 2.15 && s.u < s.Xt * .97 && s.y < Wave.lipY(Math.min(s.u, s.Xt), s.F, s.He) - .5;
    if (inTube) { this.tube = 1; this.tubeT += dt; if (this.tubeT > .35) this.pending += 220 * dt * Math.min(3, 1 + this.tubeT * .5); } else this.tubeEnd();
    if (this.safe <= 0 && s.u > 0 && s.u < s.F * 1.05 && s.w.i === this.k) {
      if (s.ph > 2.05) { this.engulf += dt; if (this.engulf > .5) return this.wipe(this.tubeWas ? 'Swallowed by the tube' : 'Caught by the white water'); } else this.engulf = Math.max(0, this.engulf - dt * 2);
      if (s.ph > .75 && s.ph < 1.7 && !inTube && Math.abs(s.u - s.Xt) < .9 && s.hr < .3) { this.engulf += dt * 2; if (this.engulf > .5) return this.wipe('Hit by the lip'); }
    } else this.engulf = 0;
    if (Math.abs(this.slip) > 6 && s.u > 0 && s.hr > .15 && s.w.i === this.k) this.pending += Math.abs(this.slip) * 1.6 * dt;
  }

  tubeEnd() {
    this.tubeWas = this.tube; if (this.tube && this.tubeT > .6) { const pts = Math.round(this.tubeT * 300); this.tubeTotal += this.tubeT; this.best.tube = Math.max(this.best.tube, this.tubeT); this.trick(`Tube ${this.tubeT.toFixed(1)} s`, pts); }
    this.tube = 0; this.tubeT = 0;
  }

  stepAir(dt, inp) {
    const p = this.p, v = this.v; this.airT += dt; v[1] -= G_AIR * dt;
    // spins and flips: hold to rotate, release to settle on the nearest clean landing
    const st = inp.turn, fl = (inp.brake ? 1 : 0) - (inp.pump ? 1 : 0), can = this.airT > .08;
    if (can && Math.abs(st) > .2) this.spinV = damp(this.spinV, st * 7.6, 7, dt); else { const goal = Math.round((this.spin + this.spinV * .16) / Math.PI) * Math.PI; this.spinV = damp(this.spinV, clamp((goal - this.spin) * 9, -9, 9), 14, dt); }
    if (can && fl) this.flipV = damp(this.flipV, fl * 6.6, 7, dt); else { const goal = Math.round((this.flip + this.flipV * .18) / TAU) * TAU; this.flipV = damp(this.flipV, clamp((goal - this.flip) * 7, -8, 8), 12, dt); }
    this.spin += this.spinV * dt; this.flip += this.flipV * dt; this.grab = damp(this.grab, inp.jump && this.airT > .15 ? 1 : 0, 10, dt); if (inp.jump && this.airT > .15) this.grabT += dt;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; this.airTop = Math.max(this.airTop, p[1]);
    const s = this.surf(p[0], p[2]); this.s = s;
    if (this.fromLip && Math.cos(this.airY0) >= -.86 && s.u < s.Xt + 1.2 && s.u > -6) v[0] = damp(v[0], C + 3.2, 3, dt);
    this.airUp = V.norm(V.mix(this.airUp, v[1] < 0 ? V.norm(V.mix([0, 1, 0], this.normal(s), clamp(1.3 - (p[1] - s.y) * .25, 0, 1))) : [0, 1, 0], 1 - Math.exp(-3.2 * dt)));
    this.upN = this.airUp; const y = this.airY0; let hd = [Math.cos(y), 0, Math.sin(y)]; this.fwd = V.norm(V.mad(hd, this.upN, -V.dot(hd, this.upN)));
    this.lean = damp(this.lean, 0, 4, dt); this.crouch = damp(this.crouch, .35 + this.grab * .6 + Math.min(.35, Math.abs(this.flipV) * .08), 7, dt); this.hx = damp(this.hx, 0, 6, dt);
    if (p[1] <= s.y && this.airT > .05) this.land(s);
  }

  land(s) {
    const v = this.v, N = this.normal(s), eS = Math.abs(wrapPi(this.spin * 2)) / 2, eF = Math.abs(wrapPi(this.flip)), h = this.airTop - Math.max(this.airFrom - 1, s.y), T = this.airT; this.p[1] = s.y; this.st = 'water'; this.air = 0; this.landT = 0; this.grab = 0;
    const big = T > .55; const hit = -V.dot([v[0] - C, v[1], v[2]], N);
    if (big && (eS > 1.0 || eF > .95)) return this.wipe(eF > .95 ? 'Under-rotated' : 'Landed sideways');
    const half = Math.round(this.spin / Math.PI), fl = Math.round(Math.abs(this.flip) / TAU); if (half & 1) this.switch = !this.switch;
    this.yaw = this.airY0 + (this.spin - half * Math.PI) * .4;
    // ride away: over the back keep going seaward, back on the face turn down the line
    if (s.u > 0 && Math.cos(this.yaw) < .1) this.yaw = Math.atan2(Math.sin(this.yaw) >= 0 ? .75 : -.75, .65);
    this.emit('land', { hit, big, T });
    if (big) {
      const deg = Math.abs(half) * 180, parts = []; if (fl) parts.push((fl > 1 ? ['', '', 'Double ', 'Triple '][Math.min(3, fl)] : '') + (this.flip > 0 ? 'Backflip' : 'Frontflip')); if (deg) parts.push(deg + '°'); if (this.grabT > .35) parts.push('Grab'); if (!parts.length) parts.push(h > 5 ? 'Huge air' : 'Air');
      let pts = 120 * T + 60 * Math.max(0, h) + deg * 1.6 + (deg > 360 ? deg - 360 : 0) + fl * fl * 420 + (this.grabT > .35 ? 180 * Math.min(2, this.grabT) : 0);
      if (eS < .22 && eF < .25 && T > .9) { pts *= 1.25; parts.push('· clean'); }
      this.best.air = Math.max(this.best.air, this.airTop - s.y); this.trick(parts.join(' '), Math.round(pts / 10) * 10);
    }
  }

  trick(name, pts) { this.combo++; this.pending += pts; if (pts > this.best.trickPts) { this.best.trickPts = pts; this.best.trick = name; } this.emit('trick', { name, pts, combo: this.combo }); }
  mult() { return Math.min(6, 1 + Math.max(0, this.combo - 1) * .5); }
  bank() { const got = Math.round(this.pending * this.mult() / 10) * 10; if (got > 0) { this.score += got; this.emit('bank', { got, m: this.mult() }); } this.pending = 0; this.combo = 0; }

  wipe(why) {
    if (this.st === 'wipe') return; this.tubeEnd(); this.pending *= .5; this.combo = Math.min(this.combo, 1); this.bank(); this.falls++; this.st = 'wipe'; this.wipeT = 0; this.engulf = 0; this.air = 0; this.grab = 0; this.charge = 0;
    this.v = [this.v[0] * .5 + C * .3, 3.5, this.v[2] * .4]; this.tum = [rand(-3, 3), rand(3, 6)]; this.emit('wipe', { why });
  }
  stepWipe(dt) {
    this.wipeT += dt; const p = this.p, v = this.v, s = this.surf(p[0], p[2]); this.s = s; v[1] -= G * dt; for (let i = 0; i < 3; i++) p[i] += v[i] * dt; const deep = s.y - .35 - p[1];
    if (deep > 0) { const k = 1 - Math.exp(-3.5 * dt); v[0] = lerp(v[0], (s.u > -3 && s.u < s.F ? C * .8 : 2), k); v[2] = lerp(v[2], 0, k); v[1] += (deep * 14 - v[1] * 4) * dt * 3; if (deep > 2.5) p[1] += (deep - 2.5) * .1; }
    this.spin += this.tum[0] * dt * Math.exp(-this.wipeT); this.flip += this.tum[1] * dt * Math.exp(-this.wipeT * .8); this.upN = V.norm(V.mix(this.upN || [0, 1, 0], [0, 1, 0], dt)); this.crouch = .5; this.spd = damp(this.spd, 4, 2, dt); this.slip = 0; this.turn = 0;
    if (this.wipeT > 2.6) this.respawn();
  }
  respawn() {
    let w = this.wave(this.k); if (w.close || w.life > WAVE_LIFE - 5) { w = this.wave(this.k + 1); }
    const z = this.p[2]; w.zb = z - w.dir * 42; const F = wF_(this, w, z), x = w.xc + F * .8; this.p = [x, 0, z]; this.st = 'water'; this.yaw = Math.atan2(w.dir * .9, .45); this.v = [C + 1, 0, w.dir * 12]; this.spin = this.flip = 0; this.safe = 2.2; this.s = this.surf(x, z); this.p[1] = this.s.y; this.turn = 0; this.lean = 0; this.emit('respawn');
  }

  // --- the demo surfer, also used by the automated tests ---------------------
  pilot(dt) {
    const s = this.s, o = { turn: 0, pump: false, brake: false, jump: false }, w = s.w, dir = w.dir; this.aiT += dt; if (!s) return o;
    if (this.st === 'air') { const g = this.p[1] - s.y, tl = (this.v[1] + Math.sqrt(Math.max(0, this.v[1] ** 2 + 2 * G_AIR * Math.max(0, g)))) / G_AIR; if (this.airT < .06) this.aiPick = Math.floor(this.rnd() * 4); if (tl > .75) { if (this.aiPick === 0) o.brake = Math.abs(this.flip) < 5.0; else if (this.aiPick === 3) o.jump = true; else o.turn = (this.aiPick === 1 ? 1 : -1) * (Math.abs(this.spin) < 5.6 ? 1 : 0); } this.aiS = 'down'; this.aiT = 0; return o; }
    let want; const lead = -s.ph;
    if (s.u < -1) { want = Math.atan2(dir * .5, .85); o.pump = s.u > -16; this.aiS = 'down'; if (s.u < -20) { want = Math.atan2(dir * .95, -.15); } }
    else if (this.aiS === 'down') { want = Math.atan2(dir * .72, .69); o.pump = true; if (s.hr < .16 && this.aiT > .8) { this.aiS = this.rnd() < .45 && lead > .3 && lead < 2.6 && !w.close && w.life < WAVE_LIFE - 9 ? 'tube' : 'up'; this.aiT = 0; } }
    else if (this.aiS === 'up') { want = Math.atan2(dir * .62, -.78); o.pump = true; if (this.aiT > 4) { this.aiS = 'down'; this.aiT = 0; } }
    else { const tgt = .34; want = Math.atan2(dir, clamp((s.hr - tgt) * 2.4 + .12, -.7, .8)); this.aiIn = this.aiIn || s.ph > 1.0; o.brake = !this.aiIn; o.pump = s.ph > 1.35; if (this.aiT > 9 || (this.aiIn && s.ph < -.3) || (this.aiT > 3 && lead > 2.5)) { this.aiS = 'down'; this.aiT = .5; this.aiIn = false; } }
    if (w.close && s.u > -4) { want = Math.atan2(dir * .35, -1); o.pump = true; this.aiS = 'up'; }
    else if (w.close) want = Math.atan2(dir * .6, -.8);
    else if (lead > 3.6 && s.u > 0 && this.aiS !== 'tube') want = Math.atan2(-dir * .5, want > 0 === dir > 0 && this.aiS === 'up' ? -.86 : .5);
    o.turn = clamp(wrapPi(want - this.yaw) * 2.2, -1, 1); return o;
  }
}
Wave.smoothstep_ = smooth;
function wF_(g, w, z) { return Wave.wF(Wave.wPh(z, w.zb, w.dir), w.h); }
function V_addTo(a, b, s) { a[0] += b[0] * s; a[1] += b[1] * s; a[2] += b[2] * s; }
