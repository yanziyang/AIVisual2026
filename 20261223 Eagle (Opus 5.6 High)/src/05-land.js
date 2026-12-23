// Drawing the land, the water and the sky.
// Land: a quadtree of 32 x 32 patches. Vertices slide into the next coarser grid before a patch changes size, so nothing pops.
const V_LAND = `layout(location=0)in vec3 aP;layout(location=4)in vec4 iA;uniform mat4 uVP;uniform float uLod;${G_LAND}uniform vec3 uCam;out vec3 vP;
void main(){vec2 g=aP.xz*32.,p=iA.xy+aP.xz*iA.z;float h=land(p),d=length(vec3(p.x,h,p.y)-uCam)*uLod,k=smoothstep(.62,.95,d/(iA.z*iA.w));vec2 o=fract(g*.5)*2.;p=iA.xy+(g-o*k)/32.*iA.z;h=land(p);vP=vec3(p.x,h-aP.y*iA.z*.02,p.y);gl_Position=uVP*vec4(vP-uCam,1.);}`;
// colours of the ground in the four bands
const G_GROUND = `
uniform sampler2D tLightHero,tLightFar,tGrowHero,tGrowFar;
void maps(vec2 p,out vec4 L,out vec4 G){float k=heroK(p);vec2 a=p/${HERO_N * HERO_M}.+.5,b=p/${FAR_N * FAR_M}.+.5;L=mix(texture(tLightFar,b),texture(tLightHero,a),k);G=mix(texture(tGrowFar,b),texture(tGrowHero,a),k);}
const mat2 M1=mat2(.8,.6,-.6,.8),M2=mat2(.28,.96,-.96,.28);
vec4 canopy(float larch,float n){return mix(vec4(.030,.052,.022,.013),mix(vec4(.40,.235,.040,.022),vec4(.30,.27,.045,.025),sat(n*1.6-.3)),smoothstep(.35,.65,larch+(n-.5)*.9));}
// p on the land; returns albedo, bends the normal, gives cover = 1 where only canopy is seen
vec4 ground(vec3 p,inout vec3 n,vec4 L,vec4 G,float cover,out float rough,out float open){
  vec2 q=p.xz;float alt=p.y-WL,a1=texture(tN,q/900.).x,a2=texture(tN,M1*q/210.).y,a3=texture(tN,M2*q/47.).x,a4=texture(tN,M1*q/9.3).y,a5=texture(tN,q/1.9).x,w1=texture(tN,M2*q/3.1).w,slope=n.y;
  // rock is read from the side as well, so that cliffs do not smear
  vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;vec4 d1=texture(tD,q/61.)*w.y+texture(tD,p.zy/vec2(61.,74.))*w.x+texture(tD,p.xy/vec2(61.,74.)+.4)*w.z,d2=texture(tD,M1*q/13.)*w.y+texture(tD,p.zy/vec2(13.,16.)+.7)*w.x+texture(tD,p.xy/vec2(13.,16.)+.2)*w.z,d3=texture(tD,M2*q/2.7)*w.y+texture(tD,p.zy/2.7+.1)*w.x+texture(tD,p.xy/2.7+.6)*w.z;
  float hol=(G.w-.5)*2.;float rock=smoothstep(.735,.595,slope-.14*hol+.20*(a2-.5)+.16*(a3-.5)+.10*(d1.x-.5));rock=max(rock,smoothstep(.10,.0,slope-.55));
  float scree=smoothstep(.84,.74,slope+.22*(a2-.5)+.12*(a4-.5))*smoothstep(380.,700.,alt+300.*(a1-.5)+160.*(a3-.5))*(1.-rock);
  float strat=texture(tN,vec2(p.y/150.+a2*.8+q.x/900.,q.y/1100.+a3*.3)).x,band=texture(tN,vec2(p.y/7.+a3*.6,q.x/420.)).y;
  vec4 cr=mix(vec4(.150,.142,.135,.120),vec4(.315,.295,.265,.225),sat(.42+1.5*(strat-.5)+.25*(band-.5)*smoothstep(1500.,300.,length(p-uCam))+.9*(a2-.5)+1.1*(d1.x-.45)+.8*(d2.x-.45)));cr=mix(cr,vec4(.30,.225,.150,.110),sat((a1-.45)*1.8+(a3-.5))*.55);cr*=(.42+1.15*sat(d2.x*1.0+d3.x*.65-.22))*(1.-.45*clamp(hol*1.6,-.6,1.));
  cr=mix(cr,vec4(.17,.165,.07,.05),.45*smoothstep(.52,.62,a3+.3*(a4-.5))*smoothstep(1300.,700.,alt));
  vec4 cs=mix(vec4(.21,.198,.180,.155),vec4(.34,.32,.29,.25),sat(.5+1.3*(a3-.5)+.8*(w1-.5)+.6*(d3.x-.4)));
  float up=smoothstep(260.,640.,alt+240.*(a1-.5)+120.*(a2-.5));
  vec4 lush=mix(vec4(.085,.135,.030,.020),vec4(.165,.185,.055,.034),sat(a2*1.5-.3+.7*(a4-.5))),heath=mix(vec4(.190,.172,.088,.056),vec4(.112,.142,.058,.037),sat(a3*1.7-.4));heath=mix(heath,vec4(.215,.074,.034,.028),smoothstep(.50,.60,a2*.6+a3*.25+a4*.15+.02)*.85*smoothstep(1150.,800.,alt));
  vec4 cg=mix(lush,heath,up)*(.62+.62*sat(a5*.6+w1*.4)+.25*(a4-.5))*(.72+.56*texture(tN,M1*q/.61).w);cg=mix(cg,vec4(.33,.31,.27,.23),smoothstep(.60,.64,texture(tN,M2*q/17.).z*.35+a4*.45+.12*(d3.x-.4)+.13*up)*.7*up);
  // a cared-for valley: hay fields with their own cutting lines
  float low=smoothstep(46.,22.,alt);vec4 c=mix(cg,mix(cg,vec4(.21,.215,.075,.045),.5*smoothstep(.48,.56,a1)),low);
  float shore=smoothstep(2.5,1.7,p.y-waterY(p.x)+2.2*(a4-.5)+3.0*(a3-.5)-1.2*smoothstep(.5,.6,a2));c=mix(c,mix(vec4(.36,.345,.31,.27),vec4(.20,.19,.17,.15),w1)*(.75+.5*a5),shore);
  c=mix(c,cs,scree);c=mix(c,cr,rock);
  float under=sat(G.x*1.3)*(1.-rock);c=mix(c,mix(vec4(.060,.052,.026,.018),vec4(.14,.095,.035,.022),G.y*a4*1.6),under*.75);
  vec2 g=(d1.yz*.10+d2.yz*.085*1.+d3.yz*.05*.7);float bump=max(rock,scree*.45);n=normalize(n+vec3(-g.x,0.,-g.y)*bump*1.5-vec3(texture(tD,q/21.).y,0.,texture(tD,q/21.).z)*.03*(1.-bump)-vec3(texture(tD,q/1.7).y,0.,texture(tD,q/1.7).z)*.02*(1.-bump));
  float sn=smoothstep(.42,.60,G.z+.45*(d1.x-.45)+.5*(a3-.5)-.35*rock+.25*(a4-.5)*.6);float dust=smoothstep(1050.,1700.,alt+300.*(a2-.5))*smoothstep(.60,.85,slope)*.45*smoothstep(.35,.62,a4*.5+a3*.5);sn=max(sn,dust);c=mix(c,vec4(.80,.83,.86,.85),sn);rough=1.-sn;
  open=1.-under*.45;
  // forest too far away to draw tree by tree: crowns as light and dark grain
  float cr1=texture(tN,q/93.).z,cr2=texture(tN,M1*q/93.+.37).z,crown=smoothstep(.55,.12,min(cr1,cr2));vec4 cc=canopy(G.y,texture(tN,M2*q/140.).x*.6+a4*.4)*(.38+.85*crown);float cv=cover*smoothstep(.18,.45,G.x+.35*(crown-.5));c=mix(c,cc,cv);open=mix(open,.55+.45*crown,cv);n=normalize(mix(n,normalize(n+vec3(texture(tD,q/93.).y,0.,texture(tD,q/93.).z)*.12),cv));
  return c;}
`;
const G_SHADOW = `uniform sampler2DShadow tSh0,tSh1;uniform mat4 uSh0,uSh1;uniform vec4 uJit;
float shadowAt(vec3 p,vec3 n){vec3 r=p-uCam;vec4 q=uSh0*vec4(r+n*.10,1.);vec3 s=q.xyz*.5+.5;vec2 e=abs(q.xy);if(max(e.x,e.y)<.97)return texture(tSh0,vec3(s.xy+uJit.xy*uJit.z,s.z-.0004));q=uSh1*vec4(r+n*.5,1.);s=q.xyz*.5+.5;e=abs(q.xy);float k=max(e.x,e.y);if(k<1.)return mix(texture(tSh1,vec3(s.xy+uJit.xy*uJit.w,s.z-.0006)),1.,smoothstep(.8,1.,k));return 1.;}`;
const G_LIT = `vec4 lit(vec4 alb,vec3 n,float sun,float ao){float nl=max(dot(n,SUN),0.);vec4 amb=SKYC*(.55+.45*n.y)*ao+SUNC*vec4(.20,.17,.10,.07)*(.5-.35*n.y)*.30*(.4+.6*ao);return alb/PI*(SUNC*nl*sun+amb*1.25);}`;
const F_LAND = `in vec3 vP;out vec4 o;${G_COMMON}${G_LAND}${G_GROUND}${G_SHADOW}${G_LIT}uniform float uTreeFar;
void main(){vec4 L,G;maps(vP.xz,L,G);vec2 a=L.xy*2.-1.;vec3 n=vec3(a.x,sqrt(max(.02,1.-dot(a,a))),a.y);float d=length(vP-uCam),cover=smoothstep(.72,1.,d/uTreeFar)*1.;if(heroK(vP.xz)<.5)cover=1.;
 float r,op;vec4 c=ground(vP,n,L,G,cover,r,op);float s=L.w*cloudShade(vP)*shadowAt(vP,n);o=air(lit(c,n,s,L.z*op),vP);}`;
