in vec3 vP,vN;in vec4 vF;in vec2 vG;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
#ifdef IMP
layout(location=1)out vec4 o1;uniform mat3 uIV;
#endif
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float k=vF.z;Surf S;S.p=vP;S.n=n;S.f0=.035;S.rough=.55;S.ao=1.;S.coat=0.;S.trans=vec3(0.);
 if(k<.5){float u=vF.x,t=vF.y,a=abs(u);S.ao=1.;float vein=smoothstep(.80,1.,sin((u*(9.+7.*t)+2.*sin(t*4.+vF.w*9.))*2.6))*smoothstep(.02,.25,t)*smoothstep(1.,.6,t),pk=mix(.72,.36,vG.y)+.16*smoothstep(.55,1.,max(t,a*.9))+.35*smoothstep(.20,.02,t)+.10*fract(vG.x*9.);vec3 w=mix(vec3(.87,.82,.825),vec3(.86,.43,.52),clamp(pk,0.,1.));S.alb=w*(.72-.13*vein);S.trans=w*vec3(.56,.45,.48)*(1.-.30*vein);S.ao=mix(.55,1.,smoothstep(.0,.4,t));S.rough=.60;
#ifndef FINE
  S.alb=mix(S.alb,vec3(.55,.36,.16),smoothstep(.26,.06,t)*vG.y);
#ifndef IMP
  S.alb*=vec3(1.10,.84,.80);S.trans*=vec3(2.1,1.45,1.4);S.ao=mix(S.ao,1.,.5);
#endif
#endif
 }else if(k<1.5){S.alb=mix(vec3(.72,.66,.62),vec3(.80,.55,.60),.3);S.trans=S.alb*.3;}else if(k<2.5){S.alb=mix(vec3(.72,.44,.07),vec3(.52,.25,.05),vF.w);S.rough=.8;}else if(k<3.5){S.alb=vec3(.34,.42,.10);S.trans=S.alb*.3;}else{S.alb=mix(vec3(.20,.24,.06),vec3(.30,.09,.06),k<4.5?.7:.35);S.trans=S.alb*.2;S.rough=.45;}
#ifdef IMP
 o=vec4(S.alb,1.);o1=vec4(uIV*n*.5+.5,1.);return;
#endif
 o=vec4(lit(S,v),1.);}
#endif
