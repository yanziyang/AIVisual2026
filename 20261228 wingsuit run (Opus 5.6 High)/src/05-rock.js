// The modelled rock: a summit horn, the split wall and the twin spires, as one solid described by a formula (metres inside the rock, negative in air),
// then turned into triangles that are 25 cm small beside the flight line and grow with distance.
const G_ROCK = `
float smx(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float smn(float a,float b,float k){return -smx(-a,-b,k);}
float spire(vec3 p,vec2 c,float top,float r0,float tw,float s){float k=(p.y-440.)/(top-440.);vec2 q=p.xz-c-vec2(sin(p.y/83.+s*2.),cos(p.y/97.+s*5.))*3.4*sat(k*2.);float a=tw*p.y/100.+s;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
 float r=r0*(pow(max(1.-k,0.),.62)*.80+.20*(1.-k))+1.5;float d=r-mix(length(q*vec2(1.,.86)),max(abs(q.x)*.98,abs(q.y)*.88),.45);return min(d,(top-p.y)*.75);}
// large shapes only
float bulk(vec3 p,vec4 P){
 float d=-1e4;
 // the wall
 if(p.z>380.&&p.z<1330.&&p.y>380.){float bx=gn(vec3(p.x/170.,p.y/420.,3.3)),bz=gn(vec3(p.x/120.,p.y/380.,8.7));
  float f0=640.+34.*bx+.15*(p.y-860.)-30.*rdg(vec3(p.x/88.,p.y/420.,1.7))-13.*rdg(vec3(p.x/31.+.004*p.y,p.y/190.,7.7)),f1=1078.+30.*bz-.12*(p.y-740.)+26.*rdg(vec3(p.x/83.,p.y/380.,5.1))+11.*rdg(vec3(p.x/29.,p.y/200.,2.1));
  f0=mix(f0,632.+.10*(p.y-872.),exp(-p.x*p.x/900.)*.8);f1=mix(f1,1076.,exp(-p.x*p.x/900.)*.8);
  float ht=1046.+64.*rdg(vec3(p.x/150.,p.z/210.,2.2))+88.*gn(vec3(p.x/330.,p.z/500.,6.))+36.*rdg(vec3(p.x/47.,p.z/70.,4.4))-.00016*p.x*p.x;
  ht=smn(ht,P.y+64.+16.*gn(vec3(p.z/37.,2.,9.))+2.3*max(0.,abs(p.x-P.x-17.)-7.),18.);
  d=smn(smn(p.z-f0,f1-p.z,14.),(ht-p.y)*.62,16.);d=min(d,(980.-abs(p.x)-.5*(p.y-500.)+60.*bx)*.8);
  // the crack
  if(d>-30.&&abs(p.x)<160.){float dy=p.y-P.y,lean=.215+.055*sin(p.z/61.+.6)+.03*sin(p.z/23.),cx=P.x+lean*dy*sat(abs(dy)/14.)+3.2*gn(vec3(p.y/34.,p.z/46.,1.))*sat(abs(dy)/22.);
   float hw=P.z+max(0.,dy-26.)*.034+max(0.,dy-90.)*.05-max(0.,-dy-13.)*.085;hw+=sat(P.z*.32-.35)*1.5*gn(vec3(p.x>cx?9.:2.,p.y/13.,p.z/15.));
   float slot=hw-abs(p.x-cx);d=smn(d,-slot,2.2);
   // blocks jammed in the crack, a bridge to duck under
   vec3 q=p-vec3(P.x+1.5,P.y+15.,722.);d=smx(d,(7.6-length(q*vec3(.75,1.15,1.))),1.6);
   q=p-vec3(P.x-1.,P.y+9.4,806.);d=smx(d,(5.4-length(q*vec3(.62,1.15,1.05))),1.4);
   q=p-vec3(P.x+2.,P.y-10.5,846.);d=smx(d,(6.2-length(q*vec3(.7,1.1,.9))),1.4);
   q=p-vec3(P.x,P.y+7.6,893.);d=smx(d,(4.6-length(q*vec3(.30,1.,.72))),1.2);
   q=p-vec3(P.x-1.,P.y+21.,1012.);d=smx(d,(8.-length(q*vec3(.6,1.1,.8))),1.6);}
 }
 // twin spires, and lesser needles behind them
 if(p.z>1200.&&p.z<1700.){vec4 A=vec4(0);d=max(d,spire(p,vec2(43.5,1398.),896.,44.,.5,.3));d=max(d,spire(p,vec2(-41.,1406.),846.,42.,-.6,2.1));d=max(d,spire(p,vec2(150.,1500.),742.,44.,.3,4.));d=max(d,spire(p,vec2(-172.,1475.),768.,50.,.4,1.));d=max(d,spire(p,vec2(-118.,1330.),664.,30.,.4,3.));}
 // the horn it all starts from
 if(p.z<420.&&p.z>-700.){float t=1251.-p.y,w=6.+t*.40;float g=min(min(2.5+t*.10-p.z,p.z+5.+t*.62),w-abs(p.x+t*.05)*.92);d=max(d,min(g,t*.8));}
 return d;}
float strata(vec3 p,float w){float s=(p.y+w*7.+.14*p.x+.05*p.z)/7.4,i=floor(s),g=s-i;float a=h1(int(i)),b=h1(int(i)+1);float r=mix(a,b,smoothstep(.72,.98,g))-.5;float v=.25+1.1*smoothstep(-.25,.5,gn(p/71.+3.));return r*2.9*v;}
float rock(vec3 p){
 vec4 P=path(p.z);vec3 w=vec3(gn(p/43.),gn(p/37.+9.),gn(p/41.+21.));vec3 q=p+w*6.;
 float inC=(p.z>600.&&p.z<1100.)?smoothstep(26.,7.,abs(p.x-P.x))*smoothstep(600.,640.,p.z)*smoothstep(1100.,1050.,p.z):0.,tight=inC*smoothstep(6.,2.,P.z);
 float d=bulk(p,P);if(d<-40.||d>40.)return d;
 float A=mix(1.,.40,inC);A=mix(A,.17,tight);if(p.z<30.&&p.y>1238.)A*=.35;
 float r=strata(p,w.x)*mix(1.,.62,inC);
 r+=6.4*gn(vec3(q.x/19.,p.y/88.,q.z/19.))+3.6*rdg(vec3(q.x/8.5,p.y/44.,q.z/8.5)+3.);                 // pillars and gullies running down the faces
 r+=3.2*gn(q/24.)+2.0*rdg(q/10.5+7.)-1.4;
 r*=A;if(p.z>1200.&&r>0.)r*=.5;r+=mix(1.,.7,tight)*(.85*rdg(q/4.3)*.8+.55*gn(p/2.1)+.30*rdg(p/1.15+5.)+.13*gn(p/.55));
 d+=r-.4;
 float tube=length((p.xy-P.xy)*vec2(1.,mix(1.,.8,tight)))-P.w-.35*gn(p/1.7);if(p.z>560.&&p.z<1700.)d=smn(d,tube,.9);
 return d;}
`;
const ROCK = { box: [[-1024, 384, -512], [1024, 1408, 1792]] };
const PL = 35, TILE = PL * 3, ACOL = 16, AROW = 3;                       // lattice points per block edge; one block is 3 x 3 tiles of 35 x 35, four layers per pixel
const F_FIELD = body => `uniform vec4 uB;uniform vec2 uO;out vec4 o;${G_NOISE}${body}
void main(){ivec2 q=ivec2(gl_FragCoord.xy-uO),t=q/${PL};ivec2 r=q-t*${PL};int k=(t.y*3+t.x)*4;vec3 a=uB.xyz+vec3(vec2(r),float(k))*uB.w;vec3 e=vec3(0,0,uB.w);o=vec4(FIELD(a),FIELD(a+e),FIELD(a+2.*e),FIELD(a+3.*e));}`;
const F_CENTRE = body => `uniform sampler2D tP;out vec4 o;${G_NOISE}${body}void main(){vec4 p=texelFetch(tP,ivec2(gl_FragCoord.xy),0);o=vec4(FIELD(p.xyz));}`;
const F_NORMAL = body => `uniform sampler2D tP;uniform float uE;out vec4 o;${G_NOISE}${body}
void main(){vec4 p=texelFetch(tP,ivec2(gl_FragCoord.xy),0);float e=max(p.w*.6,uE);vec2 k=vec2(1,-1);vec3 n=-normalize(k.xyy*FIELD(p.xyz+k.xyy*e)+k.yyx*FIELD(p.xyz+k.yyx*e)+k.yxy*FIELD(p.xyz+k.yxy*e)+k.xxx*FIELD(p.xyz+k.xxx*e)+1e-9);
 float a=0.,r=AO0,w=.5;for(int i=0;i<4;i++){a+=w*sat((r+FIELD(p.xyz+n*r))/r);w*=.82;r*=AO0>.5?3.6:3.1;}o=vec4(n*.5+.5,sat(1.-a*.80));}`;
