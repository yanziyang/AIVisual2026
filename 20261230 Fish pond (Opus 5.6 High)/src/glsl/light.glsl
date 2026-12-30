in vec2 uv;out vec4 o;
uniform sampler2D g0,g1,g2,g3,uSunRaw;uniform sampler2DShadow uSunMap,uUnderMap,uSkyMap;uniform samplerCube uEnv;uniform sampler2D uDome;
uniform mat4 uSunM,uUnderM,uIVP;uniform vec3 uEye,uBounce;uniform vec3 uSkyDir[64],uSkyRad[64],uSkyR[64],uSkyU[64];uniform vec4 uSkyC;uniform float uSkyH,uSkyN,uTiles,uEnvK;uniform vec3 uDomeK;uniform vec4 uMoon;uniform vec4 uLampP[4];uniform vec3 uLampC[4];uniform int uLamps;
vec3 dome(vec3 d){return texture(uDome,vec2(atan(d.x,-d.z)/6.28318+.5,acos(clamp(d.y,-1.,1.))/PI)).rgb*uDomeK+vec3(1.,.93,.78)*uMoon.w*smoothstep(.99935,.99955,dot(d,uMoon.xyz));}
float ggx(float nh,float nl,float nv,float r){float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.;float k=a*.5;return a2/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
float sunVis(vec3 p,vec3 n){vec3 q=(uSunM*vec4(p+n*.16+uSunDir*.12,1.)).xyz*.5+.5;if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;float a=rnd()*6.283,b=0.,c=0.;for(int i=0;i<3;i++){float t=a+float(i)*2.094;vec2 e=vec2(cos(t),sin(t))*sqrt(rnd())*.010;float z=textureLod(uSunRaw,q.xy+e,0.).r;if(z<q.z-.0006){b+=q.z-z;c+=1.;}}if(c<.5)return 1.;float w=max(b/c*SUNR,.00025);float s=0.;for(int i=0;i<2;i++){float t=rnd()*6.283;s+=texture(uSunMap,vec3(q.xy+vec2(cos(t),sin(t))*sqrt(rnd())*w,q.z-.0004));}return s*.5;}
void main(){
  vec4 G3=texture(g3,uv);seed(gl_FragCoord.xy,uSeedF.y);
  if(G3.w<=0.){
#ifdef UNDER
    o=vec4(0.,0.,0.,1e3);
#else
    vec4 h=uIVP*vec4(uv*2.-1.,1.,1.);o=vec4(dome(normalize(h.xyz/h.w-uEye)),1e3);
#endif
    return;}
  vec4 A=texture(g0,uv),B=texture(g1,uv),C=texture(g2,uv);vec3 P=G3.xyz,alb=A.rgb*A.rgb,N=normalize(B.xyz),V=normalize(uEye-P);float tr=A.a,ro=max(B.w,.08),spec=C.x*.08,wet=C.y,ao=C.z,fl=C.w;
  vec3 L=uSunDir,sun=uSunCol;float vis;
#ifdef UNDER
  vec3 E=entry(P);float dep=max(-P.y,0.);L=uSunIn;vec3 q=(uUnderM*vec4(P+N*.10+L*.12,1.)).xyz*.5+.5;vis=0.;for(int i=0;i<2;i++){float t=rnd()*6.283;vis+=texture(uUnderMap,vec3(q.xy+vec2(cos(t),sin(t))*sqrt(rnd())*(.0012+.00012*dep),q.z-.0012));}vis*=.5;
  vis*=gobo(E)*caustic(E,dep)*sunVis(E+vec3(0,.05,0),vec3(0));sun*=exp(-uAbs*dep/L.y)*.96;
#else
  vis=sunVis(P,N)*gobo(P);
#endif
  float nl=dot(N,L),dif=max(nl,0.),bk=max(-nl,0.);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.04),vh=max(dot(V,H),0.);
  // sky: a few of the baked directions per picture; which ones changes from pixel to pixel
  vec3 sky=vec3(0),skyT=vec3(0);float open=0.;int n=int(uSkyN);const int K=5;float r0=rnd();for(int k=0;k<K;k++){int i=int((float(k)+r0)/float(K)*float(n));i=clamp(i,0,n-1);i=(i*37)%n;vec3 d=uSkyDir[i],p=P+N*.35+d*.25-uSkyC.xyz;vec2 st=vec2(dot(p,uSkyR[i]),dot(p,uSkyU[i]))/uSkyC.w;float z=.5-dot(p,d)/(2.*uSkyH),v=1.;if(abs(st.x)<.985&&abs(st.y)<.985){vec2 t=(vec2(i%int(uTiles),i/int(uTiles))+st*.5+.5)/uTiles;v=texture(uSkyMap,vec3(t,z-.0015));}float c=dot(N,d);sky+=uSkyRad[i]*v*max(c,0.);skyT+=uSkyRad[i]*v*max(-c,0.);open+=v;}
  sky*=2.*PI/float(K);skyT*=2.*PI/float(K);open/=float(K);
#ifdef UNDER
  sky*=exp(-uAbs*dep*1.2)*SKYU;skyT*=exp(-uAbs*dep*1.2)*SKYU;
#endif
  vec3 bounce=uBounce*(.62-.38*N.y)*(.35+.65*open);

  vec3 col;
  // dyed light through leaves and fins is more saturated than light off them
  vec3 tint=mix(vec3(1.),alb/max(max(alb.r,max(alb.g,alb.b)),.02),.55);
  col=alb/PI*(sun*vis*dif*(1.-tr*.45)+(sky+bounce)*ao)+alb*tint/PI*tr*1.25*(sun*vis*bk+skyT*ao*.8);
  // shine
  float F=spec+(1.-spec)*pow(1.-vh,5.);vec3 f0=mix(vec3(F),mix(alb,vec3(gray(alb)*1.1+.25),.45)*1.15,sat(fl));vec3 R=reflect(-V,N);float so=sat(open*1.5-.1)*ao;
#ifdef UNDER
  if(C.x>.95)col+=uSunCol*.16*smoothstep(.978,.992,dot(R,normalize(uSunIn+V*1.1)));   // the point of light in an eye
  float k=spec>.0?.35:0.;vec3 er=R.y>.10?textureLod(uEnv,normalize(vec3(R.x,R.y*1.2,R.z)),2.+ro*5.).rgb:vec3(0.);er=mix(uBounce*.5/PI,er*uEnvK,smoothstep(.05,.75,R.y));
  col+=sun*vis*dif*ggx(nh,max(nl,.03),nv,ro)*f0*mix(k,1.,sat(fl))+er*f0*mix(k*.6,1.35,sat(fl))*so;if(fl>.02){float fr=pow(1.-nv,3.);col+=fl*fr*(er*.5+uBounce*.25)*mix(vec3(1.),vec3(.75,1.,1.12),.6)*ao;}
#else
  vec3 er=textureLod(uEnv,R,ro*7.).rgb*uEnvK;col+=sun*vis*dif*ggx(nh,max(nl,.03),nv,ro)*f0;col+=er*(f0+(1.-ro)*pow(1.-nv,5.)*.5)*so*(1.-ro*.6);
  if(wet>.02){float fc=.02+.98*pow(1.-nv,5.);vec3 Nw=N;col*=1.-fc*wet;col+=wet*(textureLod(uEnv,R,1.6).rgb*uEnvK*fc*so+sun*vis*dif*ggx(nh,max(nl,.03),nv,.16)*(.02+.98*pow(1.-vh,5.)));}
#endif
  for(int i=0;i<uLamps;i++){vec3 l=uLampP[i].xyz-P;float d2=dot(l,l);l/=sqrt(d2);col+=(alb/PI*(max(dot(N,l),0.)+tr*max(-dot(N,l),0.)*.8)+.3*spec*pow(max(dot(N,normalize(l+V)),0.),40.))*uLampC[i]/(d2+uLampP[i].w);}
#ifndef UNDER
  float hz=1.-exp(-max(G3.w-70.,0.)*HAZE);col=mix(col,uScat,hz);
#endif
  o=vec4(min(col,vec3(60.)),G3.w);
}
