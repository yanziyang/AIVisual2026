// Clouds and sunlit haze, marched at half size with a different offset in every image of the average.
const G_CLOUD = `
uniform highp sampler3D tV;uniform float uT;uniform vec4 uWake;uniform vec2 uCl;
const float TOP=${f(CLOUD.top)},BOT=${f(CLOUD.bot)},ZF=${f(CLOUD.front)};
// signed "how far inside" the cloud bank, in units of about 55 m, before the small billows
float cShape(vec3 p){vec3 w=vec3(uT*2.2,0.,uT*1.2);vec4 a=textureLod(tV,vec3(p.x+w.x,90.,p.z+w.z)/1650.,0.);vec4 b=textureLod(tV,(p+w)*vec3(1.,.8,1.)/560.+.13,0.);
 float dx=p.x-path(p.z).x,line=exp(-dx*dx/9000.)*step(1000.,p.z);
 float top=TOP+(a.w-.5)*150.*(1.-line*.6)+(b.y-.56)*150.+line*85.*smoothstep(1685.,1745.,p.z),bot=BOT+(a.x-.4)*60.;float s=min((top-p.y)/55.,(p.y-bot)/45.);
 float zf=ZF+max(0.,abs(p.x)-330.)*.55+(b.y-.56)*190.*(1.-.75*line)+(a.w-.5)*160.*(1.-line)+line*48.-22.*abs(p.y-405.)/60.;float e=(zf-p.z)/55.;s=min(s,e);
 // scattered banks further down the fjord
 if(p.z>2900.&&p.y>300.){float c=textureLod(tV,vec3(p.xz/3900.+.4,.6).xzy,0.).w;s=max(s,min(min((c-.56)*9.-abs(p.y-470.-60.*b.y)/70.,(p.z-3100.)/300.),1.));}
 return s;}
float cDens(vec3 p,float t,bool fine){float s=cShape(p);if(s<-.9)return s;s=min(s,1.);
 vec3 w=vec3(uT*2.,-uT*.6,uT);vec4 m=textureLod(tV,(p+w)/190.,0.);float d=s*1.15+(m.y-.60)*1.9+(m.z-.55)*.9;
 if(fine&&d<1.3){vec4 q=textureLod(tV,(p+w*2.)/52.,0.);d-=(1.-sat(d*.75))*(1.-q.z)*1.05*smoothstep(1500.,300.,t)-.22;if(t<160.){vec4 r=textureLod(tV,(p-w*3.)/13.,0.);d-=(1.-sat(d))*(1.-r.y)*.75*smoothstep(160.,40.,t);if(t<70.){r=textureLod(tV,(p-w*4.)/4.7,0.);d-=(1.-sat(d*.8))*(1.-r.y)*.8*smoothstep(70.,25.,t)-.12;}}}
 if(uWake.w>0.&&p.z<uWake.x+2.&&p.z>uWake.x-160.){vec4 P=path(p.z);float a=uWake.x-p.z,r=length(p.xy-P.xy),R=.9+a*.035;d-=1.6*smoothstep(R*1.9,R*.6,r)*smoothstep(160.,60.,a)*uWake.w;}
 return d;}
`;
const F_VOL = `in vec2 uv;out vec4 o;uniform sampler2D tC,tN;uniform vec3 uCam;uniform mat3 uRay;uniform float uSeed,uHaze,uSig;uniform vec4 uTrail;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_GI}${G_CLOUD}
float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
void main(){ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(int(uSeed)&1,(int(uSeed)>>1)&1);float D=abs(texelFetch(tC,px,0).a);vec3 d=normalize(uRay*vec3((vec2(px)+.5)/vec2(${W}.,${H}.)*2.-1.,1.));float mu=dot(d,SUN),j=fract(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)+uSeed*.61803399),T=1.;vec3 c=vec3(0);
 // haze in and around the crack, with the shadows of the rock in it: shafts of light
 if(uHaze>0.){float e=min(D,620.);const int N=14;float pt=0.;float ph=hg(mu,.72)*.75+hg(mu,.2)*.25;for(int i=0;i<N;i++){float x=(float(i)+j)/float(N),t=e*x*sqrt(x),dt=e*1.5*sqrt(x)/float(N);vec3 p=uCam+d*t;float z=smoothstep(480.,640.,p.z)*smoothstep(1330.,1070.,p.z);if(z<=0.)continue;vec4 P=path(p.z);float n=textureLod(tV,(p+vec3(uT*1.5,uT*.7,0.))/47.,0.).w;float k=uHaze*z*(.35+1.3*n)*.0030*(1.+2.*smoothstep(-6.,-46.,p.y-P.y)*exp(-pow((p.x-P.x)/40.,2.)));k*=exp(-pow((p.x-P.x)/190.,2.));
   if(k<=0.)continue;float s=sunVis(p,vec2(0));vec3 L=SUNC*s*ph*3.4+ambient(p,vec3(0.,.2,0.),1.)*.42;float a=1.-exp(-k*dt);c+=T*a*L;T*=1.-a;}}
 // clouds: leap over clear air, then small steps
 float t=.3,E=min(D,16000.);float yT=TOP+150.,yB=BOT-60.;if(uCam.y>yT)t=d.y<0.?(yT-uCam.y)/d.y:1e9;else if(uCam.y<yB)t=d.y>0.?(yB-uCam.y)/d.y:1e9;if(d.y>0.)E=min(E,(yT-uCam.y)/d.y);else E=min(E,(yB-uCam.y)/d.y);
 float ph=hg(mu,.82)*.55+hg(mu,.35)*.45,phB=hg(mu,.45)*.5+.0398;float far0=t;vec3 cc=vec3(0);float ct=1.,tw=0.,ta=0.;
 if(t<E)for(int i=0;i<80;i++){float mn=max(.5+t*.012,t<60.?.9:2.4);float dt;vec3 p=uCam+d*t;float r=cDens(p,t,true);if(r<=0.){dt=max(mn*1.6,min(-r*34.,t*.35+30.));t+=dt*(i==0?j:(.7+.6*fract(j+float(i)*.618)));if(t>E)break;continue;}
  float k=min(r*2.4,1.3)*uSig;dt=mn*1.35*(.7+.6*fract(j+float(i)*.618));dt=min(dt,E-t+.01);float q=t+dt*.5;p=uCam+d*q;
  float od=0.,s=8.,g=0.;for(int l=0;l<4;l++){float x=cDens(p+SUN*s*1.4,900.,l<1);if(l==1)g+=x*.5;if(l==2)g+=x*.5;od+=max(min(x*1.7,1.),0.)*s;s*=2.6;}od*=uSig;float face=smoothstep(-.9,1.0,min(r,1.2)-g);float vis=p.z<1760.?sTap(tS3,(uS[3]*vec4(p,1.)).xyz*.5+.5,.002,0.,vec2(0)):1.;
  float ht=sat((p.y-BOT)/(TOP-BOT));vec3 L=vec3(12.9,10.3,7.7)*vis*(ph*exp(-od)*2.3+phB*exp(-od*.28)*1.9+.055*exp(-od*.12)*1.25)*(1.-.5*exp(-r*2.2-od*.3))*mix(.42,1.16,face)+mix(vec3(.46,.55,.72),SKYC*1.05,ht*ht)*(.30+.70*ht)*.62;
  float a=1.-exp(-k*dt);cc+=ct*a*L;tw+=ct*a*q;ta+=ct*a;ct*=1.-a;t+=dt;if(ct<.015){ct=0.;break;}if(t>E)break;}
 if(ta>0.){vec3 p=uCam+d*(tw/ta);vec3 A=airT(uCam,p);cc=cc*A+skyBlur(normalize(vec3(d.x,max(d.y,0.)*.4+.035,d.z)),3.)*(1.-A)*.92*ta;}
 c+=T*cc;T*=ct;o=vec4(c,T);}`;
