// Goldfish: a body and fins in flat "u, up, side" coordinates (fractions of body length), bent along a spine of 32 points every picture.
const NSP = 32, UMAX = 1.55;
const prof = (T, V) => curve(T.map((t, i) => [t, V[i]]));
const BU = [0, .012, .04, .09, .16, .25, .35, .46, .6, .74, .87, 1], TOP_ = prof(BU, [.012, .036, .061, .092, .126, .152, .163, .155, .122, .083, .056, .050]), BOT_ = prof(BU, [.010, .032, .054, .077, .101, .127, .146, .150, .124, .079, .049, .043]), WID_ = prof(BU, [.010, .033, .054, .074, .090, .100, .102, .095, .071, .043, .024, .014]);
const EYE = { u: .112, v: .034, r: .0280 };
function fishBody() { const m = new Mesh(); m.grid(64, 130, (a, b) => { const u = b < .3 ? .25 * pow(b / .3, 1.35) : .25 + .77 * (b - .3) / .7, th = a * 2 * PI, s = sin(th), c = cos(th), t = TOP_(min(u, 1)), bo = BOT_(min(u, 1)), w = WID_(min(u, 1)), up = c > 0 ? t * pow(c, .92) : -bo * pow(-c, .92); let sd = w * sign(s) * pow(abs(s), .86); const cheek = exp(-(((u - .13) / .05) ** 2)) * .006, sock = exp(-(((u - EYE.u) / .03) ** 2) - (((up - EYE.v) / .03) ** 2)) * .004; sd += sign(s) * (cheek * abs(s) - sock); const mo = exp(-((u / .02) ** 2)); m.v([u, up - .012 * mo, sd], [0, c, s], u, a, [1, 1, 1, 0], 1); }); m.smooth(); const N = m.count, r = 65; for (let j = 0; j < N / r; j++) { const a = j * r, b = a + 64; for (let q = 0; q < 3; q++) { const v = m.n[a * 4 + q] + m.n[b * 4 + q]; m.n[a * 4 + q] = m.n[b * 4 + q] = v * .5; } } // outward
  for (let k = 0; k < N; k++) { const y = m.p[k * 3 + 1], z = m.p[k * 3 + 2]; if (m.n[k * 4 + 1] * y + m.n[k * 4 + 2] * z < 0) for (let q = 0; q < 3; q++) m.n[k * 4 + q] *= -1; } return m; }
