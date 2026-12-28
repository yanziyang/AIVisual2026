// Things worked out once before the film: noise, sky, light on the far mountains, bounced light in the crack.
const TX = {};
const F_NOISE2 = `in vec2 uv;out vec4 o;
float h2(vec2 p,float n,float s){p=mod(p,n);vec3 q=fract(vec3(p.xyx+s*7.13)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 g2(vec2 p,float n,float s){float a=h2(p,n,s)*6.2831853;return vec2(cos(a),sin(a));}
float perlin(vec2 p,float n,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return 1.5*mix(mix(dot(g2(i,n,s),f),dot(g2(i+vec2(1,0),n,s),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1),n,s),f-vec2(0,1)),dot(g2(i+1.,n,s),f-1.),u.x),u.y);}
float fbm(vec2 p,float n,float s,float g){float a=1.,r=0.,t=0.;for(int i=0;i<6;i++){r+=a*perlin(p*n,n,s+float(i));t+=a;a*=g;n*=2.;}return r/t;}
vec2 cell(vec2 p,float n,float s){p*=n;vec2 i=floor(p);float d=9.,e=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),q=c+vec2(h2(c,n,s),h2(c,n,s+5.));float l=length(p-q);if(l<d){e=d;d=l;}else e=min(e,l);}return vec2(d,e-d);}
float facet(vec2 p,float n,float s){p*=n;vec2 i=floor(p);float d=9.,r=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),q=c+vec2(h2(c,n,s),h2(c,n,s+5.));float l=dot(p-q,p-q)*(.7+.6*h2(c,n,s+9.));if(l<d){d=l;r=h2(c,n,s+13.)*.55+.22+dot(p-q,g2(c,n,s+17.))*.42;}}return r;}
void main(){vec2 wp=uv+.012*vec2(perlin(uv*9.,9.,70.),perlin(uv*9.,9.,71.))+.004*vec2(perlin(uv*41.,41.,72.),perlin(uv*41.,41.,73.));
 float r=facet(wp,5.,80.)*.40+facet(wp,13.,81.)*.27+facet(wp,31.,82.)*.17+facet(wp,71.,83.)*.10+(fbm(uv,30.,84.,.7)*.5+.5)*.14;
 vec2 w=uv+.02*vec2(perlin(uv*8.,8.,60.),perlin(uv*8.,8.,61.));float ck=smoothstep(0.,.10,cell(w,7.,40.).y)*.6+smoothstep(0.,.13,cell(w,19.,41.).y)*.4;
 o=vec4(r*.93-.10*(1.-ck),fbm(uv,40.,3.,.7)*.9+.5,fbm(uv,4.,31.,.55)*.95+.5,ck);}`;
// 3D cloud noise: x puffs with soft gaps, y large round billows, z small billows, w plain
const F_NOISE3 = `out vec4 o;uniform float uZ;const float N=128.;
uint uh(ivec3 p){uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;return n^(n>>13);}
ivec3 wr(ivec3 p,int n){return ((p%n)+n)%n;}
float worley(vec3 p,int n,int s){p*=float(n);ivec3 i=ivec3(floor(p));float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec3 c=i+ivec3(x,y,z);uint h=uh(wr(c,n)+s*101);vec3 q=vec3(c)+vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/1023.-p;d=min(d,dot(q,q));}return 1.-min(sqrt(d),1.);}
float gd(ivec3 i,vec3 d,int n,int s){uint h=uh(wr(i,n)+s*131);vec3 g=vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/511.5-1.;return dot(g,d);}
float pn(vec3 p,int n,int s){p*=float(n);vec3 q=floor(p),d=p-q,u=d*d*d*(d*(d*6.-15.)+10.);ivec3 i=ivec3(q);float r=0.;for(int k=0;k<8;k++){ivec3 e=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-u,u,vec3(e));r+=w.x*w.y*w.z*gd(i+e,d-vec3(e),n,s);}return r;}
float wf(vec3 p,int n,int s){return worley(p,n,s)*.625+worley(p,n*2,s+1)*.25+worley(p,n*4,s+2)*.125;}
void main(){vec3 p=vec3(gl_FragCoord.xy,uZ+.5)/N;float a=1.,r=0.,t=0.;int n=4;for(int i=0;i<4;i++){r+=a*pn(p,n,i);t+=a;a*=.55;n*=2;}r=clamp(r/t*1.1+.5,0.,1.);float w=wf(p,4,9);
 o=vec4(clamp((r-(1.-w)*.55)/(1.-(1.-w)*.55),0.,1.),w,wf(p,9,20),r);}`;
