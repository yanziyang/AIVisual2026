// Light shared by every surface: one sun position and one piece of sky per picture, both with real shadows.
// Sixteen or more pictures averaged make a soft sun and an open sky.
uniform vec3 uCam,uSun,uSunC,uSkyD,uGnd,uSkyA;uniform vec4 uWind;uniform float uT,uSeed,uAmb,uFill,uSnow,uWet,uTime;
uniform highp sampler2DShadow tS0,tS1,tSk;uniform mat4 uM0,uM1,uMk;uniform vec3 uTx;uniform sampler2D tSky;uniform highp sampler3D tN;uniform vec4 uCs;
float tap(highp sampler2DShadow s,mat4 m,vec3 p,vec2 j,out float ins){vec4 q=m*vec4(p,1.);vec3 c=q.xyz*.5+.5;vec2 e=abs(q.xy);ins=smoothstep(1.,.93,max(e.x,e.y))*step(abs(q.z),1.);return ins>0.?texture(s,vec3(c.xy+j,c.z)):1.;}
vec2 jit(float k){vec3 r=h33(vec3(uSeed+k,k*7.3,uSeed*.37));return r.xy-.5;}
// shadows of passing clouds on the land
float cloudSh(vec3 p){if(uCs.x<=0.)return 1.;vec2 q=(p.xz-uSun.xz/max(uSun.y,.15)*p.y)*.0016+uCs.yz;return 1.-uCs.x*smoothstep(.42,.62,texture(tN,vec3(q,uCs.w)).r);}
float sunVis0(vec3 p,vec3 n){float a,b;vec3 q=p+(uSun*2.+n)*uTx.x;float s=tap(tS0,uM0,q,jit(1.)*2.2/2048.,a);if(a>.999)return s;q=p+(uSun*2.+n)*uTx.y;float r=tap(tS1,uM1,q,jit(2.)*2./2048.,b);r=mix(1.,r,b);return mix(r,s,a);}
float sunVis(vec3 p,vec3 n){return sunVis0(p,n)*cloudSh(p);}
float skyVis(vec3 p,vec3 n){float a;float s=tap(tSk,uMk,p+(uSkyD*1.8+n)*uTx.z,jit(3.)*3./1024.,a);return mix(1.,s,a);}
vec2 skyUV(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
vec3 skyTex(vec3 d,float l){return textureLod(tSky,skyUV(d),l).rgb;}
// what a shiny surface mirrors: sky above, the green or white land below, never a hard line between them
vec3 envR(vec3 r,float l){vec3 u=normalize(vec3(r.x,max(r.y,.03),r.z));return mix(uGnd*1.1,skyTex(u,l),smoothstep(-.30,.22,r.y+.10*sin(atan(r.z,r.x)*9.)+.05*sin(atan(r.z,r.x)*23.)));}
struct Surf{vec3 p,n,alb,trans;float rough,f0,ao,coat;};
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
vec3 lit(Surf s,vec3 v){
 float sv=sunVis(s.p,s.n),kv=skyVis(s.p,s.n);vec3 sun=uSunC*sv;float nl=dot(s.n,uSun),nv=max(dot(s.n,v),.04);
 vec3 c=(s.alb*max(nl,0.)+s.trans*max(-nl,0.))*sun;
 vec3 h=normalize(uSun+v);float a=s.rough*s.rough,vh=max(dot(v,h),0.),F=s.f0+(1.-s.f0)*pow(1.-vh,5.),nl1=max(nl,0.),k=a*.5;
 c+=sun*nl1*min(ggx(max(dot(s.n,h),0.),a)*F*.25/((nl1*(1.-k)+k)*(nv*(1.-k)+k)),24.);
 vec3 sk=skyTex(uSkyD,4.)*2.*uAmb*kv;float nk=dot(s.n,uSkyD);c+=(s.alb*max(nk,0.)+s.trans*max(-nk,0.))*sk*mix(.45,1.,s.ao);
 vec3 fl=mix(uGnd,uSkyA,s.n.y*.5+.5);c+=(s.alb+s.trans*.55)*fl*uFill*s.ao;
 vec3 r=reflect(-v,s.n);float Fr=s.f0+(max(1.-s.rough,s.f0)-s.f0)*pow(1.-nv,5.);vec3 re=envR(r,s.rough*7.5);c+=re*Fr*mix(kv,1.,.35)*s.ao*(1.-s.rough*.55)*uAmb;
 return c;}
uniform vec4 uPulse;uniform vec3 uOrigin;
