in vec3 vP,vN;in vec4 vK;in vec2 vL;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);Surf S;S.p=vP;S.rough=.55;S.f0=.04;S.ao=1.;S.dim=1.;S.aniso=0.;S.tg=vec3(0.);
 if(vK.x>1.5){S.n=n;float h=texture(tN,vL.xyx*vec3(900.,260.,900.)).r;S.alb=mix(vec3(.05,.05,.065),vec3(.30,.32,.40),smoothstep(.40,.72,h));S.rough=.9;S.trans=vec3(0.);o=vec4(lit(S,v)+uSunC*sunVis(vP,n)*vec3(.05,.055,.07)*pow(1.-max(dot(n,v),0.),2.),1.);return;}
 float top=step(0.,dot(n,v));if(top<.5)n=-n;float u=vK.y,r=vK.z,ve=smoothstep(.10,.02,abs(fract(u*7.+.25*sin(r*3.))-.5)*r)*smoothstep(1.,.8,r);float ed=smoothstep(.91,.945,r),fr=smoothstep(.972,.980,r);
 float g=.5+.5*pow(max(dot(n,v),0.),1.5);vec3 up=mix(mix(vec3(.012,.045,.36),vec3(.030,.13,.62),g),vec3(.07,.20,.62),.4*smoothstep(.7,.0,r));up*=(1.-.45*ve)*(.72+.55*texture(tN,vec3(u*46.,r*30.,vK.x)).r)*mix(.62,1.,smoothstep(0.,.55,r))*.72;n=normalize(n+vec3(.22*cos(u*44.),0.,.22*sin(u*44.))*smoothstep(.1,.6,r));up=mix(up,vec3(.012,.012,.02),ed);up=mix(up,vec3(.62),fr*step(.35,fract(u*24.)+.3));
 vec3 un=mix(vec3(.46,.43,.38),vec3(.32,.42,.50),smoothstep(.45,.0,r));vec2 q=vec2(u*6.,r*3.4);vec2 c=floor(q)+.5;float ds=length((q-c)*vec2(1.,1.2))+.12*(h2(c+vK.x*9.)-.5);un=mix(un,vec3(.85),smoothstep(.36,.31,ds)*step(.25,r));un=mix(un,vec3(.03),smoothstep(.22,.17,ds)*step(.25,r));un=mix(un,vec3(.80,.32,.04),smoothstep(.05,.02,abs(r-.86))*smoothstep(.34,.25,abs(fract(u*6.)-.5))*step(.5,vK.x));un=mix(un,vec3(.85),fr);
 vec3 a=top>.5?up:un;S.n=n;S.alb=a*mix(.85,1.15,vK.w);S.trans=mix(vec3(.10,.17,.42),un*.5,.35)*(1.-ed*.7);vec3 cc=lit(S,v);if(top>.5)cc+=uSunC*sunVis(vP,n)*vec3(.02,.10,.55)*pow(max(dot(n,normalize(uSun+v)),0.),14.)*(1.-ed)*.35;o=vec4(cc,1.);}
#endif
