in vec3 vP,vN;in vec4 vG;layout(location=0)out vec4 o;uniform vec4 uGrass;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
vec3 grassCol(float k,float rnd,float dry){vec3 a=mix(vec3(.030,.074,.014),vec3(.072,.112,.024),k);a=mix(a,vec3(.17,.15,.05),smoothstep(.80,1.,rnd)*.8);return mix(a,vec3(.24,.17,.065)*(.7+.6*rnd),dry);}
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;n=normalize(n+vec3(0.,.55,0.));float t=vG.x;vec3 a=grassCol(vG.z*.8+.35*vG.y-.1,vG.y,uGrass.y);a*=.62+.62*t;Surf S;S.p=vP;S.n=n;S.alb=mix(a,vec3(.78,.82,.88),uSnow*smoothstep(.2,.9,t+.3*vG.y)*.9);S.trans=a*vec3(.95,1.15,.42)*(1.-uSnow*.6);S.rough=.50-.15*uWet;S.f0=.035;S.ao=mix(.22,1.,smoothstep(0.,.75,t));S.coat=0.;vec3 c=lit(S,v);float r=length(vP.xz);
float wave=uPulse.x-43.-.48*r;
vec3 light=mix(vec3(.09,.66,.62),vec3(1.,.45,.06),smoothstep(0.,5.,wave));
c+=light*(.025+.23*t*t)*(.28+vG.y)*smoothstep(-.8,.1,wave)*exp(-.054*r*r);
o=vec4(c,1.);}
#endif

