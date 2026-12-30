in vec2 uv;out vec4 o;
uniform sampler2D uG0,uG1,uG2,uD,uSky,uPlanar,uNoise;uniform samplerCube uCube;uniform sampler3D uLV0,uLV1;uniform highp sampler2DShadow uS0,uS1;
uniform mat4 uInv,uM0,uM1;uniform vec3 uEye,uL,uLc,uAmbU,uAmbD,uLVo,uLVs,uDeep,uSunD,uSunC;uniform vec4 uLP[24],uLK[24],uLD[24];uniform int uNL;uniform float uRefl,uSeed,uLVk,uSkyK,uPlanarK,uCubeOn;uniform vec4 uHero;
float shadow(vec3 p,vec3 n,out float inside){vec2 r=vec2(ign(gl_FragCoord.xy+uSeed*5.3),ign(gl_FragCoord.yx+uSeed*9.1+40.))-.5;vec4 q=uM0*vec4(p+n*.03,1.);vec3 a=q.xyz*.5+.5;inside=1.;if(all(lessThan(abs(q.xy),vec2(.97)))&&a.z<1.){vec2 e=1.6/vec2(textureSize(uS0,0));float s=0.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)-.5+r;s+=texture(uS0,vec3(a.xy+d*e*1.5,a.z-.0006));}
 q=uM1*vec4(p+n*.25,1.);a=q.xyz*.5+.5;if(all(lessThan(abs(q.xy),vec2(.98)))&&a.z<1.)s*=.25+0.*q.x;else s*=.25;return s;}
