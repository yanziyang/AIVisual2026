// Things computed once before the film: noise, light on the land, forest map, sky and clouds.
const TX = {};
const F_NOISE = `in vec2 uv;out vec4 o;uniform float uKind;
float h2(vec2 p,float n,float s){p=mod(p,n);vec3 q=fract(vec3(p.xyx+s*7.13)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 g2(vec2 p,float n,float s){float a=h2(p,n,s)*6.2831853;return vec2(cos(a),sin(a));}
float perlin(vec2 p,float n,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return 1.5*mix(mix(dot(g2(i,n,s),f),dot(g2(i+vec2(1,0),n,s),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1),n,s),f-vec2(0,1)),dot(g2(i+1.,n,s),f-1.),u.x),u.y);}
float fbm(vec2 p,float n,float s,float g){float a=1.,r=0.,t=0.;for(int i=0;i<6;i++){r+=a*perlin(p*n,n,s+float(i));t+=a;a*=g;n*=2.;}return r/t;}
float cell(vec2 p,float n,float s){p*=n;vec2 i=floor(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),q=c+vec2(h2(c,n,s),h2(c,n,s+5.));d=min(d,length(p-q));}return d;}
float rocky(vec2 p){float r=0.,a=.5,n=6.;for(int i=0;i<6;i++){float v=1.-abs(perlin(p*n+vec2(3.1,7.7)*0.,n,20.+float(i))*1.4);r+=a*v*v;a*=.52;n*=2.;}return r*.6+.25*cell(p,14.,40.)+.12*cell(p,37.,41.);}
void main(){vec2 e=vec2(1./512.,0.);
 if(uKind<.5)o=vec4(fbm(uv,4.,1.,.55)*.9+.5,fbm(uv,4.,11.,.55)*.9+.5,clamp(cell(uv,24.,3.),0.,1.),clamp(.5+.9*perlin(uv*128.,128.,5.)*.7+.5*perlin(uv*256.,256.,6.),0.,1.));
 else o=vec4(rocky(uv),(rocky(uv+e.xy)-rocky(uv-e.xy))*256.,(rocky(uv+e.yx)-rocky(uv-e.yx))*256.,fbm(uv,8.,31.,.6));}`;
// slope, open sky and sunlight for every point of a height map
const F_LIGHT = `in vec2 uv;out vec4 o;uniform float uSize;${G_LAND}const vec3 SUN=vec3(${SUN.map(v => v.toFixed(6)).join(',')});
void main(){vec2 p=(uv-.5)*uSize;float e=uSize>20000.?40.:5.,h=land(p);vec3 n=normalize(vec3(land(p-vec2(e,0))-land(p+vec2(e,0)),2.*e,land(p-vec2(0,e))-land(p+vec2(0,e))));
 float ao=0.;for(int i=0;i<14;i++){float a=(float(i)+.5)*.4488,m=0.,t=e*1.6;vec2 d=vec2(cos(a),sin(a));for(int k=0;k<11;k++){m=max(m,(landFast(p+d*t)-h)/t);t*=1.62;}ao+=1.-m/sqrt(1.+m*m);}
 float s=1.,t=e*1.5;for(int i=0;i<110;i++){vec3 q=vec3(p.x,h+1.,p.y)+SUN*t;float c=q.y-landFast(q.xz);s=min(s,.5+c/(t*.022+2.));if(s<=0.||q.y>3100.)break;t+=max(e*.7,t*.035);}
 o=vec4(n.xz*.5+.5,ao/14.,smoothstep(0.,1.,s));}`;