// Lake and river. Ripples come from two sliding textures; the mirror image is found by walking a ray over the land.
const V_WATER = `layout(location=0)in vec3 aP;layout(location=4)in vec4 iA;uniform mat4 uVP;uniform vec3 uCam;${G_LAND}out vec3 vP;void main(){vec2 p=iA.xy+aP.xz*iA.z;vP=vec3(p.x,waterY(p.x),p.y);gl_Position=uVP*vec4(vP-uCam,1.);}`;
const F_WATER = `in vec3 vP;out vec4 o;${G_COMMON}${G_LAND}${G_GROUND}${G_LIT}uniform sampler2D tSky;
vec4 far_(vec3 p){vec4 L,G;maps(p.xz,L,G);vec2 a=L.xy*2.-1.;vec3 n=vec3(a.x,sqrt(max(.02,1.-dot(a,a))),a.y);vec4 c=mix(mix(vec4(.15,.16,.055,.035),vec4(.28,.265,.24,.21),smoothstep(.8,.65,n.y)),canopy(G.y,.5)*.75,smoothstep(.1,.4,G.x));c=mix(c,vec4(.8),G.z);return lit(c,n,L.w*cloudShade(p),L.z*.8);}
void main(){vec2 q=vP.xz;float dep=vP.y-landFast(q);vec3 v=uCam-vP;float d=length(v);v/=d;float river=smoothstep(${LAKE[1] - 200}.,${LAKE[1] + 100}.,q.x)+smoothstep(${LAKE[0] + 100}.,${LAKE[0] - 100}.,q.x),wind=.45+.9*smoothstep(.38,.62,texture(tN,q/1500.+uTime*.0006).x);float tt=uTime;
 vec4 r1=texture(tD,M1*q/31.+vec2(tt*.021,tt*.007),1.),r2=texture(tD,M2*q/12.7-vec2(tt*.013,-tt*.026),1.3),r3=texture(tD,q/4.1+vec2(tt*.05,-tt*.03),1.5);vec2 g=(r1.yz*.0075+r2.yz*.0055+r3.yz*.0035)*wind;vec3 n=normalize(vec3(-g.x,1.,-g.y));
 float nv=max(dot(n,v),.03),F=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-v,n);R.y=abs(R.y)+.004;R=normalize(R);
 vec4 refl=textureLod(tSky,dome(R),4.3);{float t=30.+d*.02;for(int i=0;i<34;i++){vec3 p=vP+R*t;float c=p.y-landFast(p.xz);if(c<0.){refl=mix(far_(p),refl,smoothstep(-3.-t*.05,0.,c)*.0);refl=air(refl,p);break;}t+=max(c*.55,14.+t*.03);if(p.y>2600.)break;}}
 // body colour: glacier-fed turquoise over pale silt at the edge
 vec4 dc=vec4(.006,.052,.062,.040),bed=vec4(.26,.25,.21,.17);float od=max(dep,0.)*(1.+1./max(v.y,.25));vec4 T=exp(-vec4(.42,.11,.085,.12)*od*1.3);vec4 body=(bed*T*.8+dc*(1.-T))/PI*(SUNC*SUN.y*cloudShade(vP)+SKYC);
 /* waves smaller than a pixel no longer tilt the surface; they widen the highlight instead */float fp=max(length(dFdx(q)),length(dFdy(q))),s2=.0011+.0045*wind+.018*smoothstep(.2,9.,fp);vec3 h=normalize(v+SUN);float hn=max(dot(n,h),0.),tn=(1.-hn*hn)/(hn*hn),D=exp(-tn/s2)/(PI*s2*hn*hn*hn*hn);vec4 sp=SUNC*D*F/(4.*nv)*.9*cloudShade(vP);
 float al=smoothstep(-.02,.22,dep);vec4 c=mix(body,refl,F)+min(sp,vec4(16.));c=mix(c,vec4(.75,.8,.82,.78)*3.*.6,smoothstep(.58,.75,texture(tN,q/6.+vec2(-tt*.12,0.)).x)*river*.35*smoothstep(1.6,.2,dep));if(al<.02)discard;o=air(c,vP);}`;
