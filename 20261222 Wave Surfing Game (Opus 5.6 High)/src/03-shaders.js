// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------
const SUN_ELEV = 23 * Math.PI / 180, SUN_AZ = 24 * Math.PI / 180;
const SUN_DIR = [-Math.cos(SUN_ELEV) * Math.cos(SUN_AZ), Math.sin(SUN_ELEV), Math.cos(SUN_ELEV) * Math.sin(SUN_AZ)];
const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;

const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
`;

// Shared by everything that is lit
const LIGHT = `
const vec3 SUN = ${v3(SUN_DIR)};
const vec3 SUNC = vec3(3.5,2.75,1.95);
uniform sampler2D uSky; uniform vec3 uCam; uniform float uT;
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)*.1591549+.5, sqrt(clamp(d.y,0.,1.))*.995+.0025); }
vec3 sky(vec3 d,float lod){ return textureLod(uSky,skyUV(d),lod).rgb; }
vec3 fogColor(vec3 d){ vec3 h=normalize(vec3(d.x,.035,d.z)); return sky(h,4.5); }
vec3 fog(vec3 c,vec3 p,float k){ vec3 v=p-uCam; float r=length(v); vec3 d=v/r; float a=1.-exp(-r*k);
  return mix(c,fogColor(d),a); }
vec3 ambient(vec3 n){ return mix(vec3(.10,.20,.26),mix(vec3(.55,.60,.62),vec3(.34,.50,.80),clamp(n.y,0.,1.)),clamp(n.y*.5+.5,0.,1.)); }
`;

const S = {};

// --- sky panorama, painted once at start-up in tiles ------------------------
S.skyBake = [FULL_VS, NOISE + `
in vec2 vUV; out vec4 o; const vec3 SUN=${v3(SUN_DIR)};
float shape(vec2 p){ // cumulus footprint
  float c=fbm2(p*.00042+vec2(3.7,9.1)); c+=.22*(vn2(p*.00016+4.)-.5); return c; }
float dens(vec3 p,bool fine){
  float h=(p.y-900.)/1500.; if(h<0.||h>1.) return 0.;
  float c=shape(p.xz); float top=smoothstep(.50,.78,c);
  vec3 pd=normalize(p); float clr=smoothstep(.86,.985,dot(normalize(vec3(pd.x,0.,pd.z)),normalize(vec3(SUN.x,0.,SUN.z))))*smoothstep(.10,.22,pd.y); float d=(c-.575-.20*clr-.075*smoothstep(.22,.6,pd.y))*7. - h*h*2.0*(1.15-top) ; d*=smoothstep(0.,.05,h);
  if(d<-.6) return 0.;
  float n=vn3(p*.0036)*.55+vn3(p*.0078+5.)*.28; if(fine) n+=vn3(p*.018+2.)*.15+vn3(p*.043)*.07;
  d-=(n-.36)*1.5; return clamp(d*4.,0.,1.); }
