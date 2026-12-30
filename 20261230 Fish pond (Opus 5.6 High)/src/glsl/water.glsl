// the surface of the pond, from above or (BELOW) from under water
in vec3 vP,vN;out vec4 o;
uniform mat4 uVP;uniform vec3 uEye;uniform vec2 uRes;uniform sampler2D uWave,uULit,uU3,uMLit,uM3,uGrab;uniform samplerCube uEnv;uniform sampler2DShadow uSunMap;uniform mat4 uSunM;uniform float uEnvK,uMesh,uTint;uniform vec4 uHole;uniform vec3 uFogC;
vec4 clipW(vec3 p){vec2 d=p.xz-uEye.xz;float D=length(d)+1e-4,s=bend(D,uEye.y,max(-p.y,0.)+1e-3);return uVP*vec4(uEye.x+d.x*s/D,0.,uEye.z+d.y*s/D,1.);}
vec2 scr(vec4 c){return c.xy/max(c.w,1e-3)*.5+.5;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;vec3 V=normalize(uEye-vP),N,W=vP;float dist=length(uEye-vP);
  if(uMesh<.5){if(uHole.z>0.&&length(vP.xz-uHole.xy)<uHole.w-.02)discard;vec4 w=texture(uWave,vec2(vP.x/65.+.5,vP.z/47.+.5));N=normalize(vec3(-w.y,1.,-w.z));}
  else{if(uHole.z>0.&&length(vP.xz-uHole.xy)>uHole.w)discard;N=normalize(vN);if(uHole.z>0.){vec4 w=texture(uWave,vec2(vP.x/65.+.5,vP.z/47.+.5));N=normalize(mix(N,normalize(vec3(-w.y,1.,-w.z)),smoothstep(uHole.z,uHole.w,length(vP.xz-uHole.xy))));}}
#ifdef BELOW
  N=-N;if(dot(N,V)<.01)N=normalize(N+V*(.02-dot(N,V)));float c=dot(N,V),F;vec3 T=refract(-V,N,1.333),R=reflect(-V,N);vec3 col=vec3(0);
  F=c<.0?1.:(1.777*(1.-c*c)>=1.?1.:fresnel(sqrt(max(1.-1.777*(1.-c*c),0.)),1.333));
  if(F<1.){vec3 e=textureLod(uEnv,T,0.).rgb*uEnvK;float s=max(dot(T,uSunDir),0.);e+=uSunCol*(pow(s,900.)*9.+pow(s,60.)*.05)*gobo(W);col+=e*(1.-F);}
  R.y=min(R.y,-.02);float d=8.;vec2 u=uv;for(int i=0;i<3;i++){vec3 Q=W+R*d;vec4 cl=uVP*vec4(Q.x,-Q.y,Q.z,1.);u=scr(cl);vec4 g=texture(uM3,clamp(u,.002,.998));if(g.w>0.)d=mix(d,min(length(g.xyz-W),60.),.8);}
  vec3 m=texture(uMLit,clamp(u,.002,.998)).rgb;float off=smoothstep(0.,.08,max(max(-u.x,u.x-1.),max(-u.y,u.y-1.)));m=mix(m,uFogC,off*.8);m=m*exp(-uAbs*d)+uFogC*(1.-exp(-d*.035));col+=m*F;
  o=vec4(min(col,vec3(60.)),dist+(F>.5?d*.8:40.));
#else
  if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));float c=dot(N,V),F=fresnel(c,1.333);vec3 T=refract(-V,N,.75),R=reflect(-V,N);float hi=uMesh>.5?smoothstep(.25,1.1,W.y):0.;
  T.y=min(T.y,-.12);vec4 g=texture(uU3,uv);float dep=g.w>0.?-g.y:14.;vec2 u=uv;for(int i=0;i<4;i++){vec3 p=W+T*((dep+W.y)/-T.y);p.y=-dep;u=clamp(scr(clipW(p)),.001,.999);vec4 q=texture(uU3,u);if(q.w>0.)dep=mix(dep,max(-q.y,.0),.75);}
  float len=(dep+max(W.y,0.))/-T.y;vec3 b=texture(uULit,u).rgb*exp(-uAbs*len)+uFogC*(1.-exp(-len*.020));
  if(hi>0.){vec3 nv=N-V*c;vec2 off=vec2(dot(nv,normalize(cross(vec3(0,1,0),V))),nv.y)*vec2(.09,-.15)*-1.;vec3 th=texture(uGrab,clamp(uv+off,.002,.998)).rgb;vec3 en=textureLod(uEnv,normalize(refract(-V,N,.75)+.4*refract(-V,-N,.98)),1.).rgb*uEnvK;b=mix(b,mix(th,en,.16)*vec3(.97,.99,.98),hi);}
  if(R.y<.0&&uMesh<.5)R.y=-R.y;vec3 r;float rd=60.;{vec2 k=uv;for(int i=0;i<3;i++){vec3 Q=W+R*rd;k=scr(uVP*vec4(Q.x,-Q.y,Q.z,1.));vec4 q=texture(uM3,clamp(k,.002,.998));rd=q.w>0.?mix(rd,length(q.xyz-W),.8):max(rd,150.);}vec3 e=textureLod(uEnv,R,0.).rgb*uEnvK;float off=smoothstep(.0,.05,max(max(-k.x,k.x-1.),max(-k.y,k.y-1.))+.03);r=mix(texture(uMLit,clamp(k,.002,.998)).rgb,e,max(off,hi));}
  vec3 col=mix(b,r,F);vec3 H=normalize(uSunDir+V);float nh=max(dot(N,H),0.),a=.0006+.010*hi,n2=max(nh*nh,1e-3),dn=exp(-(1.-n2)/(n2*a))/(PI*a*n2*n2);vec3 q=(uSunM*vec4(W+vec3(0,.1,0),1.)).xyz*.5+.5;float sv=texture(uSunMap,vec3(q.xy,q.z-.0006));
  col+=uSunCol*gobo(W)*sv*min(dn,420.)*.25*F*max(dot(N,uSunDir),0.)*(1.+2.5*hi);
  if(hi>0.)col+=hi*(uSunCol*gobo(W)*sv*(.002+.05*pow(1.-c,3.))+.02*uScat);
  o=vec4(min(col,vec3(60.)),dist+(F<.45?len*.75*(1.-hi):min(rd,400.)*(1.-hi)));
#endif
}
