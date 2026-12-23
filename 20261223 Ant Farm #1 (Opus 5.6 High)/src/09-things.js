// Drawing of ants (instanced, three levels of detail), carried grains, brood and food.
const LODS = [0, 1, 2];
const antVS = (depth) => `
in vec3 position, normal; in float aBone, aMat, iRow; uniform sampler2D uBones; out vec3 vN, vW, vL; out vec4 vI; out float vM, vCrop;
void main() {
  int r = int(iRow), b = int(aBone) * 3; vec4 a = texelFetch(uBones, ivec2(b, r), 0), c = texelFetch(uBones, ivec2(b + 1, r), 0), d = texelFetch(uBones, ivec2(b + 2, r), 0); vec4 p = vec4(position, 1.);
  vW = vec3(dot(a, p), dot(c, p), dot(d, p)); vec3 sx = vec3(a.x, c.x, d.x), sy = vec3(a.y, c.y, d.y), sz = vec3(a.z, c.z, d.z); vN = normalize(sx / dot(sx, sx) * normal.x + sy / dot(sy, sy) * normal.y + sz / dot(sz, sz) * normal.z);
  vI = texelFetch(uBones, ivec2(${BONES * 3}, r), 0); vec4 j = texelFetch(uBones, ivec2(${BONES * 3} + 1, r), 0); vCrop = j.x; vM = aMat + j.y * 10.; vL = position; gl_Position = ${depth ? 'uSun' : 'projectionMatrix * viewMatrix'} * vec4(vW, 1.);
}`;
const antMat = material(antVS(false), `
in vec3 vN, vW, vL; in vec4 vI; in float vM, vCrop; uniform float uPick;
void main() {
  bool queen = vM > 9.5; float m = queen ? vM - 10. : vM; vec3 n = normalize(vN), v = normalize(uCam - vW); if (dot(n, v) < 0. && m > 2.5 && m < 3.5) n = -n; float px = length(uCam - vW) * uPx, close = smoothstep(.03, .006, px);
  vec3 c = vec3(.030, .017, .011); float rough = .38, sheen = .10, f0 = .045;
  if (m > .5 && m < 1.5) { c = vec3(.092, .044, .021); rough = .42; }
  if (m > 1.5 && m < 2.5) { c = vec3(.006); rough = .12; sheen = 0.; n = normalize(n + .10 * close * sin(vL.yzx * 210.)); }
  if (m > 2.5 && m < 3.5) { c = vec3(.52, .42, .28); rough = .8; sheen = 0.; }
  if (m > 4.5) { c = vec3(.17, .070, .026); rough = .3; }
  if (m > 3.5 && m < 4.5) {                   // gaster: dark plates with paler edges, silky with fine down
    float k = queen ? 3.0 : 1., x = -vL.x / k; float e = 0., s = 0.; for (int j = 0; j < 4; j++) { float t = j == 0 ? ${(WORKER.tergites[1]).toFixed(2)} : j == 1 ? ${(WORKER.tergites[2]).toFixed(2)} : j == 2 ? ${(WORKER.tergites[3]).toFixed(2)} : ${(WORKER.tergites[4]).toFixed(2)}; if (queen) t = (j == 0 ? 1.15 : j == 1 ? 2.2 : j == 2 ? 3.1 : 3.9) / 3.; e = max(e, smoothstep(.035, .0, t - x) * step(x, t)); s = max(s, smoothstep(.05, .0, x - t) * step(t, x)); }
    c = mix(c, vec3(.075, .040, .022), e * .5); c = mix(c, vec3(.20, .12, .06), s * (.10 + .75 * vCrop)); sheen = .26; rough = .34;
  }
  if (queen) c = mix(c, c * vec3(1.7, 1.35, 1.1), .6);
  c = mix(c, vec3(.42, .24, .10) * (m > 1.5 && m < 2.5 ? .05 : 1.), vI.x * .85) * (.86 + .28 * vI.w * 0. + .14);
  if (close > 0. && (m < .5 || m > 3.5)) { vec3 q = vL * vec3(1., 1.6, 1.6); float a = texture(uGrain, q * .9).b - .5, b = texture(uGrain, q.yzx * 2.3).b - .5; n = normalize(n + vec3(a, b, a * b) * .20 * close); float down = texture(uGrain, vL * vec3(.35, 2.6, 2.6)).b; sheen *= mix(1., .45 + 1.2 * down, close); }
  float key = vI.y * antShade(vW + n * .07, .05), ao = vI.z * (.55 + .45 * smoothstep(-.9, .5, n.y)), nl = max(dot(n, uL), 0.), nv = max(dot(n, v), .02); vec3 h = normalize(uL + v); float nh = max(dot(n, h), 0.), a2 = rough * rough * rough * rough, dd = nh * nh * (a2 - 1.) + 1., D = a2 / (3.14159 * dd * dd), fr = f0 + (1. - f0) * pow(1. - nv, 5.);
  vec3 col = c * (KEY * key * (nl * .55 + (m > .5 && m < 1.5 ? .16 : .05)) + ambient(n) * ao); if (m > 2.5 && m < 3.5) col = c * (KEY * key * .32 + ambient(n) * ao * .7);
  else { col += KEY * key * nl * D * (f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.)) * .5; col += env(reflect(-v, n), rough) * fr * ao * mix(.35, 1., key) * (1. - rough * .5); col += sheen * pow(1. - nv, 2.5) * (KEY * key * .20 * (nl + .25) + ambient(n) * ao * .7) * vec3(1., .88, .70); }
  o = vec4(film(col), 1.);
}`, { uBones: { value: boneTex }, uPick: { value: -1 } }, { side: THREE.DoubleSide });
const antDepth = material(antVS(true), 'void main() { o = vec4(1.); }', { uBones: { value: boneTex } }, { side: THREE.DoubleSide });
const shadowScene = new THREE.Scene(), antMesh = [];
for (const S_ of [WORKER, QUEEN]) for (const lod of LODS) {
  const g = antGeometry(S_, lod), rows = new THREE.InstancedBufferAttribute(new Float32Array(ROWS), 1); rows.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iRow', rows); g.instanceCount = 0;
  const sg = antGeometry(S_, Math.max(0, lod - 1)); sg.setAttribute('iRow', rows); sg.instanceCount = 0; const m = new THREE.Mesh(g, antMat), s = new THREE.Mesh(sg, antDepth);   // shadows come from a simpler body
  m.frustumCulled = s.frustumCulled = false; m.renderOrder = 1; scene.add(m); shadowScene.add(s); antMesh.push({ g, sg, rows, m, s, n: 0, tris: g.index.count / 3 });
}

