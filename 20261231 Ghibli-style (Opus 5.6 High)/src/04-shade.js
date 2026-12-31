// All surface shading. The rule everywhere: a painter's three tones (light, shade, highlight) with brushy borders instead of smooth physical falloff.
const G_COM = `
uniform vec3 SUN,SUNC,uCam,uSkyA,uGndA,uFogC,uFogS,uKey;uniform float uT,uSeed,uNight,uCloudSh;uniform vec4 uFog,uWind,uPL[3];uniform vec3 uPC[3];uniform mat4 uS[2];vec3 Q;uniform sampler2DShadow tS0,tS1;uniform sampler2D tN;uniform sampler3D tV;uniform int uShOn;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float shadowMap1(sampler2DShadow t,vec3 q,float r){float a=h1(gl_FragCoord.xy+uSeed*7.7)*6.283,s=0.;for(int i=0;i<4;i++){float b=a+float(i)*1.5708;s+=texture(t,vec3(q.xy+vec2(cos(b),sin(b))*r*(.4+.3*float(i&1)*2.),q.z));}return s*.25;}
float shadow(vec3 p,vec3 n){if(uShOn==0)return 1.;vec4 a=uS[0]*vec4(p+n*.012,1.);vec3 q=a.xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.49))))return shadowMap1(tS0,q-vec3(0,0,.0004),1.6/2048.);a=uS[1]*vec4(p+n*.12,1.);q=a.xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.495)))){float s=shadowMap1(tS1,q-vec3(0,0,.0008),1.5/2048.);vec2 e=abs(q.xy-.5);return mix(s,1.,smoothstep(.40,.49,max(e.x,e.y)));}return 1.;}
float cloudShade(vec2 x){return 1.-uCloudSh*smoothstep(.50,.62,texture(tN,x*.00052+vec2(uT*.0011,0.)).z);}
vec3 lamps(vec3 p,vec3 n){vec3 s=vec3(0);for(int i=0;i<3;i++){if(uPL[i].w<=0.)continue;vec3 d=uPL[i].xyz-p;float r2=dot(d,d),w=uPL[i].w;float k=smoothstep(-.35,.55,dot(n,normalize(d)));s+=uPC[i]*k/(1.+r2/(w*w));}return s;}
// alb linear; nl = facing to the light after brush wobble
vec3 paint(vec3 alb,vec3 n,vec3 p,float ao,float wob){vec4 b=texture(tV,Q*.23),c=texture(tV,Q*1.3);float br=(b.w-.5)*.9+(c.w-.5)*.7,nl=dot(n,SUN)+br*wob;float sh=shadow(p,n)*cloudShade(p.xz),l=smoothstep(-.03,.13,nl)*sh,hi=smoothstep(.62,.80,nl)*sh;vec3 amb=mix(uGndA,uSkyA,n.y*.5+.5)*(.35+.65*ao);return alb*(amb+SUNC*(l*.80+hi*.26)+lamps(p,n));}
vec3 air(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v),mu=max(dot(v/d,SUN),0.);float hd=exp(-max(p.y*.5+uCam.y*.5,0.)*uFog.y);float f=(1.-exp(-pow(d*uFog.x,uFog.z)*hd))*uFog.w;vec3 g=mix(uFogC,uFogS,pow(mu,5.)*.8);return mix(c,g,f);}
vec3 grassCol(vec2 x){float a=texture(tN,x*.0087).z,b=texture(tN,x*.041+.3).z,c=texture(tN,x*.0021).z,d=texture(tN,x*.13).z;vec3 g=mix(vec3(.27,.45,.20),vec3(.45,.58,.22),smoothstep(.34,.66,a));g=mix(g,vec3(.68,.70,.32),smoothstep(.48,.70,b)*.60);g=mix(g,vec3(.20,.41,.27),smoothstep(.50,.76,c)*.60);g*=.90+.22*smoothstep(.35,.65,d);return lin(g);}
float pathX(float z){return 3.2*sin(z*.027+.4)+1.5*sin(z*.061);}
`;
const V_OBJ = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;
#ifdef INST
layout(location=4)in vec4 aI;layout(location=5)in vec4 aJ;
#endif
uniform mat4 uVP,uM;uniform float uLine;uniform vec4 uBend,uPush,uMirror;out vec3 vP,vN,vL,vQ;out vec4 vC,vE;out float vG;
uniform float uT,uWide;uniform vec4 uWind;uniform vec3 uCam;uniform sampler2D tN;
float gust(vec2 x){return textureLod(tN,x*.0105-uWind.xy*uT*.0105,0.).z*.7+textureLod(tN,x*.034-uWind.xy*uT*.045,0.).z*.3;}
#ifdef BEND
vec3 bend(vec3 p){float z=p.z,a=uBend.x*sin(z*uBend.z-uBend.y)*(.25+.75*smoothstep(20.,-45.,z));float da=uBend.x*uBend.z*cos(z*uBend.z-uBend.y);p.z-=p.y*da*.6;p.y+=a;float e=smoothstep(8.,40.,abs(p.x));p.y+=uBend.w*e*e*(abs(p.x)-8.);return p;}
#endif
void main(){vec3 p=aP,n=aN.xyz;vG=0.;vC=aC;vE=aE;
#ifdef INST
 float c=cos(aJ.x),s=sin(aJ.x);mat2 r=mat2(c,-s,s,c);
#ifdef GRASS
 float h=aP.y,H=aI.w*(.8+.4*aJ.y)*smoothstep(.45,1.5,distance(aI.xyz,uCam));vec2 xz=r*(aP.xz*aJ.w*uWide)+aI.xz;float g=gust(aI.xz);vG=g;float am=(.10+uWind.z*smoothstep(.35,.75,g))*H;vec2 wd=normalize(uWind.xy+1e-4),b=wd*am+vec2(sin(uT*3.1+aI.x*3.+aJ.y*9.),cos(uT*2.7+aI.z*3.))*.05*H*uWind.z;vec2 q=aI.xz-uPush.xy;float k=exp(-dot(q,q)/(uPush.w*uPush.w+1e-4))*uPush.z;b+=normalize(q+1e-4)*k*H*.9;float hh=h*h;p=vec3(xz.x+b.x*hh,aI.y+h*H*(1.-.42*hh*clamp(length(b)/H,0.,1.)),xz.y+b.y*hh);n=normalize(vec3(r*aN.xz*.55,1.).xzy);vL=vec3(aJ.yz,h);vQ=p;
#else
 p*=aI.w;p.xz=r*p.xz;n.xz=r*n.xz;vQ=p+aI.xyz;
#ifdef LEAF
 float g=gust(aI.xz);float sw=aE.w;p.xz+=normalize(uWind.xy+1e-4)*(g-.35)*uWind.z*p.y*p.y*.006;p+=vec3(sin(uT*2.3+aP.x*2.+aP.y),sin(uT*2.9+aP.z*2.1),cos(uT*2.1+aP.x*1.7))*.035*sw*uWind.z*(.5+g);vG=g;
#else
 {float g=gust(aI.xz);p.xz+=normalize(uWind.xy+1e-4)*aE.y*aE.y*(.04+.30*uWind.z*smoothstep(.3,.75,g))*aI.w;}
#endif
 p+=aI.xyz;vL=vec3(aJ.yzw);
#endif
#else
 vL=aP;vQ=aP;
#ifndef BEND
 p=(uM*vec4(p,1.)).xyz;n=mat3(uM)*n;if(uM[3].y==0.&&uM[0].x==1.)vQ=p;
#endif
#ifdef SWAY
 if(aE.y>0.){float g=gust(p.xz);p.xz+=normalize(uWind.xy+1e-4)*aE.y*(.2+g)*uWind.z*sin(uT*4.+aP.x*3.+aP.y*2.);}
#endif
#endif
#ifdef BEND
 {vec3 q=bend(p),t=normalize(bend(p+vec3(0,0,.4))-q),s=normalize(bend(p+vec3(.4,0,0))-q);vec3 b=cross(t,s);n=normalize(s*n.x+b*n.y+t*n.z);p=(uM*vec4(q,1.)).xyz;n=mat3(uM)*n;}
#endif
 n=normalize(n);
#ifdef LINE
 float d=distance(p,uCam);p+=n*min(uLine*d,.035)*aC.a;
#endif
 vP=p;vN=n;if(uMirror.w>0.)p.y=2.*uMirror.y-p.y;gl_Position=uVP*vec4(p,1.);}`;
const G_FS = `in vec3 vP,vN,vL,vQ;in vec4 vC,vE;in float vG;
#ifdef SHADOW
#else
layout(location=0)out vec4 o;layout(location=1)out vec4 o1;
#endif
uniform vec4 uMirror;`;
const FS = (body, pre = '') => G_FS + G_COM + pre + `void main(){Q=vQ;
#ifndef SHADOW
if(uMirror.w>0.&&vP.y<uMirror.y)discard;
#endif
${body}}`;
// painted things that do not move much: houses, fences, rocks, trains
const F_OBJ = FS(`
#ifndef SHADOW
vec3 V=normalize(uCam-vP),n=normalize(vN);if(vE.w>.5&&dot(n,V)<0.)n=-n;vec3 a=lin(vC.rgb);float m=floor(vE.x*16.+.5);
#ifdef INST
 a=mix(a,a*mix(vec3(.75,.8,.95),vec3(1.2,1.08,.8),vL.x),.6);
