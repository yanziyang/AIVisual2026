// Walking, standing and working ants. Everything is a pure function of time, so any frame can be drawn on its own.
// Footholds are fixed points on real grains: a foot in stance never moves, so it cannot slide.
class Path {
  // pts: rough points in the air near the wanted surface; up: direction away from that surface (one, or one per point)
  constructor(soil, pts, { up = [0, 1, 0], smoothN = 1.4, free = false } = {}) {
    const U = Array.isArray(up[0]) ? up : pts.map(() => up), n = max(2, Math.ceil(pts.slice(1).reduce((a, p, i) => a + dist(p, pts[i]), 0) / .3)); let P = [], N = [];
    for (let i = 0; i <= n; i++) { const u = i / n, p = pts.length > 1 ? crom(pts, u) : pts[0], h = nrm(crom(U, u)); if (free) { P.push(p); N.push(h); continue; } const q = soil.hit(p, mul(h, -1), 14); let g = soil.grad(q, 1.1); g = nrm(add(g, h, .35)); g[2] *= .6; P.push(q); N.push(nrm(g)); }
    const sm = (A, w) => A.map((_, i) => { let s = [0, 0, 0], k = 0; for (let j = max(0, i - 8); j <= min(n, i + 8); j++) { const g = exp(-Math.pow((j - i) * .3 / w, 2)); s = add(s, A[j], g); k += g; } return mul(s, 1 / k); });
    if (!free) { P = sm(P, .9); N = sm(N, smoothN).map(nrm); } this.P = P; this.N = N; this.S = [0]; for (let i = 1; i <= n; i++) this.S.push(this.S[i - 1] + dist(P[i], P[i - 1])); this.len = this.S[n];
  }
  at(s) {
    const S = this.S, n = S.length - 1; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= s ? lo = m : hi = m; }
    const f = (s - S[lo]) / (S[lo + 1] - S[lo] || 1), F = clamp(f), T = i => nrm(sub(this.P[min(n, i + 1)], this.P[max(0, i - 1)])), p = add(this.P[lo], sub(this.P[lo + 1], this.P[lo]), f), nn = nrm(mix3(this.N[lo], this.N[lo + 1], F)); let t = mix3(T(lo), T(lo + 1), F); t = nrm(add(t, nn, -dot(t, nn))); return { p, n: nn, f: t, r: cross(t, nn) };
  }
}
const frame = (p, f, u) => { const r = nrm(cross(f, u)); return M4.basis(f, cross(r, f), r, p); };
// local rotation: yaw about y (positive = to the ant's left... towards -z), pitch about z (positive = up), roll about x
const rot = (yaw, pitch, roll = 0, p = [0, 0, 0]) => { const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(roll), f = sin(roll), X = [a * c, d, -b * c], Y0 = [-a * d, c, b * d], Z0 = [b, 0, a]; return M4.basis(X, add(mul(Y0, e), Z0, f), add(mul(Z0, e), Y0, -f), p); };
const alongX = (a, b, u, sx) => { const f = sub(b, a), l = len3(f) || 1e-6, x = mul(f, 1 / l), z = nrm(cross(x, u)), y = cross(z, x), k = sx === undefined ? l : sx; return M4.basis(mul(x, k), y, z, a); };

const LISTS = {};   // part key -> growing instance list for the current sub-frame
const emit = (kind, part, lod, M, ex) => { const k = kind + '/' + part + '/' + lod; let L = LISTS[k]; if (!L) L = LISTS[k] = { a: new Float32Array(16 * 64), n: 0, mesh: ANTS[kind].P[part], lod }; if (L.n * 16 + 16 > L.a.length) { const b = new Float32Array(L.a.length * 2); b.set(L.a); L.a = b; } const o = L.n++ * 16, a = L.a; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a[o + r * 4 + c] = M[c * 4 + r]; a[o + 12] = ex[0]; a[o + 13] = ex[1]; a[o + 14] = ex[2]; a[o + 15] = ex[3]; };

