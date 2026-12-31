// Putting layers together, the lens, and the final grade.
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
const F_FINAL = `in vec2 uv;out vec4 o;uniform sampler2D tC,tB,tN,tTx;uniform float uExp,uFrame,uFade,uWhite,uTxt,uBloom,uCA,uDesat,uFlare,uVig,uBars,uSplit,uCon,uHud;uniform vec2 uSunP;uniform vec3 uTint;uniform vec4 uShock,uSh2;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tone(vec3 x){const mat3 A=mat3(.842,.0423,.0424,.0784,.8780,.0784,.0792,.0792,.8791),B=mat3(1.1969,-.0529,-.0529,-.0980,1.1519,-.0980,-.0990,-.0990,1.1510);x=A*max(x,1e-6);x=clamp((log2(x)+12.47393)/16.5,0.,1.);vec3 a=x*x,b=a*a;x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
 x=pow(max(x,0.),vec3(1.40));x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.32);return clamp(B*x,0.,1.);}
void main(){vec2 u=uv;if(uShock.w>0.){vec2 q=(uv-uShock.xy)*vec2(1.7778,1.);float l=length(q),e=(l-uShock.z)/uSh2.x;vec2 eg=smoothstep(vec2(0.),vec2(.08),min(uv,1.-uv));u-=q/max(l,1e-3)*exp(-e*e)*uShock.w*e*2.3*eg.x*eg.y*vec2(.5625,1.);}
 vec2 c=u-.5;float r2=dot(c*vec2(1.,.5625),c*vec2(1.,.5625));vec2 ca=c*r2*uCA;
 vec3 x=vec3(texture(tC,u+ca).r,texture(tC,u).g,texture(tC,u-ca).b);vec3 bl=texture(tB,u).rgb;x=mix(x,bl*.30,uBloom);
 if(uFlare>0.){vec2 s=uSunP-.5;vec3 fl=vec3(0);for(int i=0;i<6;i++){float k=float(i)*.37-.62;vec2 q=(uv-.5)-s*-k;q.x*=1.7778;float R=.02+.030*h2(vec2(float(i),3.));float d=length(q);fl+=mix(vec3(1.,.55,.25),vec3(.3,.75,1.),h2(vec2(float(i),9.)))*(smoothstep(R,R*.86,d)*.30+smoothstep(R*1.02,R*.96,d)*smoothstep(R*.88,R*.96,d)*.5);}
  vec2 q=(uv-uSunP)*vec2(1.7778,1.);fl*=.16;fl+=vec3(1.,.66,.36)*(exp(-abs(q.y)*300.)*exp(-abs(q.x)*2.2)*.9);float a=atan(q.y,q.x);fl+=vec3(1.,.80,.55)*pow(abs(cos(a*4.+.4)),60.)*exp(-length(q)*9.)*1.6;x+=fl*uFlare;}
 if(uTxt>0.&&uHud>.5){vec4 t=texture(tTx,uv);x=mix(x,x*(1.-t.a*.25)+t.rgb*vec3(1.05,1.,1.)*5.5/max(uExp,.1)*.42,1.);}x*=uExp*uTint;x*=1.-uVig*(1.15*r2*r2*4.+.45*r2);x=tone(x);
 float l=dot(x,vec3(.2126,.7152,.0722));x=mix(x,x*vec3(.80,1.0,1.16),smoothstep(.45,.0,l)*uSplit);x=mix(x,x*vec3(1.025,1.0,.965),smoothstep(.40,.95,l)*uSplit*1.4);x=mix(x,vec3(l),uDesat);x=x*x*(3.-2.*x)*uCon+x*(1.-uCon);
 x=mix(x,vec3(1.,.97,.92),uWhite);float g=h2(gl_FragCoord.xy+fract(uFrame*.317)*917.)+h2(gl_FragCoord.yx+fract(uFrame*.731)*613.)-1.;x+=g*.016*(1.-.6*l);x*=uFade;
 if(uTxt>0.&&uHud<.5){vec4 t=texture(tTx,uv);x=mix(x,t.rgb/max(t.a,1e-3),t.a*uTxt);}
 if(uBars>0.)x*=step(uBars,uv.y)*step(uv.y,1.-uBars);o=vec4(clamp(x,0.,1.),1.);}`;