#endif
 float ft=texture(tN,Q.xz*.21+Q.y*.17).x,f2=texture(tN,Q.zy*.63+Q.x*.41).x;float tx=m==1.?0.:1.;a*=1.+tx*((ft-.5)*.30+(f2-.5)*.20);
 vec3 c=paint(a,n,vP,vC.a,.28);if(m==3.){float s=pow(max(dot(reflect(-V,n),SUN),0.),18.);c+=SUNC*smoothstep(.35,.6,s)*.35*shadow(vP,n);}
 if(m==2.){float w=uNight*step(.30,h1(floor(Q.xz*.5)+floor(Q.y*.37)));vec3 e=lin(vec3(1.,.74,.36))*2.1;c=mix(c,e*(.8+.4*ft),w);}
 c+=lin(vC.rgb)*vE.z*4.;o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),m==1.?.35:.75,0,0);
#endif
`);
// leaves: cards with a painted leaf pattern, lit as one round volume
const NIGHTLY = `vec3 nightly(vec3 a){return mix(a,vec3(dot(a,vec3(.3,.6,.1)))*vec3(.62,.86,1.30),uNight*.62);}`;   // colours fade to blue-grey in moonlight
const F_LEAF = FS(`vec4 t=texture(tLf,vE.xy,-1.1);if(vE.y<1.5/255.&&vE.x<1.5/255.)t=vec4(1.);
#ifdef SHADOW
if(t.a<.45)discard;
#else
if(t.a<.42)discard;vec3 n=normalize(vN),V=normalize(uCam-vP);float bark=step(vE.x+vE.y,3./255.);
 vec3 a=vC.rgb;a=mix(a,a*mix(vec3(.72,.90,1.02),vec3(1.22,1.06,.72),vL.x),.75*(1.-bark));a=nightly(lin(a));
 float sh=shadow(vP,n*2.)*cloudShade(vP.xz),r=(t.r-.5)*.55+(vE.z-.5)*.55,nl=dot(n,SUN)+r;float l=smoothstep(-.12,.10,nl)*mix(1.,sh,.75),hi=smoothstep(.48,.66,nl)*sh;
 vec3 amb=mix(uGndA,uSkyA,n.y*.5+.5)*(.30+.70*vC.a);vec3 c=a*(amb*mix(1.,.9,l)+SUNC*(l*.66+hi*.62)+lamps(vP,n));c+=a*vec3(1.2,1.1,.3)*SUNC*pow(max(dot(-V,SUN),0.),3.)*.35*(1.-bark)*sh;
 c=mix(c,a*(amb+SUNC*smoothstep(0.,.2,dot(n,SUN))*sh*.8+lamps(vP,n)),bark);o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),.95,0,0);