void main(){
  float y=pow(clamp((vUV.y-.0025)/.995,0.,1.),2.), a=(vUV.x-.5)*6.2831853, r=sqrt(max(0.,1.-y*y));
  vec3 d=vec3(cos(a)*r,y,sin(a)*r);
  float mu=max(dot(d,SUN),0.);
  vec3 zen=vec3(.022,.105,.36), mid=vec3(.11,.32,.70), hor=vec3(.86,.86,.82);
  vec3 c=mix(mid,zen,smoothstep(.12,.75,y)); c=mix(c,hor,exp(-y*10.));
  c+=vec3(1.,.72,.42)*(.42*pow(mu,5.)+.75*pow(mu,28.))*(.55+.45*exp(-y*2.));
  c+=vec3(1.,.85,.6)*1.6*pow(mu,240.);
  // cirrus
  vec2 cp=d.xz/(y+.08); float ci=fbm2(vec2(cp.x*.55+cp.y*.35,cp.y*2.6-cp.x*.9)*1.3+11.);
  ci=smoothstep(.52,.86,ci)*smoothstep(.05,.3,y)*smoothstep(.35,.6,vn2(cp*.7+3.));
  c=mix(c,vec3(1.05,1.0,.95)*(1.+1.3*pow(mu,8.)),ci*.55);
  // cumulus
  if(y>.012){
    float t0=900./y, t1=min(2400./y,t0+9000.); const int N=72; float dt=(t1-t0)/float(N);
    float t=t0+dt*h12(gl_FragCoord.xy); float T=1.; vec3 L=vec3(0.);
    float ph=.55+1.5*pow(mu,6.)+3.*pow(mu,40.);
    for(int i=0;i<N;i++){
      vec3 p=d*t; float s=dens(p,true);
      if(s>.01){
        float od=0.; for(int k=1;k<=4;k++) od+=dens(p+SUN*(float(k)*float(k)*38.),false)*(float(k)*38.);
        float sh=exp(-od*.0085)*.85+.15*exp(-od*.0015); float h=clamp((p.y-900.)/1300.,0.,1.);
        float pw=1.-.55*exp(-s*3.);
        vec3 li=vec3(2.35,2.02,1.62)*sh*ph*pw+mix(vec3(.26,.34,.46),vec3(.48,.60,.80),h)*.9;
        float al=1.-exp(-s*dt*.022); L+=T*al*li; T*=1.-al; if(T<.02) break;
      }
      t+=dt; }
    float hz=exp(-t0*.000055); L=mix(hor*(1.-T)*1.02+vec3(.5,.35,.2)*pow(mu,5.)*(1.-T),L,hz);
    c=c*T+L; }
  o=vec4(c,1.); }`];

// --- tiling water slope map: sum of directional waves (rg slope, b height) --
S.waterBake = [FULL_VS, `
in vec2 vUV; out vec4 o; uniform vec4 uK[64];
void main(){ vec2 s=vec2(0.); float h=0.; for(int i=0;i<64;i++){ vec4 k=uK[i]; float a=6.2831853*dot(k.xy,vUV)+k.w;
  float sh=sin(a); float e=exp(sh-1.); h+=k.z*(e-.45); s+=k.xy*k.z*6.2831853*e*cos(a); } o=vec4(s,h,1.); }`];

// --- tiling foam: r lacy web, g soft clouds, b fine bubbles, a streaks -------
S.foamBake = [FULL_VS, `
in vec2 vUV; out vec4 o;
vec2 h2(vec2 p,float n){ p=mod(p,n); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
float fb(vec2 u,float n){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(u*n,n); n*=2.; a*=.5; } return s; }
vec2 wor(vec2 u,float n){ vec2 p=u*n,i=floor(p),f=fract(p); float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+h2(i+g,n)-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b)b=d; } return sqrt(vec2(a,b)); }
void main(){ vec2 u=vUV; vec2 w=vec2(fb(u+.13,8.),fb(u+.57,8.))-.5; vec2 q=u+w*.09;
  vec2 a=wor(q,9.),b=wor(q+w*.04,23.),c=wor(u+w*.02,61.);
  float web=max(1.-smoothstep(.0,.20,a.y-a.x),.8*(1.-smoothstep(.0,.24,b.y-b.x))); web=web*.75+.35*(1.-smoothstep(0.,.35,c.y-c.x));
  float fg=fb(u,5.);
  o=vec4(clamp(web,0.,1.),clamp((fg-.25)*2.,0.,1.),clamp(1.-c.x*1.1,0.,1.),clamp((fb(vec2(u.x,u.y*6.)+w*.05,6.)-.25)*2.,0.,1.)); }`];

// --- spray puffs: 2x2 atlas, r density, g inner light ------------------------
S.puffBake = [FULL_VS, NOISE + `
in vec2 vUV; out vec4 o; void main(){ vec2 c=floor(vUV*2.),u=fract(vUV*2.)*2.-1.; float s=dot(c,vec2(13.1,37.7));
  vec2 q=u*2.3+s; vec2 w=vec2(fbm2(q*1.4),fbm2(q*1.4+9.))-.5; float r=length(u+w*.75);
  float n=fbm2(q*2.6+w*2.); float d=smoothstep(.92,.05,r+(n-.5)*1.0); d*=smoothstep(1.,.72,length(u));
  float k=fbm2(q*2.6+w*2.+vec2(-.35,.35)); o=vec4(d,clamp(.5+(n-k)*2.2,0.,1.),0.,1.); }`];

// --- ocean -------------------------------------------------------------------
const OCEAN_VS_LIB = WAVE_SRC + `
uniform vec4 uW[16];   // crest x, height, break z, peel direction
uniform vec2 uW2[16];  // seed, blend-in
uniform float uT, uZc; uniform vec3 uCam; uniform mat4 uVP; uniform sampler2D uFoam;
const vec3 SUN=${v3(SUN_DIR)};
struct Sec { float ph,He,F,st,qs,Xt,off,xc; };
Sec sec(vec4 w,float seed,float z){ Sec s; s.ph=wPh(z,w.z,w.w); s.He=wHe(s.ph,w.y); s.F=wF(s.ph,w.y); s.st=wSt(s.ph); s.qs=lipQs(s.ph);
  s.Xt=lipXt(s.ph,s.F); 
  float rag=sin(z*1.9+seed)*.5+sin(z*4.3+uT*2.)*.3+sin(z*.7-uT)*.6; s.Xt*=1.+.07*rag*smoothstep(1.2,.6,s.ph)+.0*z;
  s.off=crestOff(z,seed); s.xc=w.x; return s; }
