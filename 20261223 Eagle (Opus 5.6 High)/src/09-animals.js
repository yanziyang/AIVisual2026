// The eagle's own wings and feet, a second eagle, and the marmots.
// ---- feathers: one blade, bent and shaped in the vertex shader, placed hundreds of times ----
const V_FEATHER = `layout(location=0)in vec3 aP;layout(location=4)in vec4 iA;layout(location=5)in vec4 iB;layout(location=6)in vec4 iC;layout(location=7)in vec4 iD;uniform mat4 uVP,uM;out vec3 vP,vN;out vec4 vF,vG;uniform vec3 uCam;
void main(){float x=aP.x,v=aP.z,ty=iC.w;vec3 d=normalize(iB.xyz),n=normalize(iC.xyz-d*dot(iC.xyz,d)),s=cross(d,n);float tip=sqrt(max(0.,1.-pow(max(0.,(v-.80)/.20),2.2)));float w=mix(.45,1.,smoothstep(0.,.22,v))*tip;if(ty>.5){float e=smoothstep(.34,.50,v);w*=mix(1.,.56,e);w*=x>0.?.62:1.12;}else w*=mix(1.,.86,v);
 float a=iD.y*v,ca=cos(a),sa=sin(a);vec3 S=s*ca+n*sa,N=n*ca-s*sa;float L=iA.w,b=iD.x;vec3 p=iA.xyz+d*(v*L*(1.-.25*b*b*v))+n*(b*v*v*L)+S*(x*w*iB.w)+N*((1.-x*x)*.10*iB.w-.02*L*v);vec3 T=normalize(d+n*2.*b*v);N=normalize(N-T*dot(N,T)+S*x*.35);
 vec4 q=uM*vec4(p,1.);vP=q.xyz+uCam;vN=mat3(uM)*N;vF=vec4(x,v,ty,iD.z);vG=vec4(L,iB.w,iD.w,w);gl_Position=uVP*vec4(q.xyz,1.);}`;
const F_FEATHER = `in vec3 vP,vN;in vec4 vF,vG;out vec4 o;${G_COMMON}${G_LAND}${G_LIT}
void main(){float x=vF.x,v=vF.y,sd=vG.z;vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;
 float barb=sin((v*vG.x*900.+abs(x)*vG.y*700.+sd*9.))*.5+.5,shaft=smoothstep(.075,.03,abs(x)*(.6+.4*v)*vG.w/.8),ed=smoothstep(.55,.98,max(abs(x),smoothstep(.72,1.,v)*.98));
 vec4 dark=vec4(.034,.024,.018,.014),mid=vec4(.105,.068,.042,.030),gold=vec4(.235,.150,.078,.054);vec4 c;
 if(vF.z>.5){float bar=smoothstep(.35,.65,sin(v*42.+sin(x*3.+sd*20.)*1.2+sd*6.)*.5+.5);vec4 base=mix(vec4(.135,.115,.098,.083),vec4(.066,.052,.042,.034),bar);c=mix(base,dark,smoothstep(.30,.52,v+.06*x));}
 else{c=mix(mid,dark,.35+.5*fract(sd*7.7));c=mix(c,gold,ed*(.35+.6*vF.w));}
 c*=.80+.35*barb*.6;c=mix(c,vec4(.30,.24,.18,.14),shaft*.55);float s=cloudShade(vP),th=pow(sat(dot(-V,SUN)*.5+.5),2.)*sat(-dot(vN,SUN)*sign(dot(vN,V)));
 vec4 r=lit(c,n,s,.85)+c/PI*SUNC*s*.55*th;vec3 h=normalize(V+SUN);r+=SUNC*s*.012*pow(sat(dot(n,h)),14.);o=r;}`;