const F_SKYD = `in vec2 uv;out vec4 o;${G_COMMON}uniform sampler2D tSky;uniform vec4 uFr;uniform mat3 uRot;void main(){vec3 d=normalize(uRot*vec3(mix(uFr.x,uFr.y,uv.x),mix(uFr.z,uFr.w,uv.y),-1.));vec4 c=textureLod(tSky,dome(d),0.);float mu=dot(d,SUN);c+=SUNC*(smoothstep(.99995,.999985,mu)*180.+.35*pow(max(mu,0.),900.)+.045*pow(max(mu,0.),70.));if(d.y<0.)c=texture(tHaze,dome(vec3(d.x,.012,d.z)));o=c;}`;

function makeLandMesh() { const m = new Mesh(), n = 32; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) m.v([i / n, 0, j / n], [0, 1, 0]); const at = (i, j) => j * (n + 1) + i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) (i + j) & 1 ? (m.tri(at(i, j), at(i, j + 1), at(i + 1, j)), m.tri(at(i + 1, j), at(i, j + 1), at(i + 1, j + 1))) : (m.tri(at(i, j), at(i, j + 1), at(i + 1, j + 1)), m.tri(at(i, j), at(i + 1, j + 1), at(i + 1, j)));
  // skirts hide hairline gaps between neighbours
  for (let s = 0; s < 4; s++) for (let i = 0; i <= n; i++) { const [x, z] = [[i, 0], [i, n], [0, i], [n, i]][s], k = m.v([x / n, 1, z / n], [0, 1, 0]); if (i < n) { const [x2, z2] = [[i + 1, 0], [i + 1, n], [0, i + 1], [n, i + 1]][s]; m.tri(at(x, z), k, at(x2, z2)); m.tri(at(x2, z2), k, k + 1); } } return m.upload(); }