// clear sky by single scattering, plus a constant share for repeated scattering; high thin cloud streaks; below the horizon: bright haze
const F_SKY = `in vec2 uv;out vec4 o;uniform sampler2D tN;${G_NOISE}
void main(){float v=uv.y*2.-1.,y=sign(v)*v*v,a=(uv.x-.5)*6.2831853,h=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(a)*h,y,cos(a)*h);float mu=dot(d,SUN),g=.78,PR=.0597*(1.+mu*mu),PM=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
 const vec3 BR=vec3(5.8e-6,13.0e-6,29.5e-6);const float BM=9.e-6;float yy=max(y,.0),L=min(60000./max(yy,.05),240000.),dt=L/48.;vec3 c=vec3(0),od=vec3(0);
 for(int i=0;i<48;i++){float t=(float(i)+.5)*dt,al=600.+yy*t+t*t/1.27e7,r=exp(-al/8000.),m=exp(-al/1300.);vec3 k=BR*r+BM*m;od+=k*dt*.5;vec3 st=exp(-(BR*8000.*r+BM*1.1*1300.*m)/SUN.y*1.35);c+=(BR*r*PR+BM*m*PM)*dt*exp(-od)*st*vec3(23.,20.5,18.)+(BR*r+BM*m*.8)*dt*exp(-od)*vec3(.24,.27,.36);od+=k*dt*.5;}
 vec2 q=d.xz/(max(y,0.)+.10);q=mat2(.9,-.43,.43,.9)*q;float w=texture(tN,q*.031).z-.5,s=texture(tN,vec2(q.x*.021+w*.05,q.y*.10)).z*.62+texture(tN,q*vec2(.06,.21)+w*.12).z*.38;float ci=smoothstep(.50,.82,s+.22*(texture(tN,q*.013+.3).z-.5))*smoothstep(.02,.20,y);
 c=mix(c,c*.6+vec3(1.45,1.05,.74)*(1.+2.6*pow(max(mu,0.),14.)),ci*.55);
 if(y<0.)c=mix(c,vec3(1.25,1.02,.84)*(1.+.8*pow(max(mu,0.),3.)),smoothstep(0.,-.10,y));o=vec4(c,1.);}`;
// ---- far mountains on the eroded map ----
const FL = FLYMAP, SUNL = [FL.d[0] * SUN[2] + FL.d[1] * SUN[0], SUN[1], FL.d[1] * SUN[2] - FL.d[0] * SUN[0]];
const G_LAND = `
uniform sampler2D tHero,tFar;
vec2 toMap(vec2 p){return vec2(${f(FL.o[0])},${f(FL.o[1])})+p.y*vec2(${f(FL.d[0])},${f(FL.d[1])})+p.x*vec2(${f(FL.d[1])},${f(-FL.d[0])});}
vec2 fromMapDir(vec2 m){return vec2(dot(m,vec2(${f(FL.d[1])},${f(-FL.d[0])})),dot(m,vec2(${f(FL.d[0])},${f(FL.d[1])})));}
float heroK(vec2 m){vec2 a=abs(m);return smoothstep(5050.,4650.,max(a.x,a.y));}
float landM(vec2 m){float k=heroK(m);return mix(textureLod(tFar,m/40960.+.5,0.).x,textureLod(tHero,m/10240.+.5,0.).x,k)-160.;}
`;
const F_LLIGHT = `in vec2 uv;out vec4 o;uniform float uSize;${G_LAND}const vec3 S=${v3(SUNL)};
void main(){vec2 p=(uv-.5)*uSize;float e=uSize>20000.?40.:5.,h=landM(p);vec3 n=normalize(vec3(landM(p-vec2(e,0))-landM(p+vec2(e,0)),2.*e,landM(p-vec2(0,e))-landM(p+vec2(0,e))));
 float ao=0.;for(int i=0;i<10;i++){float a=(float(i)+.5)*.62832,m=0.,t=e*1.6;vec2 d=vec2(cos(a),sin(a));for(int k=0;k<9;k++){m=max(m,(landM(p+d*t)-h)/t);t*=1.75;}ao+=1.-m/sqrt(1.+m*m);}
 float s=1.,t=e*1.5;for(int i=0;i<90;i++){vec3 q=vec3(p.x,h+1.,p.y)+S*t;float c=q.y-landM(q.xz);s=min(s,.5+c/(t*.02+2.));if(s<=0.||q.y>2900.)break;t+=max(e*.8,t*.045);}
 o=vec4(n.xz*.5+.5,ao/10.,smoothstep(0.,1.,s));}`;
