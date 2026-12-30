// lit mist (CITY) or a sea of clouds (CLOUD), marched at half size with a different start for every sub-frame
in vec2 uv;out vec4 o;uniform sampler2D uD;uniform sampler3D uVol,uLV0;uniform highp sampler2DShadow uS0,uS1;uniform mat4 uInv,uM0,uM1;uniform vec3 uEye,uL,uLc,uLVo,uLVs,uSunD,uSunC,uCamF;uniform float uJ,uTime,uFar,uLVk,uShaft;uniform vec4 uHL[4],uHD[4],uHC[4],uClo,uMist;uniform int uNH;
float vis(vec3 p){vec4 q=uM1*vec4(p,1.);vec3 a=q.xyz*.5+.5;if(any(greaterThan(abs(q.xy),vec2(.99)))||a.z>1.)return 1.;return texture(uS1,vec3(a.xy,a.z-.0015));}
#ifdef CLOUD
float cd(vec3 p,bool fine){float top=uClo.x*(.15+1.35*texture(uVol,vec3(p.xz/2600.,.31)).b);float h=(p.y+uClo.y)/(top+uClo.y);if(h>1.)return 0.;vec3 q=p+vec3(uTime*6.,0.,uTime*2.);float b=texture(uVol,q*vec3(1.,1.5,1.)/520.).r*.72+texture(uVol,q/170.).r*.28;float d=sat((b-.42+.62*(1.-sat(h)))*2.4)*smoothstep(1.,.82,h);if(p.y<-uClo.y*.4)d=max(d,.6);if(fine&&d>0.&&d<.9)d=max(0.,d-(1.-texture(uVol,q/46.).g)*.55*(1.-d));return d;}
#endif
void main(){float z=texture(uD,uv).r;vec4 h=uInv*vec4(vec3(uv,z)*2.-1.,1.);vec3 P=h.xyz/h.w,rd=P-uEye;float D=length(rd);rd/=D;if(z>=1.)D=1e5;float j=fract(ign(gl_FragCoord.xy)+uJ);vec3 S=vec3(0);float T=1.;
#ifdef CLOUD
float t0=0.,t1=min(D,uFar),top=uClo.x*1.45;if(uEye.y>top){if(rd.y>=-.0005){t1=0.;}else t0=(uEye.y-top)/-rd.y;}else if(rd.y>0.)t1=min(t1,(top-uEye.y)/rd.y);float mu=dot(rd,uSunD);
if(t0<t1){const int K=34;float len=min(t1-t0,2600.+t0*1.5),pt=t0;vec3 fc=fogCol(rd);for(int i=0;i<K;i++){float a=(float(i)+j)/float(K),t=t0+len*a*a*.98+len*.02*a;float dt=t-pt;pt=t;if(t>D)break;vec3 p=uEye+rd*t;float d=cd(p,t<1400.);if(d<.003)continue;float od=(cd(p+uSunD*14.,false)*.9+cd(p+uSunD*45.,false)*1.2+cd(p+uSunD*120.,false)*1.4);float bs=exp(-od*2.2)+.16*exp(-od*.45),ph=mix(.5,1.05,sat(mu*.5+.5))+1.7*pow(sat(mu),10.);float hh=sat((p.y+uClo.y)/(uClo.x+uClo.y));vec3 L=uSunC*bs*ph*.27*vis(p)+uFogC*mix(.25,1.05,hh);
 for(int k=0;k<uNH;k++){vec3 v=p-uHL[k].xyz;float r2=dot(v,v);L+=uHC[k].rgb*exp(-r2*uHC[k].w)*.4;}
 float fT=fogT(uEye,rd,t);L=L*fT+fc*(1.-fT);float s=d*uClo.z,e=exp(-s*dt);S+=T*L*(1.-e);T*=e;if(T<.01){T=0.;break;}}}
float ft=fogT(uEye,rd,min(D,40000.));if(D<9e4){vec3 fc=fogCol(rd);S=S+T*fc*(1.-ft);T*=ft;}
#else
const int K=16;float M=min(D,uFar),pt=0.;for(int i=0;i<K;i++){float a=(float(i)+j)/float(K),t=M*mix(a,a*a,.65),dt=t-pt;pt=t;vec3 p=uEye+rd*t;float n=texture(uVol,(p+vec3(uTime*1.6,-uTime*.7,uTime*.9))*vec3(1,1.4,1)/95.).b*.6+texture(uVol,(p-vec3(uTime*.8,uTime*.3,0))/31.).r*.4;float d=uFog.x*exp(-max(p.y-uFog.y,0.)/uFog.z)*mix(1.,n*n*3.6,uFog.w)+uMist.x*exp(-max(p.y,0.)/uMist.y)*smoothstep(.32,.75,n);
 vec3 L=mix(uFogC*uMist.z,uFogC,smoothstep(0.,uMist.w,p.y));
#ifdef LVOL
 L+=textureLod(uLV0,(p-uLVo)/uLVs,0.).rgb*uLVk*.35;
#endif
 L+=uShaft*uLc*vis(p);
 for(int k=0;k<uNH;k++){vec3 v=p-uHL[k].xyz;float r=length(v),c=dot(v/r,uHD[k].xyz);if(uHD[k].w<-1.)L+=uHC[k].rgb*exp(-r*r*uHC[k].w);else{float w=smoothstep(uHD[k].w,mix(uHD[k].w,1.,.65),c);L+=uHC[k].rgb*w/(1.+r*r*.0016)*exp(-r*.012)*smoothstep(0.,2.,r);}}
 float e=exp(-d*dt);S+=T*L*(1.-e);T*=e;}
if(M<D){float t2=fogT(uEye+rd*M,rd,min(D,2e4)-M);S+=T*uFogC*(1.-t2);T*=t2;}
#endif
o=vec4(S,T);}