const LANDM = {};
const patchAttr = [[4, 4, gl.FLOAT, false, 0]];
function initLand() {
  LANDM.mesh = makeLandMesh(); LANDM.data = new Float32Array(4 * 4000); LANDM.inst = instBuf(LANDM.data, 16, patchAttr, gl.DYNAMIC_DRAW); LANDM.P = program(V_LAND, F_LAND); LANDM.W = program(V_WATER, F_WATER); LANDM.S = program(FSQ, F_SKYD); LANDM.PS = program(V_LAND, 'in vec3 vP;void main(){}');
  // height range of every quadtree cell down to 160 m, for culling
  LANDM.hr = []; for (let l = 0; l <= 8; l++) { const n = 1 << l; LANDM.hr[l] = new Float32Array(n * n * 2); } const n = 256, c = 160; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; for (let b = 0; b <= 4; b++) for (let a = 0; a <= 4; a++) { const h = land(-20480 + (i + a / 4) * c, -20480 + (j + b / 4) * c); lo = min(lo, h); hi = max(hi, h); } LANDM.hr[8].set([lo - 25, hi + 25], (j * n + i) * 2); }
  for (let l = 7; l >= 0; l--) { const m = 1 << l; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((j * 2 + b) * m * 2 + i * 2 + a) * 2; lo = min(lo, LANDM.hr[l + 1][k]); hi = max(hi, LANDM.hr[l + 1][k + 1]); } LANDM.hr[l].set([lo, hi], (j * m + i) * 2); } }
  const w = []; for (let x = -7200; x < 7200; x += 160) for (let z = -5000; z < 5000; z += 160) { let wet = false; for (let a = 0; a <= 8 && !wet; a++) for (let b = 0; b <= 8; b++) if (land(x + a * 20, z + b * 20) < waterY(x + a * 20) + .5) { wet = true; break; } if (wet) w.push(x, z, 160, 0); } LANDM.water = instBuf(new Float32Array(w), 16, patchAttr); LANDM.wn = w.length / 4;
}
// picks patches for a view. planes: inward normals through the eye; lod: how much sharper than a plain view this one is
function pickLand(cam, planes, lod, split, minSize = 20) {
  const D = LANDM.data; let n = 0; const go = (l, i, j) => { const s = 40960 / (1 << l), x = -20480 + i * s, z = -20480 + j * s, L = min(l, 8), q = l - L, k = ((j >> q) * (1 << L) + (i >> q)) * 2, lo = LANDM.hr[L][k], hi = LANDM.hr[L][k + 1], cx = x + s / 2 - cam[0], cy = (lo + hi) / 2 - cam[1], cz = z + s / 2 - cam[2], hy = (hi - lo) / 2, hs = s / 2;
    for (const p of planes) if (p[0] * cx + p[1] * cy + p[2] * cz + abs(p[0]) * hs + abs(p[1]) * hy + abs(p[2]) * hs < 0) return;
    const dx = max(0, abs(cx) - hs), dy = max(0, abs(cy) - hy), dz = max(0, abs(cz) - hs), d = hypot(dx, dy, dz) * lod; if (s > minSize && d < s * split * .5 * 1.0) { const near = cz > 0 ? 0 : 1, nx = cx > 0 ? 0 : 1; for (const b of [near, 1 - near]) for (const a of [nx, 1 - nx]) go(l + 1, i * 2 + a, j * 2 + b); return; } if (n < 3999) D.set([x, z, s, split], n++ * 4); };
  go(0, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, LANDM.inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 4); return n;
}
