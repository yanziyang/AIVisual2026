// Inside the cell wall. Lengths in nanometres, origin = the target atom.
// One microfibril is built atom by atom from 24 cellulose chains. Pictures of it dress the rods that stand for
// distant microfibrils; near the camera the same atoms are drawn as spheres in the same places.
const TILE = 512, FH = 18;   // repeat of the fibril pattern, drawn length of a fibril
const ELEM = { C: 0, O: 1, H: 2 }, VDW = [.170, .152, .110];
const FIBRIL = (() => {
  const { a, b, c, gamma } = CELL, g = gamma * RAD, bh = [Math.cos(g), Math.sin(g)];
  // frame: X along the sheet (b axis), Y across the sheets, Z the chain axis
  const toL = (x, y, z) => [x * bh[0] + y * bh[1], -x * bh[1] + y * bh[0], z];
  // eight sheets of 2, 3, 4, 3, 4, 3, 3 and 2 chains; every second sheet holds the centre chains of the crystal cell
  const rows = [2, 3, 4, 3, 4, 3, 3, 2], chains = []; let sx = 0; rows.forEach((n, i) => { const x0 = i * a / 2, off = i % 2 ? .5 : 0, m = Math.round(off + (n - 1) / 2 - .25), j0 = -(m); for (let j = 0; j < n; j++) { const q = j + j0 + off; chains.push({ x: x0 + q * b * bh[0], y: q * b * bh[1], z: (i % 2) * c / 4, i, j }); } });
  let mx = 0, my = 0; for (const k of chains) { mx += k.x / 24; my += k.y / 24; }
  const tint = rng(4), atoms = [], units = Math.ceil(FH / (c / 2)) + 1;
  for (const k of chains) {
    const t = tint.range(.86, 1.1), end = Math.floor(tint() * 2);
    for (let u = 0; u < units; u++) { const s = u & 1 ? -1 : 1, z0 = k.z - (u + end + .5) * c / 2, flip = (u + end) & 1 ? -1 : 1;
      for (const [n, x, y, z] of UNIT) atoms.push([...toL(k.x - mx + flip * x, k.y - my + flip * y, z0 + z), ELEM[n[0]], t, u, n, k.i, k.j]);
      if (u === 0) { const o4 = UNIT.find(q => q[0] === 'O4'), p = toL(k.x - mx - flip * o4[1], k.y - my - flip * o4[2], z0 + o4[3] + c / 2); atoms.push([...p, 1, t, 0, 'O1', k.i, k.j], [p[0] + .03, p[1], p[2] + .092, 2, t, 0, 'HO1', k.i, k.j]); }
    }
  }
  return { atoms, chains, c };
})();
// Which atoms can be seen from outside? Tests a ring of directions around each atom.
function exposed(atoms, zMax, zMin, dirs) {
  const G = .5, grid = new Map(), k = (x, y, z) => x + 64 * y + 4096 * z, cell = p => [Math.floor(p[0] / G) + 32, Math.floor(p[1] / G) + 32, Math.floor(p[2] / G) + 64];
  atoms.forEach(p => { const [x, y, z] = cell(p), q = k(x, y, z); (grid.get(q) || grid.set(q, []).get(q)).push(p); });
  return atoms.filter(p => {
    if (p[2] > zMax || p[2] < zMin) return false; const near = [], [x, y, z] = cell(p);   // closest atoms first: they block most often
    for (const ring of [0, 1, 2]) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) for (let l = -ring; l <= ring; l++) if (Math.max(Math.abs(i), Math.abs(j), Math.abs(l)) === ring) for (const q of grid.get(k(x + i, y + j, z + l)) || []) if (q !== p) near.push(q);
    const r = VDW[p[3]];
    for (const d of dirs) for (let o = 0; o < 3; o++) {   // from five points on the side of the sphere that faces d
      const e = o ? V.norm(V.cross(d, [.3, .9, .2])) : [0, 0, 0], s = o === 0 ? 0 : o & 1 ? r * .7 : -r * .7, P = [p[0] + d[0] * r * .72 + e[0] * s, p[1] + d[1] * r * .72 + e[1] * s, p[2] + d[2] * r * .72 + e[2] * s];
      let free = true; for (const q of near) { const wx = q[0] - P[0], wy = q[1] - P[1], wz = q[2] - P[2], t = Math.max(0, wx * d[0] + wy * d[1] + wz * d[2]), dx = wx - d[0] * t, dy = wy - d[1] * t, dz = wz - d[2] * t, R = VDW[q[3]]; if (dx * dx + dy * dy + dz * dz < R * R) { free = false; break; } }
      if (free) return true;
    }
    return false;
  });
}
const NANO = (() => {
  const c = CELL.c, R = rng(31), dirs = []; for (let i = 0; i < 12; i++) for (const z of [0, .45]) dirs.push(V.norm([Math.cos(i / 12 * TAU + z), Math.sin(i / 12 * TAU + z), z])); dirs.push([0, 0, 1], V.norm([.3, .3, 1]), V.norm([-.3, .3, 1]), V.norm([.3, -.3, 1]), V.norm([-.3, -.3, 1]));
  // the visible skin repeats every 1.038 nm down the fibril; only the end and one repeat need testing
  const A = FIBRIL.atoms, key = p => p[6] + ',' + p[7] + ',' + p[8], top = exposed(A.filter(p => p[2] > -4), 9, -1.6, dirs), side = dirs.filter(d => Math.abs(d[2]) < .1), per = exposed(A.filter(p => p[2] < -.9 && p[2] > -5.4), -2.5, -2.5 - c, side);
  const skin = [...top]; const lookup = new Set(per.map(p => key(p) + ',' + (p[5] & 1))); for (const p of A) if (p[2] <= -1.6 && lookup.has(key(p) + ',' + (p[5] & 1))) skin.push(p);
  skin.sort((p, q) => q[2] - p[2]);
  // --- layout: macrofibrils about 28 nm wide, each a bundle of parallel microfibrils
  const cells = 18, step = TILE / cells, seeds = []; for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) seeds.push({ x: (i + (j & 1) * .5 + .25 + R.range(-.2, .2)) * step - TILE / 2, y: (j + .5 + R.range(-.2, .2)) * step - TILE / 2, h: R.gauss() * 1.7, rot: R() * TAU, tone: R.range(.8, 1.12), big: R.range(-2.5, 2.5), gap: R.range(1.3, 2.4) });
  const wrap = x => x - TILE * Math.round(x / TILE);
  // the last part of the zoom looks at the fibril from this side
  const camEnd = pathAt(-8.7), look = V.norm([Math.sin(camEnd[1] * RAD) * Math.cos(camEnd[2] * RAD), Math.sin(camEnd[2] * RAD), 0]), face = Math.atan2(look[1], look[0]);
  // the target bundle: its near edge lies at the target, its flat sheet side faces the camera
  let T = seeds[0]; for (const s of seeds) if (Math.hypot(s.x, s.y) < Math.hypot(T.x, T.y)) T = s;
  T.rot = face + Math.PI / 2; T.h = .5; T.tone = 1; T.x = -look[0] * 10.4; T.y = -look[1] * 10.4;
  const axis = V.norm([-.13, .16, 1]), rods = [], px = 3.72, py = 3.24;
  // target atom: a carbon near the top of that side, chosen for a clear view from the final camera direction
  const end = cameraAt(L_END).dir, ca = Math.cos(T.rot), sa = Math.sin(T.rot), ex = V.norm(V.cross([-sa, ca, 0], axis)), ey = V.cross(axis, ex);   // fibril frame in space
  const frame = rot => { const c0 = Math.cos(rot), s0 = Math.sin(rot), y = [-s0, c0, 0], X = V.norm(V.cross(y, axis)), Y = V.cross(axis, X); return [X, Y, axis]; };
  const FT = frame(T.rot), el = [V.dot(end, FT[0]), V.dot(end, FT[1]), V.dot(end, FT[2])];
  let best = null; for (const p of skin) if (p[3] === 0 && p[2] < -.55 && p[2] > -1.75 && Math.abs(p[0]) < 1.1) { let clear = 9; for (const q of A) if (q !== p && Math.abs(q[2] - p[2]) < 1.5) { const w = V.sub(q, p), t = V.dot(w, el); if (t > 0) clear = Math.min(clear, V.len(V.sub(w, V.mul(el, t))) - VDW[q[3]]); } if (!best || clear > best.clear) best = { clear, p }; }
  const tp = best.p, w = V.add(V.add(V.mul(FT[0], tp[0]), V.mul(FT[1], tp[1])), V.mul(FT[2], tp[2]));   // atom in the fibril, in space
  const target = { x: -w[0], y: -w[1], z: -w[2], rot: T.rot, tone: 1, atom: tp, clear: best.clear };
  const put = (x, y, z, rot, tone) => rods.push({ x, y, z, rot, tone });
  for (const s of seeds) s.near = seeds.filter(q => q !== s).map(q => { const dx = wrap(q.x - s.x), dy = wrap(q.y - s.y); return { dx, dy, l: Math.hypot(dx, dy) }; }).filter(q => q.l < 58);
  seeds.forEach((s, si) => {
    const c0 = Math.cos(s.rot), s0 = Math.sin(s.rot), ox = s === T ? target.x : s.x, oy = s === T ? target.y : s.y;
    for (let i = -8; i <= 8; i++) for (let j = -10; j <= 10; j++) {
      const isT = s === T && !i && !j, jx = isT ? 0 : R.range(-.2, .2), jy = isT ? 0 : R.range(-.2, .2), lx = i * px + (j & 1) * px * .5 + jx, ly = j * py + jy, x = ox + lx * c0 - ly * s0, y = oy + lx * s0 + ly * c0;
      const d0 = Math.hypot(wrap(x - s.x), wrap(y - s.y)); let own = d0 < 27; if (own) for (const q of s.near) { const { dx, dy, l } = q; if ( (wrap(x - s.x) * dx + wrap(y - s.y) * dy) / l > l / 2 - s.gap) { own = false; break; } } if (!own && !isT) continue;
      if (s === T && !isT && x * look[0] + y * look[1] > target.x * look[0] + target.y * look[1] + 1.2) continue;   // nothing in front of the target
      const rim = smooth(9, 17, d0); let z = s.h + s.big * .7 + R.range(-1, 1) - rim * R.range(0, 2.2); if (R() < .05) z -= R.range(1, 4);
      const wx = wrap(x), wy = wrap(y), dl = Math.hypot(wx, wy), along = wx * look[0] + wy * look[1]; if (isT) z = target.z; else if (dl < 60) { if (along > .4 * dl) z = Math.min(z, -3.4 + .42 * along); else if (dl < 12) z = Math.min(z, target.z + R.range(-3.4, 1.2)); }
      put(isT ? x : wx, isT ? y : wy, z, isT ? s.rot : s.rot + R.range(-.12, .12) + (R() < .5 ? Math.PI : 0), s.tone * R.range(.72, 1.18));
    }
  });
  // --- the material between the bundles: ring-shaped lignin units and short pieces of sugar chain, placed at random
  const MT = 9, filler = [], ringU = (() => { const u = []; for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; u.push([Math.cos(t) * .139, Math.sin(t) * .139, 0, 0]); if (i > 2 && i < 5 || i === 1) u.push([Math.cos(t) * .247, Math.sin(t) * .247, 0, 2]); } const o = (t, r, z, e) => u.push([Math.cos(t) * r, Math.sin(t) * r, z, e]); o(0, .290, 0, 0); o(.18, .43, .06, 0); o(.05, .56, -.02, 0); o(.33, .45, .19, 1); o(.0, .30, .11, 2); o(-.1, .60, .08, 2); o(TAU / 3, .275, 0, 0); o(TAU / 3, .275, 0, 1); o(TAU / 3 + .32, .36, .05, 0); o(TAU / 3 + .5, .42, .1, 2); o(TAU / 2, .275, 0, 1); o(TAU / 2 + .2, .34, .04, 2); return u; })();
  { const K = rng(8); for (let i = 0; i < 270; i++) { const o = [K() * MT, K() * MT, -K() * 1.5 - .1 + .5 * Math.sin(i)], ax = V.norm([K() - .5, K() - .5, K() - .5]), bx = V.norm(V.cross(ax, [K(), K(), 1])), cx = V.cross(ax, bx), sugar = i % 3 === 0, t = K.range(.8, 1.1); for (const q of sugar ? UNIT.map(q => [q[1], q[2], q[3], ELEM[q[0][0]]]) : ringU) filler.push([o[0] + ax[0] * q[0] + bx[0] * q[1] + cx[0] * q[2], o[1] + ax[1] * q[0] + bx[1] * q[1] + cx[1] * q[2], o[2] + ax[2] * q[0] + bx[2] * q[1] + cx[2] * q[2], q[3], t]); } }
  const up = [[0, 0, 1], V.norm([.6, .3, 1]), V.norm([-.5, .5, 1]), V.norm([.1, -.7, 1]), V.norm([1, .8, .7])], fill = exposed(filler.map(p => p), 9, -9, up);
  return { skin, rods, axis, frame, target, look, fill, MT, cells: { seeds, T }, floor: -6.2 };
})();
const microfibrilsPerBundle = NANO.rods.length / NANO.cells.seeds.length;