// returns local (u, y) for a row
vec2 cross2(Sec s,float reg,float a){
  float u,y;
  if(reg<.5){ u=-HALF_LAM*pow(1.-a,1.7); y=backY(u,s.He); }
  else if(reg<1.5){ u=s.Xt*a; y=lipY(u,s.F,s.He); }
  else if(reg<2.5){ float r=1.-a; float x0=wallX(s.qs,s.F,s.st),y0=wallY(s.qs,s.He,s.st); u=mix(x0,s.Xt,r); float top=lipY(u,s.F,s.He);
    float th=mix(s.He*.085*(1.-.65*r)*smoothstep(0.,.25,s.Xt/s.F),lipY(x0,s.F,s.He)-y0,pow(1.-r,3.)); y=top-th; }
  else if(reg<3.5){ float q=mix(s.qs,1.,a); u=wallX(q,s.F,s.st); y=wallY(q,s.He,s.st)+dipY(u,s.F,s.He); 
    // hollow the face behind the lip
    u-=.10*s.F*sin(3.1416*clamp((q-s.qs)/(1.-s.qs),0.,1.))*smoothstep(.1,.8,s.ph)*(1.-smoothstep(2.,2.6,s.ph))*(1.-a); }
  else { u=mix(s.F,HALF_LAM,a); y=dipY(u,s.F,s.He); }
  return vec2(u,y); }
float mat1(Sec s,float reg,float a,float u){
  if(reg<.5) return matBack(u,s.F);
  if(reg<1.5) return .3*s.F+u*.8;
  if(reg<2.5) return matWall(s.qs,s.F)-(1.-a)*s.Xt*.6;
  if(reg<3.5) return matWall(mix(s.qs,1.,a),s.F);
  return u; }
