// Ant bodies, modelled in code. Lasius niger: worker about 4 mm, queen about 9 mm. Each vertex belongs to one of 34 rigid parts.
const BONE = { BODY: 0, HEAD: 1, PETIOLE: 2, GASTER: 3, SCAPE: 4, FUNIC: 6, JAW: 8, LEG: 10 }, BONES = 34;   // legs: coxa, femur, tibia, tarsus for each of six
const M_CUT = 0, M_LEG = 1, M_EYE = 2, M_HAIR = 3, M_GASTER = 4, M_JAW = 5, M_WING = 6;
const WORKER = {
  h: .60, stride: 1.95, body: [[.64, .07, .10, .09, .09], [.56, .05, .20, .19, .17], [.40, .03, .29, .28, .24], [.22, .03, .29, .29, .26], [.04, .03, .235, .27, .26], [-.12, .01, .185, .20, .25], [-.24, 0, .20, .19, .24], [-.40, -.02, .215, .20, .22], [-.55, -.06, .17, .13, .16], [-.66, -.10, .09, .05, .08]],
  neck: [.66, .07, 0], head: [[.0, 0, .12, .10, .10], [.07, 0, .31, .21, .19], [.18, 0, .405, .28, .25], [.36, -.01, .445, .30, .28], [.54, -.02, .435, .28, .28], [.70, -.04, .37, .22, .25], [.83, -.07, .28, .15, .20], [.93, -.10, .17, .08, .12]],
  eye: [.40, .10, .405, .115, .085], eyeFlat: .06, ant: [.74, .10, .15], scape: .94, funic: 1.32, jaw: [.86, -.12, .16], jawLen: .40,
  waist: [-.64, -.10, 0], node: [-.10, .20, .085, .19], tail: [-.20, .02, 0], gl: 1.58, ga: .56, gh: .47, tergites: [.02, .40, .74, 1.04, 1.30, 1.58],
  hip: [[.44, -.20, .15], [.10, -.23, .16], [-.24, -.22, .15]], coxa: [.30, .24, .25], femur: [.86, .90, 1.10], tibia: [.66, .74, .98], tarsus: [.72, .82, 1.05], foot: [[1.32, 1.0], [.04, 1.42], [-1.42, 1.22]], thick: 1, hairs: 1
};
const QUEEN = {
  h: 1.12, stride: 3.6, body: [[1.34, .02, .18, .2, .2], [1.2, .10, .46, .44, .42], [.92, .16, .72, .66, .62], [.55, .2, .82, .74, .72], [.1, .2, .82, .74, .74], [-.35, .18, .76, .72, .72], [-.72, .10, .66, .62, .62], [-1.02, -.02, .52, .44, .48], [-1.26, -.16, .30, .22, .28], [-1.36, -.2, .16, .1, .14]],
  neck: [1.32, .02, 0], head: [[.0, 0, .18, .14, .14], [.10, 0, .48, .3, .28], [.26, 0, .62, .40, .36], [.52, -.02, .68, .43, .40], [.78, -.03, .65, .40, .40], [1.0, -.06, .55, .32, .36], [1.17, -.10, .41, .22, .28], [1.30, -.14, .25, .12, .17]],
  eye: [.56, .14, .60, .19, .15], eyeFlat: .1, ant: [1.04, .14, .22], scape: 1.22, funic: 1.75, jaw: [1.22, -.18, .22], jawLen: .54,
  waist: [-1.32, -.2, 0], node: [-.18, .42, .15, .38], tail: [-.40, .06, 0], gl: 4.7, ga: 1.42, gh: 1.24, tergites: [.05, 1.15, 2.2, 3.1, 3.9, 4.7],
  hip: [[.80, -.42, .36], [.10, -.48, .40], [-.62, -.44, .36]], coxa: [.52, .46, .48], femur: [1.45, 1.55, 1.9], tibia: [1.15, 1.3, 1.75], tarsus: [1.2, 1.4, 1.8], foot: [[2.35, 1.75], [.05, 2.4], [-2.2, 2.15]], thick: 1.65, hairs: 1.4, queen: true
};
class Builder {
  constructor() { this.p = []; this.n = []; this.b = []; this.m = []; this.ix = []; }
  vert(x, y, z, nx, ny, nz, b, m) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.b.push(b); this.m.push(m); return this.p.length / 3 - 1; }
  // rings along x: [x, centre height, half width, height above, height below]
  loft(rings, seg, b, m, cz = 0, smoothBy = 1) {
    if (smoothBy > 1) { const o = [], R = rings, c = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < R.length - 1; i++) for (let s = 0; s < smoothBy; s++) o.push(R[i].map((_, q) => c(R[Math.max(0, i - 1)][q], R[i][q], R[i + 1][q], R[Math.min(R.length - 1, i + 2)][q], s / smoothBy))); o.push(R[R.length - 1]); rings = o; }
    const s0 = this.p.length / 3, N = rings.length, dir = rings[N - 1][0] > rings[0][0] ? 1 : -1;
    for (const [x, y, a, u, d, z = 0] of rings) for (let i = 0; i < seg; i++) { const t = i / seg * 6.28319, c = Math.cos(t), s = Math.sin(t); this.vert(x, y + s * (s > 0 ? u : d), cz + z + c * a, 0, 0, 0, b, m); }
    const e = [rings[0], rings[N - 1]].map(([x, y, , , , z = 0]) => this.vert(x, y, cz + z, 0, 0, 0, b, m)), i0 = this.ix.length;
    const tri = (a, b, c) => dir > 0 ? this.ix.push(a, b, c) : this.ix.push(a, c, b);
    for (let r = 0; r < N - 1; r++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = s0 + r * seg + i, q = s0 + r * seg + j; tri(a, a + seg, q); tri(q, a + seg, q + seg); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri(e[0], s0 + i, s0 + j); tri(e[1], s0 + (N - 1) * seg + j, s0 + (N - 1) * seg + i); }
    this.shade(i0);
  }
  shade(i0) {
    const { p, n, ix } = this; for (let i = i0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
    }
  }
  ball(x, y, z, a, b, c, seg, bone, m) { const r = []; const N = Math.max(3, seg / 2 | 0); for (let i = 0; i <= N; i++) { const t = i / N * Math.PI, s = Math.max(.02, Math.sin(t)); r.push([x - Math.cos(t) * a, y, c * s, b * s, b * s]); } this.loft(r, seg, bone, m, z); }
  hair(x, y, z, dx, dy, dz, len, w, bone) {       // one bristle: a thin sliver, always lit softly
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; let sx = dy, sy = -dx, sz = 0; const k = Math.hypot(sx, sy) || 1; if (k < .1) { sx = 1; sy = 0; } else { sx /= k; sy /= k; }
    const a = this.vert(x - sx * w, y - sy * w, z, dx, dy, dz, bone, M_HAIR), b = this.vert(x + sx * w, y + sy * w, z, dx, dy, dz, bone, M_HAIR), c = this.vert(x + dx * len, y + dy * len, z + dz * len, dx, dy, dz, bone, M_HAIR); this.ix.push(a, b, c);
  }
  geometry(inst) {
    const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), n = this.n; for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.b, 1)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1)); g.setIndex(this.ix); return g;
  }
}
function antGeometry(S_, lod) {                     // lod 2: close-up, 1: middle, 0: far
  const B = new Builder(), seg = [6, 10, 18][lod], sub = [1, 1, 2][lod], ls = [3, 5, 7][lod], thin = a => lod ? a : a.filter((_, i) => i % 2 === 0 || i === a.length - 1), k = S_.thick, seed = seed_; setSeed(77);
  B.loft(thin(S_.body), seg, BONE.BODY, M_CUT, 0, sub); B.loft(thin(S_.head), seg, BONE.HEAD, M_CUT, 0, sub);
  for (const s of [-1, 1]) {
    const [ex, ey, ez, er, eh] = S_.eye; B.ball(ex, ey, s * ez, er, eh, S_.eyeFlat, [5, 8, 16][lod], BONE.HEAD, M_EYE);
    // scape: one long joint; then the whip of eleven beads
    const i = s < 0 ? 0 : 1, sr = .042 * k; B.loft([[0, 0, sr * .8, sr * .8, sr * .8], [.08, .0, sr * .62, sr * .62, sr * .62], [.5, .02, sr * .8, sr * .8, sr * .8], [.93, .0, sr * 1.05, sr * 1.05, sr * 1.05], [1, 0, sr * .7, sr * .7, sr * .7]], ls, BONE.SCAPE + i, M_LEG, 0, lod > 1 ? 2 : 1);
    const f = [], beads = lod > 1 ? 11 : lod ? 5 : 1; for (let j = 0; j < beads; j++) { const a = j / beads, b = (j + 1) / beads, r = (.030 + .016 * smooth(0, .8, a)) * k, y = u => -.10 * u * u; if (lod) f.push([a + .004, y(a), r * .62, r * .62, r * .62], [a + (b - a) * .35, y(a), r, r, r], [b - (b - a) * .14, y(b), r * 1.05, r * 1.05, r * 1.05]); else f.push([0, 0, r, r, r]); } f.push([1, -.10, .012, .012, .012]); B.loft(f, ls, BONE.FUNIC + i, M_LEG);
    // mandible: a curved triangular blade with small teeth, in a frame pointing forward and turning inward
    const L = S_.jawLen, jb = BONE.JAW + i, N = lod > 1 ? 12 : lod ? 5 : 2, jr = []; for (let j = 0; j <= N; j++) { const t = j / N, w = (.075 + .05 * Math.sin(t * 2.6)) * k * (1 - t * t * .75); jr.push([t * L, -.02 * t, w, .055 * k * (1 - .6 * t), .045 * k * (1 - .6 * t), -s * (.02 + .26 * t * t) * L / .4]); } B.loft(jr, lod ? 7 : 4, jb, M_JAW);
    if (lod > 1) for (let j = 0; j < 6; j++) { const t = .45 + j * .1; B.hair(t * L, -.02, -s * (.02 + .26 * t * t) * L / .4 - s * .05 * k, .45, 0, -s, .07 * k * (1.25 - t * .4), .02 * k, jb); }
  }
  // waist: one upright scale, the mark of this subfamily (Formicinae)
  { const [nx, nh, nt, nw] = S_.node; const r = []; const N = lod > 1 ? 12 : lod ? 6 : 3; for (let i = 0; i <= N; i++) { const t = i / N; r.push([.05 - t * (Math.abs(S_.tail[0]) + .1), .02 * t, .07 * k, .05 * k, .06 * k]); } B.loft(r, lod ? 8 : 4, BONE.PETIOLE, M_CUT);
    const q = []; for (let i = 0; i <= N; i++) { const t = i / N * Math.PI, s = Math.max(.03, Math.sin(t)); q.push([nx - Math.cos(t) * nt, 0, nw * Math.pow(s, .5), nh * Math.pow(s, .35) + .04, .08 * k]); } B.loft(q, lod ? 12 : 5, BONE.PETIOLE, M_CUT); }
  { const r = [], L = S_.gl, prof = u => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), .74))), .62), N = [6, 14, 36][lod];   // gaster: overlapping plates, each stepping down to the next
    for (let i = 0; i <= N; i++) { const u = i / N, x = u * L; let e = 0; if (lod) for (let j = 1; j < 5; j++) { const d = x - S_.tergites[j]; if (d < 0 && d > -.35 * k) e += .022 * k * (1 + d / (.35 * k)); } const g = Math.max(.02, prof(u * .985 + .01)); r.push([-x, .04 * k * Math.sin(u * 3.1) - .10 * k * u * u, S_.ga * g + e * g, S_.gh * g + e * g, S_.gh * .92 * g + e * g * .6]); }
    B.loft(r, seg + (lod > 1 ? 4 : 0), BONE.GASTER, M_GASTER); if (lod > 1) B.ball(-L - .01, -.10 * k, 0, .05 * k, .035 * k, .035 * k, 8, BONE.GASTER, M_JAW); }
  for (let l = 0; l < 6; l++) {                    // legs: every part runs along x from 0 to 1 and is stretched to length by its bone
    const b = BONE.LEG + l * 4, r = (a, m) => a.map(([x, w]) => [x, 0, w * k, w * k, w * k]);
    B.loft(r([[0, .06], [.25, .098], [.7, .075], [1, .045]]), ls, b, M_CUT, 0, lod > 1 ? 2 : 1); B.loft(r(lod ? [[0, .035], [.08, .05], [.35, .066], [.75, .052], [.96, .044], [1, .03]] : [[0, .05], [1, .045]]), ls, b + 1, M_LEG, 0, lod > 1 ? 2 : 1);
    B.loft(r(lod ? [[0, .028], [.06, .044], [.5, .046], [.95, .04], [1, .026]] : [[0, .045], [1, .035]]), ls, b + 2, M_LEG, 0, lod > 1 ? 2 : 1);
    if (lod > 1) { const t = []; for (const [a, c] of [[0, .46], [.46, .64], [.64, .78], [.78, .87], [.87, 1]]) t.push([a + .006, .018], [a + (c - a) * .5, .021], [c - .012, .028]); B.loft(r(t), 7, b + 3, M_LEG); for (const s of [-1, 1]) B.hair(.985, 0, s * .012, 1, -.5, s * .9, .07 * k, .012, b + 3); B.hair(.97, -.01, 0, .3, -1, 0, .1 * k, .012, b + 2); } else B.loft(r([[0, .026], [1, .018]]), lod ? 4 : 3, b + 3, M_LEG);
    if (lod > 1) for (let j = 0; j < 14; j++) { const t = rr(.08, .95), a = rnd() * 6.28, q = 1 + (rnd() * 2 | 0), w = .045 * k; B.hair(t, Math.sin(a) * w, Math.cos(a) * w, .035, Math.sin(a) * .06, Math.cos(a) * .06, .07, .004, b + q); }
  }
  if (lod > 1) {                                    // bristles standing on head, thorax and gaster, plus shorter down
    const cover = (bone, n, at) => { for (let i = 0; i < n; i++) { const [x, y, z, nx, ny, nz] = at(rnd(), rnd() * 6.2832), up = i % 3 === 0; B.hair(x, y, z, nx + (up ? -.25 : -1.5), ny, nz, (up ? rr(.10, .19) : rr(.06, .10)) * k, .0055 * k, bone); } };
    const on = R => (u, t) => { const f = u * (R.length - 1.01), i = f | 0, w = f - i, m = R[i].map((v, q) => v + (R[i + 1][q] - v) * w), c = Math.cos(t), s = Math.sin(t), h = s > 0 ? m[3] : m[4]; return [m[0], m[1] + s * h * .98, c * m[2] * .98, 0, s, c]; };
    cover(BONE.BODY, 110 * S_.hairs, on(S_.body)); cover(BONE.HEAD, 130 * S_.hairs, on(S_.head));
    const L = S_.gl, G_ = []; for (let i = 0; i <= 14; i++) { const u = i / 14, g = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, .74))), .62); G_.push([-u * L, .04 * k * Math.sin(u * 3.1) - .1 * k * u * u, S_.ga * g, S_.gh * g, S_.gh * .92 * g]); } cover(BONE.GASTER, 340 * S_.hairs, on(G_));
  }
  setSeed(seed); return B.geometry(true);
}
