// Turns each ant's position into a posed skeleton: body over the ground, six feet planted on the real surface, jointed legs solved to reach them.
const ROWS = 320, TEX_W = BONES * 3 + 2, boneData = new Float32Array(TEX_W * ROWS * 4), boneTex = new THREE.DataTexture(boneData, TEX_W, ROWS, THREE.RGBAFormat, THREE.FloatType);
let bo = 0;                                        // where the current ant's row starts
const putBone = (b, ax, ay, az, bx, by, bz, cx, cy, cz, ox, oy, oz) => { const o = bo + b * 12; boneData[o] = ax; boneData[o + 1] = bx; boneData[o + 2] = cx; boneData[o + 3] = ox; boneData[o + 4] = ay; boneData[o + 5] = by; boneData[o + 6] = cy; boneData[o + 7] = oy; boneData[o + 8] = az; boneData[o + 9] = bz; boneData[o + 10] = cz; boneData[o + 11] = oz; };
// A part stretched from a to b; ux.. is the side that should face up
function limb(b, ax, ay, az, ex, ey, ez, ux, uy, uz, s) {
  const X = ex - ax, Y = ey - ay, Z = ez - az, l = Math.hypot(X, Y, Z) || 1e-4, x = X / l, y = Y / l, z = Z / l, d = ux * x + uy * y + uz * z; ux -= d * x; uy -= d * y; uz -= d * z; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  putBone(b, X, Y, Z, ux * s, uy * s, uz * s, (y * uz - z * uy) * s, (z * ux - x * uz) * s, (x * uy - y * ux) * s, ax, ay, az);
}
// A 3x3 frame made by turning the parent: yaw about its up axis, then pitch, then roll
const turnFrame = (f, yaw, pitch, out) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let i = 0; i < 3; i++) { const X = f[i], U = f[3 + i], Z = f[6 + i], x = X * cy + Z * sy, z = Z * cy - X * sy; out[i] = x * cp + U * sp; out[3 + i] = U * cp - x * sp; out[6 + i] = z; } return out;
};
const FB = new Float64Array(9), FH = new Float64Array(9), FT = new Float64Array(9), FS = new Float64Array(9), FF = new Float64Array(9);
const frameBone = (b, f, s, x, y, z) => putBone(b, f[0] * s, f[1] * s, f[2] * s, f[3] * s, f[4] * s, f[5] * s, f[6] * s, f[7] * s, f[8] * s, x, y, z);
const probe = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
const footPt = { x: 0, y: 0, z: 0 };
// Where a foot comes down: look along the body's down direction for the surface, then settle on it
function footDown(x, y, z, U, out, reach) {
  if (reach < 0) { out.x = x; out.y = y; out.z = z; return true; }   // seen from far away: flat ground is good enough
  // if nothing is there (a lip or a corner), reach closer in towards the body
  for (let pull = 0; pull < 1; pull += .3) {
    const px = x + (AT.x - x) * pull, py = y + (AT.y - y) * pull, pz = z + (AT.z - z) * pull; let t = .9;
    while (t < 2.1 && sample(px + U[0] * t, py + U[1] * t, pz + U[2] * t) > .5) t += .3; if (t > 2.05) continue;
    for (; t > -reach; t -= .3) if (sample(px + U[0] * t, py + U[1] * t, pz + U[2] * t) > .5) break;
    if (t <= -reach) continue;
    out.x = px + U[0] * t; out.y = py + U[1] * t; out.z = pz + U[2] * t; settle(out, 6); return true;
  }
  out.x = AT.x; out.y = AT.y; out.z = AT.z; return false;
}
// How deep a ball of radius r sits in soil or glass; PN is the way out
const PN = [0, 0, 0], GP = [[.38, 1], [.75, .8], [1, .3]];
function pen(x, y, z, r) { sample(x, y, z); const g = Math.hypot(S.x, S.y, S.z); if (S.f < .02 || g < .05) return 0; PN[0] = -S.x / g; PN[1] = -S.y / g; PN[2] = -S.z / g; return Math.min(r, r + clamp((S.f - .5) / g, -9, 1)); }
const AT = { x: 0, y: 0, z: 0 };                   // the point of ground under the ant being posed
function poseAnt(a, row, dt, simDt, lod) {
  const P_ = a.queen ? QUEEN : WORKER, s = a.size, h = P_.h * s, reach = a.queen ? 2.2 : lod ? 1.15 : -1; bo = row * TEX_W * 4;
  if (!a.pose) a.pose = { U: [a.nx, a.ny, a.nz], ph: a.id * .37 % 1, feet: Array.from({ length: 6 }, () => ({ x: 0, y: 1e9, z: 0, ax: 0, ay: 0, az: 0, sw: false })), dist: a.dist, turned: a.turned, light: .5, ao: .8, yaw: 0, pit: 0, jaw: .3, tw: rnd() * 99, H: h, last: -1, gp: 0 };
  a.pose.row = row; AT.x = a.x; AT.y = a.y; AT.z = a.z; const q = a.pose, k = 1 - Math.exp(-dt * 14), fresh = q.last !== frameNo - 1; q.last = frameNo;
  // body direction from the ground a little ahead and a little behind
  const st = a.queen ? 2.1 : 1.15; let ux = a.nx * 1.2, uy = a.ny * 1.2, uz = a.nz * 1.2, fx = a.hx, fy = a.hy, fz = a.hz;
  if (lod > 0 || a.queen) {
    probe.x = a.x + a.hx * st; probe.y = a.y + a.hy * st; probe.z = a.z + a.hz * st; let ok = settle(probe, 4); let g = Math.hypot(S.x, S.y, S.z) || 1; const p1 = ok ? [probe.x - S.x / g * h, probe.y - S.y / g * h, probe.z - S.z / g * h] : [probe.x + a.nx * h, probe.y + a.ny * h, probe.z + a.nz * h]; if (ok) { ux -= S.x / g; uy -= S.y / g; uz -= S.z / g; }
    probe.x = a.x - a.hx * st; probe.y = a.y - a.hy * st; probe.z = a.z - a.hz * st; ok = settle(probe, 4); g = Math.hypot(S.x, S.y, S.z) || 1; const p2 = ok ? [probe.x - S.x / g * h, probe.y - S.y / g * h, probe.z - S.z / g * h] : [probe.x + a.nx * h, probe.y + a.ny * h, probe.z + a.nz * h]; if (ok) { ux -= S.x / g; uy -= S.y / g; uz -= S.z / g; }
    fx = p1[0] - p2[0]; fy = p1[1] - p2[1]; fz = p1[2] - p2[2]; if (fx * a.hx + fy * a.hy + fz * a.hz < .3 * st) { fx = a.hx; fy = a.hy; fz = a.hz; }
  }
  { const U = q.U, kk = fresh ? 1 : k, l = Math.hypot(ux, uy, uz) || 1; U[0] += (ux / l - U[0]) * kk; U[1] += (uy / l - U[1]) * kk; U[2] += (uz / l - U[2]) * kk; }
  if (!q.F || fresh) q.F = [fx, fy, fz]; for (const [i, v] of [fx, fy, fz].entries()) { const l = Math.hypot(fx, fy, fz) || 1; q.F[i] += (v / l - q.F[i]) * (fresh ? 1 : 1 - Math.exp(-dt * 20)); }
  let X = q.F, l = Math.hypot(X[0], X[1], X[2]) || 1; const x0 = X[0] / l, x1 = X[1] / l, x2 = X[2] / l; let u0 = q.U[0], u1 = q.U[1], u2 = q.U[2], d = u0 * x0 + u1 * x1 + u2 * x2; u0 -= d * x0; u1 -= d * x1; u2 -= d * x2; l = Math.hypot(u0, u1, u2) || 1; u0 /= l; u1 /= l; u2 /= l;
  const z0 = x1 * u2 - x2 * u1, z1 = x2 * u0 - x0 * u2, z2 = x0 * u1 - x1 * u0; FB[0] = x0; FB[1] = x1; FB[2] = x2; FB[3] = u0; FB[4] = u1; FB[5] = u2; FB[6] = z0; FB[7] = z1; FB[8] = z2; const U = [u0, u1, u2];
  const moving = a.sp > .8 && !a.pairT; q.tw += dt * 1;
  // the stride: phase follows distance covered, so feet do not slide
  const dd = Math.max(0, a.dist - q.dist) + Math.max(0, a.turned - q.turned) * .9 * s; q.dist = a.dist; q.turned = a.turned; const stride = P_.stride * s * (.75 + .25 * clamp(a.sp / 10, 0, 1.3)); q.ph += dd / stride;
  const SW = .43, blur = dd > stride * .45; if (!moving) { const p1 = (q.ph % 1 + 1) % 1, p2 = (p1 + .5) % 1; if (Math.min(p1, p2) < SW) q.ph += Math.min(dt * 3, SW - Math.min(p1, p2) + .001); }
  const bob = moving ? Math.sin(q.ph * 12.566) * .02 * s : 0, breath = Math.sin(q.tw * 2.1) * .006, sway = moving ? Math.sin(q.ph * 6.283) * .035 * s : 0, H = h + a.lift + bob + breath;
  let ox = a.x + u0 * H + z0 * sway, oy = a.y + u1 * H + z1 * sway, oz = a.z + u2 * H + z2 * sway;
  if (lod > 0 || a.queen) {                        // keep the flanks and the head clear of walls beside the ant
    const c = q.clear || (q.clear = [0, 0, 0]); let c0 = 0, c1 = 0, c2 = 0; const R = P_.body[2][4] * s * 1.25, R2 = P_.head[3][2] * s * .8, f = P_.neck[0] * s + P_.head[3][0] * s;
    let w = pen(ox + u0 * .1, oy + u1 * .1, oz + u2 * .1, R); if (w > 0) { c0 += PN[0] * w; c1 += PN[1] * w; c2 += PN[2] * w; }
    w = pen(ox + c0 + x0 * f, oy + c1 + x1 * f, oz + c2 + x2 * f, R2); if (w > 0) { c0 += PN[0] * w * .6; c1 += PN[1] * w * .6; c2 += PN[2] * w * .6; }
    const l = Math.hypot(c0, c1, c2), m = l > .5 * s ? .5 * s / l : 1, kk = fresh ? 1 : k; c[0] += (c0 * m - c[0]) * kk; c[1] += (c1 * m - c[1]) * kk; c[2] += (c2 * m - c[2]) * kk; ox += c[0]; oy += c[1]; oz += c[2];
  }
  q.ox = ox; q.oy = oy; q.oz = oz;
  frameBone(BONE.BODY, FB, s, ox, oy, oz);
  const at = (f, x, y, z, bx, by, bz) => [bx + (f[0] * x + f[3] * y + f[6] * z) * s, by + (f[1] * x + f[4] * y + f[7] * z) * s, bz + (f[2] * x + f[5] * y + f[8] * z) * s];
  // ---- head: turns with the path, nods while digging, reaches down to feed
  const S_ = T, eat = a.st === S_.FEED && a.sp < 1, dig = a.st === S_.BITE && a.sub, tend = (a.st === S_.NURSE && a.sub === 2) || (a.st === S_.ATTEND && a.sp < 1), rest = a.st === S_.REST && a.sub && a.sp < 1 && !a.pairT;
  let yaw = clamp((a.dx * z0 + a.dy * z1 + a.dz * z2) * .5, -.5, .5) * (moving || dig || eat || tend ? 1 : 0) + Math.sin(q.tw * .9 + a.id) * .10, pit = -.28;
  if (a.load || a.item || a.pieces) pit = -.10; if (dig) { pit = -.38 + Math.sin(q.tw * 9) * .16; yaw += Math.sin(q.tw * 6.3) * .22; } if (eat) pit = -.55 + Math.sin(q.tw * 3) * .03; if (tend) pit = -.52 + Math.sin(q.tw * 5) * .05; if (a.kind === 2) pit = -.02; if (rest) pit = -.42; if (a.groom > 0) pit = -.5;
  q.yaw += (yaw - q.yaw) * k * .6; q.pit += (pit - q.pit) * k * .6; turnFrame(FB, q.yaw, q.pit, FH); const nk = at(FB, ...P_.neck, ox, oy, oz); frameBone(BONE.HEAD, FH, s, ...nk); q.mouth = at(FH, P_.head[7][0] + P_.jawLen * .72, -.16, 0, ...nk); q.HF = FH.slice();
  const jaw = a.load || a.item || a.pieces ? .34 : dig ? .3 + Math.sin(q.tw * 9 + 1) * .3 : a.kind === 2 ? .45 : eat ? .3 : .1; q.jaw += (jaw - q.jaw) * k;
  for (let i = 0; i < 2; i++) {
    const g = i ? 1 : -1, j = at(FH, P_.jaw[0], P_.jaw[1], P_.jaw[2] * g, ...nk); turnFrame(FH, g * (q.jaw - .04), -.12, FT); frameBone(BONE.JAW + i, FT, s, ...j);
    // antennae: sweeping while walking, quick tapping when two ants meet, folded when resting
    const t = q.tw * (moving ? 5.5 : 2) + i * 2.3 + a.id, b0 = at(FH, P_.ant[0], P_.ant[1], P_.ant[2] * g, ...nk); let sy = .80 + .17 * Math.sin(t), sp = .30 + .15 * Math.sin(t * 1.27 + 1), fy = -.42 + .20 * Math.sin(t * .9 + 2), fp = -.62 + .22 * Math.sin(t * 1.6);
    if (a.pairT > 0) { const v = q.tw * 21 + i * 2.6; sy = .52 + .12 * Math.sin(v); sp = .36 + .10 * Math.sin(v * .8); fy = -.42 + .22 * Math.sin(v + 1); fp = -.34 + .28 * Math.sin(v * 1.1); } else if (rest) { sy = .98 + .05 * Math.sin(t * .3); sp = .02 + .04 * Math.sin(t * .23); fy = -.5; fp = -.95 + .08 * Math.sin(t * .31); } else if (tend || eat) { sy = .62 + .1 * Math.sin(t * 3); sp = .30; fy = -.5 + .15 * Math.sin(t * 3.4); fp = -.70 + .22 * Math.sin(t * 4.1); }
    if (a.groom > 0 && i === (q.tw * .4 | 0) % 2) { sy = .35; sp = -.35; fp = -1.2; fy = -.2; }
    turnFrame(FH, g * sy, sp, FS); const e = at(FS, P_.scape, 0, 0, ...b0); limb(BONE.SCAPE + i, ...b0, ...e, FS[3], FS[4], FS[5], s); turnFrame(FH, g * (sy + fy), fp, FF); const r = FF; let tip = [e[0] + r[0] * P_.funic * s, e[1] + r[1] * P_.funic * s, e[2] + r[2] * P_.funic * s];
    if (lod > 0 && sample(tip[0], tip[1], tip[2]) > .55) { const m = Math.hypot(S.x, S.y, S.z) || 1, w = clamp((S.f - .5) / m, 0, .8) + .04; tip[0] -= S.x / m * w; tip[1] -= S.y / m * w; tip[2] -= S.z / m * w; }   // feelers touch the soil, not enter it
    limb(BONE.FUNIC + i, ...e, ...tip, FF[3], FF[4], FF[5], s);
  }
  // ---- waist and gaster; it dips to the ground while laying a scent trail
  const lay = a.st === S_.HOME && !a.sub && a.crop > .3, gp = (lay ? .30 + .06 * Math.sin(q.tw * 6) : dig ? .02 : .05) + Math.sin(q.tw * 1.3) * .02; q.gp += (gp - q.gp) * k * .3; const gy = -q.yaw * .35 + Math.sin(q.tw * .7) * .03;
  turnFrame(FB, gy * .4, q.gp * .5 - .06, FT); const w = at(FB, ...P_.waist, ox, oy, oz); frameBone(BONE.PETIOLE, FT, s, ...w); const tl = at(FT, ...P_.tail, ...w); turnFrame(FB, gy, q.gp + (a.queen ? -.02 : 0), FT);
  { // the gaster hangs from the waist: bend it away from soil and glass where it would touch
    const len = P_.gl * s, r = P_.ga * s * .92; let g0 = -FT[0], g1 = -FT[1], g2 = -FT[2]; const b = q.bend || (q.bend = [0, 0, 0]);
    if (lod > 0 || a.queen) {
      let t0 = b[0] * .97, t1 = b[1] * .97, t2 = b[2] * .97;
      for (let n = 0; n < 3; n++) for (const [f, m] of GP) {
        const l = Math.hypot(g0 + t0, g1 + t1, g2 + t2) || 1, d = len * f, w = pen(tl[0] + (g0 + t0) / l * d, tl[1] + (g1 + t1) / l * d, tl[2] + (g2 + t2) / l * d, r * m);
        if (w > 0) { const v = w / d; t0 += PN[0] * v; t1 += PN[1] * v; t2 += PN[2] * v; }
      }
      const l = Math.hypot(t0, t1, t2), c = l > 1.3 ? 1.3 / l : 1, kk = fresh ? 1 : k; b[0] += (t0 * c - b[0]) * kk; b[1] += (t1 * c - b[1]) * kk; b[2] += (t2 * c - b[2]) * kk;
    }
    if (Math.abs(b[0]) + Math.abs(b[1]) + Math.abs(b[2]) > .01) {
      g0 += b[0]; g1 += b[1]; g2 += b[2]; let l = Math.hypot(g0, g1, g2) || 1; const x = -g0 / l, y = -g1 / l, z = -g2 / l; let e = FT[3] * x + FT[4] * y + FT[5] * z, u = FT[3] - e * x, v = FT[4] - e * y, w = FT[5] - e * z; l = Math.hypot(u, v, w) || 1; u /= l; v /= l; w /= l;
      FT[0] = x; FT[1] = y; FT[2] = z; FT[3] = u; FT[4] = v; FT[5] = w; FT[6] = y * w - z * v; FT[7] = z * u - x * w; FT[8] = x * v - y * u;
    }
  }
  { const c = 1 + a.crop * .20, g = s * c; putBone(BONE.GASTER, FT[0] * s * (1 + a.crop * .1), FT[1] * s * (1 + a.crop * .1), FT[2] * s * (1 + a.crop * .1), FT[3] * g, FT[4] * g, FT[5] * g, FT[6] * g, FT[7] * g, FT[8] * g, ...tl); }
  // ---- legs. Tripod gait: front and back leg of one side step together with the middle leg of the other
  for (let i = 0; i < 6; i++) {
    const p = i >> 1, g = i & 1 ? 1 : -1, f = q.feet[i], off = (p === 1) === (g > 0) ? 0 : .5, b = BONE.LEG + i * 4, [hx, hy, hz] = P_.hip[p], C0 = at(FB, hx, hy, hz * g, ox, oy, oz), jit = Math.sin(a.id * 7.1 + i * 2.7) * .08;
    let [rx, rz] = P_.foot[p]; rx += jit; if (rest) { rx *= .82; rz *= .86; }
    const lp = ((q.ph + off) % 1 + 1) % 1, ahead = moving ? stride * .27 / s : 0, tgt = r => { const w = at(FB, rx + r, 0, rz * g, a.x, a.y, a.z); return w; };
    if (blur || fresh || f.y > 1e8) { const sw = blur ? Math.cos((lp - .21) * 6.283) * .45 : 0, w = tgt(sw); if (lod > 0 || fresh) footDown(w[0], w[1], w[2], U, f, reach); else { f.x = w[0]; f.y = w[1]; f.z = w[2]; } f.sw = false; }
    else if (lp < SW) {
      if (!f.sw) { f.sw = true; f.ax = f.x; f.ay = f.y; f.az = f.z; }
      const w = tgt(ahead); footDown(w[0], w[1], w[2], U, footPt, reach); const t = lp / SW, e = t * t * (3 - 2 * t), up = Math.sin(t * Math.PI) * .34 * s * (a.queen ? 1.6 : 1);
      f.x = f.ax + (footPt.x - f.ax) * e + u0 * up; f.y = f.ay + (footPt.y - f.ay) * e + u1 * up; f.z = f.az + (footPt.z - f.az) * e + u2 * up;
    } else { if (f.sw) { const w = tgt(ahead); footDown(w[0], w[1], w[2], U, f, reach); f.sw = false; }
      const w = tgt(0), e = Math.hypot(f.x - w[0], f.y - w[1], f.z - w[2]); if (e > (a.queen ? 3 : 1.75) * s || (lod > 0 && Math.abs(sample(f.x, f.y, f.z) - .5) > .3)) footDown(w[0], w[1], w[2], U, f, reach); }
    let Fx = f.x, Fy = f.y, Fz = f.z;
    if (a.groom > 0 && p === 0) { const m = q.mouth, v = Math.sin(q.tw * 9 + i * 3) * .22; Fx = m[0] + z0 * g * .12 + u0 * v; Fy = m[1] + z1 * g * .12 + u1 * v; Fz = m[2] + z2 * g * .12 + u2 * v; }   // cleaning feelers with the front legs
    const cl = P_.coxa[p] * s, cx = C0[0] + (z0 * g * .62 - u0 * .72 + x0 * (p === 0 ? .3 : p === 2 ? -.3 : 0)) * cl, cy = C0[1] + (z1 * g * .62 - u1 * .72 + x1 * (p === 0 ? .3 : p === 2 ? -.3 : 0)) * cl, cz = C0[2] + (z2 * g * .62 - u2 * .72 + x2 * (p === 0 ? .3 : p === 2 ? -.3 : 0)) * cl;
    let tx = cx - Fx, ty = cy - Fy, tz = cz - Fz; const tu = tx * u0 + ty * u1 + tz * u2; tx -= tu * u0; ty -= tu * u1; tz -= tu * u2; const tl_ = Math.hypot(tx, ty, tz) || 1, ts = P_.tarsus[p] * s, far = clamp(tl_ / (1.1 * s), .2, 1);
    let Ax = Fx + (tx / tl_ * .80 * far + u0 * .52) * ts, Ay = Fy + (ty / tl_ * .80 * far + u1 * .52) * ts, Az = Fz + (tz / tl_ * .80 * far + u2 * .52) * ts;
    const lf = P_.femur[p] * s, lt = P_.tibia[p] * s; let vx = Ax - cx, vy = Ay - cy, vz = Az - cz, D = Math.hypot(vx, vy, vz) || 1e-3; const mx = (lf + lt) * .985; if (D > mx) { const r = mx / D; vx *= r; vy *= r; vz *= r; Ax = cx + vx; Ay = cy + vy; Az = cz + vz; D = mx; }
    const c = clamp((lf * lf + D * D - lt * lt) / (2 * lf * D), -1, 1), al = lf * c, ht = lf * Math.sqrt(Math.max(0, 1 - c * c)); vx /= D; vy /= D; vz /= D; let px = u0 + z0 * g * .35, py = u1 + z1 * g * .35, pz = u2 + z2 * g * .35; const pd = px * vx + py * vy + pz * vz; px -= pd * vx; py -= pd * vy; pz -= pd * vz; const pl = Math.hypot(px, py, pz) || 1;
    const Kx = cx + vx * al + px / pl * ht, Ky = cy + vy * al + py / pl * ht, Kz = cz + vz * al + pz / pl * ht;
    limb(b, C0[0], C0[1], C0[2], cx, cy, cz, u0, u1, u2, s); limb(b + 1, cx, cy, cz, Kx, Ky, Kz, u0, u1, u2, s); limb(b + 2, Kx, Ky, Kz, Ax, Ay, Az, u0, u1, u2, s); limb(b + 3, Ax, Ay, Az, Fx, Fy, Fz, u0, u1, u2, s);
  }
  if ((frameNo + a.id) % 6 === 0 || fresh) { const [L_, A_] = lightAt(ox + u0 * .3, oy + u1 * .3, oz + u2 * .3); q.li = L_; q.ai = A_; if (fresh) { q.light = L_; q.ao = A_; } }
  q.light += (q.li - q.light) * k * .5; q.ao += (q.ai - q.ao) * k * .5;
  const o = bo + BONES * 12; boneData[o] = a.callow; boneData[o + 1] = q.light; boneData[o + 2] = q.ao; boneData[o + 3] = a.crop; boneData[o + 4] = hash(a.id, 3, 7); boneData[o + 5] = a.queen ? 1 : 0; boneData[o + 6] = 0; boneData[o + 7] = 0;
}
// How much window light and soft light reach a point
function lightAt(x, y, z) {
  let s = 1; const L = Math.min(-z / LDIR.z, 13), n = 6; for (let i = 0; i < n; i++) { const t = (i + .6) / n * L, f = z + LDIR.z * t > -.3 ? 0 : sample(x + LDIR.x * t, y + LDIR.y * t, z + LDIR.z * t); s *= 1 - smooth(.35, .8, f); }
  const c = (x, y, z) => { const i = clamp((x - XL) / 2 | 0, 0, OX - 1), j = clamp((y - YB) / 2 | 0, 0, OY - 1), k = clamp((z + DEPTH) / 2 | 0, 0, OZ - 1); return occ[(k * OY + j) * OX + i] / 16320; };
  let a = 0; for (const [p, q, r] of [[0, 0, 0], [2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 2]]) a += c(x + p, y + q, z + r); return [s, (1 - a / 6 * .8) * lerp(1, .62, smooth(0, 8, -z))];
}
