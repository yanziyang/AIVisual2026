// Grass. Every blade is real geometry. Four rings of tiles, coarser with distance; one tile holds hundreds of loose blades grown in tufts.
const GRASS = {};
function buildGrass() {
  const r = Rng(9), Q = window.LITE ? .5 : 1;
  //              tile, blades, joints, across, width, from, to
  GRASS.tiles = [[.5, 1000, 9, 3, .0027, -1, 1.9], [1, 1700, 4, 2, .0036, 1.45, 7.5], [2.5, 2100, 2, 2, .0078, 5.8, 30], [8, 5200, 1, 2, .024, 23, 170]].map(([S, n0, seg, ac, w, a, b], L) => {
    const n = floor(n0 * Q), A = [], B = [], C = [], I = [], tuft = []; const nt = max(6, floor(n / 26)); for (let i = 0; i < nt; i++) tuft.push([r(), r(), r.r(.75, 1.25), r()]);
    for (let i = 0; i < n; i++) {
      const T = tuft[r() * nt | 0], loose = r() < .35, an = r() * 6.2832, d = .055 * sqrt(r()) / S * 1; let x = loose ? r() : T[0] + cos(an) * d, z = loose ? r() : T[1] + sin(an) * d; x -= floor(x); z -= floor(z);
      const kind = r(), rnd = r(), dead = kind > .915 ? 1 : 0, fine = kind < .20 ? 1 : 0, h = (dead ? r.r(.10, .26) : fine ? r.r(.26, .46) : r.r(.16, .36) * (r() < .15 ? 1.35 : 1)) * (loose ? 1 : T[2]);
      const lean = (loose ? r.r(.02, .45) : .06 + .5 * d * S / .055 * r()) * (dead ? 2.2 : 1), cur = r() < .3 ? r.r(1.1, 2.4) : r.r(.15, 1.05), ang = loose ? r() * 6.2832 : an + r.r(-.7, .7), tw = r.r(-1.5, 1.5), wid = (fine ? .5 : r.r(.75, 1.45)) * (dead ? .8 : 1), o = A.length / 4;
      const put = (t, s) => { A.push(x, z, h, rnd); B.push(t, s, ang, wid); C.push(lean, cur, tw, dead + (loose ? 0 : .3 * T[3])); };
      const cols = ac === 3 ? [-1, 0, 1] : [-1, 1]; for (let k = 0; k <= seg; k++) { const t = seg > 5 ? pow(k / seg, .85) : k / seg; if (k === seg) put(1, 0); else for (const s of cols) put(t, s); }
      for (let k = 0; k < seg; k++) { const p = o + k * ac; for (let c = 0; c < ac - 1; c++) if (k === seg - 1) I.push(p + c, p + c + 1, p + ac); else I.push(p + c, p + c + 1, p + c + ac + 1, p + c, p + c + ac + 1, p + c + ac); }
    }
    return { S, w, a, b, L, m: mesh([[0, 4, new Float32Array(A)], [1, 4, new Float32Array(B)], [2, 4, new Float32Array(C)]], new Uint32Array(I)), inst: instances(new Float32Array(4 * 6000), 1), buf: new Float32Array(4 * 6000) };
  });
}
function gatherGrass(planes, eye, far = 170) {
  for (const T of GRASS.tiles) {
    const S = T.S, R = min(T.b, far), x0 = floor((eye[0] - R) / S), x1 = floor((eye[0] + R) / S), z0 = floor((eye[2] - R) / S), z1 = floor((eye[2] + R) / S), o = [];
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const cx = (i + .5) * S, cz = (j + .5) * S, d = hypot(cx - eye[0], cz - eye[2]), h = S * .72; if (d - h > T.b || d + h < T.a) continue; const y = landH(cx, cz); if (y < WATER - .35) continue; let ok = true; for (const p of planes) if (p[0] * cx + p[1] * y + p[2] * cz + p[3] < -h - (T.L < 2 ? .75 : .5)) { ok = false; break; } if (ok) o.push([i * S, j * S, floor(hash(i, j, 3) * 4), 1, d]);
    }
    o.sort((a, b) => a[4] - b[4]); const n = min(o.length, 6000); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) T.buf[i * 4 + k] = o[i][k]; T.inst.set(T.buf, n);
  }
}
function drawGrass(U, eye, def, from, to) { const P = PR('grass', def); for (let i = to - 1 < from ? 9 : from; i < to; i++) { const T = GRASS.tiles[i]; if (!T.inst.count) continue; use(P, U, { uGLod: [T.w, T.S, T.b, T.a], uEye: eye }); T.m.draw(T.inst); } }