// ---- small things: grains, eggs, larvae, cocoons, crumbs and the fly share one shader
const itemVS = depth => `
in vec3 position, normal; in float aMat; in vec4 iA, iB, iC, iD; out vec3 vN, vW, vL; out vec4 vD; out float vM;
void main() { vec4 p = vec4(position, 1.); vW = vec3(dot(iA, p), dot(iB, p), dot(iC, p)); vN = normalize(vec3(dot(iA.xyz, normal), dot(iB.xyz, normal), dot(iC.xyz, normal))); vL = position; vD = iD; vM = aMat; gl_Position = ${depth ? 'uSun' : 'projectionMatrix * viewMatrix'} * vec4(vW, 1.); }`;
const itemMat = material(itemVS(false), `
in vec3 vN, vW, vL; in vec4 vD; in float vM;
void main() {
  vec3 n = normalize(vN), v = normalize(uCam - vW), c = vec3(.5); float wrap = 0., rough = .5, spec = .04; float px = length(uCam - vW) * uPx, a = 1.; vec4 g = texture(uGrain, vL * .16 + vD.w * 7.); if (dot(n, v) < 0.) n = -n;
  if (vM < .5) { c = mix(vec3(.56, .40, .22), vec3(.38, .20, .10), vD.w) * (.6 + .7 * g.g) * mix(.6, 1.05, smoothstep(.1, .6, g.r)); n = normalize(n + (g.rgb - .5) * .5); rough = .9; }        // soil pellet
  else if (vM < 1.5) { c = vec3(.86, .82, .70); wrap = .55; rough = .16; }                                                     // egg
  else if (vM < 2.5) { c = mix(vec3(.84, .77, .60), vec3(.55, .42, .26), smoothstep(.1, .5, vL.y + .1) * .25); float r = sin(vL.x * 26.); n = normalize(n + vec3(r * .16, 0, 0)); wrap = .5; rough = .26; c *= mix(1., .82, smoothstep(.55, 1., -r)); }   // larva
  else if (vM < 3.5) { float silk = texture(uGrain, vL * vec3(.5, 3., 3.)).b; c = vec3(.66, .50, .29) * (.75 + .4 * silk); c = mix(c, vec3(.03, .02, .015), smoothstep(-.80, -.90, vL.x)); n = normalize(n + (silk - .5) * .25); wrap = .3; rough = .6; }   // cocoon, with the dark spot at its end
  else if (vM < 4.5) { c = vec3(.30, .16, .07); wrap = .25; rough = .35; }                                                      // crumb of prey
  else if (vM < 5.5) { c = mix(vec3(.20, .11, .045), vec3(.05, .025, .015), smoothstep(-.2, .5, sin(vL.x * 9.5))); wrap = .2; rough = .3; }   // fly abdomen
  else if (vM < 6.5) { c = vec3(.19, .10, .045); rough = .4; wrap = .1; }                                                       // fly body
  else if (vM < 7.5) { c = vec3(.42, .035, .02); rough = .25; n = normalize(n + .15 * sin(vL.yzx * 60.)); }                     // fly eye
  else if (vM < 8.5) { a = .30; c = vec3(.6, .62, .6); spec = .3; rough = .1; }                                                  // wing
  else { c = vec3(.62, .60, .56); rough = .2; spec = .06; }                                                                       // little dish
  float key = vD.x * antShade(vW + n * .06, .08), ao = vD.y * (.6 + .4 * smoothstep(-.9, .5, n.y)), nl = (dot(n, uL) + wrap) / (1. + wrap), nv = max(dot(n, v), .02), fr = spec + (1. - spec) * pow(1. - nv, 5.); vec3 h = normalize(uL + v);
  vec3 col = c * (KEY * (max(nl, 0.) * .55 * mix(key, 1., wrap * .25 * vD.x)) + ambient(n) * ao + wrap * vec3(.10, .07, .04)); col += env(reflect(-v, n), rough) * fr * ao * (1. - rough) + KEY * key * pow(max(dot(n, h), 0.), mix(140., 14., rough)) * (1. - rough) * .3;
  o = vec4(film(col), a);
}`, {}, { side: THREE.DoubleSide, transparent: false });
const itemDepth = material(itemVS(true), 'void main() { o = vec4(1.); }', {}, { side: THREE.DoubleSide });
class Items {
  constructor(build, max) {
    const b = new Builder(); build(b); const g = this.g = b.geometry(true); this.max = max; this.at = [];
    for (const k of ['iA', 'iB', 'iC', 'iD']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.at.push(a); }
    const m = new THREE.Mesh(g, itemMat), s = new THREE.Mesh(g, itemDepth); m.frustumCulled = s.frustumCulled = false; m.renderOrder = 2; scene.add(m); shadowScene.add(s); this.n = 0;
  }
  // f: 3x3 frame (x, up, side), s: scale, o: place, i: light, soft light, -, random
  add(f, sx, sy, sz, x, y, z, li, ao, r) { if (this.n >= this.max) return; const n = this.n++ * 4, [A, B, C, D] = this.at; for (const [q, a, o] of [[0, A, x], [1, B, y], [2, C, z]]) { a.array[n] = f[q] * sx; a.array[n + 1] = f[3 + q] * sy; a.array[n + 2] = f[6 + q] * sz; a.array[n + 3] = o; } D.array[n] = li; D.array[n + 1] = ao; D.array[n + 2] = 0; D.array[n + 3] = r; }
  done() { this.g.instanceCount = this.n; if (this.n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.n = 0; }
}
const oval = (a, b, m, seg = 12) => B => B.ball(0, 0, 0, a, b, b, seg, 0, m);
const pellets = new Items(B => { for (const [x, y, z, r] of [[0, 0, 0, .40], [.26, .08, .12, .26], [-.24, .10, -.10, .28], [.05, -.20, .16, .24], [-.05, .22, .14, .25], [.08, .05, -.26, .25]]) B.ball(x, y, z, r, r * .85, r * .92, 9, 0, 0); }, 260);
const eggs = new Items(oval(.29, .16, 1), 160), pupae = new Items(oval(1, .46, 3, 18), 200), crumbs = new Items(B => { B.ball(0, 0, 0, .42, .3, .34, 8, 0, 4); B.ball(.2, .12, .1, .26, .2, .22, 7, 0, 4); }, 300);
const larvae = new Items(B => { const r = []; for (let i = 0; i <= 26; i++) { const u = i / 26, t = (u - .5) * 1.5, w = .33 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u * .97 + .015, 1.35))), .55) * (1 + .05 * Math.cos(u * 81)); r.push([Math.sin(t) * .95, .62 - Math.cos(t) * .62, Math.max(.03, w), Math.max(.03, w), Math.max(.03, w)]); } B.loft(r, 14, 0, 2); }, 220);
const dishes = new Items(B => { const r = 3.6; B.loft([[0, 0, r * .55, r * .55, r * .55], [.12, 0, r * .92, r * .92, r * .92], [.42, 0, r, r, r], [.46, 0, r * .97, r * .97, r * .97], [.24, 0, r * .86, r * .86, r * .86], [.2, 0, .1, .1, .1]], 40, 0, 9); }, 12);
const flies = new Items(B => {
  B.ball(.95, .45, 0, .34, .40, .46, 16, 0, 6); for (const s of [-1, 1]) B.ball(1.02, .52, s * .30, .24, .32, .20, 14, 0, 7); B.ball(.25, .48, 0, .52, .44, .42, 18, 0, 6); B.ball(-.75, .38, 0, .78, .40, .44, 20, 0, 5);
  for (const s of [-1, 1]) { const i0 = B.ix.length, p = []; for (let i = 0; i <= 10; i++) { const u = i / 10, w = .38 * Math.sin(Math.PI * Math.pow(u, .7)); for (const q of [-1, 1]) p.push(B.vert(.2 - u * 2.1, .72 - u * .35 + .04 * q, s * (.22 + u * .42 + q * w), 0, 1, 0, 0, 8)); } for (let i = 0; i < 10; i++) B.ix.push(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 1], p[i * 2 + 3], p[i * 2 + 2]);
    for (let l = 0; l < 3; l++) { const x = .55 - l * .3; for (let k = 0; k < 8; k++) { const t = k / 7; B.ball(x + (1 - l) * .55 * t, .25 + .35 * Math.sin(t * 2.6) - t * .3, s * (.3 + t * .85), .07, .032, .06, 5, 0, 6); } } }
}, 12);

