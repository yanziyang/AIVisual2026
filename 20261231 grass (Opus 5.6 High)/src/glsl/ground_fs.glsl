// Earth and thatch under the grass near by; far away the average look of the same grass, moved by the same wind
in vec3 vP;layout(location=0)out vec4 o;uniform vec4 uGrass,uClear;uniform float uClip;uniform vec3 uGc0,uGc1;uniform vec4 uPatch;uniform vec3 uPatchC;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){if(vP.y<uClip)discard;vec3 v=normalize(uCam-vP);float D=distance(vP,uCam);vec3 n=landN(vP.xz,max(.02,D*.004));
 float n1=texture(tN,vP*.9).r,n2=texture(tN,vP*7.).r,n3=texture(tN,vP*37.).r,g3=texture(tN,vP*19.).g;
 vec3 soil=mix(vec3(.050,.031,.019),vec3(.125,.082,.052),n2*.6+n3*.5-.1),th=mix(vec3(.038,.032,.015),vec3(.115,.088,.046),smoothstep(.35,.7,n3*.6+g3*.5));vec3 near=mix(soil,th,smoothstep(.36,.6,n1*.5+n2*.5));
float n5=texture(tN,vP*140.).r,g5=texture(tN,vP*83.).g;near*=mix(1.,.45+.65*n5+.55*g5,smoothstep(2.5,.3,D));
 vec3 bn=.9*vec3(texture(tN,vP*121.+.1).r-n5,0.,texture(tN,vP*121.+.4).r-n5)*smoothstep(1.2,.2,D)+vec3(texture(tN,vP*23.+.1).r-n3,0.,texture(tN,vP*23.+.4).r-n2);n=normalize(n+bn*.7*smoothstep(4.,.5,D));
 float k=texture(tN,vec3(vP.xz*.045,.3)).r,k2=texture(tN,vec3(vP.xz*.0075,.6)).r,far=smoothstep(6.,22.,D),fr=texture(tN,vec3(vP.xz*.9,.5)).b;
 vec3 a=mix(uGc0,uGc1,clamp(k*.7+.25,0.,1.));a=mix(a,vec3(.30,.225,.10),clamp(uGrass.y*.9+.18*smoothstep(.5,.75,k2)*step(.02,uGrass.y),0.,1.));a*=.70+.55*k2;
 float g=gust(vP.xz)*(uFront.w<0.?1.:length(uWind.xy));// blades laid over show their pale side
 a*=mix(1.,.55+.75*clamp(g,0.,1.5),far);float mu=max(dot(-v,uSun),0.);
 if(uPatch.x>0.){float pp=smoothstep(uPatch.y,uPatch.y+.1,texture(tN,vec3(vP.xz*.013+uPatch.z,.2)).r)*uPatch.x*smoothstep(.45,.75,fr+.25*k);a=mix(a,uPatchC,pp*far);}
 float shore=smoothstep(.35,-.05,vP.y-WATER);a*=mix(.42,1.,smoothstep(16.,48.,D));vec3 c0=mix(near,a,far);c0=mix(c0,vec3(.045,.036,.024),shore);
 Surf S;S.p=vP;S.n=normalize(n+vec3(0.,far*.4,0.)+far*.35*vec3(fr-.5,0.,k-.5));S.alb=c0;S.trans=vec3(0.);S.rough=.85-.4*shore;S.f0=.025;S.ao=mix(.30,.85,far);S.dim=1.;S.aniso=0.;S.tg=vec3(0.);
 vec3 c=lit(S,v);c+=uSunC*cloudSh(vP)*a*far*(.08+.48*pow(mu,2.5))*(.55+.75*fr)*(.55+.45*clamp(g,0.,1.5))*smoothstep(-.02,.12,uSun.y);o=vec4(c,1.);}
#endif
