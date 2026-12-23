// From the world to the eye. The world is drawn flat into one to four "faces"; a last step bends them into the field of view of the eagle,
// opens the lens of sharpness, turns four colour bands into three, and closes the eyelids.
const VW = {}; const FW = 2432, FH = 1536;
function initView() {
  VW.near = shadowMap(2048); VW.mid = shadowMap(2048);
  VW.ey = [[FW, FH], [1100, 1800], [1100, 1800], [1200, 1200], [1200, 1200]].map(([w, h]) => target(w, h, gl.RGBA16F, true));
  VW.acc = target(W, H, gl.RGBA32F); VW.out = target(W, H, gl.RGBA8); VW.b1 = target(W / 4, H / 4, gl.RGBA16F); VW.b2 = target(W / 4, H / 4, gl.RGBA16F); VW.txt = tex2(W, H, gl.RGBA8); VW.C = program(FSQ, F_EYE); VW.F = program(FSQ, F_FINAL); VW.B = program(FSQ, F_BLUR);
}
// rows of the camera matrix from its axes
const viewM = (r, u, f) => new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
const F_EYE = `in vec2 uv;out vec4 o;uniform sampler2D tA,tB,tC,tL,tK;uniform vec4 uFrA,uFrB,uFrC,uFrL,uFrK,uCrA,uCrB,uCrC,uCrL,uCrK;uniform mat3 uRA,uRB,uRC,uRL,uRK;uniform int uWideN,uLensN;uniform vec4 uFov,uLens,uSoft;uniform float uW,uTime;
vec2 at(mat3 R,vec4 F,vec3 d,out float e){vec3 q=d*R;vec2 s=q.xy/max(-q.z,.02),t=(s-F.xz)/(F.yw-F.xz);vec2 b=min(t,1.-t);e=q.z<-.02?min(b.x,b.y):0.;return t;}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 vn2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 r=vec2(0);for(int k=0;k<4;k++){vec2 g=vec2(k&1,k>>1),w=mix(1.-f,f,g);r+=w.x*w.y*(vec2(h1(i+g),h1(i+g+71.3))-.5);}return r;}
void main(){vec2 s=uv*2.-1.;const vec2 asp=vec2(16./9.,1.);float mag=1.;
 // lens of sharpness: even magnification in the middle, squeezed back to normal size at the rim
 if(uLens.w>1.001){vec2 v=(s-uLens.xy)*asp;float r=length(v)/uLens.z;if(r<1.){float k=smoothstep(.42,1.,r);k*=k;s=uLens.xy+v/asp*mix(1./uLens.w,1.,k);mag=mix(uLens.w,1.,k);}}
 // flat picture for narrow views, bent round the head for wide ones
 float tx=tan(min(uFov.x,1.02)),ct=cos(uFov.w),st=sin(uFov.w);vec3 f=vec3(s.x*tx,s.y*tx*.5625,-1.);f=normalize(vec3(f.x,f.y*ct-f.z*st*1.,f.y*st+f.z*ct));f=normalize(vec3(s.x*tx,s.y*tx*.5625*ct+st,s.y*tx*.5625*st-ct));
 float lo=s.x*uFov.x,la=s.y*uFov.y+uFov.w;vec3 d=normalize(mix(f,vec3(sin(lo)*cos(la),sin(la),-cos(lo)*cos(la)),uFov.z));
 vec4 c=vec4(0);float e,k,w=0.;vec2 t;
 if(uLensN>1){t=at(uRK,uFrK,d,e);k=smoothstep(0.,.12,e);if(k>0.){vec2 px=1./(uFrK.yw-uFrK.xz);t+=vn2(vec2(t*7.)+vec2(uTime*2.6,-uTime*1.1))*uSoft.z*px;vec4 q=vec4(0);for(int i=0;i<4;i++){float a=(float(i)+h1(gl_FragCoord.xy+uSoft.w*91.))*1.5708+uSoft.w*6.2832,r=sqrt(-2.*log(max(.03,fract(uSoft.w*7.31+float(i)*.25+h1(gl_FragCoord.yx+uSoft.w*37.)*.25))));q+=texture(tK,(t+vec2(cos(a),sin(a))*r*uSoft.x*px)*uCrK.xy);}c+=q*.25*k;w=k;}}
 if(uLensN>0&&w<1.){t=at(uRL,uFrL,d,e);k=smoothstep(0.,.12,e)*(1.-w);if(k>0.){c+=texture(tL,t*uCrL.xy)*k;w+=k;}}
 if(w<1.){vec4 b=vec4(0);float bw=0.;t=at(uRA,uFrA,d,e);k=smoothstep(0.,.03,e)+(e>0.?1e-4:0.);b+=texture(tA,t*uCrA.xy)*k;bw+=k;if(uWideN>1){t=at(uRB,uFrB,d,e);k=smoothstep(0.,.03,e)+(e>0.?1e-4:0.);b+=texture(tB,t*uCrB.xy)*k;bw+=k;t=at(uRC,uFrC,d,e);k=smoothstep(0.,.03,e)+(e>0.?1e-4:0.);b+=texture(tC,t*uCrC.xy)*k;bw+=k;}c+=b/max(bw,1e-4)*(1.-w);}
 o=min(c,vec4(90.))*uW;}`;
