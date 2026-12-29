// The cathedral: a fractal of spheres inside spheres, the same at every size (an Apollonian gasket), lit from within.
uniform float uS, uGlow; uniform vec3 uGc; uniform vec3 uL1, uC1, uL2, uC2; out vec4 o; vec4 orb;
float fmap(vec3 p){ float s=1.; orb=vec4(1e3); for(int i=0;i<9;i++){ p=-1.+2.*fract(.5*p+.5); float r2=dot(p,p); orb=min(orb,vec4(abs(p),r2)); float k=uS/r2; p*=k; s*=k; } return .25*abs(p.y)/s; }
void main(){ vec3 ro,rd; camRay(ro,rd); ro=uCam+gLens; vec3 col=vec3(0);
#ifdef EXTRA
  vec4 ex=extra(rd); if(ex.a>.99){ o=vec4(ex.rgb,1); return; } col+=ex.rgb;
#endif
  float t=.01+.01*dither(),px=uTan*2./uRect.z; bool hit=false; float g1=0.,g2=0.,near=1e3; vec3 p; for(int i=0;i<150;i++){ p=ro+rd*t; float d=fmap(p); if(d<px*t*.55){ hit=true; break; } g1+=exp(-d*70.)*exp(-orb.w*3.)*.018; g2+=.0014/(.02+dot(p-uL1,p-uL1)); t+=d*.92; if(t>14.) break; }
  if(hit){ vec4 tr; fmap(p); tr=orb; float e=max(px*t*.6,.00025); vec3 n=vec3(0); for(int i=0;i<4;i++){ vec3 h=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=h*fmap(p+h*e); } n=normalize(n); float ao=0.; for(int i=1;i<6;i++){ float q=.006*float(i*i); ao+=clamp(fmap(p+n*q)/q,0.,1.)*.2; } ao=pow(clamp(ao*1.9,0.,1.),1.3)*clamp(.25+tr.w*2.2,0.,1.);
    vec3 alb=mix(vec3(.90,.52,.20),vec3(.10,.13,.17),smoothstep(.12,.45,tr.y)); alb=mix(alb,vec3(.75,.24,.10),smoothstep(.3,.0,tr.x)*.6); float me=.7,ro_=.30; vec3 f0=mix(vec3(.05),alb,me);
    for(int k=0;k<2;k++){ vec3 L=(k==0?uL1:uL2)-p; float l2=dot(L,L); L/=sqrt(l2); vec3 C=(k==0?uC1:uC2)/(l2*1.2+.05); float nl=max(dot(n,L),0.); vec3 H=normalize(L-rd); float a2=sq(ro_*ro_),D=a2/(PI*sq(sq(max(dot(n,H),0.))*(a2-1.)+1.)); col+=C*nl*ao*(alb*.45+f0*min(D,30.)*.28); }
    float fr=pow(1.-max(dot(n,-rd),0.),4.); col+=ao*(alb*vec3(.05,.07,.11)+fr*vec3(.10,.22,.40)*.8); float em=smoothstep(.030,.0,tr.w-.02)*1.2+smoothstep(.012,.0,tr.z)*.9; col+=uGc*em*uGlow; col*=exp(-t*.22); col+=vec3(.010,.018,.032)*(1.-exp(-t*.3)); }
  col+=uGc*g1*uGlow+uC1/(dot(uC1,vec3(.33))+.01)*g2*.5; o=vec4(tame(col,60.),1); }
