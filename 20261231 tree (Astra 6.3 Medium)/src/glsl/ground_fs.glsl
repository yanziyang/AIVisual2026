// Soil and thatch near the camera; meadow, fields and hedges far away
in vec3 vP,vN;in float vH;layout(location=0)out vec4 o;uniform vec4 uGrass;uniform float uSoil;uniform vec3 uField;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);float r=length(vP.xz),d=distance(vP,uCam);float n1=texture(tN,vP*.9).r,n2=texture(tN,vP*7.).r,n3=texture(tN,vP*41.).r,g3=texture(tN,vP*19.).g;
 vec3 soil=mix(vec3(.060,.036,.021),vec3(.135,.088,.055),n2*.6+n3*.5-.1);soil*=.55+.9*smoothstep(-.02,.02,vH);float peb=smoothstep(.62,.70,texture(tN,vP*vec3(6.,6.,6.)+.4).g)*smoothstep(3.,.5,r);soil=mix(soil,vec3(.22,.19,.16)*(.6+n3),peb*.8);
 float moss=smoothstep(.50,.62,n1*.5+n2*.5+.1*n.y)*(1.-peb);vec3 thatch=mix(vec3(.030,.052,.012),vec3(.085,.075,.030),n3);vec3 near=mix(soil,vec3(.034,.052,.015)*(.5+n3),moss*.7);near=mix(near,thatch,smoothstep(.35,1.8,r));
 // far: the average look of the same grass, in fields of slightly different crops
 vec2 f=vP.xz*.0072;f+=.35*vec2(sin(f.y*1.7),sin(f.x*1.3+1.));float id=h2(floor(f)),k=texture(tN,vec3(vP.xz*.045,.3)).r;vec3 fa=mix(vec3(.036,.074,.014),vec3(.070,.105,.022),k);fa=mix(fa,mix(uField,vec3(.050,.105,.018),step(.55,id)),smoothstep(70.,160.,r)*.75);fa*=.82+.36*texture(tN,vec3(vP.xz*.011,.6)).r;fa=mix(fa,vec3(.235,.175,.070),uGrass.y*.8);
 float far=smoothstep(16.,62.,d);vec3 a=mix(near,fa,far);n=normalize(n+far*.45*(vec3(n2,.5,n1)-.5)*smoothstep(300.,40.,d));float sn=uSnow*smoothstep(.10,.40,n.y-.25*n3+.25*uSnow);a=mix(a,vec3(.80,.84,.90),sn);
 Surf S;S.p=vP;S.n=n;S.alb=a*(1.-.35*uWet*(1.-far));S.trans=vec3(0.);S.rough=mix(.86,.45,uWet*(1.-far)*(1.-sn));S.f0=.03;S.ao=mix(mix(.55,1.,smoothstep(-.015,.012,vH)),1.,far);if(r>1.6&&far<1.)S.ao*=mix(.55,1.,far);S.ao=mix(S.ao,1.,sn);S.coat=0.;vec3 c=lit(S,v);
 // grass seen against the light glows
 c+=far*(1.-sn)*a*uSunC*sunVis(vP,n)*vec3(.9,1.,.4)*pow(max(dot(-v,uSun),0.),3.)*.35;o=vec4(c,1.);}
#endif
