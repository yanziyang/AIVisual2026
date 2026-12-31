in vec3 vP,vN;in vec4 vT,vI;uniform sampler2DArray tLeafA,tLeafB;uniform float uSeed,uPx;
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);float seed=vI.x;
 if(vT.z<19.){vec4 c=texture(tLeafA,vT.xyz,-.7);if(c.a<.12+.76*fract(ign(gl_FragCoord.xy)+uSeed*.618))discard;vec4 b=texture(tLeafB,vT.xyz);
  vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vT.xy),uy=dFdy(vT.xy);vec3 T=normalize(dx*uy.y-dy*ux.y+1e-7),B=normalize(-dx*uy.x+dy*ux.x+1e-7);float dt=ux.x*uy.y-ux.y*uy.x;T*=sign(dt);B*=sign(dt);
  if(dot(N,V)<0.)N=-N;vec2 t=b.xy*2.-1.;N=normalize(N+(T*t.x+B*t.y)*1.1);
  vec3 a=c.rgb*c.rgb;float nearby=smoothstep(3.5,.6,distance(vP,uCam));if(nearby>0.){vec2 w=vT.xy*vec2(34.,60.);vec2 g=vec2(vn2(w+vec2(.35,0.))-vn2(w-vec2(.35,0.)),vn2(w+vec2(0.,.35))-vn2(w-vec2(0.,.35)))+.6*vec2(vn2(w*3.1+.3)-vn2(w*3.1-.3),vn2(w*2.7+.3)-vn2(w*2.7-.3));N=normalize(N-(T*g.x+B*g.y)*.42*nearby);a*=mix(1.,.72+.56*vn2(w*1.7+5.),nearby);a=mix(a,a*vec3(1.55,1.2,.7),nearby*.55*smoothstep(.45,.8,fbm2(vT.xy*vec2(5.,9.)+2.,3)));}float v=h1(seed*91.),y=h1(seed*37.+floor(vT.z));if(vT.z<8.5||vT.z>9.5){a*=mix(vec3(.62,.80,.70),vec3(1.35,1.18,.85),v);a=mix(a,a*vec3(1.9,1.25,.5),smoothstep(.93,1.,y)*.8);}
  a*=.80+.4*vn3(vP*2.3);put(a*.92,b.z*.85,N,mix(.46,.27,vI.w),vI.y,.35+.65*vI.w);return;}
 vec3 alb,n;float r,w;
 if(vT.z>20.5&&vT.z<21.5){stone(vP,N,vI.w,seed,alb,n,r,w);put(alb,0.,n,r,vI.y,w);return;}
 if(vT.z>22.5){put(vec3(.055,.095,.025)*(.7+.6*vn3(vP*9.)),.1,N,.45,vI.y,.4);return;}
 vec4 a=texture(tMatA,vec3(vT.xy,3.));vec3 m=texture(tMatB,vec3(vT.xy,3.)).xyz;m.xy=m.xy*2.-1.;vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vT.xy),uy=dFdy(vT.xy);float dt=ux.x*uy.y-ux.y*uy.x;vec3 T=normalize(dx*uy.y-dy*ux.y+1e-7)*sign(dt),B=normalize(-dx*uy.x+dy*ux.x+1e-7)*sign(dt);n=normalize(N+(T*m.x+B*m.y)*1.3);alb=a.rgb*a.rgb*1.1;
 vec4 g;vec3 q;tri(vP,N,1.,1.1,g,q);float M=smoothstep(.30,.60,.52*vn3(vP*vec3(.9,.35,.9)+seed*20.)+.30*sat(N.y+.3)+.25*(g.a-a.a)+.28*exp(-max(vP.y,0.)*.10)+(vT.z>21.5?.25:0.));alb=mix(alb,g.rgb*1.1,M);n=normalize(mix(n,N+q,M));put(alb,0.,n,mix(.75,.95,M),vI.y,.2);}