// wing of a golden eagle in body space: x to the right, y up, z back; half span about 1.05 m. o: spread 0..1, up (dihedral), sweep, flap, splay, bend
function wing(out, sd, o, S = [.085, 0, .06]) {
  const f = o.spread, R = Rng(5), el = lerp(1.0, .30, f), wr = lerp(-1.25, -.42, f), A = .20, B = .25, C = .15;     // arm bones: back, forward, outward
  const plane = (x, z, y = 0) => { const X = x, r = o.up + o.flap; return [sd * (S[0] + X * cos(r) - y * sin(r)), S[1] + X * sin(r) + X * X * o.bow + y * cos(r), S[2] + z - X * o.fwd]; }, dirOf_ = (a, lift = 0) => { const r = o.up + o.flap; return nrm([sd * sin(a) * cos(r), sin(a) * sin(r) + lift, cos(a) - sin(a) * o.fwd]); };
  const E = [sin(PI / 2 - el + .15) * A * lerp(.35, 1, f), A * sin(el)], W_ = [E[0] + B * lerp(.25, .93, f), E[1] - B * lerp(.95, .42, f)], Hd = [W_[0] + C * lerp(.12, .97, f), W_[1] + C * lerp(.95, .05, f)], N = nrm([-sd * sin(o.up + o.flap), cos(o.up + o.flap), o.twist || 0]);
  const put = (p, a, L, w, ty, bend, tw, gold, y = 0, lift = 0) => { const P = plane(p[0], p[1], y), D = dirOf_(a, lift); out.push(P[0], P[1], P[2], L, D[0], D[1], D[2], w, N[0], N[1], N[2], ty, bend, tw * sd, gold, R()); };
  // ten primaries fan out from the hand, the outer ones as separate fingers
  for (let i = 0; i < 10; i++) { const u = i / 9, p = [lerp(W_[0], Hd[0], u), lerp(W_[1], Hd[1], u)], a = lerp(lerp(.02, .22, f), lerp(.10, 1.62 + o.splay * .12, f), pow(u, .9)), L = [.40, .44, .48, .52, .555, .585, .60, .59, .55, .47][i]; put(p, a, L, lerp(.036, .040, u), 1, (.05 + .15 * u) * o.bend, -.25 * u, 0, -.004 + .0022 * i, o.splay * .05 * (i % 2 ? 1 : .4) * u); }
  for (let i = 0; i < 15; i++) { const u = i / 14, p = [lerp(W_[0], E[0] - .10 * f, u), lerp(W_[1], E[1] * .8, u)], a = lerp(.20 * f + .02, -.10, u); put(p, a, lerp(.385, .33, u), .036, 0, .02 * o.bend, 0, .12, -.004); }
  // rows of coverts on the upper and lower side
  for (const [row, L, w, y, g] of [[0, .20, .030, .008, .35], [1, .13, .026, .014, .6], [2, .085, .022, .019, .8], [3, .055, .018, .021, .95], [0, .19, .030, -.012, .3], [1, .11, .026, -.018, .55], [2, .06, .02, -.02, .75]]) for (let i = 0; i < 26; i++) { const u = (i + .5 * (row & 1)) / 25, arm = u < .62, q = arm ? u / .62 : (u - .62) / .38, p = arm ? (q < .42 ? [lerp(0, E[0], q / .42), lerp(0, E[1], q / .42)] : [lerp(E[0], W_[0], (q - .42) / .58), lerp(E[1], W_[1], (q - .42) / .58)]) : [lerp(W_[0], Hd[0] + .03 * f, q), lerp(W_[1], Hd[1], q)], back = [.035, .02, .006, -.012][row]; put([p[0], p[1] + back], arm ? lerp(-.12, .22, u) * f : lerp(.22, 1.15, q) * f, L * R.r(.9, 1.1) * (arm ? 1 : lerp(1.05, .8, q)), w, 0, -.10 * Math.sign(y), 0, g, y * (arm ? 1 : .7)); }
}
function tail(out, o) { const R = Rng(8); for (let i = 0; i < 12; i++) { const a = (i - 5.5) / 5.5, k = a * o.fan, D = nrm([sin(k), -.04 + o.pitch, cos(k)]); out.push(a * .035, .005 - abs(a) * .006, .56, .33, D[0], D[1], D[2], .036, 0, 1, 0, i === 0 || i === 11 ? 0 : 0, -.03, 0, .05, R()); } for (let i = 0; i < 10; i++) { const a = (i - 4.5) / 4.5; out.push(a * .05, .025, .46, .17, sin(a * .5), -.03, cos(a * .5), .034, 0, 1, 0, 0, 0, 0, .6, R()); } }
const FEA = { buf: new Float32Array(16 * 900) };
function drawFeathers(list, M, U) { const n = list.length / 16; FEA.buf.set(list); gl.bindBuffer(gl.ARRAY_BUFFER, FEA.inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, FEA.buf, 0, list.length); use(FEA.P, U, { uM: M }); FEA.mesh.draw(FEA.inst, 0, n); }

