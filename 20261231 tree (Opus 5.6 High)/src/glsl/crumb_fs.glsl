in vec3 vP,vN;in float vR;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),g=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(g,v)<0.)g=-g;vec3 n=normalize(normalize(vN)+.6*g+.5*(texture(tN,vP*70.).rgb-.5));if(dot(n,v)<0.)n=reflect(n,v);float k=fract(vR*17.),t=texture(tN,vP*55.).r;vec3 a=k<.80?mix(vec3(.050,.030,.018),vec3(.125,.080,.048),fract(vR*5.)):k<.93?vec3(.21,.18,.15):vec3(.19,.12,.055);a*=.55+.9*t;a=mix(a,vec3(.8,.84,.9),uSnow*smoothstep(.0,.5,n.y+uSnow-.6));Surf S;S.p=vP;S.n=n;S.alb=a;S.trans=vec3(0.);S.rough=.8-.4*uWet;S.f0=.035;S.ao=.55+.45*smoothstep(-.4,.7,n.y);S.coat=0.;o=vec4(lit(S,v),1.);}
#endif
