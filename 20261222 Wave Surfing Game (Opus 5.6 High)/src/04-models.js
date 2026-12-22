// ---------------------------------------------------------------------------
// Everything solid is modelled here in code: surfer (signed-distance body,
// meshed with surface nets and skinned), board, coast, sea stacks, lighthouse.
// ---------------------------------------------------------------------------
const BONE = { pelvis: 0, chest: 1, head: 2, uaL: 3, faL: 4, uaR: 5, faR: 6, thL: 7, shL: 8, thR: 9, shR: 10, ftL: 11, ftR: 12, board: 13 };
const REST = {
  pelvis: [0, .96, 0], waist: [0, 1.10, 0], neck: [0, 1.47, -.01], headTop: [0, 1.74, .01],
  shL: [.175, 1.415, -.01], elL: [.375, 1.215, -.02], haL: [.545, 1.015, .03],
  shR: [-.175, 1.415, -.01], elR: [-.375, 1.215, -.02], haR: [-.545, 1.015, .03],
  hiL: [.09, .93, 0], knL: [.125, .505, .015], anL: [.14, .085, -.02], toL: [.155, .03, .15],
  hiR: [-.09, .93, 0], knR: [-.125, .505, .015], anR: [-.14, .085, -.02], toR: [-.155, .03, .15],
};
const LEN = {
  ua: V.len(V.sub(REST.elL, REST.shL)), fa: V.len(V.sub(REST.haL, REST.elL)),
  th: V.len(V.sub(REST.knL, REST.hiL)), sh: V.len(V.sub(REST.anL, REST.knL)),
};
const SKIN = [.40, .215, .125, .25], SUIT = [.022, .034, .046, .45], CORAL = [.78, .13, .055, .42], HAIR = [.018, .012, .010, .3], TEAL = [.02, .24, .27, .42];

