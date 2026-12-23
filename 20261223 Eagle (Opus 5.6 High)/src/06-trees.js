// The forest: about 837,000 spruces and larches, each a point with a height, a turn and a tint. Four levels of detail, cross-faded by chance:
// every sub-image throws the dice again, so the average over a frame is a smooth blend and nothing pops.
const TREE = { tile: 160 };
const V_TREE = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=4)in vec3 iP;layout(location=5)in vec4 iQ;
uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uRange;uniform float uDice,uTime;uniform sampler2D tLightHero;out vec3 vP,vN;out vec4 vC;out vec3 vT;
void main(){float h=2.+iQ.x*30.,a=iQ.y*6.2832,s=sin(a),c=cos(a),r=fract(iQ.z*37.7+iQ.y*91.3+uDice);vec3 b=iP-uCam;float d=length(b+vec3(0,h*.5,0))*uRange.z*(1.+.16*(r-.5))*(18./(h+4.));gl_Position=vec4(0,0,2,1);
 if(d<uRange.x||d>=uRange.y){vP=vN=vT=vec3(0);vC=vec4(0);return;}
 float w=h*mix(.86,1.12,fract(iQ.z*7.3));vec3 q=vec3(aP.x*w,aP.y*h,aP.z*w);q.xz=mat2(c,s,-s,c)*q.xz;float sw=sin(uTime*1.1+iP.x*.05+iP.z*.03+iQ.y*4.)*.006*h*aP.y*aP.y;q.x+=sw;
 vP=iP+q;vN=vec3(c*aN.x-s*aN.z,aN.y,s*aN.x+c*aN.z);vC=aC;vT=vec3(iQ.z,iQ.w,texture(tLightHero,iP.xz/${HERO_N * HERO_M}.+.5).w);gl_Position=uVP*vec4(b+q,1.);}`;
const F_TREE = `in vec3 vP,vN;in vec4 vC;in vec3 vT;out vec4 o;${G_COMMON}${G_SHADOW}${G_LIT}
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);float t=vT.x,l=vT.y;vec4 sp=mix(vec4(.021,.042,.018,.010),vec4(.046,.066,.024,.015),fract(t*5.7)),la=mix(vec4(.42,.215,.032,.018),vec4(.30,.25,.042,.024),fract(t*9.1));vec4 c=mix(sp,la,l);c*=.55+.75*vC.x;c=mix(c,vec4(.115,.085,.06,.05),vC.z);
 float ao=vC.y,s=vT.z*cloudShade(vP)*shadowAt(vP,n)*smoothstep(.12,.75,ao);float wrap=sat((dot(n,SUN)+.45)/1.45),thru=pow(sat(dot(-v,SUN)),3.)*.9*(1.-vC.z);
 vec4 amb=SKYC*(.6+.4*n.y)*ao;o=air(c/PI*(SUNC*(wrap*1.15+thru)*s+amb*1.25),vP);}`;
const F_TREESH = `void main(){}`;
function treeMesh(l) {
  const m = new Mesh(), R = Rng(77 + l), prof = y => (.205 * pow(1 - y, .82) + .012) * (y < .16 ? .55 + 2.8 * y : 1);
  const cone = (y0, y1, r0, r1, n, jag, ao) => { const c = m.count; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, k = i % 2 ? 1 : 1 - jag; m.v([cos(a) * r0 * k, y0 + (i % 2 ? -.012 : .012) * (jag ? 1 : 0), sin(a) * r0 * k], nrm([cos(a), .5, sin(a)]), [i % 2 ? 1 : .55, ao * (i % 2 ? 1 : .7), 0]); m.v([cos(a) * r1, y1, sin(a) * r1], nrm([cos(a), .75, sin(a)]), [.35, ao * .45, 0]); if (i < n) { const q = c + i * 2; m.tri(q, q + 1, q + 2); m.tri(q + 2, q + 1, q + 3); } } };
  const trunk = (n, r) => { const c = m.count; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; m.v([cos(a) * r, -.03, sin(a) * r], [cos(a), 0, sin(a)], [.5, .4, 1]); m.v([cos(a) * r * .3, .8, sin(a) * r * .3], [cos(a), 0, sin(a)], [.5, .3, 1]); if (i < n) { const q = c + i * 2; m.tri(q, q + 1, q + 2); m.tri(q + 2, q + 1, q + 3); } } };
  if (l === 0) { trunk(7, .012); for (let k = 0; k < 19; k++) { const y = .09 + .89 * pow(k / 18.6, .93), r = prof(y), n = k > 15 ? 5 : 8, a0 = R() * 7; for (let b = 0; b < n; b++) { const a = a0 + (b + R.r(-.25, .25)) / n * 2 * PI, L = r * R.r(.8, 1.14), dr = L * R.r(.18, .4), wd = L * R.r(.34, .46), y1 = y + R.r(-.012, .012), D = [cos(a), 0, sin(a)], S = [-sin(a), 0, cos(a)], ws = [.12, .75, .42, 1, .45, .6, .0], c = m.count;
        for (let i = 0; i < 7; i++) { const u = i / 6, x = L * (.06 + .94 * u), yy = y1 - dr * pow(u, 1.5) + dr * .5 * smooth(.6, 1, u), w = ws[i] * wd * (1 - .35 * u); for (const q of [-1, 0, 1]) m.v([D[0] * x + S[0] * w * q, yy - abs(q) * w * .42, D[2] * x + S[2] * w * q], nrm([D[0] * (.35 + .5 * u) + S[0] * q * .5, .75, D[2] * (.35 + .5 * u) + S[2] * q * .5]), [.3 + .7 * u * (q ? 1 : .75), clamp((.22 + .78 * u) * (.55 + .5 * y)), 0]); }
        for (let i = 0; i < 6; i++) { const q = c + i * 3; for (const e of [0, 1]) { m.tri(q + e, q + e + 3, q + e + 1); m.tri(q + e + 1, q + e + 3, q + e + 4); } } } } }
  else if (l === 1) { trunk(4, .012); for (let k = 0; k < 9; k++) { const y = .07 + .86 * k / 8.6, r = prof(y) * R.r(.95, 1.12); cone(y - .02, min(1, y + .15), r, r * .12, 12, .42, .5 + .5 * y); } }
  else if (l === 2) for (let k = 0; k < 4; k++) { const y = .05 + .8 * k / 3.6, r = prof(y) * 1.06; cone(y, min(1, y + .33), r, k === 3 ? .002 : r * .25, 8, .35, .45 + .5 * y); }
  else { cone(.03, .5, .185, .10, 5, 0, .55); cone(.42, 1, .125, .003, 5, 0, .95); }
  return m.upload();
}
const growAt = (x, z) => { const n = HERO_N, i = clamp(floor(x / HERO_M + n / 2), 0, n - 1), j = clamp(floor(z / HERO_M + n / 2), 0, n - 1); return (j * n + i) * 4; };
function sowForest(keep = () => 1) {
  const T = TREE.tile, n = Math.ceil(9800 / T), tiles = Array.from({ length: n * n }, () => []), R = Rng(4242), g = 5.4, N = floor(9790 / g);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -4895 + (i + R()) * g, z = -4895 + (j + R()) * g, k = growAt(x, z), f = LAND.grow[k] / 255, r = R(); if (r > f * .92 || f < .03) { if (r < .9996 || f > .3 || LAND.grow[k + 2] > 90) continue; } const y = LAND.hero(x, z); if (y < waterY(x) + 1.5 || y > WL + 900) continue; const kp = keep(x, z, y); if (R() > kp) continue;
    const alt = y - WL, h = (R.r(.55, 1) * lerp(27, 9, smooth(150, 740, alt)) + R.r(-2, 3)) * (.6 + .4 * f) * (kp < 1 ? .7 : 1), la = R() < LAND.grow[k + 1] / 255 ? 1 : 0; tiles[floor((z + 4900) / T) * n + floor((x + 4900) / T)].push([x, y - .3, z, clamp((h - 2) / 30), R(), R(), la]); }
  let c = 0; for (const t of tiles) c += t.length; const b = new ArrayBuffer(c * 16), f = new Float32Array(b), u = new Uint8Array(b); TREE.tiles = []; TREE.list = tiles; c = 0;
  tiles.forEach((t, q) => { if (!t.length) return; let lo = 1e9, hi = -1e9; const s = c; for (const a of t) { f[c * 4] = a[0]; f[c * 4 + 1] = a[1]; f[c * 4 + 2] = a[2]; for (let k = 0; k < 4; k++) u[c * 16 + 12 + k] = round(a[3 + k] * 255); lo = min(lo, a[1]); hi = max(hi, a[1] + 32); c++; } TREE.tiles.push([-4900 + (q % n + .5) * T, (lo + hi) / 2, -4900 + (floor(q / n) + .5) * T, hypot(T * .7071, (hi - lo) / 2), s, t.length]); });
  TREE.n = c; TREE.inst = instBuf(b, 16, [[4, 3, gl.FLOAT, false, 0], [5, 4, gl.UNSIGNED_BYTE, true, 12]]); TREE.m = [0, 1, 2, 3].map(treeMesh); TREE.P = program(V_TREE, F_TREE); TREE.PS = program(V_TREE, F_TREESH);
}
// distances (in metres for an 18 m tree in a view of 1000 pixels per radian) where one level hands over to the next
const LODS = [0, 75, 330, 1150, 5200];
function drawTrees(P, U, cam, planes, k, far = LODS[4]) {
  use(P, U); const L = [];
  for (const t of TREE.tiles) { const x = t[0] - cam[0], y = t[1] - cam[1], z = t[2] - cam[2]; let out = false; for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + (p[3] || 0) < -t[3]) { out = true; break; } if (out) continue; const d = hypot(x, y, z); L.push([d, t]); } L.sort((a, b) => a[0] - b[0]);
  for (let l = 0; l < 4; l++) { const a = LODS[l], b = min(LODS[l + 1], far); if (a >= b) break; let set = false; for (const [d, t] of L) { if ((d + t[3]) * k * 3 < a || (d - t[3]) * k * .55 > b) continue; if (!set) { setU(P, 'uRange', [a, b, k, 0]); set = true; } TREE.m[l].draw(TREE.inst, t[4], t[5]); } }
}