`;
S.ocean = [OCEAN_VS_LIB + `
layout(location=0) in vec3 aV;  // region, a, column
uniform int uI; uniform float uSpan,uFar;
out vec3 vP; out vec3 vN; out vec3 vTg; out vec2 vM; out vec4 vA; out vec4 vB;
float colZ(float c){ float k=c*c; return c*52.+uSpan*k*k*k*c; }
vec3 place(Sec s,vec2 c,float z){ return vec3(s.xc+c.x+s.off*offW(c.x),c.y,z); }
void main(){
  vec4 w=uW[uI]; float seed=uW2[uI].x; float reg=aV.x,a=aV.y; float z=uZc+colZ(aV.z);
  Sec s=sec(w,seed,z); vec2 c=cross2(s,reg,a); vec3 p=place(s,c,z);
  bool lipc=(reg>.5&&reg<2.5&&s.Xt<.12);
  float r2=reg,a0=a; if(lipc){ r2=3.; a0=0.; }
  float e=reg<.5?.012:.02; vec2 c1=cross2(s,r2,max(a0-e,0.)),c2=cross2(s,r2,min(a0+e,1.));
  float dz=.35+abs(aV.z)*2.; Sec sp=sec(w,seed,z+dz),sm=sec(w,seed,z-dz);
  vec3 zt=place(sp,cross2(sp,r2,a0),z+dz)-place(sm,cross2(sm,r2,a0),z-dz);
  vec3 tg=vec3(c2-c1,0.); tg=normalize(tg+vec3(1e-5,0.,0.)); vec3 n=normalize(cross(zt,tg));
  float m=s.xc+mat1(s,reg,a,c.x);
  // soften the crease along the green crest
  float cr=(1.-smoothstep(-.1,.2,s.ph)); if(reg<.5) n=normalize(mix(n,normalize(vec3(.25,1.,0.)),cr*smoothstep(.93,1.,a)*.8)); if(reg>2.5&&reg<3.5) n=normalize(mix(n,normalize(vec3(.25,1.,0.)),cr*smoothstep(.10,0.,a)*.8));
  float bore=smoothstep(1.7,2.5,s.ph)*step(.5,reg)*(1.-step(3.5,reg)); 
  float ch=chopY(m,z,uT); float calm=1.-.55*clamp(c.y/s.He,0.,1.); float cf=1.-smoothstep(70.,230.,abs(z-uZc)); ch*=cf; calm*=1.; p.y+=ch*calm*(reg>.5&&reg<2.5?mix(1.,.4,smoothstep(0.,.5,reg<1.5?a:1.-a)):1.);
  float eps=.6; n=normalize(n-vec3(chopY(m+eps,z,uT)*cf-ch,0.,chopY(m,z+eps,uT)*cf-ch)/eps*calm*n.y);
  if(bore>0.){ float k=textureLod(uFoam,vec2(m*.031+uT*.05,z*.043),2.).g+.6*textureLod(uFoam,vec2(m*.09,z*.11-uT*.08),1.5).g; p+=n*(k-.75)*mix(2.6,.7,uFar)*bore*smoothstep(0.,.25,c.y/s.He); }
  // sun visibility: walk toward the sun through this wave's own profile
  float sh=1.; float se=SUN.y/length(SUN.xz); vec2 sd=SUN.xz/length(SUN.xz);
  if(reg>.5||c.x>-12.){ for(int i=1;i<=7;i++){ float d=float(i)*float(i)*.55; float ux=c.x+sd.x*d; float hy=c.y+se*d; float g;
      if(ux<0.) g=backY(ux,s.He); else { float k=clamp(1.-ux/s.F,0.,1.); g=s.He*mix(k*k*(3.-2.*k),pow(k,2.6),s.st); }
      sh=min(sh,smoothstep(-.9,.6,(hy-g)/(.35+d*.10))); } }
  if(reg>1.5&&reg<3.5) sh*=1.-.85*smoothstep(0.,2.5,s.Xt-c.x);
  float tube=(reg>1.5)?smoothstep(0.,2.5,s.Xt-c.x)*smoothstep(.1,.7,s.ph):0.;
  float hr=clamp(c.y/s.He,0.,1.); float thick=48.*.6366*acos(sqrt(clamp(hr,0.,1.)))+max(c.x,0.)*.6;
  if(reg>.5&&reg<2.5){ float lk=reg<1.5?a:1.-a; float t0=48.*.6366*acos(sqrt(clamp(wallY(s.qs,s.He,s.st)/s.He,0.,1.))); thick=mix(reg<1.5?1.5:t0,1.1+.06*s.He,smoothstep(0.,.55,lk)); }
  vP=p; vN=n; vTg=tg; vM=vec2(m,z); vA=vec4(s.ph,hr,(reg>.5&&reg<2.5)?(reg<1.5?a:1.-a):0.,sh); vB=vec4(thick,tube,(reg>.5&&reg<2.5&&!lipc)?1.:0.,(reg>2.5)?1.:(reg<.5?-1.:0.));
  gl_Position=uVP*vec4(p,1.); }`,
LIGHT + `
in vec3 vP; in vec3 vN; in vec3 vTg; in vec2 vM; in vec4 vA; in vec4 vB; out vec4 o;
uniform sampler2D uWat,uFoam,uTrail; uniform vec4 uTrailR; uniform vec4 uBody[2]; uniform float uFar;
void main(){
  vec3 V=uCam-vP; float dist=length(V); V/=dist;
  float ph=vA.x,hr=vA.y,lr=vA.z,sh=vA.w,thick=vB.x,tube=vB.y,lip=vB.z;
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 T=normalize(vTg-N*dot(N,vTg)),B=normalize(cross(T,N));
  // detail slopes in material space: anchored to the water, so the face draws them up into streaks
  vec2 m=vM; float face=smoothstep(.12,.6,1.-N.y);
  vec2 s1=texture(uWat,m*.052+uT*vec2(.010,.006)).xy, s2=texture(uWat,mat2(.8,.6,-.6,.8)*m*.017-uT*vec2(.004,-.003)).xy, s3=texture(uWat,mat2(.28,.96,-.96,.28)*m*vec2(.17,.17)+uT*.021).xy;
  float fd=1./(1.+dist*.006);
  vec2 sl=s2*.85+s1*.75*fd+s3*.42/(1.+dist*.03); sl*=mix(.95,.62,face)*mix(1.,.8,hr);
  vec3 n=normalize(N-(T*sl.x+B*sl.y));
  float nv=dot(n,V); n=normalize(n+V*max(0.,.22-nv)*.9); nv=max(dot(n,V),.02); // ripples tilted away from the eye are hidden by their neighbours
  // reflection
  vec3 R=reflect(-V,n); float up=smoothstep(-.55,.30,R.y); R.y=abs(R.y)*.85+.07; float rough=.10+.16*(1.-fd);
  vec3 env=sky(normalize(R),3.0+rough*9.)*up+vec3(.010,.085,.125)*(1.-up);
  env*=1.-.75*tube; env*=mix(vec3(1.),vec3(.40,.52,.60),face); env*=mix(1.,.7,face*(1.-sh));
  float F=.02+.72*pow(1.-nv,5.)*mix(1.,.6,rough*3.);
  // sunlight glitter
  vec3 H=normalize(V+SUN); float a2=mix(.0042,.02,clamp(dist*.0022,0.,1.)); float nh=max(dot(n,H),0.); float dd=nh*nh*(a2-1.)+1.;
  float spec=a2/(3.1416*dd*dd)*max(dot(n,SUN),0.)*.25*(.05+.95*pow(1.-max(dot(V,H),0.),5.))*1.15;
  // water body: deep scattering plus sunlight carried through the thin upper wave
  float up2=clamp(N.y*.5+.5,0.,1.);
  vec3 deep=vec3(.0018,.026,.058)*(.40+.80*up2)*mix(.8,1.35,sh);
  deep+=vec3(.0,.058,.064)*max(dot(N,SUN),0.)*sh;
  vec3 ab=vec3(.60,.082,.074); float back=.30+.70*pow(clamp(dot(-V,normalize(vec3(SUN.x,.05,SUN.z)))*.5+.5,0.,1.),2.);
  float rip=1.+1.5*(s1.x*.5+s3.y*.35)*1.1+.8*(texture(uFoam,vec2(m.x*.012,m.y*.05)).a-.45);
  vec3 trans=exp(-ab*(thick*1.55+1.0))*vec3(.24,1.0,.92)*.98*back*clamp(rip*rip,.18,2.6)*mix(.20,1.,max(lip,smoothstep(.02,.75,N.x)));
  trans*=mix(1.,.55,tube)*(1.-.9*smoothstep(1.7,2.6,ph)); if(uFar>.5) trans*=.6;
  vec3 col=(deep+trans)*(1.-F)+env*F+SUNC*spec*sh*(1.-.8*tube);
  // foam --------------------------------------------------------------------
  vec4 f1=texture(uFoam,m*.045), f2=texture(uFoam,m*.013+.37), f3=texture(uFoam,vec2(m.x*.035,m.y*.16)+.11);
  float web=f1.r*.7+f1.b*.3;
  float amt=smoothstep(.63,.95,f2.g)*.42*(1.-.5*face);                                   // old foam patches
  amt+=smoothstep(.55,.95,f3.a)*(.16+.34*hr)*face*smoothstep(-6.,-1.,ph);               // drawn up the face
  float brk=smoothstep(1.5,2.3,ph); amt+=brk*(vB.w<0.?.9*smoothstep(.0,.7,hr)+.25:1.45*smoothstep(-.02,.25,hr)+.6);  // white water
  amt+=lip*(.12+1.05*smoothstep(.45,1.,lr)+.28*smoothstep(.5,1.,f3.a)*smoothstep(.05,.4,lr))*smoothstep(.0,.35,ph);
  amt+=(1.-lip)*smoothstep(.86,1.,hr)*smoothstep(-1.6,.1,ph)*.75*(vB.w<0.?1.:.6);        // feathering crest
  amt+=tube*smoothstep(1.1,2.,ph)*.7;
  vec2 tuv=(m-uTrailR.xy)*uTrailR.z+.5; vec2 te=abs(tuv-.5); if(max(te.x,te.y)<.49){ float tr=texture(uTrail,tuv).r; amt+=tr*(.95+.75*(f1.g-.4)+.35*f2.g); }
  float foam=smoothstep(.0,.55,amt-(1.-web)*.95); foam=max(foam,smoothstep(.95,1.6,amt)*(.75+.25*f1.g));
  float thin=smoothstep(.05,.8,amt)*.22*(.5+.5*f1.g);
  vec3 fn=normalize(N+(T*(f1.g-.5)+B*(f2.g-.5))*.5-(T*sl.x+B*sl.y)*.35);
  float fl=max(dot(fn,SUN)*.75+.25,0.)*sh; float fback=pow(clamp(dot(-V,SUN),0.,1.),3.)*.8*hr;
  vec3 fc=(SUNC*(fl+fback*.35)*.42+ambient(fn)*.80)*vec3(.94,.97,1.)*(.72+.28*web)*(1.-.35*tube)+trans*.9+vec3(.0,.035,.05)*(1.-sh);
  col=mix(col,vec3(.05,.27,.30)*(.35+.9*sh),thin*(1.-foam)); col=mix(col,fc,clamp(foam,0.,.97));
  // the surfer's shadow: distance to a segment lying on the water
  if(dist<90.){ vec3 d0=vP-uBody[0].xyz; vec3 ax=uBody[1].xyz-uBody[0].xyz; vec3 sd=SUN; // closest approach of the sun ray to the body axis
    vec3 r=d0; float a=dot(ax,ax),b=dot(ax,sd),d=dot(ax,r),e=dot(sd,r),den=max(a-b*b,1e-3); float t=clamp((d-b*e)/den,0.,1.); float k=max(dot(uBody[0].xyz+ax*t-vP,sd),0.);
    vec3 q=vP+sd*k-(uBody[0].xyz+ax*t); float rr=length(q); float w=.30+k*.03; col*=1.-.62*smoothstep(w+.12+k*.05,w*.45,rr)*step(.02,k)*uBody[0].w; }
  // lip tears into drops at its leading edge
  if(lip>.5&&lr>.80&&ph<1.35){ if(f1.b*.55+f2.r*.45<(lr-.80)*3.4) discard; }
  col=fog(col,vP,.00042); o=vec4(col,1.); }`];

// --- flat water out to the horizon -------------------------------------------
S.far = [`layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uCam; out vec3 vP; void main(){ vP=vec3(uCam.x+aP.x*9000.,-2.2,uCam.z+aP.y*9000.); gl_Position=uVP*vec4(vP,1.); }`,
LIGHT + `in vec3 vP; out vec4 o; uniform sampler2D uWat;
void main(){ vec3 V=uCam-vP; float dist=length(V); V/=dist; vec2 s=texture(uWat,vP.xz*.017).xy*.5+texture(uWat,vP.zx*.0031).xy*.6;
  vec3 n=normalize(vec3(-s.x,1.,-s.y)*vec3(.8,1.,.8)); float nv=max(dot(n,V),0.); vec3 R=reflect(-V,n); R.y=abs(R.y)+.03;
  float F=.02+.60*pow(1.-nv,5.); vec3 H=normalize(V+SUN); float nh=max(dot(n,H),0.); float dd=nh*nh*(.03-1.)+1.;
  vec3 c=mix(vec3(.004,.055,.10),sky(normalize(R),4.),F)+SUNC*.03/(3.1416*dd*dd)*.045; o=vec4(fog(c,vP,.00042),1.); }`];

S.skyDraw = [`out vec3 vD; uniform mat4 uIVP; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 a=uIVP*vec4(p,1.,1.); vec4 b=uIVP*vec4(p,-1.,1.); vD=a.xyz/a.w-b.xyz/b.w; gl_Position=vec4(p,1.,1.); }`,
LIGHT + `in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD); vec3 c=sky(vec3(d.x,max(d.y,.0008),d.z),0.); float mu=dot(d,SUN);
  c+=vec3(26.,21.,14.)*smoothstep(.99982,.99992,mu); if(d.y<0.) c=fogColor(d); o=vec4(c,1.); }`];

// --- land ----------------------------------------------------------------------
S.land = [`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uOff; out vec3 vP,vN,vL; void main(){ vL=aP; vP=aP+uOff; vN=aN; gl_Position=uVP*vec4(vP,1.); }`,
LIGHT + NOISE + `in vec3 vP,vN,vL; out vec4 o; uniform float uKind;
void main(){ vec3 n=normalize(vN); vec3 p=vL; float ds=length(uCam-vP),lf=exp(-ds*.0011); float a=fbm2(p.xz*.022+p.y*.013),b=mix(.5,vn2(p.xz*.13+p.y*.09),lf*.5+.3),str=vn2(vec2(p.y*.09+a*3.,(p.x+p.z)*.012));
  n=normalize(n+vec3(a-.5,0.,b-.5)*.55);
  float st=smoothstep(.80,.52,n.y+(a-.5)*.35);
  vec3 grass=mix(vec3(.010,.034,.010),vec3(.060,.105,.020),a*1.15)*(.55+.5*b); vec3 rock=mix(vec3(.075,.052,.038),vec3(.20,.135,.085),str)*(.7+.5*b);
  vec3 c=mix(grass,rock,st*.42); c=mix(c,vec3(.52,.42,.28),smoothstep(9.,3.,p.y+a*5.)*uKind);
  if(uKind<0.) c=mod(p.y,18.)<9.?vec3(.82,.78,.70):vec3(.62,.12,.05);
  float nl=max(dot(n,SUN),0.); vec3 l=c*(SUNC*nl*1.15+ambient(n)*.8+vec3(.2,.16,.08)*max(-dot(n,SUN),0.)*.25);
  float surf=smoothstep(7.,1.5,p.y+sin(uT*.5+p.z*.012)*2.+a*4.); l=mix(l,vec3(1.5,1.42,1.3),surf*.95);
  l*=.86; o=vec4(fog(l,vP,.00016),1.); }`];

// --- surfer and board ------------------------------------------------------------
S.body = [`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aB; // bones a,b, weight, -
uniform mat4 uVP; uniform mat4 uBone[16]; out vec3 vP,vN; out vec4 vC;
void main(){ mat4 m=uBone[int(aB.x+.5)]*(1.-aB.z)+uBone[int(aB.y+.5)]*aB.z; vec4 p=m*vec4(aP,1.); vP=p.xyz; vN=mat3(m)*aN; vC=aC; gl_Position=uVP*p; }`,
LIGHT + `in vec3 vP,vN; in vec4 vC; out vec4 o; uniform float uShade; uniform vec3 uFace;
void main(){ vec3 n=normalize(vN),V=normalize(uCam-vP); float gloss=vC.a; float nl=dot(n,SUN); float sh=mix(.10,1.,uShade);
  float wrap=max((nl+.25)/1.25,0.); vec3 c=vC.rgb; vec3 l=c*(SUNC*wrap*sh*.95+ambient(n)*.85+vec3(.02,.12,.13)*max(-n.y,0.));
  float rim=pow(1.-max(dot(n,V),0.),3.); l+=SUNC*rim*max(dot(-V,SUN)*.6+.4,0.)*.35*sh*(.3+c); 
  vec3 H=normalize(V+SUN); float pw=mix(18.,160.,gloss); l+=SUNC*pow(max(dot(n,H),0.),pw)*(.10+.65*gloss)*sh*step(0.,nl);
  vec3 R=reflect(-V,n); l+=sky(normalize(vec3(R.x,abs(R.y)+.02,R.z)),4.)*(.03+.5*pow(1.-max(dot(n,V),0.),5.))*(.3+gloss);
  o=vec4(l,1.); }`];

// --- spray ---------------------------------------------------------------------
S.spray = [`layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; // pos,size ; vel stretch xyz, alpha(+kind)
uniform mat4 uVP; uniform vec3 uCam,uRt,uUp; uniform float uAsp; out vec2 vU; out float vAl,vK; out vec3 vP;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float k=floor(aB.w); vAl=aB.w-k; vK=k; float id=float(gl_InstanceID);
  vec3 p=aA.xyz; vec3 vw=p-uCam; vec3 ax=aB.xyz; float sl=length(ax); vec3 r=uRt,u=uUp;
  if(sl>.02){ vec3 d=ax/sl; vec3 s=cross(d,normalize(vw)); float sn=length(s); if(sn>.05){ s/=sn; r=mix(uRt,s,1.); u=d; } }
  float ang=k<4.?0.:0.; vec3 w=p+r*q.x*aA.w+u*q.y*(aA.w+sl);
  vU=k<4.?(vec2(mod(k,2.),floor(k/2.))+(q*.5+.5))*.5:q; vP=w; gl_Position=uVP*vec4(w,1.); float d=length(vw);
  // draw puffs as if a little nearer, so they do not end in a hard line where they meet the water
  vec4 nr=uVP*vec4(w-vw/d*min(aA.w*1.3+sl*.5,d*.6),1.); if(nr.w>.15) gl_Position.z=nr.z/nr.w*gl_Position.w; vAl*=k<4.?smoothstep(1.2,5.,d-aA.w*.3):smoothstep(4.,9.,d); }`,
LIGHT + `in vec2 vU; in float vAl,vK; in vec3 vP; out vec4 o; uniform sampler2D uPuff;
void main(){ vec3 V=normalize(uCam-vP); float bk=clamp(dot(-V,SUN),0.,1.); float a; vec3 c;
  if(vK<3.5){ vec2 t=texture(uPuff,vU).rg; a=t.r*vAl; vec3 sc=mix(SUNC,vec3(2.8),.5); c=sc*(.22+.24*t.g+.55*pow(bk,4.)*(1.-.5*t.r))+vec3(.32,.41,.50)*(.62+.55*t.g); }
  else { float r=dot(vU,vU); if(r>1.) discard; a=(1.-r)*vAl; c=SUNC*(.30+1.0*pow(bk,6.))+vec3(.35,.45,.5); }
  c=fog(c,vP,.00042); o=vec4(c*a,a); }`];

// --- foam trail simulation (material space, scrolls with the surfer) ------------
S.trail = [FULL_VS, `in vec2 vUV; out vec4 o; uniform sampler2D uPrev; uniform vec2 uShift; uniform float uDecay,uRes; uniform vec4 uSt[8]; uniform float uSa[8]; uniform float uSize;
void main(){ vec2 u=vUV+uShift; vec2 e=vec2(1.)/uRes; float c=0.; if(all(greaterThan(u,vec2(.002)))&&all(lessThan(u,vec2(.998)))){ c=texture(uPrev,u).r*.90+.025*(texture(uPrev,u+vec2(e.x,0)).r+texture(uPrev,u-vec2(e.x,0)).r+texture(uPrev,u+vec2(0,e.y)).r+texture(uPrev,u-vec2(0,e.y)).r); }
  c=max(0.,c*uDecay-.0006); vec2 p=(vUV-.5)*uSize;
  for(int i=0;i<8;i++){ if(uSa[i]<=0.) continue; vec2 a=uSt[i].xy,b=uSt[i].zw,d=b-a; float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.); float r=length(p-a-d*t); float w=.28+.9*max(uSa[i]-1.,0.); c=max(c,min(uSa[i],1.2)*smoothstep(w,w*.3,r)); }
  o=vec4(min(c,1.3),0.,0.,1.); }`];

// --- post ------------------------------------------------------------------------
S.bright = [FULL_VS, `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 s=min(texture(uSrc,vUV+(vec2(x,y)-.5)*uPx*2.).rgb,vec3(12.)); c+=s/(1.+.25*max(s.r,max(s.g,s.b))); } c*=.25; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.75,1.9,l),1.); }`];
S.down = [FULL_VS, `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; void main(){ vec3 c=texture(uSrc,vUV).rgb*.25; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(uSrc,vUV+d*uPx*1.25).rgb*.1875; } o=vec4(c,1.); }`];
S.up = [FULL_VS, `in vec2 vUV; out vec4 o; uniform sampler2D uSrc,uAdd; uniform vec2 uPx; uniform float uK; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(uSrc,vUV+d*uPx*.75).rgb*.25; } o=vec4(texture(uAdd,vUV).rgb+c*uK,1.); }`];
S.rays = [FULL_VS, `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uSunP; void main(){ vec2 d=(uSunP-vUV)/18.*.85; vec2 u=vUV; vec3 c=vec3(0.); float w=1.; for(int i=0;i<18;i++){ c+=texture(uSrc,u).rgb*w; w*=.93; u+=d; } o=vec4(c/11.,1.); }`];
S.final = [FULL_VS, NOISE + `in vec2 vUV; out vec4 o; uniform sampler2D uSrc,uDep,uBloom,uRay; uniform mat4 uRe; uniform vec2 uPx,uSunP; uniform float uT,uWet,uBlur,uRayK,uFade,uAsp,uUnder; uniform vec2 uFocus;
vec3 tone(vec3 x){ x*=1.52; mat3 a=mat3(.842,.0423,.0424,.0784,.878,.0784,.0792,.0792,.879); x=a*x; x=clamp((log2(max(x,1e-6))+12.47393)/16.5,0.,1.);
  vec3 x2=x*x,x4=x2*x2; x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
  // look: a little more contrast and colour
  float l=dot(x,vec3(.2126,.7152,.0722)); x=pow(max(x,0.),vec3(1.32)); l=dot(x,vec3(.2126,.7152,.0722)); x=max(l+(x-l)*1.38,0.);
  mat3 b=mat3(1.1969,-.0529,-.0530,-.0980,1.1519,-.0980,-.0990,-.0990,1.1511); return clamp(b*x,0.,1.); }