// ---- drops of honey and water: clear domes that bend the picture of the dish and catch the window
const dropMat = material(`in vec3 position, normal; in vec4 iP; in vec4 iT; out vec3 vN, vW, vC; out vec4 vT; out float vR; void main() { vC = iP.xyz; vR = iP.w; vW = iP.xyz + position * iP.w * vec3(1., iT.w, 1.); vN = normalize(normal * vec3(1., 1. / iT.w, 1.)); vT = iT; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, `
in vec3 vN, vW, vC; in vec4 vT; in float vR;
void main() { vec3 n = normalize(vN), v = normalize(uCam - vW); if (n.y < -.02) discard; float nv = max(dot(n, v), 0.), fr = .03 + .97 * pow(1. - nv, 5.); vec3 r = refract(-v, n, .72); vec3 q = vW + r * vR * 1.2; float depth = nv * 1.6; vec3 tint = exp(-(1. - vT.rgb) * depth * 2.4);
  float lit = smoothstep(-.6, .9, dot(normalize(q - vC + .001), -uL * vec3(1., .3, 1.))); vec3 under = mix(vec3(.50, .42, .30), vec3(.92, .86, .74), clamp(r.y * .5 + .6, 0., 1.)); vec3 col = tint * (under * .55 + KEY * .20 * lit) ; col = mix(col, col * .45, pow(1. - nv, 3.)); vec3 h = normalize(uL + v); col += env(reflect(-v, n), .04) * fr + KEY * pow(max(dot(n, h), 0.), 600.) * 1.6;
  o = vec4(film(col), 1.); }`);
const dropG = (() => { const s = new THREE.SphereGeometry(1, 40, 24, 0, 6.2832, 0, 1.62), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal); g.setIndex(s.index); for (const k of ['iP', 'iT']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(48), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; const m = new THREE.Mesh(g, dropMat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return g; })();

const spin = (r, t, u = 1) => { const c = Math.cos(r), s = Math.sin(r), ct = Math.cos(t), st = Math.sin(t); return [c * ct, st, s * ct, -c * st, ct, -s * st, -s, 0, c]; };
const upright = [1, 0, 0, 0, 1, 0, 0, 0, 1], onEdge = [0, 1, 0, 1, 0, 0, 0, 0, 1];
let frameNo = 0; const stats = { shown: 0, lod: [0, 0, 0], tris: 0 };
function drawThings(dt, simDt, view) {
  for (const m of antMesh) m.n = 0; let row = 0; stats.shown = 0; stats.lod = [0, 0, 0];
  const mm = view.pxPerMm, big = mm * 4;
  for (const a of ants) {
    const vis = a.queen || a === follow_ || (Math.abs(a.x - view.x) < view.w + 5 && Math.abs(a.y - view.y) < view.h + 5); if (!vis || row >= ROWS) continue;
    const lod = big > 240 ? 2 : big > 50 ? 1 : 0; a.st === T.DEAD ? poseDead(a, row) : poseAnt(a, row, dt, simDt, lod); const m = antMesh[(a.queen ? 3 : 0) + (a.queen && lod === 0 ? 1 : lod)]; m.rows.array[m.n++] = row++; stats.shown++; stats.lod[lod]++;
    const q = a.pose, li = q.light ?? 1, ao = q.ao ?? 1;
    if (a.load) { const s = Math.cbrt(a.load) * .62; pellets.add(q.HF, s, s, s, ...q.mouth, li, ao, a.tint || .5); }
    if (a.pieces) crumbs.add(q.HF, 1, 1, 1, ...q.mouth, li, ao, .5);
    if (a.item) { const b = a.item, f = spinOn(q.HF); b.x = q.mouth[0]; b.y = q.mouth[1]; b.z = q.mouth[2]; drawBrood(b, f, li, ao, true); }
  }
  boneTex.needsUpdate = true; for (const m of antMesh) { m.g.instanceCount = m.sg.instanceCount = m.n; m.m.visible = m.s.visible = m.n > 0; if (m.n) { m.rows.clearUpdateRanges(); m.rows.addUpdateRange(0, m.n); m.rows.needsUpdate = true; } }
  for (const b of brood) { if (b.by) continue; if (!b.li || (frameNo + b.id) % 40 === 0) b.li = lightAt(b.x, b.y + .5, b.z + .3); drawBrood(b, spin(b.rot, b.tilt), b.li[0], b.li[1]); }
  let nd = 0; for (const f of foods) {
    const s = Math.cbrt(Math.max(.02, f.left / f.full)); if (f.type === 'fly') { flies.add(spin(f.seed * 6, 0), s, s, s, f.x, f.y, f.z, 1, .9, f.seed); continue; }
    dishes.add(onEdge, 1, 1, 1, f.x, f.y - .1, f.z, 1, .92, .5); dropG.attributes.iP.setXYZW(nd, f.x, f.y + .16, f.z, f.r * 1.05 * s); f.type === 'water' ? dropG.attributes.iT.setXYZW(nd, .92, .97, .99, .52) : dropG.attributes.iT.setXYZW(nd, .97, .62, .10, .55); nd++;
  }
  dropG.instanceCount = nd; dropG.attributes.iP.needsUpdate = dropG.attributes.iT.needsUpdate = true;
  for (const i of [pellets, eggs, larvae, pupae, crumbs, dishes, flies]) i.done();
}
const spinOn = f => [f[6], f[7], f[8], f[3], f[4], f[5], -f[0], -f[1], -f[2]];    // held crosswise in the jaws
function drawBrood(b, f, li, ao, held) {
  if (b.kind === 0) eggs.add(f, 1, 1, 1, b.x, b.y + (held ? 0 : .16), b.z, li, ao, .5);
  else if (b.kind === 1) { const s = .55 + .75 * clamp(b.age / LIFE[1], 0, 1); larvae.add(f, s, s, s, b.x, b.y + (held ? -.1 : .28 * s), b.z, li, ao, .5); }
  else if (b.kind === 2) pupae.add(f, 1.45, 1.5, 1.5, b.x, b.y + (held ? 0 : .66), b.z, li, ao, hash(b.id, 1, 1)); else crumbs.add(f, 1, 1, 1, b.x, b.y + .25, b.z, li, ao, .5);
}
function poseDead(a, row) {                         // lying on its side with the legs drawn in
  if (!a.pose) return poseAnt(a, row, .016, 0, 0); bo = row * TEX_W * 4; const s = a.size, U = [a.nx, a.ny, a.nz]; let o, f;
  if (a.by && a.by.pose && a.by.pose.mouth) { const q = a.by.pose; f = spinOn(q.HF); o = q.mouth.map((v, i) => v + f[i] * .1 + f[3 + i] * .1); a.x = a.by.x; a.y = a.by.y; a.z = a.by.z; }
  else { const c = [a.ny * a.hz - a.nz * a.hy, a.nz * a.hx - a.nx * a.hz, a.nx * a.hy - a.ny * a.hx]; f = [a.hx, a.hy, a.hz, -c[0], -c[1], -c[2], ...U]; o = [a.x + U[0] * .3, a.y + U[1] * .3, a.z + U[2] * .3]; }
  const at = (x, y, z, b = o) => [0, 1, 2].map(i => b[i] + (f[i] * x + f[3 + i] * y + f[6 + i] * z) * s), P_ = WORKER; for (let i = 0; i < 9; i++) FB[i] = f[i];
  frameBone(BONE.BODY, FB, s, ...o); turnFrame(FB, .1, -.7, FH); const nk = at(...P_.neck); frameBone(BONE.HEAD, FH, s, ...nk); turnFrame(FB, 0, .5, FT); const w = at(...P_.waist), tl = at(P_.waist[0] - .2, P_.waist[1], 0); frameBone(BONE.PETIOLE, FT, s, ...w); frameBone(BONE.GASTER, FT, s, ...tl);
  for (let i = 0; i < 2; i++) { const g = i ? 1 : -1, b = at(1.15, -.3, .15 * g), e = at(1.2, -.9, .3 * g), t = at(.4, -1.1, .2 * g); limb(BONE.SCAPE + i, ...b, ...e, f[3], f[4], f[5], s); limb(BONE.FUNIC + i, ...e, ...t, f[3], f[4], f[5], s); frameBone(BONE.JAW + i, FH, s, ...at(1.3, -.6, .1 * g)); }
  for (let i = 0; i < 6; i++) { const p = i >> 1, g = i & 1 ? 1 : -1, [x, y, z] = P_.hip[p], h = at(x, y, z * g), c = at(x, y - .2, (z + .1) * g), k = at(x + (1 - p) * .35, y - .75, (z + .3) * g), n = at(x + (1 - p) * .1, y - .75 - .5, .1 * g), e = at(x - .2, y - .6, .05 * g), b = BONE.LEG + i * 4; limb(b, ...h, ...c, f[3], f[4], f[5], s); limb(b + 1, ...c, ...k, f[3], f[4], f[5], s); limb(b + 2, ...k, ...n, f[3], f[4], f[5], s); limb(b + 3, ...n, ...e, f[3], f[4], f[5], s); }
  const l = lightAt(...o), q = bo + BONES * 12; boneData[q] = .1; boneData[q + 1] = l[0]; boneData[q + 2] = l[1]; boneData[q + 3] = 0; boneData[q + 4] = 0; boneData[q + 5] = 0;
}