// puts the half-size haze over the full picture; each pixel takes the haze of neighbours at its own distance. Then smears along the camera's motion until the next image of the average.
const F_COMP = `in vec2 uv;out vec4 o;uniform sampler2D tC,tVo;uniform float uSeed,uK;
void main(){ivec2 px=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(tC,px,0);float D=log(abs(c.a)+.05);vec2 g=(vec2(px)-vec2(int(uSeed)&1,(int(uSeed)>>1)&1))*.5;ivec2 b=ivec2(floor(g));vec2 f=g-vec2(b);vec4 s=vec4(0);float w=0.;ivec2 M=ivec2(${W / 2 - 1},${H / 2 - 1});
 for(int i=0;i<16;i++){ivec2 e=ivec2(i&3,i>>2)-1,q=clamp(b+e,ivec2(0),M);float d=log(abs(texelFetch(tC,min(q*2+ivec2(int(uSeed)&1,(int(uSeed)>>1)&1),ivec2(${W - 1},${H - 1})),0).a)+.05);vec2 k=max(1.-abs(vec2(e)-f)*.55,0.);float a=(k.x*k.y+.0005)/(.02+abs(d-D));s+=texelFetch(tVo,q,0)*a;w+=a;}s/=w;
 o=vec4(min(c.rgb*s.a+s.rgb,vec3(1400.)),c.a);}`;
const F_SMEAR = `in vec2 uv;out vec4 o;uniform sampler2D tC;uniform mat4 uNext;uniform vec3 uCam;uniform mat3 uRay;uniform float uSeed,uW;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec4 c=texture(tC,uv);if(c.a<0.){o=vec4(c.rgb*uW,uW);return;}vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));vec4 q=uNext*vec4(uCam+d*c.a,1.);vec2 v=q.w>.05?q.xy/q.w*.5+.5-uv:vec2(0);float l=length(v);if(l>.12)v*=.12/l;
 vec3 s=c.rgb;float w=1.,j=ign(gl_FragCoord.xy+uSeed*13.);if(l>.0004)for(int i=0;i<6;i++){vec2 u=uv+v*((float(i)+j)/6.-.5);vec4 a=texture(tC,u);if(a.a<0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;s+=a.rgb;w+=1.;}o=vec4(s/w*uW,uW);}`;