const VQ = 'void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}';
// Marches the formula block by block on the graphics chip, reads it back and joins the surface ("surface nets")
async function meshField(body, defs, nodes, o = {}) {
  const PF = program(VQ, F_FIELD(body), defs), PN = program(VQ, F_NORMAL(body), defs), aw = TILE * ACOL, ah = TILE * AROW, T = target(aw, ah, gl.RGBA32F, false, { filter: gl.NEAREST }), B = new Float32Array(aw * ah * 4), idx = new Int32Array(PL * PL * PL), F = new Float32Array(PL * PL * PL);
  const NW = 1024, NH = 512, NT = target(NW, NH, gl.RGBA8), tP = tex2(NW, NH, gl.RGBA32F, { filter: gl.NEAREST }), nb = new Uint8Array(NW * NH * 4);
  let nv = 0, ni = 0; const parts = [], V = new Float32Array(NW * NH * 4 + 4 * 120000), I = new Uint32Array(4000000); let pv = 0, pi = 0;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const flush = () => {
    if (!pv) return; edit(tP); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NW, Math.ceil(pv / NW), gl.RGBA, gl.FLOAT, V.subarray(0, NW * Math.ceil(pv / NW) * 4)); const h = Math.ceil(pv / NW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, NT.fb); gl.viewport(0, 0, NW, h); use(PN, { tP, tPath: TX.path, uE: o.eps || .12 }); fsq(); gl.readPixels(0, 0, NW, h, gl.RGBA, gl.UNSIGNED_BYTE, nb);
    const out = new ArrayBuffer(pv * 16), of = new Float32Array(out), ob = new Uint8Array(out); for (let i = 0; i < pv; i++) { of[i * 4] = V[i * 4]; of[i * 4 + 1] = V[i * 4 + 1]; of[i * 4 + 2] = V[i * 4 + 2]; ob.set(nb.subarray(i * 4, i * 4 + 4), i * 16 + 12); }
    parts.push([out, I.slice(0, pi)]); nv += pv; ni += pi; pv = pi = 0;
  };
  const runs = [], PLL = PL * PL;
  for (let a = 0; a < nodes.length; a += ACOL * AROW) {
    const n = min(ACOL * AROW, nodes.length - a); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.useProgram(PF.p); setU(PF, 'tPath', TX.path);
    for (let k = 0; k < n; k++) { const q = nodes[a + k], ox = k % ACOL * TILE, oy = floor(k / ACOL) * TILE; gl.viewport(ox, oy, TILE, TILE); setU(PF, 'uB', [q[0] - q[3], q[1] - q[3], q[2] - q[3], q[3]]); setU(PF, 'uO', [ox, oy]); fsq(); }
    gl.readPixels(0, 0, aw, ah, gl.RGBA, gl.FLOAT, B);
    for (let k = 0; k < n; k++) {
      const q = nodes[a + k], h = q[3], ox = k % ACOL * TILE, oy = floor(k / ACOL) * TILE; if (pv > NW * NH - 45000 || pi > 3700000) flush(); let any = 0, neg = 0;
      for (let z = 0; z < PL; z++) { const t = z >> 2, c = z & 3, tx = ox + t % 3 * PL, ty = oy + floor(t / 3) * PL; for (let y = 0; y < PL; y++) { let s = ((ty + y) * aw + tx) * 4 + c, d = (z * PL + y) * PL; for (let x = 0; x < PL; x++, s += 4) { const v = B[s]; F[d++] = v; if (v < 0) neg++; } } }
      if (!neg || neg === PL * PLL) continue; const start = ni + pi, base = nv, X0 = q[0] - h, Y0 = q[1] - h, Zz = q[2] - h; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let z = 0; z < PL - 1; z++) for (let y = 0; y < PL - 1; y++) for (let x = 0; x < PL - 1; x++) {
        const i = (z * PL + y) * PL + x, a0 = F[i], a1 = F[i + 1], a2 = F[i + PL], a3 = F[i + PL + 1], a4 = F[i + PLL], a5 = F[i + PLL + 1], a6 = F[i + PLL + PL], a7 = F[i + PLL + PL + 1];
        const m = (a0 < 0) + (a1 < 0) + (a2 < 0) + (a3 < 0) + (a4 < 0) + (a5 < 0) + (a6 < 0) + (a7 < 0); if (m === 0 || m === 8) { idx[i] = -1; continue; }
        let sx = 0, sy = 0, sz = 0, c = 0, t; const E = (p, q) => (p < 0) !== (q < 0);
        if (E(a0, a1)) { sx += a0 / (a0 - a1); c++; } if (E(a2, a3)) { sx += a2 / (a2 - a3); sy++; c++; } if (E(a4, a5)) { sx += a4 / (a4 - a5); sz++; c++; } if (E(a6, a7)) { sx += a6 / (a6 - a7); sy++; sz++; c++; }
        if (E(a0, a2)) { sy += a0 / (a0 - a2); c++; } if (E(a1, a3)) { sy += a1 / (a1 - a3); sx++; c++; } if (E(a4, a6)) { sy += a4 / (a4 - a6); sz++; c++; } if (E(a5, a7)) { sy += a5 / (a5 - a7); sx++; sz++; c++; }
        if (E(a0, a4)) { sz += a0 / (a0 - a4); c++; } if (E(a1, a5)) { sz += a1 / (a1 - a5); sx++; c++; } if (E(a2, a6)) { sz += a2 / (a2 - a6); sy++; c++; } if (E(a3, a7)) { sz += a3 / (a3 - a7); sx++; sy++; c++; }
        const X = X0 + (x + sx / c) * h, Y = Y0 + (y + sy / c) * h, Z = Zz + (z + sz / c) * h; V[pv * 4] = X; V[pv * 4 + 1] = Y; V[pv * 4 + 2] = Z; V[pv * 4 + 3] = h; idx[i] = base + pv++;
        if (X < lo[0]) lo[0] = X; if (Y < lo[1]) lo[1] = Y; if (Z < lo[2]) lo[2] = Z; if (X > hi[0]) hi[0] = X; if (Y > hi[1]) hi[1] = Y; if (Z > hi[2]) hi[2] = Z;
      }
      const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) { I[pi++] = a; I[pi++] = b; I[pi++] = c; I[pi++] = a; I[pi++] = c; I[pi++] = d; } else { I[pi++] = a; I[pi++] = c; I[pi++] = b; I[pi++] = a; I[pi++] = d; I[pi++] = c; } };
      for (let z = 1; z < PL - 1; z++) for (let y = 1; y < PL - 1; y++) for (let x = 1; x < PL - 1; x++) { const i = (z * PL + y) * PL + x, s = F[i] < 0; if (s !== (F[i + 1] < 0)) quad(idx[i], idx[i - PL], idx[i - PL - PLL], idx[i - PLL], s); if (s !== (F[i + PL] < 0)) quad(idx[i], idx[i - PLL], idx[i - PLL - 1], idx[i - 1], s); if (s !== (F[i + PLL] < 0)) quad(idx[i], idx[i - 1], idx[i - 1 - PL], idx[i - PL], s); }
      if (ni + pi > start) runs.push({ first: start, n: ni + pi - start, lo, hi });
    }
    if (a % (ACOL * AROW * 8) === 0) await nextTick();
  }
  flush(); if (o.keep) { const J = new TextEncoder().encode(JSON.stringify({ nv, ni, runs }).padEnd(4)), pad = new Uint8Array((4 - J.length % 4) % 4).fill(32); await fetch('/cache/' + o.keep, { method: 'POST', body: new Blob([new Uint32Array([J.length + pad.length]), J, pad, ...parts.map(p => p[0]), ...parts.map(p => p[1])]) }); }
  const vb = gl.createBuffer(), ib = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, nv * 16, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ni * 4, gl.STATIC_DRAW);
  let a = 0, b = 0; for (const [v, i] of parts) { gl.bufferSubData(gl.ARRAY_BUFFER, a, v); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, b, i); a += v.byteLength; b += i.byteLength; } parts.length = 0;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12); gl.bindVertexArray(null);
  for (const t of [T, NT]) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); } gl.deleteTexture(tP); gl.deleteProgram(PF.p); gl.deleteProgram(PN.p);
  return { vao, runs, nv, nt: ni / 3 };
}
const hashText = s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16); };
const cached = async k => { const r = await fetch('/cache/' + k); return r.ok ? unpackMesh(await r.arrayBuffer()) : null; };
function unpackMesh(b) {
  const n = new Uint32Array(b, 0, 1)[0], { nv, ni, runs } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 4 + n, nv * 16), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 4 + n + nv * 16, ni * 4), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12); gl.bindVertexArray(null); return { vao, runs, nv, nt: ni / 3 };
}
const MD = gl.getExtension('WEBGL_multi_draw');
// draws only the blocks that touch the view volume m
function drawMesh(M, m, tiny = 0, eye) {
  const c = [], o = [], P = []; for (let k = 0; k < 6; k++) { const a = k >> 1, s = k & 1 ? -1 : 1; P.push([m[3] + s * m[a], m[7] + s * m[4 + a], m[11] + s * m[8 + a], m[15] + s * m[12 + a]]); }
  for (const r of M.runs) { let ok = true; for (const p of P) if (p[0] * (p[0] > 0 ? r.hi[0] : r.lo[0]) + p[1] * (p[1] > 0 ? r.hi[1] : r.lo[1]) + p[2] * (p[2] > 0 ? r.hi[2] : r.lo[2]) + p[3] < 0) { ok = false; break; } if (ok) { c.push(r.n); o.push(r.first * 4); stat.tris += r.n / 3; } }
  if (!c.length) return; gl.bindVertexArray(M.vao); stat.calls++; if (MD) MD.multiDrawElementsWEBGL(gl.TRIANGLES, c, 0, gl.UNSIGNED_INT, o, 0, c.length); else for (let i = 0; i < c.length; i++) gl.drawElements(gl.TRIANGLES, c[i], gl.UNSIGNED_INT, o[i]);
}
async function buildRock() {
  // finished meshes are kept in WORKDIR/cache until the formula or the flight line changes
  const key = 'rock-' + hashText(G_ROCK + PATH.T.reduce((a, v, i) => a + v * (i % 97 + 1), 0) + (window.LODK || '') + meshField), old = await cached(key); if (old) { ROCK.mesh = old; return console.log('rock from cache', (ROCK.mesh.nt / 1e6).toFixed(2), 'M triangles'); }
  const D = 'FIELD=rock AO0=.7', PC = program(VQ, F_CENTRE(G_ROCK), D), W = 1024, H = 64, T = target(W, H, gl.RGBA32F, false, { filter: gl.NEAREST }), tP = tex2(W, H, gl.RGBA32F, { filter: gl.NEAREST }), leaves = [], b = ROCK.box;
  const line = []; for (let z = 0; z <= 1640; z += 6) line.push(PATH.p(z)); const near = (c, r) => { let m = 1e18; for (const p of line) { const dx = max(0, abs(c[0] - p[0]) - r), dy = max(0, abs(c[1] - p[1]) - r), dz = max(0, abs(c[2] - p[2]) - r), d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return sqrt(m); };
  let L = []; for (let x = b[0][0]; x < b[1][0]; x += 256) for (let y = b[0][1]; y < b[1][1]; y += 256) for (let z = b[0][2]; z < b[1][2]; z += 256) L.push([x, y, z, 8]);
  while (L.length) {
    const keep = []; for (let a = 0; a < L.length; a += W * H) { const n = min(W * H, L.length - a), d = new Float32Array(W * H * 4); for (let i = 0; i < n; i++) { const q = L[a + i], s = q[3] * 16; d.set([q[0] + s, q[1] + s, q[2] + s], i * 4); } edit(tP); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, d); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(PC, { tP, tPath: TX.path }); fsq(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, d); for (let i = 0; i < n; i++) if (abs(d[i * 4]) < L[a + i][3] * 32 * .87 * 1.35 + 9) keep.push(L[a + i]); }
    L = []; for (const q of keep) { const s = q[3] * 16, c = [q[0] + s, q[1] + s, q[2] + s], d = near(c, s); if (q[3] > max(.25, d * (window.LODK || .019))) for (let k = 0; k < 8; k++) L.push([q[0] + (k & 1) * s, q[1] + (k >> 1 & 1) * s, q[2] + (k >> 2) * s, q[3] / 2]); else leaves.push(q); }
  }
  gl.deleteFramebuffer(T.fb); gl.deleteTexture(T.tex); gl.deleteTexture(tP); gl.deleteProgram(PC.p);
  ROCK.mesh = await meshField(G_ROCK, D, leaves, { keep: key }); console.log('rock', leaves.length, 'blocks', (ROCK.mesh.nt / 1e6).toFixed(2), 'M triangles', (ROCK.mesh.nv / 1e6).toFixed(2), 'M points');
}
