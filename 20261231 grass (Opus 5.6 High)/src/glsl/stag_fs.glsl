in vec3 vP,vN,vL;in vec4 vC;layout(location=0)out vec4 o;uniform float uClip;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){if(vP.y<uClip)discard;vec3 v=normalize(uCam-vP),n=normalize(vN);float k=texture(tN,vL*vec3(9.,2.6,9.)).b,k2=texture(tN,vL*vec3(33.,10.,33.)).b;Surf S;S.p=vP;S.n=normalize(n+.35*vec3(k-.5,0.,k2-.5));S.alb=vC.rgb*(.62+.75*k)*(.8+.4*k2);S.trans=vec3(0.);S.rough=.78;S.f0=.03;S.ao=mix(.45,1.,smoothstep(-.6,.5,n.y));S.dim=1.;S.aniso=0.;S.tg=vec3(0.);vec3 c=lit(S,v);float mu=max(dot(-v,uSun),0.);c+=uSunC*sunVis(vP,n)*pow(1.-max(dot(n,v),0.),3.5)*pow(mu,2.)*S.alb*5.;o=vec4(c,1.);}
#endif
