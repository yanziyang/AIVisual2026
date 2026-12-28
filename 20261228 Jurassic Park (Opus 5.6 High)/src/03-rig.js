// Skeletons, gaits and leg IK. The same bind pose is used by sculpt.mjs (to weight the skin) and by the film (to move it).
// Axial joints J run from tail tip to snout in the x/y plane; bone i spans J[i]..J[i+1]; `root` is the pelvis bone.
// legs: hip, knee, ankle, toe base, toe tip on the right-hand side (z > 0); mirrored for the other side.
const SK = {
  maw: { J: [[-6.9, 3.62], [-5.5, 3.52], [-4.2, 3.44], [-3.0, 3.40], [-1.8, 3.40], [-.6, 3.44], [.6, 3.42], [1.9, 3.42], [2.75, 3.70], [3.3, 4.15], [3.85, 4.58], [4.35, 4.74], [5.9, 4.62]], root: 5, hinge: [4.45, 4.50], rest: .46, hk: 1.2,
    legs: [{ j: [[0, 3.15, .40], [.62, 2.15, .60], [-.44, 1.28, .56], [.0, .26, .55], [.62, .09, .55]], par: 5, pole: 1 }, { j: [[2.2, 2.95, .46], [1.92, 2.50, .60], [2.34, 2.22, .60], [2.56, 2.08, .57], [2.72, 1.96, .55]], par: 7, pole: -1, arm: 1 }] },
  horn: { J: [[-4.1, 1.35], [-3.3, 1.75], [-2.5, 2.10], [-1.7, 2.32], [-.8, 2.40], [.2, 2.36], [1.2, 2.18], [1.95, 2.02], [2.4, 1.95], [3.9, 1.3]], root: 3, hinge: [2.75, 1.42], rest: .12,
    legs: [{ j: [[-1.25, 2.05, .46], [-.85, 1.28, .66], [-1.42, .62, .62], [-1.28, .20, .62], [-.92, .08, .62]], par: 3, pole: 1 }, { j: [[1.15, 1.85, .50], [.72, 1.12, .74], [1.02, .50, .68], [1.10, .18, .68], [1.42, .08, .68]], par: 6, pole: -1 }] },
  long: { J: [[-13.5, 3.6], [-11, 3.9], [-8.6, 4.35], [-6.2, 4.85], [-4.0, 5.25], [-1.8, 5.45], [.4, 5.5], [2.4, 5.65], [3.9, 6.5], [5.2, 7.9], [6.4, 9.4], [7.5, 10.9], [8.5, 12.2], [9.3, 12.9], [10.5, 12.7]], root: 4, hinge: [9.6, 12.62], rest: .10,
    legs: [{ j: [[-2.6, 4.6, .95], [-2.2, 2.75, 1.2], [-2.75, 1.15, 1.15], [-2.7, .38, 1.15], [-2.1, .16, 1.15]], par: 4, pole: 1 }, { j: [[2.0, 4.6, 1.0], [1.65, 2.75, 1.25], [1.95, 1.15, 1.15], [1.98, .36, 1.15], [2.45, .16, 1.15]], par: 7, pole: -1 }] },
  glide: { J: [[-1.0, .02], [-.35, .02], [.35, .06], [.8, .16], [1.25, .30], [1.65, .38], [3.0, .30]], root: 1, hinge: [1.75, .33], rest: .10,
    legs: [{ j: [[-.30, -.02, .12], [-.55, -.10, .22], [-.95, -.08, .26], [-1.15, -.06, .27], [-1.28, -.06, .28]], par: 1, pole: -1 }, { j: [[.42, .10, .20], [.12, .12, .95], [.62, .14, 1.75], [.30, .12, 3.2], [-.55, .08, 4.9]], par: 2, pole: -1, wing: 1 }] },
};
for (const k in SK) { const s = SK[k]; s.na = s.J.length - 1; s.jaw = s.na; s.head = s.na - 1; s.nb = s.na + 1 + s.legs.length * 8; s.legBone = (l, side) => s.na + 1 + (l * 2 + (side > 0 ? 0 : 1)) * 4; }
// frame from a direction and a sideways hint: columns are x (along the bone), y, z
const frameOf = (p, d, zh) => { const x = nrm(d), y = nrm(cross(zh, x)), z = cross(x, y); return M4.basis(x, y, z, p); };
const p3 = q => q.length > 2 ? q : [q[0], q[1], 0], flipZ = (q, s) => [q[0], q[1], q[2] * s];
for (const k in SK) {
  const s = SK[k], B = s.bind = []; for (let i = 0; i < s.na; i++) { const a = p3(s.J[i]), b = p3(s.J[i + 1]); B[i] = frameOf(a, sub(b, a), [0, 0, 1]); }
  B[s.jaw] = frameOf([...s.hinge, 0], [1, 0, 0], [0, 0, 1]);
  s.legs.forEach((L, l) => { for (const side of [1, -1]) for (let i = 0; i < 4; i++) { const a = flipZ(L.j[i], side), b = flipZ(L.j[i + 1], side); B[s.legBone(l, side) + i] = frameOf(a, sub(b, a), L.wing ? [0, 1, 0] : [0, 0, 1]); } L.len = [0, 1, 2, 3].map(i => len3(sub(L.j[i + 1], L.j[i]))); });
  s.inv = B.map(m => M4.inv(m));
  s.rel = []; for (let i = 0; i < s.na; i++) { const par = i === s.root ? -1 : i < s.root ? i + 1 : i - 1; s.rel[i] = par < 0 ? null : M4.mul(s.inv[par], B[i]); } s.rel[s.jaw] = M4.mul(s.inv[s.head], B[s.jaw]);
  s.legs.forEach((L, l) => { for (const side of [1, -1]) { const b0 = s.legBone(l, side); L['hip' + side] = M4.pt(s.inv[L.par], flipZ(L.j[0], side)); for (let i = 0; i < 4; i++) s.rel[b0 + i] = M4.mul(s.inv[i ? b0 + i - 1 : L.par], B[b0 + i]); } });
}
// small rotation in a bone's own axes: yaw about y, pitch about z (positive lifts the far end), roll about x
const rotL = (yaw, pitch, roll = 0) => { const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(roll), f = sin(roll); // Ry * Rz * Rx
  return new Float32Array([a * c, d, -b * c, 0, -a * d * e + b * f, c * e, b * d * e + a * f, 0, a * d * f + b * e, -c * f, -b * d * f + a * e, 0, 0, 0, 0, 1]); };