function buildSurfer() {
  const R = REST, P = [];
  const cone = (a, b, ra, rb, bone, col, sq) => P.push({ a, b, ra, rb, bone, col, sq: sq || 1 });
  cone([0, .94, 0], [0, 1.08, 0], .128, .112, 0, () => SUIT, .80);
  cone([.06, .90, -.03], [.06, .95, -.03], .085, .08, 0, () => SUIT);
  cone([-.06, .90, -.03], [-.06, .95, -.03], .085, .08, 0, () => SUIT);
  cone([0, 1.10, 0], [0, 1.32, -.005], .108, .142, 1, t => t > .62 ? CORAL : SUIT, .74);
  cone([-.11, 1.36, -.01], [.11, 1.36, -.01], .088, .088, 1, () => CORAL);
  cone([0, 1.40, -.015], [0, 1.52, 0], .058, .052, 1, t => t < .35 ? CORAL : SKIN);
  cone([0, 1.60, .012], [0, 1.655, .002], .080, .092, 2, () => SKIN);
  cone([0, 1.555, .045], [0, 1.60, .055], .042, .050, 2, () => SKIN);
  cone([0, 1.60, .098], [0, 1.625, .092], .013, .011, 2, () => SKIN);
  cone([0, 1.66, -.022], [0, 1.70, -.012], .098, .094, 2, () => HAIR);
  cone([0, 1.60, -.055], [0, 1.66, -.05], .072, .085, 2, () => HAIR);
  cone([0, 1.735, -.085], [0, 1.75, -.09], .048, .044, 2, () => HAIR);
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? 1 : -1, ua = BONE['ua' + s], fa = BONE['fa' + s], th = BONE['th' + s], sh = BONE['sh' + s], ft = BONE['ft' + s];
    cone(R['sh' + s], R['el' + s], .062, .044, ua, t => t < .72 ? (t > .62 ? TEAL : SUIT) : SKIN);
    cone(R['el' + s], V.mix(R['el' + s], R['ha' + s], .93), .043, .028, fa, () => SKIN);
    const w = V.mix(R['el' + s], R['ha' + s], 1.0);
    cone(w, V.add(w, [.055 * x, -.07, .012]), .032, .027, fa, () => SKIN);
    cone(V.add(w, [.05 * x, -.06, .01]), V.add(w, [.095 * x, -.125, .02]), .024, .012, fa, () => SKIN);
    cone(V.add(w, [.015 * x, -.02, .02]), V.add(w, [.03 * x, -.06, .06]), .015, .010, fa, () => SKIN);
    cone(R['hi' + s], R['kn' + s], .092, .056, th, t => t < .66 ? (t > .58 ? TEAL : SUIT) : SKIN);
    cone(R['kn' + s], R['an' + s], .055, .033, sh, () => SKIN);
    cone(V.add(R['kn' + s], [0, -.10, -.022]), V.add(R['kn' + s], [0, -.19, -.016]), .046, .040, sh, () => SKIN);
    cone(V.add(R['an' + s], [0, -.045, -.02]), R['to' + s], .034, .024, ft, () => SKIN);
  }
  for (const p of P) { p.d = V.sub(p.b, p.a); p.l2 = V.dot(p.d, p.d); }
  const dist = (p, x, y, z) => {
    let px = x - p.a[0], py = y - p.a[1], pz = (z - p.a[2]);
    const t = clamp((px * p.d[0] + py * p.d[1] + pz * p.d[2]) / p.l2, 0, 1);
    px -= p.d[0] * t; py -= p.d[1] * t; pz = (pz - p.d[2] * t) / p.sq;
    return (Math.sqrt(px * px + py * py + pz * pz) - lerp(p.ra, p.rb, t)) * (p.sq < 1 ? .85 : 1);
  };
  const K = .032;
  const field = (x, y, z) => {
    let d = 1;
    for (const p of P) { const e = dist(p, x, y, z); const h = Math.max(K - Math.abs(d - e), 0) / K; d = Math.min(d, e) - h * h * K * .25; }
    return d;
  };
  // surface nets
  const h = .0155, x0 = -.72, y0 = -.02, z0 = -.20, nx = 94, ny = 118, nz = 27;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(x0 + i * h, y0 + j * h, z0 + k * h);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], bon = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let m = 0;
    for (let q = 0; q < 8; q++) { const v = F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) {
      const t = c[a] / (c[a] - c[b]);
      sx += lerp(a & 1, b & 1, t); sy += lerp(a >> 1 & 1, b >> 1 & 1, t); sz += lerp(a >> 2, b >> 2, t); n++;
    }
    const x = x0 + (i + sx / n) * h, y = y0 + (j + sy / n) * h, z = z0 + (k + sz / n) * h, e = .006;
    const g = V.norm([field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]);
    vid[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(...g);
    const w = new Float32Array(13).fill(9); let best = 9, bc = SKIN;
    for (const p of P) {
      const d = dist(p, x, y, z); if (d < w[p.bone]) w[p.bone] = d;
      if (d < best) { best = d; const t = clamp(((x - p.a[0]) * p.d[0] + (y - p.a[1]) * p.d[1] + (z - p.a[2]) * p.d[2]) / p.l2, 0, 1); bc = p.col(t); }
    }
    let b0 = 0; for (let q = 1; q < 13; q++) if (w[q] < w[b0]) b0 = q;
    let b1 = b0 === 0 ? 1 : 0; for (let q = 0; q < 13; q++) if (q !== b0 && w[q] < w[b1]) b1 = q;
    const wt = .5 * Math.exp(-Math.max(0, w[b1] - w[b0]) / .022);
    // dark eyes and brow line, readable at close range only
    if (z > .072 && Math.abs(Math.abs(x) - .031) < .014 && Math.abs(y - 1.645) < .010) bc = HAIR;
    col.push(...bc); bon.push(b0, b1, wt, 0);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], s);
  }
  // board: x = nose, y = up, z = rail
  const base = pos.length / 3, NX = 40, NR = 14, L = .94;
  const outline = t => .255 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t < .06 ? (t - .06) / 1.06 : (t - .06) / .94), t < .06 ? 3.1 : 2.15)), .62);
  const rock = t => .13 * Math.pow(Math.max(0, t), 2.6) + .05 * Math.pow(Math.max(0, -t), 2.4);
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NR; j++) {
    const t = -1 + 2 * i / NX, a = j / NR * TAU, w = Math.max(outline(t), .004), th = .031 * Math.sqrt(Math.max(.02, 1 - t * t * .93));
    const ca = Math.cos(a), sa = Math.sin(a), z = w * Math.sign(ca) * Math.pow(Math.abs(ca), .8), y = .03 + rock(t) + th * sa;
    pos.push(t * L, y, z); nor.push(...V.norm([t > .9 ? .5 : 0, sa * 1.3, ca * .7]));
    let c = [.80, .74, .60, .85]; if (Math.abs(z) < .012 && sa > 0) c = [.10, .05, .03, .8];
    const v = t * .8 + Math.abs(z) * 1.6; if (v > .42) c = [.86, .20, .05, .85]; else if (v > .34) c = [.015, .20, .23, .85]; if (t < -.62 && sa > 0 && Math.abs(z) < .17) c = [.03, .035, .04, .15];
    if (sa < -.1) c = t > .1 ? [.86, .20, .05, .85] : [.02, .23, .26, .85];
    col.push(...c); bon.push(13, 13, 0, 0);
    if (i < NX && j < NR) { const p = base + i * (NR + 1) + j, q = p + NR + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  for (const [fx, fz, sc] of [[-.80, 0, 1], [-.62, .15, .85], [-.62, -.15, .85]]) {
    const b = pos.length / 3, pts = [[0, .02], [.12, .02], [-.03, -.11], [-.06, -.11]];
    for (const sd of [1, -1]) for (const [px, py] of pts) { pos.push(fx + px * sc, py * sc + rock(fx), fz + sd * .004); nor.push(0, 0, sd); col.push(.02, .20, .23, .8); bon.push(13, 13, 0, 0); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 6, b + 5, b + 4, b + 7, b + 6);
  }
  return { mesh: GLX.mesh([[0, 3, new Float32Array(pos)], [1, 3, new Float32Array(nor)], [2, 4, new Float32Array(col)], [3, 4, new Float32Array(bon)]], new Uint32Array(idx)), verts: pos.length / 3 };
}

// --- posing ------------------------------------------------------------------
function ik(a, t, l1, l2, pole) {
  let d = V.sub(t, a), l = V.len(d); const m = (l1 + l2) * .995; if (l > m) { t = V.mad(a, d, m / l); d = V.sub(t, a); l = m; }
  const n = V.mul(d, 1 / (l || 1)), c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l * l1), -1, 1), s = Math.sqrt(1 - c * c);
  let p = V.sub(pole, V.mul(n, V.dot(pole, n))); p = V.norm(p);
  return [V.add(a, V.add(V.mul(n, l1 * c), V.mul(p, l1 * s))), t];
}
function frame(a, b, ref) { // y along the bone, z near ref
  const y = V.norm(V.sub(b, a)), x = V.norm(V.cross(y, ref)), z = V.cross(x, y);
  return M.basis(x, y, z, a);
}
const RESTINV = (() => {
  const R = REST, Z = [0, 0, 1], f = (a, b, r = Z) => M.rigidInv(frame(a, b, r)), o = [];
  o[0] = f(R.pelvis, R.waist); o[1] = f(R.waist, R.neck); o[2] = f(R.neck, R.headTop);
  for (const [s, u, fa, th, sh, ft] of [['L', 3, 4, 7, 8, 11], ['R', 5, 6, 9, 10, 12]]) {
    o[u] = f(R['sh' + s], R['el' + s]); o[fa] = f(R['el' + s], R['ha' + s]); o[th] = f(R['hi' + s], R['kn' + s]); o[sh] = f(R['kn' + s], R['an' + s]);
    o[ft] = f(R['an' + s], R['to' + s], [0, 1, 0]);
  }
  return o;
})();
const boneBuf = new Float32Array(16 * 16);
// q: crouch 0..1, lean (over toes +), twist, armF, armB, grab, tumble, time; W: board-to-world matrix
function poseSurfer(q, W, boardW) {
  const J = {}, c = q.crouch, tw = q.twist, stance = 1;
  const pelv = [-.05 + q.fwd * .10, .06 + lerp(.86, .47, c), -.03 - c * .13 + q.lean * .10];
  const footF = [.33, .115, -.02], footB = [-.40, .125, -.02], air = q.loose;
  if (air > 0) { footF[1] += air * .10; footB[1] += air * .16; }
  J.pelvis = pelv;
  const hipYaw = .25 + tw * .35, chYaw = .55 + tw * .85;
  const dir = (y, l, u, f) => [Math.cos(y) * l + Math.sin(y) * f, u, -Math.sin(y) * l + Math.cos(y) * f]; // body-left, up, facing
  const sp = V.norm([.10 + q.fwd * .35 + c * .22, 1, .12 + c * .42 + q.lean * .25]);
  J.waist = V.mad(pelv, V.norm([sp[0] * .5, 1, sp[2] * .5]), .15);
  J.neck = V.mad(J.waist, sp, .37);
  const look = V.norm([1, -.12, .30 + tw * .3]);
  J.headTop = V.add(J.neck, V.mul(V.norm([sp[0] * .5 + .12, 1, sp[2] * .4]), .27));
  const hipF = dir(hipYaw, 0, 0, 1), chF = dir(chYaw, 0, 0, 1);
  const off = (base, up, face, l, u) => { const z = V.norm(V.sub(face, V.mul(up, V.dot(face, up)))), x = V.cross(up, z); return V.add(base, V.add(V.mul(x, l), V.mul(up, u))); };
  const upP = V.norm(V.sub(J.waist, J.pelvis));
  J.hiL = off(J.pelvis, upP, hipF, .09, -.03); J.hiR = off(J.pelvis, upP, hipF, -.09, -.03);
  J.shL = off(J.waist, sp, chF, .18, .315); J.shR = off(J.waist, sp, chF, -.18, .315);
  const t = q.t, w = Math.sin(t * 2.3) * .03;
  let hL = V.add(J.shL, [.47, -.16 + q.armF * .34 + w, .17 + q.lean * .1]);
  let hR = V.add(J.shR, [-.45 + tw * .12, -.07 + q.armB * .40 - w, .12 - q.lean * .12]);
  if (q.grab > 0) hR = V.mix(hR, [.02, .06, .26], q.grab);
  if (q.tumble > 0) {
    const k = q.tumble, a = t * 7;
    hL = V.mix(hL, V.add(J.shL, [.35 * Math.sin(a), .4 * Math.cos(a * 1.1), .3]), k); hR = V.mix(hR, V.add(J.shR, [-.35 * Math.cos(a), .4 * Math.sin(a * .9), .2]), k);
    footF[0] += k * .2 * Math.sin(a); footF[1] += k * (.2 + .2 * Math.cos(a)); footB[0] += k * .2 * Math.cos(a * 1.2); footB[1] += k * .25;
  }
  [J.elL, J.haL] = ik(J.shL, hL, LEN.ua, LEN.fa, [-.2, -1, -.5]); [J.elR, J.haR] = ik(J.shR, hR, LEN.ua, LEN.fa, [.3, -1, -.5]);
  [J.knL, J.anL] = ik(J.hiL, footF, LEN.th, LEN.sh, [.55, .1, 1]); [J.knR, J.anR] = ik(J.hiR, footB, LEN.th, LEN.sh, [.15, .1, 1]);
  J.toL = V.add(J.anL, [.09, -.05, .15]); J.toR = V.add(J.anR, [.02, -.05, .17]);
  const set = (i, f, W0) => boneBuf.set(M.mul(W0, i === 13 ? M.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]) : M.mul(f, RESTINV[i])), i * 16);
  set(0, frame(J.pelvis, J.waist, hipF), W); set(1, frame(J.waist, J.neck, chF), W); set(2, frame(J.neck, J.headTop, look), W);
  const kL = [.4, 0, 1], kR = [.1, 0, 1];
  set(3, frame(J.shL, J.elL, chF), W); set(4, frame(J.elL, J.haL, chF), W); set(5, frame(J.shR, J.elR, chF), W); set(6, frame(J.elR, J.haR, chF), W);
  set(7, frame(J.hiL, J.knL, kL), W); set(8, frame(J.knL, J.anL, kL), W); set(9, frame(J.hiR, J.knR, kR), W); set(10, frame(J.knR, J.anR, kR), W);
  set(11, frame(J.anL, J.toL, [0, 1, 0]), W); set(12, frame(J.anR, J.toR, [0, 1, 0]), W); set(13, null, boardW);
  return M.xf(W, J.headTop);
}