const NANODRAW = (() => {
  const COLOR = `vec3 atomA(float e,float t){vec3 c=e<.5?vec3(.115,.105,.10):e<1.5?vec3(.62,.060,.030):vec3(.66,.61,.53);return c*t;}`;
  // --- atoms as exact spheres
  const vsAtom = `layout(location=0) in vec4 a;layout(location=1) in float tint;layout(location=2) in vec2 q;
uniform mat4 uVP;uniform vec3 uX,uY,uZ,uO,uDir;uniform float uS,uRep,uT;flat out vec3 vC;flat out float vR,vE,vT;out vec3 vW;uniform float uHi,uMine;
void main(){float e=a.w;float r=(e<.5?.170:e<1.5?.152:.110);vec3 l=a.xyz;
  // heat: every atom trembles by a few picometres
  l+=.0045*sin(uT*vec3(7.,8.3,6.1)+a.yzx*41.+a.zxy*23.);
  vec3 c=(uO+uX*l.x+uY*l.y+uZ*l.z)*uS;r*=uS;vec3 v=c-uDir;float d=length(v);v/=d;vec3 s=normalize(cross(v,abs(v.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.))),u=cross(s,v);
  float k=r*1.04/sqrt(max(1.-r*r/(d*d),.05));vW=c-v*r*.0+(s*q.x+u*q.y)*k;vC=c;vR=r;vE=e;vT=abs(tint)*mix(1.,tint<0.&&uMine>.5?1.25:.30,uHi);gl_Position=uVP*vec4(vW,1.);}`;
  const fsAtom = GLSL + COLOR + `
in vec3 vW;flat in vec3 vC;flat in float vR,vE,vT;layout(location=0) out vec4 o;uniform vec3 uDir;uniform mat4 uVP;uniform float uFade,uS,uLow,uMat,uDown,uTone,uBlend;
void main(){vec3 d=normalize(vW-uDir),m=uDir-vC;float b=dot(m,d),c=dot(m,m)-vR*vR,h=b*b-c;if(h<0.)discard;if(uFade<1.&&ign(gl_FragCoord.xy+3.)>uFade)discard;
  float t=-b-sqrt(h);vec3 p=uDir+d*t,n=(p-vC)/vR;vec4 k=uVP*vec4(p,1.);gl_FragDepth=k.z/k.w*.5+.5;
  float z=p.z/uS,ao=mix(1.,.16,smoothstep(uLow+7.,uLow-1.,z))*(.42+.58*sat(n.z*.5+.5+.35*dot(n,-d)));ao*=mix(.22,1.,smoothstep(uDown+.6,uDown+3.6,z));vec3 A=atomA(vE,vT)*uTone;A=mix(A,vec3(.40,.225,.125)*uTone,uBlend*(1.-uMat));A=mix(A,A*vec3(.62,.50,.46),uMat);
  vec3 col=litWood(A,n,-d,ao,mix(1.,.35,smoothstep(uLow+5.,uLow,z)),.42,1.);o=vec4(col,1.);}`;
  const atom = prog('atoms', vsAtom, fsAtom);
  const corner = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), pack = (l, f) => { const o = new Float32Array(l.length * 5); l.forEach((p, i) => o.set([p[0], p[1], p[2], p[3], f(p)], i * 5)); const b = buffer(o); return Object.assign(mesh([[0, 4, b, 1, 20, 0], [1, 1, b, 1, 20, 16], [2, 2, corner]], null, 4, gl.TRIANGLE_STRIP), { count: l.length }); };
  const fill = pack(NANO.fill, p => p[4]), SIDES = 6, sideOf = p => p[2] > -.5 ? 0 : 1 + Math.floor(((Math.atan2(p[1], p[0]) / TAU + 1) % 1) * SIDES);
  const skins = Array.from({ length: SIDES + 1 }, (_, i) => { const l = NANO.skin.filter(p => sideOf(p) === i), z = l.map(p => p[2]); return { m: pack(l, p => p[7] === NANO.target.atom[7] && p[8] === NANO.target.atom[8] ? -p[4] : p[4]), i, upTo(lim) { let a = 0, b = z.length; while (a < b) { const m = a + b >> 1; if (z[m] > lim) a = m + 1; else b = m; } return a; } }; });
  // --- pictures of the microfibril: its side unrolled, its end, and the filler from above
  const RR = 1.5, BW = TAU * RR, BH = 4 * CELL.c, TOP = 3.8, SX = 1024, SY = 512, tN = texture(SX, SY, gl.RGBA8, { mips: true, wrap: gl.REPEAT, layers: 3, af: 8 }), tC = texture(SX, SY, gl.RGBA8, { mips: true, wrap: gl.REPEAT, layers: 3, af: 8 });
  const bake = prog('fibril pictures', `layout(location=0) in vec4 a;layout(location=1) in float tint;layout(location=2) in vec2 q;uniform vec2 uSize,uShift;uniform float uNear,uCyl;flat out float vR,vE,vT,vD;out vec2 vQ;
void main(){float r=a.w<.5?.170:a.w<1.5?.152:.110;vec2 c=a.xy;vD=a.z;if(uCyl>.5){c=vec2(atan(a.y,a.x)*${RR},a.z);vD=length(a.xy);}c+=uShift;vQ=q;vR=r;vE=a.w;vT=tint;gl_Position=vec4((c+q*r)/uSize*2.,-(vD-uNear)*.2,1.);}`,
    COLOR + `in vec2 vQ;flat in float vR,vE,vT,vD;layout(location=0) out vec4 n;layout(location=1) out vec4 c;uniform float uNear;void main(){float h=1.-dot(vQ,vQ);if(h<0.)discard;float z=sqrt(h),d=vD+z*vR;gl_FragDepth=clamp(.5-(d-uNear)*.1,0.,1.);n=vec4(vQ*.5+.5,z,1.);float ao=mix(.35,1.,clamp((d-uNear)/.55+1.,0.,1.));c=vec4(sqrt(atomA(vE,vT)*ao),1.);}`);
  const all = pack(NANO.skin, p => p[4]);
  function bakeAtoms() {
    const dz = texture(SX, SY, gl.DEPTH_COMPONENT24, { filter: gl.NEAREST }), M = NANO.MT;
    const shots = [[1, [BW, BH], RR, all, [-1, 0, 1].flatMap(i => [-.5, .5, 1.5].map(j => [i * BW, CELL.c * 4 + j * BH]))], [0, [TOP, TOP], .1, all, [[0, 0]]], [0, [M, M], .3, fill, [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [i * M - M / 2, j * M - M / 2]))]];
    shots.forEach(([cyl, size, near, m, shifts], l) => { const t = target([tN, tC], dz, l); t.bind(); gl.clearBufferfv(gl.COLOR, 0, [.5, .5, 1, 0]); gl.clearBufferfv(gl.COLOR, 1, [.2, .19, .18, 0]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); bake.use({ uSize: size, uNear: near, uCyl: cyl }); for (const s of shifts) { bake.set({ uShift: s }); m.draw(m.count); } t.free(); });
    tN.mip(); tC.mip(); dz.free();
  }
  // --- rods for distant microfibrils
  const G = 4, order = NANO.rods, chunks = [], box = [], cut = [0];
  for (const NS of [10, 5]) { for (let i = 0; i < NS; i++) { const a = i / NS, b = (i + 1) / NS, P = (u, z, f, k = 1) => box.push(Math.cos(u * TAU) * k, Math.sin(u * TAU) * k, z, f ? 2 : u); P(a, -1, 0); P(b, -1, 0); P(b, 0, 0); P(a, -1, 0); P(b, 0, 0); P(a, 0, 0); if (i && i < NS - 1) { P(0, 0, 1); P(a, 0, 1); P(b, 0, 1); } } cut.push(box.length / 4); }
  const boxB = buffer(new Float32Array(box));
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const s = TILE / G, l = order.filter(r => Math.min(G - 1, Math.max(0, Math.floor((r.x + TILE / 2) / s))) === i && Math.min(G - 1, Math.max(0, Math.floor((r.y + TILE / 2) / s))) === j), d = new Float32Array(l.length * 5); l.forEach((r, k) => d.set([r.x, r.y, r.z, r.rot, r.tone], k * 5)); const b = buffer(d); chunks.push(Object.assign(mesh([[0, 4, boxB], [1, 4, b, 1, 20, 0], [2, 1, b, 1, 20, 16]], null, cut[1]), { far: mesh([[0, 4, boxB, 0, 16, cut[1] * 16], [1, 4, b, 1, 20, 0], [2, 1, b, 1, 20, 16]], null, cut[2] - cut[1]), count: l.length, x: (i + .5) * s - TILE / 2, y: (j + .5) * s - TILE / 2 })); }
  const rodVS = `layout(location=0) in vec4 p;layout(location=1) in vec4 r;layout(location=2) in float tone;uniform mat4 uVP;uniform vec3 uAxis,uShift;uniform float uS,uNearR,uSwap;out vec3 vP,vN,vTa,vB;out vec2 vUV;flat out float vL,vTone,vGo;
void main(){float c=cos(r.w),s=sin(r.w);vec3 X=normalize(cross(vec3(-s,c,0.),uAxis)),Y=cross(uAxis,X);vec3 l=p.xyz*vec3(1.56,1.56,${FH}.);vec3 w=vec3(r.xy,r.z)+uShift+X*l.x+Y*l.y+uAxis*l.z;
  vGo=length(r.xy+uShift.xy)<uNearR?uSwap:0.;if(vGo>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  bool top=p.w>1.5;vec3 rad=X*p.x+Y*p.y;vN=top?uAxis:rad;vTa=top?X:Y*p.x-X*p.y;vB=top?Y:uAxis;vUV=top?l.xy/${TOP}+.5:vec2(p.w+.5,l.z/${BH});
  vL=top?1.:0.;vTone=tone;vP=w*uS;gl_Position=uVP*vec4(vP,1.);}`;
  const rodFS = GLSL + `in vec3 vP,vN,vTa,vB;in vec2 vUV;flat in float vL,vTone,vGo;layout(location=0) out vec4 o;uniform sampler2DArray tN,tC;uniform vec3 uDir;uniform float uS,uFade,uLow,uBake,uBlend;layout(location=1) out vec4 o2;
void main(){if(uFade<1.&&ign(gl_FragCoord.xy)>uFade)discard;if(vGo>0.&&ign(gl_FragCoord.xy+3.)<vGo)discard;vec4 c=texture(tC,vec3(vUV,vL)),nm=texture(tN,vec3(vUV,vL));vec3 q=vec3(nm.xy*2.-1.,nm.z);vec3 n=normalize(normalize(vTa)*q.x+normalize(vB)*q.y+normalize(vN)*(q.z+.15));
  vec3 A=c.rgb*c.rgb*vTone;A=mix(A,vec3(.40,.225,.125)*vTone*(.35+.65*c.a),uBlend);float z=vP.z/uS,ao=mix(1.,.16,smoothstep(uLow+7.,uLow-1.,z));
  if(uBake>.5){o=vec4(n.xy*.5+.5,n.z*.5+.5,ao*(.42+.58*sat(n.z*.8+.4)));o2=vec4(sqrt(A/1.6),1.);return;}
  vec3 v=normalize(uDir-vP);ao*=.42+.58*sat(n.z*.5+.5+.35*dot(n,v));o=vec4(litWood(A,n,v,ao,mix(1.,.35,smoothstep(uLow+5.,uLow,z)),.25,1.),1.);}`;
  const rod = prog('fibrils', rodVS, rodFS), rodTile = prog('fibril tile', rodVS, rodFS);
  // --- the filler as a surface
  const flVS = `layout(location=0) in vec2 p;uniform mat4 uVP;uniform float uS,uZ,uHalf;out vec3 vP;void main(){vec3 w=vec3(p*uHalf,uZ);vP=w;gl_Position=uVP*vec4(w*uS,1.);}`;
  const flFS = GLSL + `in vec3 vP;layout(location=0) out vec4 o;layout(location=1) out vec4 o2;uniform sampler2DArray tN,tC;uniform vec3 uDir;uniform float uS,uFade,uBake,uMT;
void main(){if(uFade<1.&&ign(gl_FragCoord.xy)>uFade)discard;vec2 u=vP.xy/uMT;vec4 c=texture(tC,vec3(u,2.)),nm=texture(tN,vec3(u,2.));vec4 k=nz(vP.xy/512.*4.);vec3 n=normalize(vec3(nm.xy*2.-1.,nm.z)+vec3((k.rg-.5)*1.2,0.));vec3 A=c.rgb*c.rgb*vec3(.62,.50,.46)*(.6+.8*k.b)+.004;
  if(uBake>.5){o=vec4(n.xy*.5+.5,n.z*.5+.5,.17);o2=vec4(sqrt(A/1.6),1.);return;}
  vec3 v=normalize(uDir-vP*uS);o=vec4(litWood(A,n,v,.24,.35,.12,1.),1.);}`;
  const floor = prog('filler', flVS, flFS), floorTile = prog('filler tile', flVS, flFS), sq = mesh([[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], null, 4, gl.TRIANGLE_STRIP);
  // --- the whole tile seen from above, for the wall texture
  const TS = 2048, tFibN = texture(TS, TS, gl.RGBA8, { mips: true, wrap: gl.REPEAT, af: 8 }), tFibC = texture(TS, TS, gl.RGBA8, { mips: true, wrap: gl.REPEAT, af: 8 }), LOW = NANO.floor;
  function bakeTile() {
    const dz = texture(TS, TS, gl.DEPTH_COMPONENT24, { filter: gl.NEAREST }), t = target([tFibN, tFibC], dz); t.bind(); gl.clearColor(.5, .5, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const VP = mat.mul(mat.ortho(TILE / 2, TILE / 2, 1, 60), mat.view([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 30])), u = { uVP: VP, uS: 1, uBake: 1, uFade: 1, uLow: LOW, tN, tC, uNoise: noiseTex, uFrame: 0, uBlend: .62 };
    floorTile.use({ ...u, uZ: LOW, uHalf: TILE / 2, uMT: NANO.MT }); sq.draw(); rodTile.use({ ...u, uAxis: NANO.axis, uNearR: 0, uSwap: 0 });
    for (const c of chunks) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (Math.abs(c.x + i * TILE) < 330 && Math.abs(c.y + j * TILE) < 330) { rodTile.set({ uShift: [i * TILE, j * TILE, 0] }); c.draw(c.count); }
    t.free(); dz.free(); tFibN.mip(); tFibC.mip();
  }
  const near = NANO.rods.map(r => ({ ...r, d: Math.hypot(r.x, r.y), F: NANO.frame(r.rot) })).filter(r => r.d < 64).sort((a, b) => a.d - b.d);
  // how far down a microfibril can be seen depends on how high its neighbours stand
  for (const r of near) { let n = 0, low = 9; for (const q of near) if (q !== r) { const d = Math.hypot(q.x - r.x, q.y - r.y); if (d < 4.6) { n++; low = Math.min(low, q.z); } } r.down = n >= 6 ? low - 2.2 : LOW - 2.2; }
  const stats = { atoms: 0, rods: 0 };
  return { bake() { bakeAtoms(); bakeTile(); }, tFibN, tFibC, stats, near,
    // on: how far the fibrils have replaced the wall texture (0..1)
    draw(cam, U0, on, sees) {
      const nm = cam.d * 1e9, s = 1 / nm; stats.atoms = stats.rods = 0; if (on <= 0) return;
      const look = [cam.dir[0] * nm, cam.dir[1] * nm, cam.dir[2] * nm];
      // atoms replace rods within a circle that depends on how large an atom looks
      const R = clamp(nm * 1.9, 9, 44), full = smooth(41, 22, nm), blend = .62 * smooth(3, 32, nm), swap = full > 0 ? R : 0, common = { ...U0, uS: s, uDir: cam.dir, uLow: LOW, tN, tC };
      rod.use({ ...common, uAxis: NANO.axis, uBake: 0, uFade: on, uNearR: swap, uSwap: full, uBlend: blend }); const reach = Math.min(nm * 2.2 + 40, 900);
      for (const c of chunks) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = c.x + i * TILE, y = c.y + j * TILE; if (Math.hypot(x, y) > reach + 90 || !sees([x * s, y * s, -4 * s], 96 * s)) continue; rod.set({ uShift: [i * TILE, j * TILE, 0] }); (Math.hypot(x - cam.dir[0] * nm, y - cam.dir[1] * nm) > 260 ? c.far : c).draw(c.count); stats.rods += c.count; }
      floor.use({ ...common, uBake: 0, uFade: on, uZ: LOW - .35 * full, uHalf: Math.max(nm * 4, 60), uMT: NANO.MT }); sq.draw();
      if (full > 0) {
        atom.use({ ...common, uFade: full, uMat: 0, uT: U0.uTime, uBlend: blend, uHi: smooth(9.5, 5, nm) });
        for (const r of near) { if (r.d > swap) break; { const h = (r.z - Math.max(r.down, LOW - 2)) / 2; if (!sees([(r.x - NANO.axis[0] * h) * s, (r.y - NANO.axis[1] * h) * s, (r.z - h) * s], (h + 2.2) * s)) continue; } atom.set({ uX: r.F[0], uY: r.F[1], uZ: r.F[2], uO: [r.x, r.y, r.z], uTone: r.tone, uDown: r.down, uMine: r.d < 2.2 && r.z === NANO.target.z ? 1 : 0 }); for (const k of skins) { if (k.i) { const t = (k.i - .5) / SIDES * TAU, c = Math.cos(t), q = Math.sin(t); if (c * V.dot(r.F[0], cam.dir) + q * V.dot(r.F[1], cam.dir) < -.42) continue; } const n = k.upTo(r.down - r.z); if (n) k.m.draw(n); stats.atoms += n; } }
        const M = NANO.MT, lim = Math.min(swap, 20), m = Math.ceil(lim / M) + 1; atom.set({ uX: [1, 0, 0], uY: [0, 1, 0], uZ: [0, 0, 1], uMat: 1, uMine: 0, uTone: 1, uDown: -99 });
        for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) { const x = (i + .5) * M, y = (j + .5) * M; if (Math.hypot(x, y) > lim + M * .7 || !sees([x * s, y * s, LOW * s], M * .75 * s)) continue; atom.set({ uO: [i * M, j * M, LOW] }); fill.draw(fill.count); stats.atoms += fill.count; }
      }
    } };
})();