#endif
`, 'uniform sampler2D tLf;' + NIGHTLY);
const F_GRASS = FS(`
#ifndef SHADOW
 float h=vL.z;vec3 g=grassCol(Q.xz),n=normalize(vN);float gs=smoothstep(.45,.72,vG);vec3 a;
#ifdef FLOWER
 a=lin(vC.rgb);a=mix(a,a*mix(vec3(.9,.85,1.1),vec3(1.12,1.05,.8),vL.x),.7);
#else
 a=g*mix(vec3(.36,.46,.52),vec3(1.18,1.14,.98),smoothstep(0.,.75,h));a*=.82+.40*vL.x;a=mix(a,a*vec3(1.5,1.32,.75),step(.86,vL.x)*h);a+=lin(vec3(.70,.80,.42))*gs*h*h*.16;
#endif
 float sh=shadow(vP+vec3(0,.05,0),vec3(0,1,0))*cloudShade(vP.xz),nl=dot(n,SUN);float l=sh*(.62+.38*smoothstep(.2,.7,nl));vec3 V=normalize(uCam-vP);
 vec3 c=a*(uSkyA*(.45+.55*h)+SUNC*l*.92+lamps(vP,vec3(0,1,0)));c+=a*vec3(1.,1.1,.4)*SUNC*pow(max(dot(-V,SUN),0.),4.)*h*.5*sh;o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),.8,0,0);