// what grows where: forest, share of larch, snow, hollows
const F_GROW = `in vec2 uv;out vec4 o;uniform float uSize;uniform sampler2D tN,tLight;${G_LAND}
void main(){vec2 p=(uv-.5)*uSize;vec4 L=texture(tLight,uv);vec2 a=L.xy*2.-1.;float ny=sqrt(max(0.,1.-dot(a,a))),h=land(p),e=uSize>20000.?60.:14.;
 float hol=(landFast(p+vec2(e,0))+landFast(p-vec2(e,0))+landFast(p+vec2(0,e))+landFast(p-vec2(0,e)))*.25-landFast(p);hol=hol/e*4.;
 float n1=texture(tN,p/5200.).x-.5,n2=texture(tN,p.yx/1300.+.3).y-.5,n3=texture(tN,p/340.).x-.5,alt=h-WL_;
 float line=smoothstep(90.,-110.,alt-(640.+320.*n1+260.*n2+120.*n3-90.*clamp(hol,0.,1.)-60.*a.y)),steep=smoothstep(.60,.76,ny+.12*n3);
 float dry=smoothstep(3.,8.,h-waterY(p.x)+3.*n3),floorv=smoothstep(16.,60.,alt+40.*n2),clear=smoothstep(-.17,.02,n2+.8*n1+.35*n3+.12*(1.-smoothstep(200.,600.,alt))),grove=smoothstep(.05,.13,n2+.5*n3);
 float f=line*steep*dry*mix(grove*.9,clear,floorv);f*=1.-.8*smoothstep(.25,.7,hol)*smoothstep(150.,400.,alt)*smoothstep(.93,.8,ny);
 float larch=clamp(smoothstep(180.,620.,alt+300.*n1)*.62+.9*n2+.5*n3+.05,0.,1.);
 float snow=smoothstep(-120.,160.,alt-(1330.+420.*n2+300.*n3)-170.*a.y*1.-60.)*smoothstep(.50,.72,ny+.25*n3);
 o=vec4(f,larch,snow,clamp(hol*.5+.5,0.,1.));}`.replace(/WL_/g, WL + '.');
const G_SKY = `
const float LO=2650.,HI=3900.;uniform highp sampler3D tV;
vec4 E0(){return vec4(12.6,12.9,12.6,10.4);}
vec4 sky(vec3 d,vec3 ro){float mu=dot(d,SUN),PR=.0597*(1.+mu*mu),g=.76,PM=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.9;float y=max(d.y,.004),L=min(60000./max(y,.08),90000.),ds=L/40.;vec4 c=vec4(0),od=vec4(0);
 for(int i=0;i<40;i++){float t=(float(i)+.5)*ds,a=ro.y-WL+y*t+t*t/1.27e7;float r=exp(-a/HR),m=exp(-a/HM);vec4 k=BR*r+BM*m;od+=k*ds*.5;vec4 sunT=exp(-(BR*HR*r+BM*HM*m)/SUN.y);c+=(BR*r*PR+BM*m*PM)*ds*exp(-od)*sunT*E0()+(BR*r+BM*m*.8)*ds*exp(-od)*vec4(.16,.22,.34,.33);od+=k*ds*.5;}return c;}
float vn(vec3 p){return textureLod(tV,p,0.).x;}
float dens(vec3 p){float h=(p.y-LO)/(HI-LO);if(h<0.||h>1.)return 0.;vec2 q=p.xz/16500.;float big=vn(vec3(q,.37))*.62+vn(vec3(q*2.7+.31,.81))*.38;float c=big-.575-h*h*.10;if(c<-.10)return 0.;
 float n=vn(p/2300.+.1)*.50+vn(p/1010.+.3)*.27+vn(p/430.+.6)*.15+vn(p/190.+.2)*.08;return sat((c*3.4+(n-.5)*2.1-h*.62)*3.2)*smoothstep(0.,.045+.03*n,h-.03*n);}
vec4 clouds(vec3 d,vec3 ro,vec4 bg){if(d.y<.018)return bg;float t0=(LO-ro.y)/d.y,t1=min((HI-ro.y)/d.y,t0+26000.);float far=smoothstep(75000.,26000.,t0);if(far<=0.)return bg;const int N=110;float ds=(t1-t0)/float(N),T=1.,t=t0+ds*hash1(d*913.7);vec4 c=vec4(0);float mu=dot(d,SUN),ph=.6*.0796*(1.-.49)/pow(1.49-1.4*mu,1.5)*1.6+.4*.0796;
 for(int i=0;i<N;i++){vec3 p=ro+d*t;float r=dens(p);if(r>0.){float od=0.,s=45.;for(int k=0;k<6;k++){od+=dens(p+SUN*s*1.5)*s;s*=1.75;}float k=r*.022,b=exp(-od*.022),b2=exp(-od*.0055);vec4 L=SUNC*1.1*(b*ph*3.2+b2*.13)*(1.-.6*exp(-r*3.))+SKYC*(.12+.22*sat((p.y-LO)/900.));vec3 v=d*t;vec4 A=exp(-(BR*.75+BM*.35)*t);L=L*A+sky(vec3(d.x,max(d.y,.01),d.z),ro)*(1.-A);float a=1.-exp(-k*ds);c+=T*a*L;T*=1.-a;if(T<.01)break;}t+=ds;}
 return mix(bg,c+bg*T,far);}`;
