in vec3 vP,vN,vX,vD,vO;in vec2 vU;in vec4 vL;layout(location=0)out vec4 o;uniform sampler2D tLA,tLB;
#ifdef IMP
layout(location=1)out vec4 o1;uniform mat3 uIV;
#endif
#ifdef DEPTH
void main(){if(vU.y>-.5&&texture(tLA,vU).a<.5)discard;o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);bool st=vU.y<-.5;vec4 a=st?vec4(1.,0.,.5,1.):texture(tLA,vU,-.6),b=st?vec4(.5,.5,.25,.5):texture(tLB,vU,-.6);if(a.a<.5)discard;
 float au=vL.x,rnd=vL.y,young=vL.z,front=dot(n,v);vec2 sl=(b.xy-.5);n=normalize(n-(normalize(vX)*sl.x+normalize(vD)*sl.y*.5)*1.55*(front>0.?1.:-1.)*(st?0.:1.)*(front>0.?1.:.8));bool top=front>0.;if(!top)n=-n;if(dot(n,v)<.02)n=normalize(n+v*(.03-dot(n,v)));
 // green first, then the colour of the year
 vec3 gt=mix(vec3(.034,.098,.014),vec3(.060,.135,.020),rnd),gb=vec3(.105,.170,.065),tr=mix(vec3(.125,.300,.012),vec3(.200,.360,.020),rnd);gt=mix(gt,vec3(.115,.185,.030),young);tr=mix(tr,vec3(.46,.54,.07),young);gt*=.72+.55*a.b;
 float h=fract(rnd*7.31);vec3 ac=h<.30?mix(vec3(.62,.37,.030),vec3(.64,.24,.018),h/.30):h<.72?mix(vec3(.62,.20,.014),vec3(.50,.075,.014),(h-.30)/.42):mix(vec3(.46,.050,.014),vec3(.27,.018,.016),(h-.72)/.28);
 float edge=st?.5:1.-smoothstep(.5,.95,a.a),loc=smoothstep(0.,.42,au*1.45-(1.-edge)*.18-a.r*.30-a.b*.22+.06);gt=mix(gt,ac*(.70+.5*a.b),loc);gb=mix(gb,ac*.72+.05,loc);tr=mix(tr,ac*vec3(1.35,1.25,1.),loc);
 float dry=smoothstep(.80,1.,au)*smoothstep(.52,.70,a.b*.6+edge*.35+fract(rnd*3.)*.12)+vO.y*.55;gt=mix(gt,vec3(.16,.075,.032),dry*.8);gb=mix(gb,vec3(.17,.09,.045),dry*.8);tr*=1.-.65*dry;
 vec3 vein=mix(vec3(.23,.29,.09),ac*1.15+.03,loc*.8);vec3 al=top?gt:gb;al=mix(al,vein,a.r*(top?.62:.75));al=mix(al,vein*.75,a.g*(top?.20:.34));vec3 t=tr*b.z*(1.-.30*edge*step(a.a,.56));t=mix(t,tr*.55*vec3(1.05,.95,.6),a.g*.45);if(!st)t*=.62+.62*b.a;
 float spot=smoothstep(.80,.83,a.b+.085*fract(rnd*19.))*step(.55,fract(rnd*23.));al=mix(al,vec3(.085,.032,.012),spot*.24);t*=1.-.22*spot;if(st){al=mix(vec3(.17,.17,.05),vec3(.28,.07,.04),.4+.4*fract(rnd*3.));t=al*.25;}
 float sn=uSnow*vO.y*smoothstep(.3,.8,n.y);al=mix(al,vec3(.8,.84,.9),sn);
 Surf S;S.p=vP+uSun*min(.0024,vO.x*.024);S.n=n;S.alb=al;S.trans=t*.80;S.rough=mix(top?.40:.66,.70,max(loc*.35,dry))+.12*a.g-.12*uWet;S.f0=.042;S.ao=mix(.42,1.,smoothstep(.25,.95,vL.w))*(st?1.:.75+.25*smoothstep(.2,.55,b.a));if(vO.y>.5)S.ao=.8;S.coat=0.;
#ifdef IMP
 o=vec4(al,1.);o1=vec4(uIV*n*.5+.5,.5+.5*S.ao);return;
#endif
 vec3 c=lit(S,v);
if(uPulse.x>26. && !st){
 float time=uPulse.x;
 float ds=distance(vP,uOrigin);
 float phase=log2(1.+ds*120.)+.3*abs(vU.x-.5)+.1*rnd;
 float frontWave=(time-26.)*.66;
 float lag=frontWave-phase;
 float ring=exp(-lag*lag*4.);
 float on=smoothstep(-.45,.33,lag);
 float flick=.5+.5*sin(11.*rnd+vP.y*3.-time*1.6);
 float vein=a.r+.28*a.g+.04;
 vec3 fire=mix(vec3(1.,.18,.016),vec3(1.,.84,.24),flick);
 vec3 teal=mix(vec3(.015,.22,.37),vec3(.055,.92,.7),flick);
 float warm=smoothstep(40.,49.,time-.4*vP.y);
 float sparks=pow(fract(rnd*31.2),14.)*pow(flick,4.);
 c+=ring*vec3(3.,1.4,.18)*vein;
 c+=on*(mix(teal,fire,warm)*(.055+.58*vein)*(1.+.6*flick)
     +fire*sparks*(.18+vein)*9.);
}
#ifdef FINE
 // fuzz: light caught by hairs too small to draw
 float gz=pow(1.-max(dot(n,v),0.),3.);c+=gz*.10*(uSunC*pow(max(dot(-v,uSun),0.),3.)*sunVis(vP,n)*.35+uSkyA*.4)*vec3(.9,1.,.7);
#endif
 o=vec4(c,1.);}
#endif