#endif
`);
const F_LAND = FS(`
#ifndef SHADOW
 vec3 n=normalize(vN);vec3 g=grassCol(vP.xz)*.86;float sl=n.y,d=distance(uCam,vP);float w=(texture(tN,vP.xz*.05).z-.5)*2.,w2=(texture(tN,vP.xz*.31).y-.5);
 // path: two wheel tracks with grass between them
 float px=abs(vP.x-pathX(vP.z)),on=smoothstep(-151.,-147.,vP.z)*smoothstep(96.,88.,vP.z);float pe=px+w*.22+w2*.5,pt=(1.-smoothstep(.85,1.15,pe))*on,md=(1.-smoothstep(.10,.34,px+w2*.35))*.7;
 vec3 dirt=lin(mix(vec3(.66,.52,.35),vec3(.80,.68,.48),texture(tN,vP.xz*.42).x));dirt=mix(dirt,lin(vec3(.50,.40,.30)),smoothstep(.60,.74,texture(tN,vP.xz*.9).x)*.5);
 vec3 a=mix(g,dirt,pt*(1.-md));
 // forest and rough green on far hills
 float far=smoothstep(180.,900.,length(vP.xz-vec2(0,-20)));vec3 fo=lin(mix(vec3(.14,.32,.17),vec3(.30,.46,.19),smoothstep(.35,.65,texture(tN,vP.xz*.0131).x)));a=mix(a,fo,far*.75*smoothstep(.40,.56,texture(tN,vP.xz*.0017).z+.06*w));
 // rock on steep ground, in tilted layers
 vec2 rc=abs(n.x)>abs(n.z)?vP.zy:vP.xy;float k1=texture(tN,rc*vec2(.021,.055)).x,k2=texture(tN,rc*vec2(.09,.17)).x,ly=texture(tN,vec2(rc.x*.004,vP.y*.045+rc.x*.003)).z;
 float k3=texture(tN,rc*vec2(.33,.60)).x;vec3 rock=lin(mix(vec3(.60,.52,.47),vec3(.96,.88,.72),smoothstep(.30,.70,k1*.50+k2*.32+k3*.18)));rock=mix(rock,lin(vec3(.52,.47,.52)),smoothstep(.55,.66,ly)*.55);rock=mix(rock,lin(vec3(.98,.80,.62)),smoothstep(.52,.36,ly)*.35);rock*=1.-.42*smoothstep(.10,.0,texture(tN,rc*vec2(.045,.09)).w)*.8;
 float rk=1.-smoothstep(.62,.80,sl+w*.10+w2*.12);rk*=1.-.75*smoothstep(.60,.70,ly+.20*k2+.10*w);rk=mix(rk,rk*.8,far);a=mix(a,rock,rk);
 float hi=smoothstep(620.,900.,vP.y+w*90.);a=mix(a,lin(vec3(.60,.62,.66)),hi*.7);
 {vec2 q=abs(vP.xz-vec2(-585.,-400.))/vec2(125.,178.);float tw=smoothstep(1.1,.9,max(q.x,q.y)+w*.12)*step(vP.x,-440.);vec3 pv=lin(mix(vec3(.78,.70,.58),vec3(.62,.56,.50),texture(tN,vP.xz*.21).x));a=mix(a,mix(pv,g*.9,smoothstep(.50,.62,texture(tN,vP.xz*.043).z)),tw*.9);}
 // shore
 float be=1.-smoothstep(2.2,3.6,vP.y+w*.8);a=mix(a,lin(mix(vec3(.90,.82,.62),vec3(.78,.68,.50),smoothstep(1.2,.4,vP.y))),be*(1.-rk));a*=mix(1.,.62,1.-smoothstep(-.4,.7,vP.y));
 vec3 n2=normalize(n+rk*(vec3(k1,.5,k2)-.5)*.9);a=nightly(a);vec3 c=paint(a,n2,vP,.95,.30);o=vec4(air(c,vP),1.);o1=vec4(d,.9,0,0);