let antSeed = 1; const DUTY = .62, PHASE = [[0, .5], [.52, .02], [.04, .54]];   // [front, middle, hind] x [left, right]
class Ant {
  // o: kind, path, s(t) distance along the path, and optional functions of t: head [yaw,pitch,roll], jaw, body {f,u,s,pitch,yaw,roll}, gaster, ant (antenna override), act
  constructor(soil, o) { Object.assign(this, { kind: 'worker', lod: 0, tint: 0, act: 1, size: 1, seed: antSeed++ * 13.7, jaw: () => .12, full: 0 }, o); this.soil = soil; this.A = ANTS[this.kind]; this.G = this.A.G; this.steps = new Map(); if (typeof this.s !== 'function') { const s = this.s; this.s = () => s; } }
  // nearest distance at which all six feet are down
  rest(s) { const k = this.G.stride * this.size; return (round((s / k - .07) * 2) / 2 + .07) * k; }
  bodyAt(s) { const P = this.path.at(s), H = this.G.H * this.size * (this.low || 1); return { p: add(P.p, P.n, H), f: P.f, n: P.n, r: P.r }; }
  foothold(l, side, k) {
    const key = l * 4096 + side * 2048 + k + 1000; let F = this.steps.get(key); if (F) return F;
    const G = this.G, z = this.size, st = G.stride * z, B = this.bodyAt((k + DUTY / 2 - PHASE[l][side]) * st), h = G.home[l], sg = side ? 1 : -1, j = (q) => (hash(key, q, this.seed * 10 | 0) - .5) * .22 * z * this.A.T, w = this.narrow || 1;
    const cx = G.coxa[l], hipR = add(add(add(B.p, B.f, cx[0] * z), B.n, cx[1] * z), B.r, sg * cx[2] * z), reach = (G.Lc[l] * .7 + (G.Lf[l] + G.Lt[l]) * .93 + G.La[l] * .62) * z - st * DUTY * .32; let best = null;
    // take the usual foothold; on edges, where the ground falls away, search closer in
    for (const [pull, tilt] of [[1, .12], [.8, .0], [.8, -.3], [.6, -.2], [.6, -.6], [.4, -.4], [.25, 0]]) {
    let o = add(add(B.p, B.f, h[0] * z * pull + j(1)), B.r, sg * h[1] * z * w * pull + j(2)); o = add(o, B.n, .25 * z);
    const hip = add(B.p, B.r, sg * .3 * z); // keep the start of the ray in the open: walk out from the hip until soil or glass is met
    const v = sub(o, hip), L = len3(v), d = mul(v, 1 / L); let t = 0; for (let i = 0; i < 24 && t < L; i++) { const q = add(hip, d, t), e = q[2] > -.12 && d[2] > 0 ? 0 : min(this.soil.d([q[0], q[1], min(q[2], -.55)]), 1); if (e < .12) break; t += max(.04, e * .7); } o = add(hip, d, min(t, L));
    if (o[2] > -.2) o[2] = -.2; const [p, n] = this.soil.foot(o, nrm(add(mul(B.n, -1), B.r, sg * tilt)), 3.2 * z * this.A.T), D = dist(p, hipR); if (!best || D < best.D - .02) best = { p, n, D }; if (D < reach) break; }
    F = { p: best.p, n: best.n }; this.steps.set(key, F); return F;
  }
  foot(l, side, s) {
    const st = this.G.stride * this.size, ph = s / st + PHASE[l][side], k = floor(ph), f = ph - k, a = this.foothold(l, side, k); if (f <= DUTY) return { p: a.p, n: a.n, lift: 0 };
    const b = this.foothold(l, side, k + 1), u = (f - DUTY) / (1 - DUTY), e = u * u * (3 - 2 * u), n = nrm(mix3(a.n, b.n, e)); const B = this.bodyAt(s).n, h = sin(PI * pow(u, .85)) * .34 * this.size * this.A.T; return { p: add(mix3(a.p, b.p, e), B, h), n, lift: h };
  }
  pose(t) {
    const G = this.G, z = this.size, S = this.s(t), B = this.bodyAt(S), sd = this.seed, st = G.stride * z, bo = this.body ? this.body(t) : {}, w = (f, q) => wob(t * f + q * 3.1, sd + q), mv = clamp(abs(this.s(t + .05) - this.s(t - .05)) / .1 / 3);
    const cyc = S / st * 4 * PI, bob = .018 * z * this.A.T * sin(cyc) * mv, T = this.A.T * z, off = [(bo.f || 0) + .02 * w(.35, 1) * T, bob + (bo.u || 0) + .015 * w(.4, 2) * T, (bo.s || 0) + .02 * T * sin(cyc / 2) * mv + .015 * w(.3, 3) * T];
    const p = add(add(add(B.p, B.f, off[0]), B.n, off[1]), B.r, off[2]), bM = M4.mul(M4.basis(B.f, B.n, B.r, p), rot((bo.yaw || 0) + .03 * sin(cyc / 2) * mv, (bo.pitch || 0) + .02 * w(.4, 5), (bo.roll || 0) + .025 * sin(cyc / 2 + 1) * mv)), Z = M4.trs([0, 0, 0], 0, 0, 0, z), body = M4.mul(bM, Z);
    const out = { body, legs: [], t }, J = (m, c, r) => M4.mul(m, M4.mul(M4.t(...c), r));
    // head
    const hd = this.head ? this.head(t) : [0, 0, 0], hy = hd[0] + .12 * w(.5, 7) * this.act, hp = -.5 + hd[1] + .07 * w(.6, 8) * this.act; out.head = J(body, G.neck, rot(hy, hp, (hd[2] || 0) + .04 * w(.4, 9)));
    const jw = this.jaw(t); out.mand = [-1, 1].map(s => { const m = J(out.head, [G.mand[0], G.mand[1], s * G.mand[2]], rot(-s * (jw - .16), -.08)); if (s < 0) for (let q = 8; q < 11; q++) m[q] *= -1; return m; }); out.tip = M4.pt(out.head, G.tip);
    out.pet = J(body, G.pet, rot(0, .1)); const gs = this.gaster ? this.gaster(t) : 0, gM = J(out.pet, G.gas, rot(.05 * w(.3, 12) + .05 * sin(cyc / 2) * mv, -.16 + gs + .03 * w(.35, 13))); out.gas = gM;
    // antennae: scape and eleven segments of the funiculus
    out.ants = [-1, 1].map(s => {
      const o = this.ant ? this.ant(t, s) : {}, a = this.act, sy = .72 + .22 * w(.75, 20 + s) * a + (o.y || 0), sp0 = .62 + .24 * w(.9, 24 + s) * a + (o.p || 0) - hd[1] * .5, fy = -.02 + .4 * w(1.0, 28 + s) * a + (o.fy || 0), fp = -.62 + .34 * w(1.35, 32 + s) * a + (o.fp || 0), HM = M4.mul(M4.basis(...[0, 4, 8].map(q => nrm([body[q], body[q + 1], body[q + 2]])), [0, 0, 0]), rot(hy, hd[1] * .5)), dirW = (y, e) => M4.dir(HM, [cos(e) * cos(y), sin(e), s * cos(e) * sin(y)]), base = M4.pt(out.head, [G.ant[0], G.ant[1], s * G.ant[2]]);
      let lift = 0, res; for (let it = 0; it < 6; it++) { const d0 = dirW(sy, sp0 + lift * .5), e = add(base, d0, G.Ls * z), seg = G.Lu * z / 11.6, pts = [e]; let q = e, pen = 0; for (let i = 0; i < 11; i++) { const u = i / 10, d = nrm(dirW(lerp(sy * .72 + fy * .3, fy + .1, sqrt(u)), lerp(fp + .1, fp - .28 + .4 * u * u, u) + lift)); q = add(q, d, i === 10 ? seg * 1.6 : seg); pts.push(q); } for (const c of [e, pts[6], pts[9], pts[11]]) pen = max(pen, .1 * T - min(this.soil.d(c), (-.06 - c[2]) * .9)); res = { base, e, pts, side: s }; if (pen <= 0) break; const zp = max(0, res.pts[11][2] + .06); lift += pen * .55 / T; if (zp > 0 && s * B.r[2] > 0) o.fy = (o.fy || 0) - zp * .4; } return res;
    });
    // legs: fixed foothold, ankle above it, knee found from the two long segments
    for (let l = 0; l < 3; l++) for (let sd2 = 0; sd2 < 2; sd2++) {
      const sg = sd2 ? 1 : -1, c = G.coxa[l], hip = M4.pt(body, [c[0], c[1], sg * c[2]]), ov = this.legs && this.legs(t, l, sd2, out), F = ov || this.foot(l, sd2, S), upB = B.n, v0 = sub(F.p, hip), flat = nrm(add(v0, upB, -dot(v0, upB)));
      const cx = add(hip, nrm(add(add(mul(flat, .62), upB, -.42), [body[0] / z, body[1] / z, body[2] / z], [.35, 0, -.35][l])), G.Lc[l] * z), La = G.La[l] * z, Lf = G.Lf[l] * z, Lt = G.Lt[l] * z; let A, D, tilt = .6;
      for (let i = 0; i < 7; i++) { A = add(add(F.p, upB, La * sin(tilt)), flat, -La * .95 * cos(tilt)); D = dist(A, cx); if (D < (Lf + Lt) * .985) break; tilt -= .12; } out.stretch = max(out.stretch || 0, D - (Lf + Lt)); D = clamp(D, abs(Lf - Lt) + .02, (Lf + Lt) * .998);
      const ax = nrm(sub(A, cx)), a1 = (Lf * Lf + D * D - Lt * Lt) / (2 * D), hh = sqrt(max(0, Lf * Lf - a1 * a1)), pole = nrm(add(add(mul(upB, 1), flat, .25), ax, -dot(add(mul(upB, 1), flat, .25), ax))), kn = add(add(cx, ax, a1), pole, hh);
      const md = add(mix3(A, F.p, .5), upB, -.09 * La), pts = [0, .42, .62, .77, .89, 1].map(u => { const q = 1 - u; return add(add(mul(A, q * q), md, 2 * q * u), F.p, u * u); }); out.legs.push({ hip, cx, kn, A, F, pts, l, side: sd2, up: upB, flat });
    }
    return out;
  }
  draw(t) {
    if (this.show && !this.show(t)) return null; const o = this.pose(t), k = this.kind, L = this.lod, z = this.size, T = z, ex = [this.tint, (this.seed * .137) % 1, this.wet || 0, 0], B = o.body, U = [B[4], B[5], B[6]], up = nrm(U), full = this.full > 0;
    emit(k, 'head', L, o.head, ex); for (const m of o.mand) emit(k, 'mand', L, m, ex); emit(k, 'thorax', L, B, ex); emit(k, 'petiole', L, o.pet, ex); emit(k, full ? 'gasterF' : 'gaster', L, o.gas, ex);
    const seg = (part, a, b, u, th = 1) => { const m = alongX(a, b, u); if (z !== 1) for (let q = 4; q < 11; q++) if (q !== 7) m[q] *= z; if (th !== 1) for (let q = 4; q < 11; q++) if (q !== 7) m[q] *= th; emit(k, part, L, m, ex); };
    for (const a of o.ants) { seg('scape', a.base, a.e, up); if (L < 2) for (let i = 0; i < 11; i++) seg(i === 10 ? 'funT' : 'fun', a.pts[i], a.pts[i + 1], up, .82 + i * .025); else { seg('fun', a.pts[0], a.pts[5], up); seg('funT', a.pts[5], a.pts[11], up); } }
    for (const g of o.legs) { const u = g.up; seg('coxa', g.hip, g.cx, u); seg('femur', g.cx, g.kn, u); seg('tibia', g.kn, g.A, u); if (L < 2) for (let i = 0; i < 5; i++) seg(i === 4 ? 'claw' : 'tarsus', g.pts[i], g.pts[i + 1], u, i ? .92 : 1.05); else seg('tarsus', g.pts[0], g.pts[5], u); }
    return o;
  }
}