void main(){ vec2 uv=vUV; float drop=0.;
  if(uWet>.01){ for(int L=0;L<2;L++){ float sc=L==0?5.:11.; vec2 g=uv*vec2(uAsp,1.)*sc; g.y+=uT*.10*float(L)+float(L)*3.; vec2 id=floor(g),f=fract(g)-.5; float h=h12(id+float(L)*17.); if(h<uWet*.30&&length((uv-uFocus)*vec2(uAsp,1.))>.16){ vec2 c=(vec2(h12(id+3.),h12(id+9.))-.5)*.55; vec2 d=f-c; d.y*=.85; float r=.05+.13*h12(id+5.)*h12(id+8.); float q=length(d)/r; if(q<1.){ float k=sqrt(1.-q*q); uv-=d*(1.6*k)*.055*smoothstep(1.,.55,q); drop=max(drop,.6*smoothstep(1.,.5,q)); } } } }
  if(uUnder>.01) uv+=vec2(sin(uv.y*22.+uT*4.),cos(uv.x*19.+uT*3.))*.006*uUnder;
  float z=texture(uDep,uv).r; vec4 pr=uRe*vec4(uv*2.-1.,z*2.-1.,1.); vec2 vel=(uv-(pr.xy/pr.w*.5+.5))*uBlur; 
  vec2 fd=(uv-uFocus)*vec2(uAsp,1.); vel*=smoothstep(.05,.30,length(fd)); float vl=length(vel*vec2(uAsp,1.)); if(vl>.05) vel*=.05/vl;
  vec3 c; float j=h12(gl_FragCoord.xy+fract(uT)*61.)-.5;
  if(vl<.0012){ // edge smoothing where the picture is still
    vec3 m=texture(uSrc,uv).rgb; vec3 n=texture(uSrc,uv+vec2(0,uPx.y)).rgb,s=texture(uSrc,uv-vec2(0,uPx.y)).rgb,e=texture(uSrc,uv+vec2(uPx.x,0)).rgb,w=texture(uSrc,uv-vec2(uPx.x,0)).rgb;
    vec3 lw=vec3(.3,.6,.1); float ln=min(dot(n,lw),4.),ls=min(dot(s,lw),4.),le=min(dot(e,lw),4.),lo=min(dot(w,lw),4.),lm=min(dot(m,lw),4.); float mx=max(max(max(ln,ls),max(le,lo)),lm),mn=min(min(min(ln,ls),min(le,lo)),lm);
    if(mx-mn>max(.05,mx*.18)){ vec2 g=vec2(-((ln)-(ls)),(le-lo)); g=normalize(g+1e-5)*uPx; c=(texture(uSrc,uv+g*.75).rgb+texture(uSrc,uv-g*.75).rgb)*.35+m*.3; } else c=m+(m-(n+s+e+w)*.25)*.22; c=max(c,0.);
  } else { c=vec3(0.); for(int i=0;i<8;i++){ float t=(float(i)+j+.5)/8.-.5; c+=min(texture(uSrc,uv+vel*t).rgb,vec3(14.)); } c*=.125; }
  c+=texture(uBloom,uv).rgb*.085; c+=texture(uRay,uv).rgb*vec3(1.,.88,.70)*uRayK;
  c=mix(c,c*1.10+.02,drop*.6);
  vec2 q=vUV-.5; c*=1.-dot(q,q)*.62; c=mix(c,vec3(.01,.16,.20)*(.4+dot(c,vec3(.33))),uUnder*.8);
  c=tone(c); c+=(h12(gl_FragCoord.xy+fract(uT*7.)*99.)-.5)*.018; c=mix(c,vec3(.012,.035,.05),uFade); o=vec4(c,1.); }`];