#endif
`, NIGHTLY);
// people and machines: flat animation-cel colours, two tones, a little rim light
const F_CEL = FS(`
#ifndef SHADOW
 vec3 V=normalize(uCam-vP),n=normalize(vN);if(vE.w>.5&&dot(n,V)<0.)n=-n;float m=floor(vE.x*16.+.5);vec3 a=vC.rgb;float dec=0.;
 if(uFace>0.&&m<6.5&&vL.z>0.){vec4 f=texture(tF,vL.xy/.30+.5);float k=smoothstep(.0,.03,vL.z);a=mix(a,f.rgb/max(f.a,1e-3),f.a*k);dec=f.a*k;}
 if(m==7.)a=texture(tF,vE.yz).rgb;vec3 al=lin(a);float sh=shadow(vP,n);bool skin=m==1.,hair=m==2.;float nl=dot(n,uKey);if(skin&&uFace>0.){n=normalize(mix(n,normalize(vec3(n.x,n.y*.25,n.z)),.5));nl=dot(n,uKey)+.12;sh=mix(1.,sh,.55);}
 float l=smoothstep(-.02,.055,nl)*sh;vec3 st=skin?vec3(.86,.60,.60):hair?vec3(.62,.55,.72):vec3(.64,.62,.80);
 vec3 amb=mix(uGndA,uSkyA,n.y*.5+.5),full=amb*.9+SUNC*.92,sha=amb*1.25+SUNC*.16;vec3 c=al*mix(sha*st*1.15,full,l);
 if(hair){vec3 hd=vec3(0,1,0);float t=dot(normalize(V+uKey),n);float r=smoothstep(.80,.90,t+(texture(tN,vL.xz*9.).y-.5)*.16)*(1.-.75*smoothstep(.90,1.,t));c+=al*r*l*SUNC*.9+vec3(.03,.02,.02)*r*l;}
 if(m==3.){float s=pow(max(dot(reflect(-V,n),uKey),0.),24.);c+=SUNC*smoothstep(.3,.5,s)*.6*sh;}
 if(m==4.){float s=smoothstep(.80,.84,dot(reflect(-V,n),uKey))+.35*smoothstep(.0,.1,sin(vL.y*160.+vL.x*90.)-.6);c=al*(amb+.6*SUNC)+SUNC*s*.7;}
 if(m==6.){float fz=texture(tV,vL*6.).w;c*=.92+.2*fz;}
 float rim=pow(1.-max(dot(n,V),0.),3.);c+=al*lamps(vP,n)*1.1+(al*.6+.12)*rim*SUNC*smoothstep(-.2,.6,dot(n,SUN))*sh*.55*(1.-dec)*uRim;if(m!=7.)c+=lin(vC.rgb)*vE.z*4.;
 o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),.0,0,0);
#endif
`, 'uniform float uFace,uRim;uniform sampler2D tF;');
const F_LINE = FS(`
#ifndef SHADOW
 vec3 V=normalize(uCam-vP);if(dot(normalize(vN),V)>-.02||vE.w>.5)discard;vec3 a=lin(vC.rgb);vec3 c=mix(a*.16,vec3(.018,.010,.012),.45)*(.5+.9*dot(uSkyA+SUNC*.4,vec3(.333)));o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),0.,0,0);