// ---- lens and film ----
const F_DOWN = `in vec2 uv;out vec4 o;uniform sampler2D tC;uniform vec2 uE;uniform float uFirst;void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec3 c=texture(tC,uv+(vec2(x,y)-.5)*uE).rgb;float k=(x==0||x==1?3.:1.)*(y==0||y==1?3.:1.);if(uFirst>.5){c=min(c,vec3(300.));k/=1.+max(c.r,max(c.g,c.b))*.15;}s+=c*k;w+=k;}o=vec4(s/w,1.);}`;
const F_UP = `in vec2 uv;out vec4 o;uniform sampler2D tC,tB;uniform vec2 uE;uniform float uK;void main(){vec3 s=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=texture(tC,uv+vec2(x,y)*uE).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(texture(tB,uv).rgb+s/16.*uK,1.);}`;
const F_FINAL = `in vec2 uv;out vec4 o;uniform sampler2D tC,tB,tB3,tN,tTx;uniform float uExp,uFrame,uFade,uWhite,uDrops,uTxt,uBloom,uCA,uDesat,uFlare;uniform vec2 uSunP;uniform vec3 uTint;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 drops(vec2 u,out float m){vec2 g=vec2(0);m=0.;for(int l=0;l<3;l++){float s=float(6+l*7);vec2 p=u*vec2(1.7778,1.)*s,i=floor(p);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y);float a=h2(c+float(l)*37.),b=h2(c.yx+91.*float(l)+3.);if(a>.42)continue;vec2 q=c+vec2(b,h2(c+17.));float r=(.10+.26*a)*smoothstep(a*1.6,a*1.6+.3,uDrops);vec2 e=(p-q)*vec2(1.,.86);float d=length(e);if(d<r){float k=d/r;g=-e/s*2.6*k*k;m=(1.-smoothstep(.75,1.,k));}}}return g;}
vec3 tone(vec3 x){const mat3 A=mat3(.842,.0423,.0424,.0784,.8780,.0784,.0792,.0792,.8791),B=mat3(1.1969,-.0529,-.0529,-.0980,1.1519,-.0980,-.0990,-.0990,1.1510);x=A*max(x,1e-6);x=clamp((log2(x)+12.47393)/16.5,0.,1.);vec3 a=x*x,b=a*a;x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
 float l=dot(x,vec3(.2126,.7152,.0722));x=pow(max(x,0.),vec3(1.24));x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.34);return clamp(B*x,0.,1.);}
void main(){vec2 u=uv,dg=vec2(0);float dm=0.;if(uDrops>0.){dg=drops(uv,dm);u+=dg;}vec2 c=u-.5;float r2=dot(c*vec2(1.,.5625),c*vec2(1.,.5625));vec2 ca=c*r2*uCA;
 vec3 x=vec3(texture(tC,u+ca).r,texture(tC,u).g,texture(tC,u-ca).b);vec3 bl=texture(tB,u).rgb;x=mix(x,bl*.30,uBloom);
 if(uFlare>0.){vec2 s=uSunP-.5;vec3 fl=vec3(0);for(int i=0;i<6;i++){float k=float(i)*.37-.62;vec2 q=(uv-.5)-s*-k;q.x*=1.7778;float R=.02+.030*h2(vec2(float(i),3.));float d=length(q);fl+=mix(vec3(1.,.55,.25),vec3(.3,.75,1.),h2(vec2(float(i),9.)))*(smoothstep(R,R*.86,d)*.30+smoothstep(R*1.02,R*.96,d)*smoothstep(R*.88,R*.96,d)*.5);}
  vec2 q=(uv-uSunP)*vec2(1.7778,1.);fl*=.20;fl+=vec3(1.,.72,.45)*(exp(-abs(q.y)*330.)*exp(-abs(q.x)*2.6)*.8);float a=atan(q.y,q.x);fl+=vec3(1.,.85,.65)*pow(abs(cos(a*4.+.4)),60.)*exp(-length(q)*9.)*1.6;x+=fl*uFlare;}
 x+=dm*bl*.05;x*=uExp*uTint;x*=1.-1.15*r2*r2*4.-.35*r2;x=tone(x);
 float l=dot(x,vec3(.2126,.7152,.0722));x=mix(x,x*vec3(.90,1.01,1.09),smoothstep(.45,.0,l)*.75);x=mix(x,x*vec3(1.045,1.0,.93),smoothstep(.40,.95,l));x=mix(x,vec3(l),uDesat);x=x*x*(3.-2.*x)*.16+x*.84;
 x=mix(x,vec3(.965,.955,.94),uWhite);float g=h2(gl_FragCoord.xy+fract(uFrame*.317)*917.)+h2(gl_FragCoord.yx+fract(uFrame*.731)*613.)-1.;x+=g*.020*(1.-.6*l);x*=uFade;
 if(uTxt>0.){float t=texture(tTx,uv).r;x=mix(x,vec3(1.,.985,.955),t*uTxt);}
 o=vec4(clamp(x,0.,1.),1.);}`;