// Poses a skeleton. root: world matrix that takes bind space to the world. bend(i) -> [yaw, pitch, roll]. feet: per leg/side { p: toe base, d: toe direction, k: ankle lean } in the world, or { fk: [[yaw,pitch,roll] x4] }
function poseRig(kind, root, bend, jaw, feet, sc = 1) {
  const s = SK[kind], F = new Array(s.nb), out = new Float32Array(s.nb * 12); F[s.root] = M4.mul(root, s.bind[s.root]);
  { const b = bend(s.root); F[s.root] = M4.mul(F[s.root], rotL(...b)); }
  for (let i = s.root - 1; i >= 0; i--) F[i] = M4.mul(M4.mul(F[i + 1], s.rel[i]), rotL(...bend(i))); for (let i = s.root + 1; i < s.na; i++) F[i] = M4.mul(M4.mul(F[i - 1], s.rel[i]), rotL(...bend(i)));
  if (s.hk) for (let q = 0; q < 12; q++) F[s.head][q] *= s.hk; // a heavier head than the sculpture has
  F[s.jaw] = M4.mul(M4.mul(F[s.head], s.rel[s.jaw]), rotL(0, s.rest - jaw));
  s.legs.forEach((L, l) => { for (const side of [1, -1]) {
    const b0 = s.legBone(l, side), ft = feet(l, side); let par = F[L.par];
    if (ft.fk) { for (let i = 0; i < 4; i++) { F[b0 + i] = M4.mul(M4.mul(par, s.rel[b0 + i]), rotL(...(ft.fk[i] || [0, 0, 0]))); par = F[b0 + i]; } continue; }
    const hip = M4.pt(par, L['hip' + side]), l0 = L.len.map(v => v * sc), fw = nrm(M4.dir(root, [1, 0, 0])), zz = nrm(M4.dir(root, [0, 0, 1])); let toe = ft.p; const lim = (l0[0] + l0[1] + l0[2]) * .985; let v = sub(hip, toe), D = len3(v); if (D > lim) { toe = add(hip, v, -lim / D); v = sub(hip, toe); D = lim; }
    const up = mul(v, 1 / D), bk = nrm(sub(fw, mul(up, dot(fw, up)))), kk = ft.k ?? .5, stretch = smooth(.86, .985, D / (l0[0] + l0[1] + l0[2])), a = kk * (1 - .8 * stretch), ank = add(add(toe, up, l0[2] * cos(a)), bk, -l0[2] * sin(a) * (L.pole > 0 ? 1 : -.4));
    // two-bone IK, hip to ankle
    const e = sub(ank, hip), d = clamp(len3(e), abs(l0[0] - l0[1]) * 1.02, (l0[0] + l0[1]) * .9995), u = nrm(e), ca = clamp((l0[0] ** 2 + d * d - l0[1] ** 2) / (2 * l0[0] * d), -1, 1), pole = nrm(sub(mul(add(fw, zz, side * (ft.out ?? .18)), L.pole), mul(u, dot(mul(add(fw, zz, side * (ft.out ?? .18)), L.pole), u)))), knee = add(add(hip, u, l0[0] * ca), pole, l0[0] * sqrt(max(0, 1 - ca * ca)));
    F[b0] = frameOf(hip, sub(knee, hip), zz); F[b0 + 1] = frameOf(knee, sub(ank, knee), zz); F[b0 + 2] = frameOf(ank, sub(toe, ank), zz); F[b0 + 3] = frameOf(toe, ft.d, zz); for (let i = 0; i < 4; i++) for (let q = 0; q < 12; q++) if (q % 4 < 3) F[b0 + i][q] *= sc;
  } });
  for (let i = 0; i < s.nb; i++) { const m = M4.mul(F[i], s.inv[i]); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[i * 12 + r * 4 + c] = m[c * 4 + r]; }
  return { kind, B: out, F, sc, pt: (bone, p) => { const q = M4.mul(F[bone], s.inv[bone]); return M4.pt(q, p); }, dir: (bone, d) => nrm(M4.dir(M4.mul(F[bone], s.inv[bone]), d)) };
}