#endif
`);
// the whale: indigo back with pale belly, star freckles that glow at night, moss near the garden
const F_WHALE = FS(`
#ifndef SHADOW
 vec3 V=normalize(uCam-vP),n=normalize(vN);float m=floor(vE.x*16.+.5);vec3 a=vC.rgb;float f1=texture(tN,vL.zx*.017+vL.y*.01).x,f2=texture(tN,vL.zy*.05+vL.x*.03).x;vec3 c;
 float bel=smoothstep(-3.5,-6.5,vL.y+(f1-.5)*2.4+.05*max(vL.z,0.));vec3 al=mix(mix(vec3(.17,.30,.50),vec3(.26,.42,.61),f1),vec3(.88,.88,.84),bel);if(m==5.)al=mix(al,vC.rgb,vC.a);
 float gr=smoothstep(.55,.9,abs(sin(vL.x*2.2+sin(vL.z*.12)*.6)))*bel*smoothstep(-6.,6.,vL.z);al*=1.-.24*gr;float mo=smoothstep(.45,.62,f1*.6+f2*.4)*smoothstep(7.2,9.,vL.y+f2*2.);al=mix(al,vec3(.36,.52,.24),mo*step(m,4.5));al*=.86+.28*f2;al=mix(al,al*vec3(1.18,1.14,1.05),smoothstep(.52,.66,texture(tN,vL.zy*.21+vL.x*.07).x)*(1.-bel)*.55);
 c=paint(lin(al),n,vP,1.,.22);
 // freckles
 vec3 q=vL*.42;vec3 i=floor(q),f=fract(q)-.5;float r=h1(i.xy+i.z*17.3),s=smoothstep(.34*r,.12*r,length(f+(vec3(h1(i.yz),h1(i.zx),h1(i.xy+3.))-.5)*.4))*step(.62,r)*(1.-bel)*(1.-mo);
 vec3 gl=lin(vec3(.55,.95,1.));c=mix(c,c+gl*(.10+uGlow*(1.6+1.2*sin(uT*1.7+r*40.))),s);c+=gl*uGlow*.10*pow(1.-max(dot(n,V),0.),2.);
 float rim=pow(1.-max(dot(n,V),0.),3.);c+=SUNC*rim*.35*smoothstep(-.1,.5,dot(n,SUN));
 if(m==6.){vec4 e=texture(tE,vE.yz);c=mix(c,lin(e.rgb/max(e.a,1e-3))*(uSkyA+SUNC*.7+uGlow*.3),e.a);}
 o=vec4(air(c,vP),1.);o1=vec4(distance(uCam,vP),.55,0,0);