// --- coast ---------------------------------------------------------------------
function buildLand() {
  // deterministic value noise
  const hsh = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hsh(i, j), hsh(i + 1, j), a), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), a), b); };
  const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; a *= .5; } return s; };
  const ridge = (x, y) => { let s = 0, a = .55; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(2 * vn(x, y) - 1)); x = x * 2.1 + 3.3; y = y * 2.1 + 8.1; a *= .45; } return s; };
  const patch = (w, h, fn) => { // fn(i/w, j/h) -> [x, y, z]
    const p = [], n = [], ix = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const u = i / w, v = j / h, e = .5 / w, g = .5 / h, a = fn(u, v), du = V.sub(fn(u + e, v), fn(u - e, v)), dv = V.sub(fn(u, v + g), fn(u, v - g));
      let m = V.norm(V.cross(dv, du)); if (m[1] < 0) m = V.mul(m, -1); p.push(...a); n.push(...m);
      if (i < w && j < h) { const q = j * (w + 1) + i, r = q + w + 1; ix.push(q, r, q + 1, q + 1, r, r + 1); }
    }
    return GLX.mesh([[0, 3, new Float32Array(p)], [1, 3, new Float32Array(n)]], new Uint32Array(ix));
  };
  const parts = [];
  // the long wall of green ridges behind the beach
  parts.push({ kind: 1, m: patch(420, 90, (u, v) => {
    const z = lerp(-3400, 3000, u), x = 880 + v * 1300 + 260 * Math.sin(u * 5 + .6) + 1.0e-4 * z * z * .5;
    const env = .40 + .75 * fbm(z * .0011 + 7, 2.2, 3), fl = ridge(z * .0052 + fbm(z * .003, v * 2) * .7, v * .45), cl = smooth(.05, .42, v);
    const y = -6 + 26 * smooth(0, .06, v) + cl * (600 * env * (.12 + 1.15 * fl) + 90 * (fbm(z * .016, v * 11) - .5)) * (1 - .35 * smooth(.5, 1, v));
    return [x, y, z];
  }) });
  // headland reaching out to sea, with a flat top for the light
  const head = (u, v) => {
    const a = u * TAU, r = v, bx = 330 * r * Math.cos(a), bz = 170 * r * Math.sin(a), k = 1 - r;
    const f = ridge(a * 2.6 + 3, r * 1.4 + fbm(bx * .01, bz * .01)), top = 150 * smooth(0, .30, k + (f - .55) * .22) * (.72 + .5 * fbm(bx * .006 + 3, bz * .006, 4)) * (1 - .55 * smooth(-60, -330, bx));
    return [bx, -8 + top + 12 * smooth(0, .1, k), bz];
  };
  parts.push({ kind: 0, m: patch(150, 46, head), at: [430, 0, -1150] });
  const stack = (sx, h, sd) => (u, v) => { const a = u * TAU, r = v, f = ridge(a * 1.9 + sd, r + sd), w = sx * (1 + .35 * (f - .6)) * (.25 + .75 * r); return [w * Math.cos(a) * 1.3, -6 + h * (1 - Math.pow(r, 3.2)) * (.7 + .4 * f), w * Math.sin(a)]; };
  for (const [x, z, s, h, sd] of [[60, -1080, 26, 74, 1], [-70, -1160, 17, 52, 5], [20, -1230, 12, 33, 9], [520, 1500, 60, 120, 3], [380, 1620, 26, 60, 8], [-3600, 900, 210, 190, 2], [-3900, 1500, 120, 110, 6], [-4100, -1700, 170, 130, 4]])
    parts.push({ kind: 0, m: patch(44, 18, stack(s, h, sd)), at: [x, 0, z] });
  // lighthouse
  const lx = 430 - 170, lz = -1150, ly = head(.5, 170 / 330)[1];
  parts.push({ kind: -1, m: patch(16, 12, (u, v) => { const a = u * TAU, t = v; const r = t < .72 ? 5.2 - 2.2 * t : t < .76 ? 4.8 : t < .92 ? 2.4 : 3.4 * (1 - t) / .08; return [r * Math.cos(a), 36 * t, r * Math.sin(a)]; }), at: [lx, ly - 3, lz] });
  return parts;
}