// ---- bounced light: from every point of the grid 72 rays look for sky or for sunlit rock ----
const F_GI = `layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;uniform float uZ;${G_NOISE}${G_LIGHT}${G_ROCK}
float dn(vec3 p){vec4 P=path(p.z);float d=bulk(p,P)+1.2*gn(p/14.);if(p.z>560.)d=min(d,length(p.xy-P.xy)-P.w);return d;}
void main(){vec3 u=vec3(gl_FragCoord.xy,uZ+.5)/vec3(${GI.nx}.,${GI.ny}.,${GI.nz}.);float z=mix(${f(GI.z0)},${f(GI.z1)},u.z);vec4 P=path(z);vec3 p=vec3(P.x+(u.x-.5)*${f(GI.hx * 2)},P.y+mix(${f(GI.y0)},${f(GI.y1)},u.y),z);
 float d0=dn(p);if(d0>0.){vec2 g=vec2(dn(p+vec3(1.5,0,0))-dn(p-vec3(1.5,0,0)),dn(p+vec3(0,1.5,0))-dn(p-vec3(0,1.5,0)));p.xy-=g/max(length(g),.05)*min(d0+1.,9.);}
 vec4 R=vec4(0),G=vec4(0),B=vec4(0);const int N=72;float ph=h3(ivec3(gl_FragCoord.xy,uZ))*6.283;
 for(int i=0;i<N;i++){float y=1.-2.*(float(i)+.5)/float(N),r=sqrt(1.-y*y),a=float(i)*2.39996+ph;vec3 d=vec3(r*cos(a),y,r*sin(a)),c=vec3(0);float t=.6;bool hit=false;for(int k=0;k<26;k++){float q=dn(p+d*t);if(q>0.){hit=true;break;}t+=max(-q*.8,.6);if(t>420.)break;}
  if(!hit)c=d.y>-.04?min(skyBlur(d,4.),vec3(4.)):vec3(1.05,.86,.70);
  else{vec3 h=p+d*(t-.5),e=vec3(1.,0,0);vec3 n=-normalize(vec3(dn(h+e)-dn(h-e),dn(h+e.yxy)-dn(h-e.yxy),dn(h+e.yyx)-dn(h-e.yyx)));float nl=dot(n,SUN);c=vec3(.21,.20,.20);if(nl>0.){float s=1.2;bool sh=false;for(int k=0;k<18;k++){float q=dn(h+n*.8+SUN*s);if(q>0.){sh=true;break;}s+=max(-q*.8,1.);if(s>380.)break;}if(!sh)c+=vec3(.50,.40,.31)*SUNC*nl*.3183;}else c+=0.;}
  vec4 w=vec4(1.,d*2.);R+=w*c.r;G+=w*c.g;B+=w*c.b;}
 o0=R/float(N);o1=G/float(N);o2=B/float(N);}`;
function tex3(nx, ny, nz, fmt, wrap) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, nx, ny, nz); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_WRAP_R, wrap]]) gl.texParameteri(gl.TEXTURE_3D, k, v); return t; }
async function bake3(P, list, nx, ny, nz, sets, every = 8) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(P, sets); for (let z = 0; z < nz; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, nx, ny); list.forEach((t, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, z)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); use(P, { uZ: z }); fsq(); if (z % every === every - 1) { gl.finish(); await nextTick(); } } gl.deleteFramebuffer(fb); gl.deleteProgram(P.p); }
async function bakeWorld() {
  TX.path = tex2(2048, 4, gl.RGBA32F, { filter: gl.NEAREST }); edit(TX.path); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, ZN / 2048, gl.RGBA, gl.FLOAT, PATH.T);
  const N2 = target(1024, 1024, gl.RGBA16F, false, { levels: 11, wrap: gl.REPEAT, aniso: 8 }); TX.noise = bake(N2, F_NOISE2, {}, { mips: true }).tex;
  TX.vol = tex3(128, 128, 128, gl.RGBA8, gl.REPEAT); await bake3(program(FSQ, F_NOISE3), [TX.vol], 128, 128, 128, {}, 16);
  const S = target(1024, 512, gl.RGBA16F, false, { levels: 8, wrapS: gl.REPEAT }); TX.sky = bake(S, F_SKY, { tN: TX.noise }, { mips: true, strips: 4 }).tex;
  const load = async n => new Float32Array(await (await fetch('/world/' + n)).arrayBuffer()); let a = await load('hero.bin'); for (let i = 0; i < a.length; i++) if (a[i] < 128) a[i] = 128; TX.hero = tex2(2048, 2048, gl.R32F); edit(TX.hero); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, 2048, gl.RED, gl.FLOAT, a);
  a = await load('far.bin'); TX.far = tex2(1024, 1024, gl.R32F); edit(TX.far); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1024, gl.RED, gl.FLOAT, a); a = null;
  const H = { tHero: TX.hero, tFar: TX.far }; TX.lHero = bake(target(2048, 2048, gl.RGBA8, false, { levels: 12, aniso: 8 }), F_LLIGHT, { ...H, uSize: 10240 }, { strips: 32, mips: true }).tex; await nextTick(); TX.lFar = bake(target(1024, 1024, gl.RGBA8, false, { levels: 11, aniso: 8 }), F_LLIGHT, { ...H, uSize: 40960 }, { strips: 8, mips: true }).tex;
  TX.gi = [0, 1, 2].map(() => tex3(GI.nx, GI.ny, GI.nz, gl.RGBA16F, gl.CLAMP_TO_EDGE)); await bake3(program(VQ, F_GI), TX.gi, GI.nx, GI.ny, GI.nz, { tPath: TX.path, tSky: TX.sky }, 4);
}