const F_BLUR = `in vec2 uv;out vec4 o;uniform sampler2D tA;uniform vec2 uD;uniform float uCut;void main(){vec4 c=vec4(0);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/28.);vec4 t=texture(tA,uv+uD*float(i));if(uCut>0.)t=max(t-uCut,0.)*min(1.,6./max(t.g,1e-3));c+=t*k;w+=k;}o=c/w;}`;
// four bands to three. eye = 0: a human eye (violet hardly counts). eye = 1: violet gets a hue of its own and the bands are set further apart
const F_FINAL = `in vec2 uv;out vec4 o;uniform sampler2D tA,tG,tT;uniform float uExp,uEye,uLid,uLow,uTxt,uFade,uBrow,uWide,uSeed;uniform vec4 uLens,uFov;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
vec3 agx(vec3 v){v=mat3(.842479,.0423282,.0423757,.0784336,.878468,.0784336,.0792237,.0791661,.879142)*v;v=clamp((log2(max(v,1e-6))+12.47393)/16.5,0.,1.);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(v,vec3(1.34));v=l+1.32*(v-l)*1.;v=mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989612,1.15107)*v;return clamp(v,0.,1.);}
void main(){vec4 c=texture(tA,uv)+texture(tG,uv)*.05;vec2 s=uv*2.-1.,asp=vec2(16./9.,1.);
 float len=uLens.w>1.001?smoothstep(1.,.25,length((s-uLens.xy)*asp)/uLens.z)*smoothstep(1.,3.,uLens.w):0.;
 // white balance: a grey card in the sun looks grey to either eye
 c*=vec4(.90,1.,1.23,1.80);
 vec3 hum=c.rgb;float L=c.r*.5+c.g*.5,v=c.a-c.b;
 vec3 eg=c.rgb+max(v,0.)*vec3(.21,-.025,.12)+min(v,0.)*vec3(-.30,-.05,.28);eg=mix(vec3(L),eg,1.16);
 // the orange-yellow oil drops around the central fovea hold back blue haze
 eg=mix(eg,eg*vec3(1.05,1.03,.86)-vec3(.0,.012,.05)*L,len*.8);c.rgb=mix(hum,max(eg,0.),uEye);
 vec3 r=agx(c.rgb*uExp);
 // edge of the visual field: soft, with the brow ridge above
 float bx=smoothstep(1.02,.93,abs(s.x)+.05*(s.y*s.y)),brow=smoothstep(.98,.80,s.y+.30*pow(abs(s.x),2.2)-.05);r*=mix(1.,bx,uWide)*mix(1.,mix(.02,1.,brow),uBrow);r*=1.-.16*dot(s*vec2(.8,.7),s*vec2(.8,.7));
 // third eyelid: a milky skin that slides outwards from the bill on both sides
 if(uLid>0.){float e=uLid*1.25,x=abs(s.x)+.10*s.y*s.y-.05*s.y;float k=smoothstep(e,e-.10,x);float ve=.5+.5*vn(vec2(x*7.-uLid*3.,s.y*5.+sign(s.x)*9.));vec3 m=mix(vec3(.60,.57,.55),vec3(.44,.38,.37),ve*.6+.25*vn(s*vec2(30.,8.)));vec3 bl=pow(max(texture(tG,uv).rgb,0.)*uExp*.55/(1.+texture(tG,uv).rgb*uExp*.55),vec3(.4545));r=mix(r,mix(m*(.35+.75*bl),bl,.42),k*.93);r*=1.-.45*exp(-pow((x-e+.02)/.022,2.))*step(.001,uLid)*smoothstep(1.2,1.1,x);}
 // lower lid rises when the bird closes its eye to rest
 if(uLow>0.){float y=s.y*.5+.5,e=uLow*1.18-.06-.06*(1.-s.x*s.x)*(1.-uLow);r=mix(vec3(.105,.026,.012)*(.75+.5*(1.-y))*(.8+.4*vn(s*2.+3.)),r,smoothstep(e-.07,e+.05,y));}
 vec4 t=texture(tT,vec2(uv.x,1.-uv.y));r=r*(1.-uFade);r=mix(r*(1.-t.a*uTxt*.0),r+t.rgb*uTxt,1.);
 r+=(h1(gl_FragCoord.xy+uSeed*17.3)-.5)*1.6/255.;o=vec4(r,1.);}`;

