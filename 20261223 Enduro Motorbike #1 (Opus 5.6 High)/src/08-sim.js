// The ride. One fixed-step model drives the film, the demo rider and the player: tyres on the real ground heights, two sprung wheels, a leaning chassis and a rider who floats above it.
const Sim = (() => {
  const T = Trail, HZ = 240, DT = 1 / HZ, G = 9.81, MASS = 190, INERTIA = 47, KS = 9300, SAG = .100, CB = 560, CR = 980, KT = 150000, CT = 520, MF = 11, MR = 14, RT = .044, RRT = .066, WB = 1.48;
  const S = {}; const sfcOut = { wet: 0, rock: 0, sand: 0, moss: 0 };
  function surfaceAt(l) { const c = round(clamp((l.lat + 7) / 14) * (T.C - 1)); let a = 0, b = T.C - 1; while (b - a > 1) { const m = a + b >> 1; T.LAT[m] <= l.lat ? a = m : b = m; } const k = (l.i * T.C + a) * 4; sfcOut.wet = T.MAT[k] / 255; sfcOut.rock = T.MAT[k + 1] / 255; sfcOut.sand = T.MAT[k + 2] / 255; sfcOut.moss = T.MAT[k + 3] / 255; return sfcOut; }
  // height the wheel centre must have so that the round tyre just rests on whatever is beneath it
  const OFF = []; for (let i = -9; i <= 9; i++) OFF.push(i * .034);
  function rest(x, z, dx, dz, R, w, hint) { let m = -1e9; for (let i = 0; i < OFF.length; i++) { const d = OFF[i], e = sqrt(R * R - d * d); let h = T.top(x + dx * d, z + dz * d, hint) + e; if (h > m) m = h; const a = i % 2 ? .5 : .9, q = w * sin(a); h = max(T.top(x + dx * d + dz * q, z + dz * d - dx * q, hint), T.top(x + dx * d - dz * q, z + dz * d + dx * q, hint)) + e - w * (1 - cos(a)); if (h > m) m = h; } return m; }

  // speed the demo rider aims for: held back by bends and by each kind of ground
  const N1 = 1024, vt = new Float64Array(N1), sOf = i => i / N1 * T.L; for (let i = 0; i < N1; i++) { const s = sOf(i), z = T.zone(s); let v = z.moor * 14 + z.grove * 11 + z.gorge * 10.5 + z.sand * 13; v = min(v, sqrt(6.4 / max(abs(T.lerpA(T.K, s)), .004))); if (abs(s - T.S.ford) < 9) v = min(v, 9); if (abs(s - T.S.crest) < 14) v = min(v, 11.8); vt[i] = v; }
  const h = T.L / N1; for (let k = 0; k < 2; k++) { for (let i = N1 * 2 - 1; i >= 0; i--) { const a = i % N1, b = (i + 1) % N1; vt[a] = min(vt[a], sqrt(vt[b] ** 2 + 2 * 4.6 * h)); } for (let i = 0; i < N1 * 2; i++) { const a = i % N1, b = (i + 1) % N1; vt[b] = min(vt[b], sqrt(vt[a] ** 2 + 2 * 3.6 * h)); } }
  const vTarget = s => { const f = ((s / T.L % 1) + 1) % 1 * N1, i = floor(f); return lerp(vt[i], vt[(i + 1) % N1], f - i); };
  const line = s => T.rutA(s) * .85;
  const input = { throttle: 0, brake: 0, steer: 0, headYaw: 0, headPitch: 0 };
  const p1 = V3(), p2 = V3(), p3 = V3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ');

  function reset(s, lat = null, v = null) {
    lat ??= line(s); T.pos(s, lat, p1); T.pos(s + 2, line(s + 2), p2); const l = T.locate(p1.x, p1.z); Object.assign(S, { x: p1.x, z: p1.z, yaw: atan2(p2.x - p1.x, p2.z - p1.z), v: v ?? vTarget(s), lean: 0, leanV: 0, beta: 0, steer: 0, s, lat, i: l.i, time: 0, th: 0, w: 0, vy: 0, vf: 0, vr: 0, uf: 0, ur: 0, spinF: 0, spinR: 0, wF: 0, wR: 0, slip: 0, chain: 0, thr: .3, brk: 0, acc: 0, rpm: 4000, gear: 3, shift: 0, airT: 0, onF: true, onR: true, grade: 0, hy: -.03, hv: 0, hz: 0, hx: 0, tp: 0, lookYaw: null, lookPitch: .1, uy: 0, up: 0, land: 0, auto: true, cap: 99, lookAt: null, dist: 0, xs: { wet: 0, rock: 0, sand: 0, moss: 0 }, inWater: 0, inWaterF: 0, knock: 0, hf: 0, hr: 0 });
    const fx = sin(S.yaw), fz = cos(S.yaw); S.yf = rest(S.x + fx * .76, S.z + fz * .76, fx, fz, Bike.Rf, .044, l.i); S.yr = rest(S.x - fx * .72, S.z - fz * .72, fx, fz, Bike.Rr, .068, l.i); S.th = atan2(S.yf - .345 - (S.yr - .34), WB); S.y = lerp(S.yr - .34, S.yf - .345, .72 / 1.48); S.lookYaw = S.yaw; return S;
  }

  function step() {
    const o = S, dt = DT; o.time += dt; let thr, brk, kd;
    const l = T.locate(o.x, o.z, o.i); o.i = l.i; o.s = l.s; o.lat = l.lat; const sf = Object.assign(o.xs, surfaceAt(l)), K = T.lerpA(T.K, o.s), soft = clamp(sf.wet * .6 + sf.sand * .8 + sf.moss * .4) * (1 - sf.rock * .7);
    if (o.auto) {
      const want = min(vTarget(o.s + 1.5), o.cap), e = want - o.v; thr = clamp(.32 + e * .55 + max(0, o.grade) * 1.5); brk = e < -.7 ? clamp(-e * .28) : 0; if (brk > 0) thr = 0; if (o.cap < 1) { thr = 0; brk = .35; }
      const La = 2.6 + o.v * .42, t = T.pos(o.s + La, line(o.s + La), p1), a = wrapPi(atan2(t.x - o.x, t.z - o.z) - o.yaw); kd = 2 * sin(a) / La;
    } else {
      thr = input.throttle; brk = input.brake; const lim = min(.16, 8.2 / max(o.v * o.v, 1)); const Lp = 3 + o.v * .5, tp_ = T.pos(o.s + Lp, clamp(o.lat, -1.3, 1.3) * .8, p1), help = 2 * sin(wrapPi(atan2(tp_.x - o.x, tp_.z - o.z) - o.yaw)) / Lp; kd = input.steer * lim + clamp(help, -.12, .12) * (1 - abs(input.steer)) * .85; const out = abs(o.lat) - 2.5; if (out > 0) { const t = T.pos(o.s + 5, 0, p1), a = wrapPi(atan2(t.x - o.x, t.z - o.z) - o.yaw); kd = lerp(kd, 2 * sin(a) / 5, clamp(out * .9)); o.v *= 1 - dt * out * .55; }
    }
    o.thr += (thr - o.thr) * dt * 9; o.brk += (brk - o.brk) * dt * 12;
    // lean first, then turn: the bend follows from the lean once the bike is moving
    const v2 = max(o.v * o.v, .01), lt = clamp(Math.atan(v2 * kd / G), -.86, .86); if (o.onR || o.onF) { o.leanV += ((lt - o.lean) * 62 - o.leanV * 13.5) * dt; } o.lean += o.leanV * dt; const kap = lerp(kd, G * tan(o.lean) / v2, sstep(2.5, 5, o.v));
    if (o.onF) { o.yaw = o.yaw + kap * o.v * dt; o.kap = kap; } const bt = -clamp(kap * o.v * .10 * (.4 + o.thr) * (.35 + soft), -.24, .24) * -1; o.beta += (bt - o.beta) * dt * 5;
    const st = Math.atan(WB * kap) / max(cos(o.lean), .5) * sstep(0, 3, o.v + 1.5) - o.beta * .9 + o.knock; o.steer += (clamp(st, -.6, .6) - o.steer) * dt * 16; o.knock *= 1 - dt * 14;
    const g0 = o.onR ? 1 : 0, drive = o.thr * min(7.2, 62 / max(o.v, 4)) * g0, grip = 1 - soft * .25, acc = drive * grip - o.brk * 6.4 * (o.onF ? 1 : .3) - (.35 + soft * .9 + o.inWater * 2.2) * sstep(0, .6, o.v) - .0045 * v2 - G * sin(o.grade) * (o.onR || o.onF ? 1 : 0); o.v = max(0, o.v + acc * dt); o.acc += (acc - o.acc) * dt * 8;
    const fx = sin(o.yaw), fz = cos(o.yaw); o.x += fx * o.v * cos(o.grade) * dt; o.z += fz * o.v * cos(o.grade) * dt; o.dist += o.v * dt;
    // wheels: a stiff tyre below, a spring and damper above
    const cy = o.yaw + o.beta, cx = sin(cy), cz = cos(cy), ct = cos(o.th), sth = sin(o.th), cl = cos(o.lean), ef = clamp(o.uf, -.115, .235), er = clamp(o.ur / max(ct * cl, .5), -.14, .22), yrl = .34 + er, zrl = Bike.PIV.z - sqrt(max(.01, Bike.armL ** 2 - (yrl - Bike.PIV.y) ** 2)), zf = (.76 - .5095 * ef) * ct - (.345 + ef) * cl * sth, zr = zrl * ct - yrl * cl * sth, Rf = (Bike.Rf - RT) * cl + RT, Rr = (Bike.Rr - RRT) * cl + RRT, a2 = cy + o.steer;
    const sl_ = sin(o.lean), qf = (.300 + ef - Bike.Rf + RT) * sl_, qr = (.295 + er - Bike.Rr + RRT) * sl_;   // a leaning tyre touches beside the line of the bike once the suspension moves
    const hf = o.hf = rest(o.x + cx * zf + cz * qf, o.z + cz * zf - cx * qf, sin(a2), cos(a2), Rf, .044, o.i), hr = o.hr = rest(o.x + cx * zr + cz * qr, o.z + cz * zr - cx * qr, cx, cz, Rr, .068, o.i);
    const bf = o.y + (.345 * cl) * ct + .76 * sth, br = o.y + (.34 * cl) * ct - .72 * sth, vbf = o.vy + .76 * o.w * ct, vbr = o.vy - .72 * o.w * ct; o.uf = o.yf - bf; o.ur = o.yr - br; const rf = o.vf - vbf, rr = o.vr - vbr;
    const spring = (u, r) => { let f = KS * (u + SAG) + r * (r > 0 ? CB : CR); if (u > .165) f += (u - .165) * 70000 + max(r, 0) * 900; if (u < -SAG) f = (u + SAG) * 45000 + r * 700; return f; }; const Ff = spring(o.uf, rf), Fr = spring(o.ur, rr), pf = hf - o.yf, pr = hr - o.yr; o.onF = pf > -.004; o.onR = pr > -.004; const Tf = pf > 0 ? max(0, KT * pf + 6e6 * pf * pf - CT * o.vf) : 0, Tr = pr > 0 ? max(0, KT * pr + 6e6 * pr * pr - CT * o.vr) : 0;
    o.vf += ((Tf - Ff) / MF - G) * dt; o.vr += ((Tr - Fr) / MR - G) * dt; o.vf = clamp(o.vf, -9, 9); o.vr = clamp(o.vr, -9, 9);
    o.vy += ((Ff + Fr) / MASS - G) * dt; const ground = o.onF || o.onR; const slope = atan2(hf - Rf - hr + Rr, WB); o.w += ((Ff * .76 - Fr * .72 + (ground ? MASS * o.acc * .24 : 0)) / INERTIA) * dt; if (!ground) o.w += ((clamp(o.grade, -.25, .2) - o.th) * 9 - o.w * 3.4) * dt; else o.w -= o.w * .9 * dt;
    o.y += o.vy * dt; o.th += o.w * dt; o.yf += o.vf * dt; o.yr += o.vr * dt; if (o.yf < hf - .038) { o.yf = hf - .038; o.vf = max(o.vf, 0); } if (o.yr < hr - .038) { o.yr = hr - .038; o.vr = max(o.vr, 0); } if (ground) o.grade += (slope - o.grade) * dt * 10; if (!ground) o.airT += dt; else { if (o.airT > .18) o.land = min(1, o.airT * 1.6); o.airT = 0; } o.land *= 1 - dt * 3;
    if (Tf > 5200) o.knock += (ih(o.i, 5) - .5) * .05;
    // wheel speeds, gears and revs
    const sl = o.onR ? o.thr * (.10 + soft * .55) * sstep(16, 2, o.v) : .15 + o.thr * .8; o.slip += (sl - o.slip) * dt * 9; const wr = o.v / Bike.Rr * (1 + o.slip) + (o.onR ? o.thr * soft * 4 : 0), wf = o.v / Bike.Rf; o.wR += (wr - o.wR) * dt * 14; o.wF += (wf - o.wF) * dt * (o.onF ? 30 : .4); o.spinR = (o.spinR + o.wR * dt) % TAU; o.spinF = (o.spinF + o.wF * dt) % TAU; o.chain += o.wR * .1075 * dt;
    const ratio = [0, 320, 228, 172, 138, 116]; let r = 0; o.shift = max(0, o.shift - dt); r = max(1750, o.wR * ratio[o.gear]); if (o.shift === 0) { if (r > 8300 && o.gear < 5) { o.gear++; o.shift = .28; } else if (r < 4300 && o.gear > 1) { o.gear--; o.shift = .22; } } o.rpm += (r - o.rpm) * dt * 18;
    // rider: legs and arms let the bike move underneath
    const tgt = o.y, hyv = o.hv; if (o.hw == null) o.hw = tgt - .03; o.hv += ((tgt - .035 - .10 * o.land - .05 * abs(o.lean) - .03 * o.brk - o.hw) * 58 - (o.hv - o.vy) * 8.5) * dt; o.hw += o.hv * dt; o.hw = clamp(o.hw, tgt - .34, tgt + .045); o.hy = o.hw - tgt;
    const hz = clamp(-o.acc * .013 + o.grade * .42 - (ground ? 0 : .02), -.17, .13); o.hz += (hz - o.hz) * dt * 5; o.hx += (-o.lean * .13 - o.hx) * dt * 6; const tp = clamp(.10 - o.hy * 1.15 + o.acc * .022 + o.grade * .5 + o.v * .006, -.15, .62); o.tp += (tp - o.tp) * dt * 7;
    // eyes on the trail ahead, around the bend
    const La = o.lookD || max(6.5, o.v * 1.35), q = o.lookAt || T.pos(o.s + La, line(o.s + La) * .5, p2); if (!o.lookAt) q.y = T.lerpA(T.Y, ((o.s + La) % T.L + T.L) % T.L) + .1; const dx = q.x - o.x, dz = q.z - o.z, ry = clamp(wrapPi(atan2(dx, dz) - cy), -1.25, 1.25), rp = clamp(atan2(o.y + 1.75 - q.y, hypot(dx, dz)), -.5, .5) * .8; o.uy += (clamp(input.headYaw, -1.35, 1.35) - o.uy) * dt * 12; o.up += (clamp(input.headPitch, -.6, .6) - o.up) * dt * 12;
    o.lookYaw += wrapPi(cy + clamp(ry * (1 - min(1, abs(o.uy) * 1.4)) + o.uy, -1.45, 1.45) - o.lookYaw) * dt * (o.lookRate || 7); o.lookPitch += (rp + o.up + o.w * .02 - o.lookPitch) * dt * 7;
  }

  // ---- turn the state into matrices
  const B = new THREE.Matrix4(), headR = new THREE.Matrix4(), steerL = new THREE.Matrix4(), Bi = new THREE.Matrix4(), prev = [0, 1, 2, 3].map(() => new THREE.Matrix4()), D = [0, 1, 2, 3].map(() => new THREE.Matrix4()); const AX = V3(0, 0, .875), DV = V3(0, .8910, -.4540);
  const pose = { fork: 0, swing: 0 };
  function place(o, blurDt) {
    prev[0].copy(B); prev[1].copy(Bike.mats.wf); prev[2].copy(Bike.mats.wr); prev[3].copy(Rider.headM);
    E.set(-o.th, o.yaw + o.beta, 0); B.makeRotationFromEuler(E).setPosition(o.x, o.y, o.z); B.multiply(M1.makeTranslation(0, .045, 0)).multiply(M2.makeRotationZ(-o.lean)).multiply(M1.makeTranslation(0, -.045, 0));
    // exact fork travel and swingarm angle that put both wheel centres at the simulated heights
    steerL.makeRotationAxis(DV, o.steer); p1.copy(AX).applyMatrix4(steerL); steerL.setPosition(AX.x - p1.x, AX.y - p1.y, AX.z - p1.z); Bike.axleF(0, p1).applyMatrix4(steerL).applyMatrix4(B); Bike.axleF(1, p2).applyMatrix4(steerL).applyMatrix4(B); pose.fork = clamp((o.yf - p1.y) / (p2.y - p1.y), -.115, .235);
    let a = pose.swing; for (let i = 0; i < 5; i++) { const y0 = Bike.axleR(a, p1).applyMatrix4(B).y, y1 = Bike.axleR(a + .001, p2).applyMatrix4(B).y; a = clamp(a + (o.yr - y0) / ((y1 - y0) / .001), -.22, .42); } pose.swing = a;
    pose.steer = o.steer; pose.spinF = o.spinF; pose.spinR = o.spinR; pose.chain = o.chain; Bike.pose(B, pose); steerL.copy(Bi.copy(B).invert()).multiply(Bike.mats.steer);
    E.set(o.lookPitch, o.lookYaw, -o.lean * .38); headR.makeRotationFromEuler(E); Rider.pose(B, { hx: o.hx, hy: o.hy, hz: o.hz, pitch: o.tp, roll: o.lean * .42, yaw: clamp(wrapPi(o.lookYaw - o.yaw - o.beta), -.8, .8) * .14 + o.steer * .25, head: headR }, steerL);
    // where each moving group was when the shutter opened
    [B, Bike.mats.wf, Bike.mats.wr, Rider.headM].forEach((m, i) => { D[i].copy(prev[i]).multiply(M1.copy(m).invert()); });
    if (blurDt > 0) { for (const [k, w, mt] of [[1, o.wF, Bike.mats.wf], [2, o.wR, Bike.mats.wr]]) { M1.copy(mt).multiply(M2.makeRotationX(-min(w * blurDt, .5))); p1.setFromMatrixPosition(prev[k]); M1.setPosition(p1); D[k].copy(M1).multiply(M2.copy(mt).invert()); } }
  }
  // how far the drawn tyres are from the ground: negative means pressed in. Uses the final matrices, not the physics
  function clearance() {
    const out = []; for (const [mt, R, w, on] of [[Bike.mats.wf, Bike.Rf, .044, S.onF], [Bike.mats.wr, Bike.Rr, .070, S.onR]]) { let m = 1e9; const c = p1.setFromMatrixPosition(mt), ax = p2.set(1, 0, 0).transformDirection(mt), up = V3(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), f = V3().crossVectors(ax, up); for (let i = -20; i <= 20; i++) for (const a of [-.9, -.45, 0, .45, .9]) { const t = i * .05, r = R - w + w * cos(a), q = p3.copy(c).addScaledVector(up, -cos(t) * r).addScaledVector(f, sin(t) * r).addScaledVector(ax, sin(a) * w); m = min(m, q.y - T.top(q.x, q.z, S.i)); } out.push([m, on]); } return out;
  }
  return { S, DT, HZ, input, reset, step, place, clearance, vTarget, B, D, pose, line, rest, get steerL() { return steerL; } };
})();
