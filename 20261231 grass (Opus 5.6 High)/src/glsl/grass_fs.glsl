in vec3 vP,vN,vT;in vec4 vG;in vec3 vK;in float vW;layout(location=0)out vec4 o;uniform vec4 uGrass;uniform vec3 uGc0,uGc1;uniform float uClip;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){if(vP.y<uClip)discard;vec3 v=normalize(uCam-vP),n=normalize(vN),T=normalize(vT);if(dot(n,v)<0.)n=-n;float t=vG.x,rnd=vG.y,x=vG.w,dead=step(.95,vK.x),r2=fract(rnd*17.3),r3=fract(rnd*41.7),D=distance(vP,uCam);
 float mm=vK.z*t*1000.,fine=smoothstep(1.4,.25,D);
 vec3 a=mix(uGc0,uGc1,clamp(vK.y*.7+.55*r2-.22+.22*t,0.,1.));a*=.72+.5*r3;a=mix(a,a*vec3(1.28,1.10,.60),smoothstep(.62,1.,r2)*.40);
 float dry=clamp(uGrass.y+smoothstep(.72-.25*r3,1.,t)*.45*step(.45,r2)+dead,0.,1.);vec3 straw=vec3(.40,.29,.125)*(.65+.6*r3);a=mix(a,straw,dry);a=mix(a,mix(vec3(.30,.34,.15),vec3(.22,.08,.07),step(.8,r3)),smoothstep(.16,.0,t)*.55*(1.-dead));
 // ribs that run the length of the blade, a pale midrib, freckles
 float rib=sin(x*21.+rnd*9.);float px=fine;a*=1.+px*.13*rib;float mid=smoothstep(.16,.03,abs(x));a=mix(a,a*1.45+.012,mid*.5*fine);n=normalize(n+cross(T,n)*px*.16*cos(x*21.+rnd*9.));
 if(fine>0.){float k=texture(tN,vec3(x*.05+rnd,mm*.0065,rnd*3.)).b;a*=mix(1.,.80+.42*k,fine);float sp=smoothstep(.74,.80,texture(tN,vec3(x*.10+rnd*5.,mm*.022,rnd)).g)*step(.55,r3);a=mix(a,vec3(.16,.095,.04),sp*.7*fine);}
 Surf S;S.p=vP;float up=smoothstep(3.,40.,D);S.n=normalize(n+vec3(0.,.30+.55*up,0.));S.alb=a*(1.+.12*t);S.trans=mix(a*vec3(1.05,1.26,.52),a*.55,dry)*(1.-.35*mid);S.rough=mix(.42,.55,dry)-.14*uWet;S.f0=.038;
 float wv=smoothstep(2.,10.,D);a*=mix(1.,.50+.80*clamp(vW,0.,1.5),wv);S.alb=a*(1.+.12*t);S.trans*=mix(1.,.50+.80*clamp(vW,0.,1.5),wv);float hh=vG.z,oc=smoothstep(-.1,.95,hh);S.ao=mix(.14,1.,oc);
 // far from the shadow maps the canopy shades itself by rule
 S.dim=mix(1.,exp(-(1.-min(hh,1.))*.9/max(uSun.y,.22)*.62),smoothstep(uFarS.x*.7,uFarS.x,distance(vP,uFarS.yzw)));
 S.tg=T;S.aniso=.6;vec3 c=lit(S,v);
 // dew: beads along the upper side, each with its own mirror
 if(uWet>0.){vec2 q=vec2(floor(mm*(D<1.2?.45:.12)),floor(x*1.5+4.));vec3 h=h33(vec3(q,rnd*977.));vec3 m=normalize(h-.5+n*.7);float k=step(h.x,uWet*.75);vec3 H=normalize(uSun+v);float gl=pow(max(dot(m,H),0.),240.);c+=uSunC*S.dim*sunVis(vP,n)*k*gl*3.2*smoothstep(.05,.5,t);}
 o=vec4(c,1.);}
#endif