// a face: axes, tangent extents, pixels
function face(B, yaw, pitch, l, r, b, t, w, h) { const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), comb = (x, y, z) => add(add(mul(B.r, x), B.u, y), B.f, z), f = comb(sy * cp, sp, cy * cp), rr = comb(cy, 0, -sy), u = comb(-sy * sp, cp, -cy * sp); return { r: rr, u, f, L: l, R: r, B: b, T: t, w: round(w), h: round(h), loc: [cy, 0, sy, -sy * sp, cp, cy * sp, -sy * cp, -sp, cy * cp] }; }
// planes through the eye, for culling
const planesOf = F => [add(F.r, F.f, -F.L), add(mul(F.r, -1), F.f, F.R), add(F.u, F.f, -F.B), add(mul(F.u, -1), F.f, F.T)].map(nrm).concat([F.f]);
// the same bending as in F_EYE, on the processor
const panoK = fov => smooth(1.35, 2.2, fov);
function dirOf(c, x, y) { const a = c.fov / 2, b = c.vfov / 2, T = c.tilt || 0, k = panoK(c.fov), tx = tan(min(a, 1.02)), ct = cos(T), st = sin(T), f = nrm([x * tx, y * tx * .5625 * ct + st, y * tx * .5625 * st - ct]), lo = x * a, la = y * b + T; return nrm([lerp(f[0], sin(lo) * cos(la), k), lerp(f[1], sin(la), k), lerp(f[2], -cos(lo) * cos(la), k)]); }
const lensSrc = (L, r) => { let k = smooth(.42, 1, r); k *= k; return r * lerp(1 / L[3], 1, k); };
function boundFace(B, yaw, pitch, pts, w, h, m = .012) { const F = face(B, yaw, pitch, -1, 1, -1, 1, w, h), q = F.loc; let l = 9, r = -9, b = 9, t = -9; for (const d of pts) { const z = -(q[6] * d[0] + q[7] * d[1] + q[8] * d[2]), x = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / max(z, .05), y = (q[3] * d[0] + q[4] * d[1] + q[5] * d[2]) / max(z, .05); l = min(l, x); r = max(r, x); b = min(b, y); t = max(t, y); } const e = (r - l) * m, g = (t - b) * m; F.L = l - e; F.R = r + e; F.B = b - g; F.T = t + g; return F; }
function facesFor(c, B) {
  const out = [], S = VW.scale || 1, T = c.tilt || 0, grid = (x0, x1) => { const p = []; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 12; i++) p.push(dirOf(c, lerp(x0, x1, i / 12), j / 4 - 1)); return p; };
  if (c.fov < 2.0) { const F = boundFace(B, 0, T, grid(-1, 1), FW, FH), k = W / 2 / (panoK(c.fov) > 0 ? c.fov / 2 : tan(c.fov / 2)) * 1.06 * S; F.w = min(FW, round((F.R - F.L) * k)); F.h = min(FH, round((F.T - F.B) * k)); out.push(F); out.wide = 1; }
  else { const k = W / c.fov * 1.03 * S; for (const i of [0, -1, 1]) { const m = i * 2 / 3, F = boundFace(B, dirAng(dirOf(c, m, 0)), T * .8, grid(max(-1, m - .36), min(1, m + .36)), 10, 10, .004); F.w = min(i ? 1100 : FW, round((F.R - F.L) * k)); F.h = min(i ? 1800 : FH, round((F.T - F.B) * k)); out.push(F); } out.wide = 3; }
  out.lens = 0; if (c.lens && c.lens[3] > 1.02) { const L = c.lens, d0 = dirOf(c, L[0], L[1]), yaw = dirAng(d0), pit = Math.asin(d0[1]); const tier = (r, px) => { const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, q = r * L[2]; p.push(dirOf(c, L[0] + cos(a) * q / 1.7778, L[1] + sin(a) * q)); } const F = boundFace(B, yaw, pit, p, px, px, .06); const x = max(abs(F.L), abs(F.R), abs(F.B), abs(F.T)); F.L = F.B = -x; F.R = F.T = x; return F; }; out.push(tier(max(lensSrc(L, .68), .0), round(1200 * S))); out.lens = 1; if (L[3] > 7) { out.push(tier(lensSrc(L, .57), round(1200 * S))); out.lens = 2; } }
  return out;
}
// where on the screen a direction in the head's frame lands (-1..1 both ways)
function screenOf(c, d) { let x = 0, y = 0; for (let i = 0; i < 30; i++) { const e = dirOf(c, x, y), ex = dirOf(c, x + .01, y), ey = dirOf(c, x, y + .01), a = mul(sub(ex, e), 100), b = mul(sub(ey, e), 100), q = sub(d, e), aa = dot(a, a), bb = dot(b, b), ab = dot(a, b), D = aa * bb - ab * ab || 1e-9, dx = (dot(q, a) * bb - dot(q, b) * ab) / D, dy = (dot(q, b) * aa - dot(q, a) * ab) / D; x = clamp(x + clamp(dx, -.4, .4), -1.6, 1.6); y = clamp(y + clamp(dy, -.4, .4), -1.6, 1.6); if (abs(dx) + abs(dy) < 1e-6) break; } return [x, y]; }
const dirAng = d => atan2(d[0], -d[2]);
// head: yaw (0 = north, clockwise), pitch and roll turn the head; tilt only shifts the picture up or down, so the horizon stays straight
const camB = c => { const y = c.yaw, p = c.pitch || 0, f = [sin(y) * cos(p), sin(p), -cos(y) * cos(p)]; let r = [cos(y), 0, sin(y)], u = cross(r, f); if (c.roll) { const k = cos(c.roll), s = sin(c.roll); [r, u] = [add(mul(r, k), u, s), add(mul(u, k), r, -s)]; } return { r, u, f }; };
const SCENE = [];        // extra things to draw: { draw(P_kind, U, face, cam), shadow(...) }
function shadowPass(T, S, half, c) {
  // square of ground around a point, seen from the sun
  const f = mul(SUN, -1), [r, u] = basis(f), step = 2 * half / T.size, o = [dot(c, r), dot(c, u)].map(v => floor(v / step) * step), m = viewM(r, u, f), d = dot(c, f), z = half * 2 + 700; const rel = add(add(mul(r, o[0]), u, o[1]), f, d);
  VW[S] = eye => { const v = sub(eye, rel), A = M4.ortho(half, half, -z, z), t = m.slice(); t[12] = dot(r, v); t[13] = dot(u, v); t[14] = -dot(f, v); return M4.mul(A, t); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.size, T.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  const U = { ...TX, uVP: VW[S](c), uCam: c, uTime: 0, uDice: 0 }, pl = [[...r, half], [...mul(r, -1), half], [...u, half], [...mul(u, -1), half]].map(p => p); drawTrees(TREE.PS, U, c, pl, half < 400 ? .35 : .9, 1150); for (const s of SCENE) if (s.shadow) s.shadow(U, half, pl); gl.disable(gl.POLYGON_OFFSET_FILL);
}
function drawFace(F, T, c, t, dice) {
  const n = c.near || 1.5, far = 60000, P = M4.frustum(F.L * n, F.R * n, F.B * n, F.T * n, n, far), VP = M4.mul(P, viewM(F.r, F.u, F.f)), pl = planesOf(F), ppr = F.w / (F.R - F.L), k = 1000 / ppr;
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, F.w, F.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
  const j = [halton(floor(dice * 997) % 512 + 1, 2) - .5, halton(floor(dice * 997) % 512 + 1, 3) - .5], U = { ...TX, uVP: VP, uCam: c.p, uTime: t, uDice: dice, uLod: k * .9, uTreeFar: LODS[4] / k, tSh0: VW.near, tSh1: VW.mid, uSh0: VW.S0(c.p), uSh1: VW.S1(c.p), uJit: [j[0], j[1], 2.4 / 2048, 1.8 / 2048] };
  VW.U = U; for (const s of SCENE) if (s.first) s.first(U, F, c, t, pl, k);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE); drawTrees(TREE.P, U, c.p, pl, k); for (const s of SCENE) if (s.draw) s.draw(U, F, c, t, pl, k);
  const np = pickLand(c.p, pl, k * .9, 4.2); use(LANDM.P, U); LANDM.mesh.draw(LANDM.inst, 0, np); use(LANDM.W, U); LANDM.mesh.draw(LANDM.water, 0, LANDM.wn);
  use(LANDM.S, U, { uFr: [F.L, F.R, F.B, F.T], uRot: [...F.r, ...F.u, ...mul(F.f, -1)] }); gl.depthMask(false); fsq(); gl.depthMask(true); for (const s of SCENE) if (s.last) s.last(U, F, c, t, pl, k);
}
const pixels = new Uint8Array(W * H * 4);
// one film frame: N complete images at slightly different moments, averaged. cam(t) gives everything about the eye at time t
function drawFrame(sh, f, N) {
  canvas.width !== W && 0; const t0 = f / FPS, open = (sh.shutter ?? .5) / FPS, c0 = sh.cam(t0); stat.tris = stat.calls = 0; if (sh.pose) sh.pose(t0, 0);
  const g = c0.focus || add(c0.p, [sin(c0.yaw), 0, -cos(c0.yaw)], 120), gy = land(g[0], g[2]), sc = c0.sh || [90, 900]; shadowPass(VW.near, 'S0', sc[0], [g[0], gy, g[2]]); shadowPass(VW.mid, 'S1', sc[1], [g[0], gy, g[2]]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, VW.acc.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < N; i++) {
    const dice = fract1(i * .6180339 + f * .7548777), t = t0 + (i + .5) / N * open - open / 2, c = sh.cam(max(0, t)); if (sh.pose) sh.pose(max(0, t), i + 1); const B = camB(c), Fs = facesFor(c, B), slot = q => q < Fs.wide ? q : 3 + q - Fs.wide;
    // sub-pixel shift of every face, so that edges and thin things are smoothed by the average
    Fs.forEach((F, q) => { const jx = (halton(i + 1 + f % 7 * N, 2) - .5) * (F.R - F.L) / F.w, jy = (halton(i + 1 + f % 7 * N, 3) - .5) * (F.T - F.B) / F.h; F.L += jx; F.R += jx; F.B += jy; F.T += jy; const T = VW.ey[slot(q)]; F.tex = T; drawFace(F, T, c, t * 1 + (sh.t0 || 0), dice); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, VW.acc.fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const U = { uWideN: Fs.wide, uLensN: Fs.lens, uFov: [c.fov / 2, c.vfov / 2, panoK(c.fov), c.tilt || 0], uLens: c.lens || [0, 0, 1, 1], uSoft: [(c.soft ?? .0024) * PI / 180, 0, (c.shimmer ?? .004) * PI / 180, dice], uTime: t, uW: 1 / N, tA: VW.ey[0], tB: VW.ey[1], tC: VW.ey[2], tL: VW.ey[3], tK: VW.ey[4] };
    Fs.forEach((F, q) => { const k = 'ABCLK'[slot(q)]; U['uFr' + k] = [F.L, F.R, F.B, F.T]; U['uCr' + k] = [F.w / F.tex.w, F.h / F.tex.h, 0, 0]; U['uR' + k] = F.loc; }); use(VW.C, U); fsq(); gl.disable(gl.BLEND);
  }
  stat.N = N; gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, W / 4, H / 4); gl.bindFramebuffer(gl.FRAMEBUFFER, VW.b1.fb); use(VW.B, { tA: VW.acc, uD: [2.5 / W, 0], uCut: .0001 }); fsq(); gl.bindFramebuffer(gl.FRAMEBUFFER, VW.b2.fb); use(VW.B, { tA: VW.b1, uD: [0, 5 / H], uCut: 0 }); fsq();
  gl.bindFramebuffer(gl.FRAMEBUFFER, VW.out.fb); gl.viewport(0, 0, W, H); const wd = smooth(2.2, 3.4, c0.fov), txt = sh.text ? sh.text(t0) : 0; if (txt) setText(txt[0]);
  use(VW.F, { tA: VW.acc, tG: VW.b2, tT: VW.txt, uExp: c0.exp ?? 1.1, uEye: c0.eye ?? 1, uLid: c0.lid || 0, uLow: c0.low || 0, uTxt: txt ? txt[1] : 0, uFade: c0.fade || 0, uBrow: c0.brow ?? wd, uWide: wd, uSeed: f % 64, uLens: c0.lens || [0, 0, 1, 1] }); fsq();
}
const fract1 = x => x - floor(x);
const readFrame = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, VW.out.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels); };
let lastText = null; function setText(s) { if (s === lastText) return; lastText = s; const c = document.createElement('canvas'); c.width = W; c.height = H; s && s(c.getContext('2d')); edit(VW.txt); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