q=uM1*vec4(p+n*.35,1.);a=q.xyz*.5+.5;if(all(lessThan(abs(q.xy),vec2(.98)))&&a.z<1.){vec2 e=1.6/vec2(textureSize(uS1,0));float s=0.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)-.5+r;s+=texture(uS1,vec3(a.xy+d*e*1.5,a.z-.0009));}return s*.25;}inside=0.;return 1.;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d+1e-6);}
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 dif,vec3 F0,float r){float nl=sat(dot(N,L));if(nl<=0.)return vec3(0);vec3 H=normalize(L+V);float nv=abs(dot(N,V))+1e-3,nh=sat(dot(N,H)),a=max(r*r,.006),k=(r+1.)*(r+1.)/8.;vec3 F=F0+(1.-F0)*pow(1.-sat(dot(H,V)),5.);return (dif/PI+F*ggx(nh,a)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)))*nl;}
vec3 envF(vec3 F0,float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 AB=vec2(-1.04,1.04)*a+q.zw;return F0*AB.x+AB.y;}
void main(){float z=texture(uD,uv).r;vec4 h=uInv*vec4(vec3(uv,z)*2.-1.,1.);vec3 P=h.xyz/h.w,rd=normalize(P-uEye);if(z>=1.){o=vec4(textureLod(uSky,sphUV(rd),0.).rgb*uSkyK,1.);
#ifdef FOG
fogA(o.rgb,uEye,rd,1e5);
#endif
return;}
vec4 a=texture(uG0,uv),b=texture(uG1,uv),e=texture(uG2,uv);int md=int(a.a*8.);vec3 alb=a.rgb*a.rgb,N=normalize(b.xyz),V=-rd,c=e.rgb;float ro=b.w,me=e.a;if(md==5){o=vec4(c,1.);
#ifdef FOG
fogA(o.rgb,uEye,rd,length(P-uEye));
#endif
return;}
vec3 dif=alb*(1.-me),F0=mix(vec3(.04),alb*4.,me);if(md!=1)F0=mix(vec3(.04),alb,me);float nv=abs(dot(N,V));vec3 R=reflect(-V,N);
// the one directional light of this sub-frame: a piece of sky or of the sun, shadowed
float ins,sh=shadow(P,N,ins);float open=ins>.5?1.:mix(uDeep.x,1.,smoothstep(uDeep.y,uDeep.z,P.y));vec3 Lc=uLc*sh*open;
if(md==3){float nl=dot(N,uL);c+=alb/PI*Lc*(sat(nl)*.6+.5*sat(-nl)+.25)+alb*Lc*.5*pow(sat(dot(-V,uL)),4.);}
else if(md==4){float w=sat((dot(N,uL)+.35)/1.35);c+=alb/PI*Lc*w+Lc*.05*pow(sat(1.-nv),3.)*sat(dot(-V,uL)*.5+.5);}
else c+=brdf(N,V,uL,dif,F0,max(ro,.12))*Lc;
vec3 amb=mix(uAmbD,uAmbU,N.y*.5+.5);
#ifdef LVOL
vec3 q=(P+N*3.-uLVo)/uLVs;vec3 l0=textureLod(uLV0,q,0.).rgb*uLVk;vec3 l1=textureLod(uLV1,q,0.).rgb;amb+=l0*(.55+.9*sat(dot(N,l1)));
#endif
c+=dif*amb;
for(int i=0;i<uNL;i++){vec3 d=uLP[i].xyz-P;float r2=dot(d,d),r=sqrt(r2);if(r>uLP[i].w)continue;d/=r;float w=1.-r/uLP[i].w;w*=w;float sp=1.;if(uLD[i].w>0.)sp=smoothstep(uLK[i].w,uLD[i].w,dot(-d,uLD[i].xyz));if(sp<=0.)continue;c+=brdf(N,V,d,dif,F0,max(ro,.14))*uLK[i].rgb*sp*w/(r2+.25);}
// mirror-like light from the captured surroundings
if(md==2){vec3 F=vec3(.03+.97*pow(1.-sat(dot(V,N)),5.));float D=length(P-uEye);vec3 E=vec3(0);
#ifdef MIRROR
vec2 u=uv+vec2(N.x,N.z)*vec2(.55,.0)*0.;vec3 vn=N-vec3(0,1,0);float k=uPlanarK/(1.+D*.02);u=vec2(uv.x,uv.y)+vec2(dot(vn,vec3(uInv[0].x,0,uInv[0].z))*0.,0.);vec3 rt=normalize(cross(rd,vec3(0,1,0)));vec3 fw=normalize(cross(vec3(0,1,0),rt));u+=vec2(dot(vn,rt)*.55,dot(vn,fw)*1.1)*k;u=clamp(u,.003,.997);E=textureLod(uPlanar,u,ro*7.).rgb;
#elif defined(REFL)
E=textureLod(uCube,R,ro*5.).rgb;
#else
E=textureLod(uSky,sphUV(R),3.).rgb*uSkyK;
#endif
c+=E*F*mix(1.,.55,smoothstep(.05,.4,ro));}
else{float ro2=md==1?.03:ro;vec3 E;
#ifdef REFL
E=textureLod(uCube,R,sqrt(ro)*6.5).rgb;
#else
E=textureLod(uSky,sphUV(R),ro*7.).rgb*uSkyK*.6;
#endif
float nr=uHero.w>0.?smoothstep(uHero.w*2.,uHero.w,length(P-uHero.xyz)):0.,k=mix(uRefl*open*(.4+.6*sh),1.,nr);
// by day, everything away from the car mirrors the full-size sky, sun included
if(uSunC.x>0.&&nr<1.)E=mix(min(textureLod(uSky,sphUV(R),ro*6.).rgb*uSkyK,vec3(14.)),E,nr);
k*=mix(.55,1.,sat(R.y*2.+.8));c+=E*envF(F0,ro,nv)*k;
if(md==1){vec3 E1;float F=.04+.96*pow(1.-nv,5.);
#ifdef REFL
E1=textureLod(uCube,R,.6).rgb;
#else
E1=textureLod(uSky,sphUV(R),0.).rgb*uSkyK;
#endif
if(uSunC.x>0.&&nr<1.)E1=mix(textureLod(uSky,sphUV(R),1.).rgb*uSkyK,E1,nr);c+=E1*F*k*1.15;}}
o=vec4(min(c,vec3(400.)),1.);
#ifdef FOG
fogA(o.rgb,uEye,rd,length(P-uEye));
#endif
}