// ---- solid bodies from distance formulas, turned into triangles with surface nets ----
const sEll = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = hypot(x, y, z), g = hypot(x / r[0], y / r[1], z / r[2]); return k < 1e-6 ? -min(...r) : k * (k - 1) / g; };
const sCap = (p, a, b, ra, rb) => { const d = sub(b, a), q = sub(p, a), h = clamp(dot(q, d) / dot(d, d)); return len3(sub(q, mul(d, h))) - lerp(ra, rb, h); }, smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
function solid(f, lo, hi, cell, paint) {
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / cell) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i, P = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(P(i, j, k));
  const id = new Int32Array(nx * ny * nz).fill(-1), M = new Mesh(), e = cell * .5; for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let s = [0, 0, 0], c = 0; for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a >> b & 1)) { const q = a | 1 << b, u = D[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], v = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (u < 0 !== v < 0) { const t = u / (u - v); s[0] += lerp(a & 1, q & 1, t); s[1] += lerp(a >> 1 & 1, q >> 1 & 1, t); s[2] += lerp(a >> 2, q >> 2, t); c++; } } if (!c) continue; const p = [lo[0] + (i + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell], N = nrm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]); const [c0, ex] = paint(p, N); id[at(i, j, k)] = M.v(p, N, c0, ex); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[at(i, j, k)] < 0; for (const [d, q] of [[[1, 0, 0], [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]]], [[0, 1, 0], [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]]], [[0, 0, 1], [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]]]]) if (a !== D[at(i + d[0], j + d[1], k + d[2])] < 0) { const v = q.map(o => id[at(i + o[0], j + o[1], k + o[2])]); if (v.some(x => x < 0)) continue; M.tri(v[0], v[1], v[2]); M.tri(v[0], v[2], v[3]); } }
  return M.upload();
}
// extra channel e: x fur length, y shine (eyes, claws, bill), z how far the fur leans
const V_FUR = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;uniform mat4 uVP,uM;uniform vec3 uCam;uniform float uShell,uFur;uniform vec3 uComb;out vec3 vP,vN,vO;out vec4 vC,vE;
void main(){vec3 n=aN.xyz,lean=normalize(uComb-n*dot(uComb,n)*.92+1e-4);vec3 p=aP+(n+lean*uShell*1.1)*uShell*uFur*aE.x;vec4 q=uM*vec4(p,1.);vP=q.xyz+uCam;vN=normalize(mat3(uM)*n);vO=aP-lean*uShell*uFur*.8*aE.x;vC=aC;vE=aE;gl_Position=uVP*vec4(q.xyz,1.);}`;
const F_FUR = `in vec3 vP,vN,vO;in vec4 vC,vE;out vec4 o;${G_COMMON}${G_LAND}${G_GROUND}${G_SHADOW}${G_LIT}uniform float uShell,uFur,uHair,uVio;uniform vec3 uCell;
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);vec3 q=vO*uHair*uCell,g=floor(q);float h=hash1(g);if(uShell>0.){vec3 f=fract(q)-.5;if(vE.x<.03||h<uShell*.92+.05||dot(f,f)>.30*(1.25-uShell))discard;}
 vec4 c=vec4(vC.rgb*vC.rgb,vC.b*vC.b*uVio);c*=.72+.5*h;float tip=uFur>0.?uShell:.6,ao=mix(.34,1.,tip);ao=mix(1.,ao,step(.03,vE.x));c=mix(c,c*vec4(1.7,1.6,1.4,1.3)+.02,tip*tip*.5*vE.x);
 vec4 L,G;maps(vP.xz,L,G);float s=L.w*cloudShade(vP)*shadowAt(vP,n);float wr=sat((dot(n,SUN)+.25)/1.25);vec4 r=c/PI*(SUNC*wr*s*ao+SKYC*(.6+.4*n.y)*ao*1.25);float rim=pow(1.-sat(dot(n,v)),3.)*sat(dot(-v,SUN)*.6+.5)*vE.x;r+=c*SUNC*s*rim*.5;
 vec3 hh=normalize(v+SUN);r+=SUNC*s*vE.y*(.9*pow(sat(dot(n,hh)),260.)*5.+.002)+vE.y*.10*texture(tHaze,dome(reflect(-v,n)))*(.03+.97*pow(1.-sat(dot(n,v)),5.));o=air(r,vP);}`;
const ANI = {};
function makeMarmot() {
  // metres; stands at the origin facing -z. Body about 50 cm plus tail
  const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), back = [.50, .42, .33], belly = [.66, .52, .36], dark = [.22, .18, .16], pale = [.74, .66, .56], nz = (p, k) => fbm3(p[0] * k, p[1] * k, p[2] * k, 3), sq = c => [...c, 1];
  const hips = p => { const q = [abs(p[0]), p[1], p[2]]; return smin(smin(sEll(p, [0, .125, .105], [.108, .122, .140]), sCap(q, [.065, .10, .13], [.075, .025, .09], .058, .026), .06), sCap(q, [.075, .022, .10], [.075, .018, .025], .024, .018), .03); };
  const tailF = p => sCap(p, [0, .10, .22], [0, .05, .40], .035, .030), torso = p => { const q = [abs(p[0]), p[1], p[2]]; return smin(smin(sEll(p, [0, .135, .035], [.100, .108, .175]), sEll(p, [0, .145, -.12], [.075, .078, .11]), .08), sCap(q, [.055, .10, -.12], [.058, .06, -.15], .04, .03), .05); };
  const fore = p => smin(sCap(p, [0, 0, 0], [0, -.07, -.015], .026, .018), sCap(p, [0, -.075, -.015], [0, -.082, -.05], .016, .012), .02), head = p => { const q = [abs(p[0]), p[1], p[2]]; let d = smin(sEll(p, [0, .01, -.03], [.056, .054, .072]), sEll(p, [0, -.010, -.098], [.031, .029, .040]), .045); d = smin(d, sEll(q, [.034, -.016, -.055], [.028, .028, .036]), .03); d = smin(d, sEll(q, [.045, .048, .008], [.015, .018, .008]), .012); d = smin(d, sEll(p, [0, -.02, .05], [.055, .06, .06]), .06); return d; };
  const paws = c => c, body = (p, N) => { let c = mixc(back, belly, smooth(.1, -.6, N[1] + .3 * (nz(p, 30) - .5))); c = mixc(c, dark, .45 * smooth(.5, .7, nz(p, 22))); return [sq(c), [1, 0, 0]]; };
  const hipC = (p, N) => { let [c, e] = body(p, N); const f = smooth(-.05, -.75, N[2]) * smooth(.12, .02, p[2]); c = sq(mixc(c, belly, f * .9)); e = [smooth(.0, .05, p[1]) * .9 + .1, 0, 0]; return [c, e]; };
  ANI.mar = { hips: solid(hips, [-.15, -.02, -.08], [.15, .27, .29], .009, hipC), tail: solid(tailF, [-.06, .0, .16], [.06, .16, .46], .009, (p) => [sq(mixc(back, dark, smooth(.26, .38, p[2]))), [1, 0, 0]]), torso: solid(torso, [-.13, .01, -.26], [.13, .27, .21], .009, body), fore: solid(fore, [-.04, -.11, -.08], [.04, .04, .04], .006, p => [sq(mixc(belly, pale, .3)), [.35, 0, 0]]),
    head: solid(head, [-.08, -.09, -.16], [.08, .09, .13], .0055, (p, N) => { let c = mixc(back, dark, smooth(.0, .05, p[1]) * .75); c = mixc(c, pale, smooth(-.098, -.120, p[2]) * .8); c = mixc(c, belly, smooth(-.01, -.04, p[1])); const nose = hypot(p[0], p[1] + .004, (p[2] + .136) * .8) < .012, q = hypot(p[0] < 0 ? p[0] + .0475 : p[0] - .0475, p[1] - .020, p[2] + .066); let f = [.55 * smooth(.014, .034, q) * smooth(-.142, -.11, p[2]) + .08, 0, 0]; if (nose) { c = [.10, .08, .08]; f = [0, .5, 0]; } return [sq(c), f]; }),
    eye: solid(p => sEll([abs(p[0]), p[1], p[2]], [.0475, .020, -.066], [.0115, .0125, .0125]), [-.066, 0, -.085], [.066, .04, -.045], .003, () => [[.06, .045, .04, 1], [0, 1, 0]]), teeth: solid(p => sEll([abs(p[0]), p[1], p[2]], [.0045, -.032, -.124], [.004, .010, .003]), [-.015, -.05, -.135], [.015, -.015, -.112], .002, () => [[.92, .80, .55, 1], [0, .2, 0]]) };
}
// stand: 0 on all fours .. 1 upright; nod, turn: head; run: gait phase; call: mouth. Returns [mesh, matrix, fur length, hairs per metre]
function marmotParts(M, o) {
  const m = ANI.mar, st = o.stand || 0, a = -st * 1.18, piv = [0, .10, .13], T = M4.mul(M, M4.mul(M4.t(0, st * .015, 0), M4.mul(M4.t(...piv), M4.mul(M4.trs([0, 0, 0], 0, -a), M4.t(...mul(piv, -1)))))), out = [], g = o.run, hop = g != null ? sin(g) : 0, F = .024, D = 420; const Hh = g != null ? M4.mul(M, M4.trs([0, .02 + .03 * hop, 0], 0, .16 * cos(g))) : M;
  out.push([m.hips, Hh, F, D, [0, lerp(-.35, -1, st), lerp(1, .5, st)]], [m.tail, M4.mul(Hh, M4.mul(M4.t(0, .1, .22), M4.mul(M4.trs([0, 0, 0], (o.wag || 0) * .3, -(o.tail ?? .1)), M4.t(0, -.1, -.22)))), F * 1.2, D], [m.torso, g != null ? M4.mul(M, M4.trs([0, .02 + .03 * sin(g + .9), 0], 0, -.14 * cos(g + .6))) : T, F, D]);
  const TT = g != null ? out[2][1] : T; for (const s of [-1, 1]) { const sw = g != null ? .9 * sin(g + (s > 0 ? .35 : 0) + 1.2) : 0; out.push([m.fore, M4.mul(TT, M4.trs([s * .058, .088, -.145], 0, lerp(sw, .35 + .12 * s, st), s * .12 * st)), F * .8, D]); }
  const Hd = M4.mul(TT, M4.trs([0, lerp(.185, .175, st), -.225], o.turn || 0, (st * -1.12) + (o.nod || 0), 0)); out.push([m.head, Hd, F * .75, D * 1.15], [m.eye, Hd, 0, D], [m.teeth, Hd, 0, D]); return out;
}
function drawFur(parts, U, shells, vio = .8) { const P = use(ANI.PF, U, { uVio: vio }); for (const [mesh, M, fur, hair, comb, cell] of parts) { setU(P, 'uCell', cell || [1, 1, 1]); setU(P, 'uComb', comb || [0, -.35, 1]); setU(P, 'uM', rel(M, U.uCam)); setU(P, 'uHair', hair); const n = fur ? shells : 0; setU(P, 'uFur', n ? fur : 0); for (let i = 0; i <= n; i++) { setU(P, 'uShell', n ? i / n : 0); mesh.draw(); } } }
const rel = (M, c) => { const o = new Float32Array(M); o[12] -= c[0]; o[13] -= c[1]; o[14] -= c[2]; return o; };

// ---- the second eagle: body and head as solids, feathers for wings and tail ----
function makeEagle() {
  const br = [.27, .205, .165], gold = [.62, .455, .275], mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), bodyF = p => { let d = smin(sEll(p, [0, -.015, .22], [.085, .085, .24]), sEll(p, [0, .0, .05], [.062, .062, .13]), .09); d = smin(d, sEll(p, [0, .012, -.06], [.040, .040, .062]), .06); return smin(d, sEll(p, [0, -.005, .47], [.05, .03, .12]), .08); };
  const bill = p => max(smin(sEll(p, [0, .008, -.118], [.013, .017, .028]), sCap(p, [0, .010, -.135], [0, -.012, -.150], .010, .003), .01), -9);
  ANI.eagle = { body: solid(bodyF, [-.12, -.14, -.16], [.12, .12, .62], .014, (p, N) => { let c = mixc(br, gold, smooth(.10, -.04, p[2]) * smooth(-.4, .3, N[1]) * .95); c = mixc(c, gold, .35 * smooth(.45, .65, fbm3(p[0] * 26, p[1] * 26, p[2] * 14, 3))); return [[...c, 1], [.5, 0, 0]]; }), bill: solid(bill, [-.03, -.03, -.16], [.03, .035, -.08], .004, p => [p[2] > -.122 ? [.86, .66, .12, 1] : [.16, .15, .17, 1], [0, .5, 0]]) };
  // foot: feathered leg, four scaly toes, black claws. Origin at the ankle, toes forward (-z), claws down
  const toes = [[-.56, .94], [0, 1.1], [.56, .94], [PI, .74]], claw = [], toe = p => { let d = sEll(p, [0, -.010, 0], [.019, .016, .021]); for (const [a, l] of toes) { const D = [sin(a), 0, -cos(a)], k = .086 * l, at = (u, y) => add(mul(D, u), [0, y, 0]), A = at(.010, -.010), J = at(k * .5, -.004), B = at(k * .78, -.012), C = at(k, -.030), u = dot(p, D); d = smin(d, min(sCap(p, A, J, .0118, .0108), min(sCap(p, J, B, .0110, .0102), sCap(p, B, C, .0104, .0082))) + (u > .02 ? .0007 * abs(sin(u * 430)) : 0), .006); if (claw.length < 4) claw.push([C, D]); } return d; };
  const legF = p => smin(sCap(p, [0, .012, .004], [0, .15, .02], .015, .022), sCap(p, [0, .15, .02], [0, .27, .06], .025, .046), .03), cl = p => { let d = 9; for (const [C, D] of claw.slice(0, 4)) { const b = D[2] > 0 ? 1.25 : 1; let q = C, r = .0085; for (let i = 1; i <= 4; i++) { const u = i / 4, n = add(add(C, D, .026 * b * sin(u * 1.5)), [0, -.040 * b * u, 0]); if (i > 2) n[0] -= D[0] * .006, n[2] -= D[2] * .006; const r2 = .0085 * (1 - u * .9); d = smin(d, sCap(p, q, n, r, r2), .003); q = n; r = r2; } } return d; };
  toe([0, 0, 0]); ANI.foot = { toe: solid(toe, [-.10, -.06, -.12], [.10, .03, .09], .0032, p => { const w = fbm3(p[0] * 90, p[1] * 90, p[2] * 90, 2); return [[.56 + .10 * w, .455 + .08 * w, .25 + .06 * w, 1], [0, .022, 0]]; }), leg: solid(legF, [-.08, -.02, -.05], [.08, .34, .17], .009, p => [[.27, .215, .175, 1], [1, 0, 0]]), claw: solid(cl, [-.11, -.11, -.15], [.11, -.015, .13], .0034, () => [[.10, .09, .095, 1], [0, .22, 0]]) };
}
const eagleParts = M => [[ANI.eagle.body, M, .016, 150], [ANI.eagle.bill, M, 0, 100]], footParts = (M, leg) => [[ANI.foot.leg, leg, .011, 330, [0, -1, .1], [1, .11, .8]], [ANI.foot.toe, M, 0, 100], [ANI.foot.claw, M, 0, 100]];
const WING0 = { spread: 1, up: .10, flap: 0, bow: .05, fwd: .16, splay: 1, bend: 1, twist: 0 };
// what is on stage; the film sets these before every sub-image
const STAGE = { marmots: [], birds: [], own: null, feet: null };
function initActors() {
  const m = new Mesh(); for (let j = 0; j <= 12; j++) for (let i = 0; i <= 4; i++) m.v([i / 2 - 1, 0, j / 12], [0, 1, 0]); for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) { const k = j * 5 + i; m.tri(k, k + 1, k + 5); m.tri(k + 1, k + 6, k + 5); } FEA.mesh = m.upload(); FEA.P = program(V_FEATHER, F_FEATHER); FEA.inst = instBuf(FEA.buf, 64, [[4, 4, gl.FLOAT, false, 0], [5, 4, gl.FLOAT, false, 16], [6, 4, gl.FLOAT, false, 32], [7, 4, gl.FLOAT, false, 48]], gl.DYNAMIC_DRAW);
  ANI.PF = program(V_FUR, F_FUR); ANI.PFS = program(V_FUR, 'in vec4 vE;void main(){}'); makeMarmot(); makeEagle(); initProps();
  SCENE.push({
    shadow(U, half) { if (half > 300) return; const P = use(ANI.PFS, U, { uShell: .5, uFur: .02 }); for (const o of STAGE.marmots) for (const [mesh, M] of marmotParts(o.M, o)) { setU(P, 'uM', rel(M, U.uCam)); mesh.draw(); } },
    draw(U, F, c, t, pl, k) {
      for (const o of STAGE.marmots) { const v = sub(M4.pos(o.M), c.p); if (pl.some(p => dot(p, v) < -.8)) continue; const e = len3(v) * k; if (e > 900) continue; drawFur(marmotParts(o.M, o), U, e < 4 ? 18 : e < 9 ? 10 : e < 25 ? 5 : 0); }
      for (const o of STAGE.birds) { const v = sub(M4.pos(o.M), c.p); if (pl.some(p => dot(p, v) < -1.5)) continue; const l = []; wing(l, 1, { ...WING0, ...o.wing }); wing(l, -1, { ...WING0, ...o.wing, ...o.left }); tail(l, { fan: o.fan ?? .45, pitch: 0 }); drawFeathers(l, rel(o.M, c.p), U); drawFur(eagleParts(o.M), U, 4, .7); }
    },
    // the bird's own body: drawn last, in front of everything, with a near plane of 2 cm
    last(U, F, c, t, pl, k) {
      if (!STAGE.own && !STAGE.feet) return; gl.clear(gl.DEPTH_BUFFER_BIT); const n = .02, B = camB(c), VP = M4.mul(M4.frustum(F.L * n, F.R * n, F.B * n, F.T * n, n, 20), viewM(F.r, F.u, F.f)), U2 = { ...U, uVP: VP }, Hm = M4.basis(B.r, B.u, mul(B.f, -1), [0, 0, 0]);
      if (STAGE.own) { const o = STAGE.own, l = []; wing(l, 1, { ...WING0, ...o, ...o.right }); wing(l, -1, { ...WING0, ...o, ...o.left }); drawFeathers(l, M4.mul(Hm, M4.trs([o.dx || 0, -.075, o.back ?? .20], 0, o.pitch || 0, o.roll || 0)), U2); }
      if (STAGE.feet) for (const pair of STAGE.feet) { const [P, L] = pair.map(M => { const P = M4.mul(Hm, M); P[12] += c.p[0]; P[13] += c.p[1]; P[14] += c.p[2]; return P; }); drawFur(footParts(P, L), U2, 36, .5); }
    }
  });
}