#endif
`, 'uniform float uGlow;uniform sampler2D tE;');
// sea: moving wave slopes turned into flat patches of colour, foam where land is near, a mirror image when the shot asks for one
const V_SEA = `layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec3 uCam;uniform float uT,uAmp;uniform sampler2D tW;out vec3 vP;void main(){vec2 c=floor(uCam.xz/2.)*2.;vec2 x=c+aP;float d=length(aP),f=exp(-d/160.);float h=(textureLod(tW,x/61.+uT*vec2(.012,.018),0.).z*.7+textureLod(tW,x.yx/23.-uT*vec2(.03,.02),0.).z*.3)*uAmp*f;vP=vec3(x.x,h,x.y);gl_Position=uVP*vec4(vP,1.);}`;
const F_SEA = `in vec3 vP;layout(location=0)out vec4 o;layout(location=1)out vec4 o1;` + G_COM + `uniform sampler2D tW,tH,tR;uniform float uRefl,uChop;uniform vec4 uWake,uWake2;uniform vec3 uSea0,uSea1,uSea2;uniform vec2 uRes;uniform vec3 uSk0,uSk1,uSk2;
void main(){vec3 v=uCam-vP;float d=length(v);vec3 V=v/d;vec2 x=vP.xz;vec2 s1=texture(tW,x/83.+uT*vec2(.010,.016)).xy,s2=texture(tW,x.yx/19.-uT*vec2(.031,.022)).yx,s3=texture(tW,x/6.1+uT*vec2(.05,-.07)).xy;float lod=smoothstep(900.,60.,d);vec2 s=(s1*.085+s2*.085*mix(.4,1.,lod)+s3*.10*smoothstep(110.,10.,d))*uChop;vec3 n=normalize(vec3(-s.x,1.,-s.y));
 vec2 hu=(x-vec2(-1400.,-1600.))/2400.;float hg=texture(tH,clamp(hu,0.,1.)).r;if(any(greaterThan(abs(hu-.5),vec2(.5))))hg=-30.;float dep=max(-hg,0.);
 float big=texture(tN,x*.0031+uT*.0007).z,mid=texture(tN,x*.021+s1*.02).z;vec3 c=mix(uSea0,uSea1,smoothstep(.36,.66,big*.6+mid*.4));c=mix(uSea2,c,smoothstep(.5,11.,dep+(mid-.5)*6.));
 // painted facets: lighter where the slope tips towards the viewer's sky
 float fr=pow(1.-max(dot(n,V),0.),4.);float k=dot(s,normalize(V.xz+1e-4));float hi_=smoothstep(140.,8.,uCam.y);c*=1.-.15*smoothstep(.00,.09,k)*mix(.5,1.,hi_);c+=uSea2*.13*smoothstep(.02,.10,-k)*lod*mix(.4,1.,hi_);
 vec3 r=reflect(-V,n);r.y=abs(r.y);vec3 sk=mix(uSk0,uSk1,smoothstep(0.,.25,r.y));sk=mix(sk,uSk2,smoothstep(.2,.8,r.y));
 vec2 suv=gl_FragCoord.xy/uRes+vec2(s.x,s.y*2.2)*.11/(1.+d*.004);vec4 mir=texture(tR,clamp(suv,.002,.998));sk=mix(sk,mir.rgb,uRefl*mir.a);c=mix(c,sk,clamp(fr*.80+uRefl*.16,0.,.90));
 // sun glitter as separate brush dabs
 float gl=max(dot(reflect(-V,n),SUN),0.),gt=smoothstep(.965,.985,gl)+.6*smoothstep(.90,.96,gl)*step(.60,texture(tN,x*.11+s*.6).x)*lod;c+=SUNC*gt*(1.3+uNight*.6);
 float sp=smoothstep(.80,.88,texture(tW,x/11.+uT*.05).z*.25+.5+k*2.)*smoothstep(500.,40.,d);c+=SUNC*sp*.16;
 // foam at the shore: two breathing lines
 float ph=dep*1.1-uT*.55+mid*5.;float fo=smoothstep(.62,.80,sin(ph)*.5+.5)*smoothstep(4.5,.3,dep)+smoothstep(.9,.1,dep);fo*=smoothstep(.30,.52,texture(tN,x*.13+s*.4).x+.12);
 // wake: a V behind whatever skims the water
 vec2 q=x-uWake.xy;float al=dot(q,uWake.zw),la=abs(dot(q,vec2(-uWake.w,uWake.z)))+(texture(tN,x*.21).z-.5)*.8;float b=-al;float wk=0.;if(uWake2.x>0.&&b>-1.){float wd=.35+b*.17;wk=(smoothstep(.55,.0,abs(la-wd)/(.35+b*.02))+.6*smoothstep(.7,.0,la/(.45+b*.05))*exp(-b*.06))*exp(-b*uWake2.y)*uWake2.x;wk*=smoothstep(.22,.50,texture(tN,x*.33+s*.5).x+.22*exp(-b*.05));}
 float wc=smoothstep(.70,.78,texture(tN,x*.045+s1*.03+uT*.004).x)*smoothstep(.55,.75,big)*uChop*.22*smoothstep(1500.,200.,d);fo=clamp(fo+wk+wc,0.,1.);
 float sh=mix(1.,shadow(vP,vec3(0,1,0))*cloudShade(x),.45);c*=mix(vec3(.55,.62,.80),vec3(1.),sh);c+=lamps(vP,vec3(0,1,0))*uSea2*.7;c=mix(c,uSkyA*.75+SUNC*.62*sh+uPC[0]*.02,fo*.92);
 o=vec4(air(c,vP),1.);o1=vec4(d,.8,0,0);}`;