// fins are thin sheets; colour channels tell the shader: r = kind, g = how far out (0 base, 1 edge), b = along the base; a = how loosely it hangs
const KIND = { tail: .1, dorsal: .3, anal: .5, pelvic: .7, pect: .9 };
function fishFins(long = 1) {
  const m = new Mesh(), sheet = (kind, nu, nv, f) => { const o = m.count; m.grid(nu, nv, (s, t) => { const [p, loose] = f(s, t); m.v(p, [0, 0, 1], s, t, [kind, t, s, loose], 1); }); };
  for (const e of [-1, 1]) sheet(KIND.tail, 26, 20, (s, t) => { const a = lerp(.06, .92, s) * e, len = (.29 + .29 * pow(s, 1.1) - .06 * smooth(.82, 1, s)) * long, x = .975 + t * len * cos(a * .82), y = e * lerp(.0, .046, s) + sin(a) * t * len * .92; return [[x, y, e * .012 * sin(s * 5) * t], t]; });
  sheet(KIND.dorsal, 34, 12, (s, t) => { const u = lerp(.30, .74, s), h = (.155 * (1 - .55 * s) * smooth(-.12, .12, s) + .02) * long; return [[u + t * h * (.55 + .5 * s), TOP_(u) * .97 + t * h, 0], t * .7]; });
  sheet(KIND.anal, 14, 10, (s, t) => { const u = lerp(.73, .85, s), h = .115 * (1 - .45 * s) * long; return [[u + t * h * .95, -BOT_(u) * .95 - t * h * .8, 0], t * .8]; });
  for (const e of [-1, 1]) { sheet(KIND.pelvic, 12, 10, (s, t) => { const h = .135 * (1 - .4 * s) * long; return [[.44 + s * .035 + t * h * (.8 + .25 * s), -BOT_(.45) * .90 - t * h * .55, e * (.035 + t * h * .55)], t * .7]; });
    sheet(KIND.pect, 16, 12, (s, t) => { const a = lerp(-.55, .5, s), h = .165 * (1 - .28 * abs(s - .35)) * long; return [[.232 + t * h * cos(a) * .82, -.062 - .018 * s - t * h * (sin(a) * .7 + .25), e * (.074 + t * h * .55)], t * .6]; }); }
  m.smooth(); return m;
}
function fishEye() { const m = new Mesh(); for (const e of [-1, 1]) m.grid(28, 18, (a, b) => { const th = a * 2 * PI, ph = b * PI * .62, d = [sin(ph) * cos(th), sin(ph) * sin(th), cos(ph) * e], r = EYE.r; m.v([EYE.u + d[0] * r, EYE.v + d[1] * r, e * (WID_(EYE.u) * .905 - r * .56) + d[2] * r * .92], d, sin(ph) * cos(th), sin(ph) * sin(th), [cos(ph), 1, 1, 0], 1); }); return m; }
// colours: ground colour, patches, dark; amounts of patches and dark; seed; how metallic; how clear the fins are
const LOOKS = {
  hero: { c0: [.95, .90, .82], c1: [.93, .17, .022], c2: [.06, .05, .05], amt: [.40, 0], seed: 3.1, metal: .85, fin: .5 },
  gold: { c0: [.98, .43, .045], c1: [1.0, .60, .10], c2: [.8, .22, .02], amt: [.35, 0], seed: 8.7, metal: .8, fin: .35 },
  calico: { c0: [.62, .72, .86], c1: [.92, .32, .05], c2: [.035, .04, .055], amt: [.40, .46], seed: 5.3, metal: .6, fin: .65 },
  tancho: { c0: [.96, .94, .91], c1: [.90, .07, .025], c2: [.05, .05, .06], amt: [-1, 0], seed: 2.0, metal: .9, fin: .75 },
  ink: { c0: [.055, .05, .055], c1: [.75, .28, .05], c2: [.02, .02, .025], amt: [.30, .3], seed: 11.4, metal: .75, fin: .2 },
};
class Fish {
  constructor(look, L) { this.look = LOOKS[look]; this.L = L; this.S = new Float32Array(NSP * 4); this.up = [0, 1, 0]; this.flap = 0; this.spread = 1; this.phase = 0; this.on = true; }
  set(pts, up, phase, flap = 0) { for (let i = 0; i < NSP; i++) this.S.set([pts[i][0], pts[i][1], pts[i][2], 0], i * 4); this.up = up; this.phase = phase; this.flap = flap; return this; }
  at(u) { const f = clamp(u / UMAX) * (NSP - 1), i = min(NSP - 2, f | 0), k = f - i, S = this.S; return [0, 1, 2].map(c => lerp(S[i * 4 + c], S[i * 4 + 4 + c], k)); }
  get U() { return { uSpine: this.S, uUpRef: this.up, uLen: this.L, uFin: [this.phase, this.flap, this.spread], uC0: this.look.c0, uC1: this.look.c1, uC2: this.look.c2, uAmt: [...this.look.amt, this.look.metal, this.look.fin], uSeed: this.look.seed }; }
}
// a smooth track through points, measured in centimetres along its length
class Track {
  constructor(P, closed = true) { this.closed = closed; const n = P.length, Q = i => closed ? P[(i % n + n) % n] : i < 0 ? add(P[0], sub(P[0], P[1]), -i) : i >= n ? add(P[n - 1], sub(P[n - 1], P[n - 2]), i - n + 1) : P[i], seg = closed ? n : n - 1, M = 40; this.p = []; this.s = [0]; for (let i = 0; i < seg; i++) for (let k = 0; k < M; k++) { const t = k / M, [a, b, c, d] = [Q(i - 1), Q(i), Q(i + 1), Q(i + 2)]; this.p.push([0, 1, 2].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } this.p.push(Q(seg)); for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + dist(this.p[i], this.p[i - 1])); this.L = this.s.at(-1); }
  at(s) { const { p, L } = this, S = this.s; if (this.closed) s = (s % L + L) % L; else if (s <= 0) return add(p[0], nrm(sub(p[1], p[0])), s); else if (s >= L) return add(p.at(-1), nrm(sub(p.at(-1), p.at(-2))), s - L); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } return mix3(p[a], p[b], (s - S[a]) / (S[b] - S[a] || 1)); }
}
// swimming: the body follows the track, a wave runs from head to tail and grows on the way
function swim(fish, track, s, o = {}) {
  const L = fish.L, amp = (o.amp ?? .085) * L, ph = o.phase ?? s / L * 2 * PI * .72, up = o.up || [0, 1, 0], P = [], raw = []; for (let i = 0; i < NSP + 1; i++) raw.push(track.at(s - (i - .5) / (NSP - 1) * UMAX * L * .97));
  for (let i = 0; i < NSP; i++) { const u = i / (NSP - 1) * UMAX, t = nrm(sub(raw[i], raw[i + 1])), sd = nrm(cross(t, up)), g = .10 + .10 * abs(u - .22) + .95 * u * u * (u < 1 ? 1 : 1 - .75 * (u - 1)), a = amp * g * sin(ph - u * 5.6); P.push(add(mul(add(raw[i], raw[i + 1]), .5), sd, a)); }
  return fish.set(P, up, ph, o.flap ?? .5 + .5 * sin(ph * .5 + 1));
}
let FISHGEO; const fishGeo = () => FISHGEO ||= [['FISH', fishBody()], ['EYE', fishEye()], ['FIN', fishFins()]].map(([mat, m]) => new Batch([m.up()], [M4.id()], [[0, 0, 0, 0]], { mat, pad: 1e6 }));