const F_HAZE = `in vec2 uv;out vec4 o;${G_COMMON}${G_SKY}void main(){float a=(uv.x-.5)*2.*PI,y=uv.y*uv.y,h=sqrt(1.-y*y);o=sky(vec3(sin(a)*h,y,-cos(a)*h),vec3(0,1200,0));}`;
const F_SKY = `in vec2 uv;out vec4 o;${G_COMMON}${G_SKY}void main(){float a=(uv.x-.5)*2.*PI,y=uv.y*uv.y,h=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(a)*h,y,-cos(a)*h),ro=vec3(0,1200,0);vec4 c=sky(d,ro);
 vec2 q=d.xz/(d.y+.12)*.22;float w=texture(tN,q*.6).x-.5,ci=smoothstep(.50,.80,texture(tN,vec2(q.x*.35+q.y*.25,q.y*1.15-q.x*.5)+w*.18).x*.75+texture(tN,q*2.3+w*.1).y*.25)*smoothstep(.03,.22,d.y);c=mix(c,c*.55+SUNC*.105,ci*.55);o=clouds(d,ro,c);}`;
const F_CSH = `in vec2 uv;out vec4 o;uniform sampler2D tN;void main(){float a=texture(tN,uv).x,b=texture(tN,uv*3.+.2).y;float d=smoothstep(.56,.70,a*.75+b*.25);o=vec4(1.-.78*d,0,0,1);}`;

async function bakeWorld() {
  const get = async f => new Float32Array(await (await fetch('/world/' + f)).arrayBuffer()), far = await get('far.bin'), hero = await get('hero.bin'); LAND.far = cubJS(far, FAR_N, FAR_M); LAND.hero = cubJS(hero, HERO_N, HERO_M);
  const up = (a, n) => { const t = tex2(n, n, gl.R32F); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RED, gl.FLOAT, a); return t; }; TX.tHero = up(hero, HERO_N); TX.tFar = up(far, FAR_N);
  const rep = { wrap: gl.REPEAT, levels: 10, aniso: 4 }; TX.tN = bake(target(512, 512, gl.RGBA8, 0, rep), F_NOISE, { uKind: 0 }, { mips: 1 }).tex; TX.tD = bake(target(512, 512, gl.RGBA16F, 0, rep), F_NOISE, { uKind: 1 }, { mips: 1 }).tex;
  const S = [['Hero', HERO_N, HERO_N * HERO_M], ['Far', FAR_N, FAR_N * FAR_M]]; for (const [k, n, size] of S) { const o = { levels: 11 }; TX['tLight' + k] = bake(target(n, n, gl.RGBA8, 0, o), F_LIGHT, { ...TX, uSize: size }, { mips: 1, strips: 16 }).tex; const g = target(n, n, gl.RGBA8, 0, o); TX['tGrow' + k] = bake(g, F_GROW, { ...TX, tLight: TX['tLight' + k], uSize: size }, { mips: 1 }).tex; if (k === 'Hero') { LAND.grow = new Uint8Array(n * n * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, LAND.grow); } }
  // tiling 3D noise for the clouds
  const n = 64, d = new Uint8Array(n * n * n), R = Rng(5), oct = [8, 16, 32].map(c => { const g = new Float32Array(c * c * c); for (let i = 0; i < g.length; i++) g[i] = R(); return [c, g]; }), sm = t => t * t * (3 - 2 * t);
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { let s = 0, a = .56; for (const [c, g] of oct) { const u = x * c / n, v = y * c / n, w = z * c / n, X = u | 0, Y = v | 0, Z = w | 0, fx = sm(u - X), fy = sm(v - Y), fz = sm(w - Z), at = (p, q, r) => g[((Z + r) % c * c + (Y + q) % c) * c + (X + p) % c]; s += a * lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), fx), lerp(at(0, 1, 0), at(1, 1, 0), fx), fy), lerp(lerp(at(0, 0, 1), at(1, 0, 1), fx), lerp(at(0, 1, 1), at(1, 1, 1), fx), fy), fz); a *= .5; } d[i] = 255 * s / .98; }
  TX.tV = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, TX.tV); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, n, n, n); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, n, n, n, gl.RED, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  TX.tCloudSh = bake(target(256, 256, gl.RGBA8, 0, { wrap: gl.REPEAT, levels: 5 }), F_CSH, TX, { mips: 1 }).tex;
  TX.tHaze = bake(target(128, 64, gl.RGBA16F, 0, { wrapS: gl.REPEAT }), F_HAZE, { ...TX, uCam: [0, 1200, 0] }).tex;
  TX.tSky = bake(target(4096, 1024, gl.RGBA16F, 0, { wrapS: gl.REPEAT, levels: 8 }), F_SKY, { ...TX, uCam: [0, 1200, 0] }, { strips: 48, mips: 1 }).tex;
}
