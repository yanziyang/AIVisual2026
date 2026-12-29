// Surfaces. The first pass only writes down what each pixel is made of (colour, normal, roughness, kind); 06-light.js lights it afterwards.
// Kinds: 0 solid, 1 leaf (light shines through), 2 hair (normal = direction of the strand), 3 glowing, 4 wet mirror, 5 lacquer over paint, 6 soft (petal, skin)
const F_NONE = 'void main(){}';
const G_COM = `
uniform sampler2D tN;uniform vec3 uCam,uSun;uniform float uT,uSeed;
const float PI=3.14159265;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec4 tn(vec2 p){return texture(tN,p);}
float fb(vec2 p){return tn(p).r*.5+tn(p*2.03+.17).g*.25+tn(p*4.1+.31).b*.15+tn(p*8.3+.77).a*.1;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
vec3 octD(vec2 f){vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
vec2 equi(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
float sat(float x){return clamp(x,0.,1.);}
`;
const G_OUT = `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform float uMove;void put(vec3 al,vec3 n,float ro,float ao,float k,float x){k+=8.*uMove;o0=vec4(sqrt(clamp(al,0.,1.)),x);o1=vec4(octE(normalize(n)),ro,k+clamp(ao,0.,1.)*.98);}
`;
// the shape of the ground; hgt() in 07-world.js is the same formula
const POND = [0, -2100, 420, 300], WATER = -7;
const G_HGT = `uniform int uScene;const vec4 POND=vec4(${POND.map(v => v.toFixed(1)).join(',')});
float hgt(vec2 p){if(uScene!=0)return 0.;float h=5.*sin(p.x*.013+1.)*cos(p.y*.011)+2.5*sin(p.x*.031+p.y*.027);vec2 q=(p-POND.xy)/POND.zw;float d=length(q)+.06*sin(atan(q.y,q.x)*5.);h=mix(h,-20.,smoothstep(1.25,.75,d));h-=1500.*smoothstep(3500.,16000.,-p.y);h+=900.*smoothstep(6000.,40000.,abs(p.x))*smoothstep(-3000.,-30000.,p.y);return h;}
`;
// ---- rigid things ----
const V_OBJ = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 iT;layout(location=8) in vec4 iP;uniform mat4 uVP;uniform float uPan;out vec3 vP,vN,vL,vLN;out vec4 vC,vE;flat out vec4 vT,vI;
void main(){vec3 p=aP,n=aN.xyz;if(iP.w==1.){float a=iP.x*min(p.z,0.)*1.05,c=cos(a),s=sin(a);p.yz=vec2(p.y*c-p.z*s*.55,p.z*mix(1.,c,.5)+p.y*s);n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);}
if(iP.w==2.){float a=iP.x*p.z+iP.y*sin(p.z*.22+iP.z)*(.2+.012*abs(p.z-12.));p.x+=a*(.5+abs(p.z)*.02)*3.;n=normalize(n-vec3(0,0,n.x*(iP.x*3.)));}
vec4 q=vec4(p,1.);vP=vec3(dot(i0,q),dot(i1,q),dot(i2,q));vN=vec3(dot(i0.xyz,n),dot(i1.xyz,n),dot(i2.xyz,n))/dot(i0.xyz,i0.xyz);if(abs(length(i0.xyz)-length(i1.xyz))>.001){vec3 cx=vec3(i0.x,i1.x,i2.x),cy=vec3(i0.y,i1.y,i2.y),cz=vec3(i0.z,i1.z,i2.z);vN=cx*n.x/dot(cx,cx)+cy*n.y/dot(cy,cy)+cz*n.z/dot(cz,cz);}vL=aP;vLN=aN.xyz;vC=aC;vE=aE;vT=iT;vI=iP;gl_Position=uVP*vec4(vP,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const F_OBJ = G_COM + G_OUT + `in vec3 vP,vN,vL,vLN;in vec4 vC,vE;flat in vec4 vT,vI;uniform sampler2D tSign;uniform float uDusk;
float hexd(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
vec4 hexc(vec2 p){vec2 r=vec2(1.,1.7320508),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h;return dot(a,a)<dot(b,b)?vec4(a,p-a):vec4(b,p-b);}
vec3 bump(vec3 n,float h,float k){vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g*k);}
// a room behind the glass: q on the pane (0..1), direction in the frame of the wall
vec3 room(vec2 q,vec3 d,float s){vec3 p=vec3(q*2.-1.,0.),i=1./d,b=abs(i)*vec3(1.,1.,1.6)-vec3(p.xy,0.)*i;float t=min(b.x,min(b.y,d.z<0.?1.6*abs(i.z):9.));vec3 h=p+d*t;vec3 w=mix(vec3(.75,.55,.36),vec3(.5,.6,.62),h12(vec2(s,3.)));float sh=1.;if(t==b.y)w=d.y<0.?vec3(.22,.13,.07):vec3(.8);else if(t==b.x)w*=.7;else{w*=.85;float f=step(.25,abs(h.x-.3))*1.;if(abs(h.x+.35)<.28&&abs(h.y-.15)<.3)w=mix(vec3(.6,.3,.2),vec3(.2,.4,.4),h12(vec2(s,8.)));if(h.y<-.35&&abs(h.x-.35)<.45)w=vec3(.25,.12,.06);}vec3 l=vec3(.2,.55,-.8);float g=1./(1.+3.*dot(h-l,h-l));return w*(.10+g*1.7);}
void main(){int m=int(vE.x*255.+.5);vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.&&m!=1&&m!=2)n=-n;vec3 al=vC.rgb*vC.rgb*vT.rgb*vT.rgb;float ro=vE.y,ao=vC.a,k=0.,x=vE.z;float seed=vI.y;
if(m==1){ // horn-like shell; the abdomen gets its bands here
 if(vE.z>.5){float s=-vL.z;float ed[8]=float[8](0.,.17,.33,.48,.62,.74,.85,.94);float f=0.;int g=0;for(int i=0;i<7;i++)if(s>=ed[i]&&s<ed[i+1]){f=(s-ed[i])/(ed[i+1]-ed[i]);g=i;}float w=.06*(tn(vL.xy*.9).r-.5)+.03*vLN.y;float band=smoothstep(.50,.62,f+w);float a=g<4?1.:.55;vec3 am=mix(vec3(.72,.27,.035),vec3(.50,.14,.02),float(g)/5.);al=mix(am*a,vec3(.018,.010,.007),max(band,g>=5?.85:0.));al=mix(al,vec3(.42,.20,.05),smoothstep(-.2,-.75,vLN.y)*.6*(1.-band));ro=.30+.12*tn(vL.xz*3.).g;n=bump(n,tn(vec2(atan(vL.x,vL.y)*1.2,vL.z*4.)*2.).b,.0016);}
 else{float q=tn(vL.xy*2.7+vL.z).g;al*=.7+.6*q;n=bump(n,tn(vL.xy*5.+vL.z*3.).b,.0012);}x=0.;k=5.;}
else if(m==2){vec2 u=vE.yz;if(vE.w>.5){vec4 h=hexc(vec2(u.x*64.,u.y*46.));float e=hexd(h.xy),far=smoothstep(.012,.05,length(fwidth(u)*46.));float face=pow(sat(dot(n,V)),7.);vec3 c0=mix(vec3(.030,.012,.009),vec3(.22,.075,.022),smoothstep(.25,.95,u.y));c0=mix(c0,vec3(.24,.11,.035),.5*smoothstep(.35,.0,abs(u.x-.32)));c0*=1.-.80*face;al=c0*(1.-.45*smoothstep(.34,.5,e)*(1.-far));ro=.11;}else{ro=.12;}{vec3 r=reflect(-V,n);float w=smoothstep(.35,.85,r.y)*smoothstep(-.95,-.1,dot(r,vec3(-.6,.2,-.5))+.4);al=mix(al,vec3(.42,.46,.55),w*.30);al+=vec3(.05,.10,.07)*pow(1.-sat(dot(n,V)),2.5);}k=5.;x=0.;}
else if(m==60){al*=.8+.4*tn(vL.xy*.9+vL.z).r;ro=.42;k=1.;x=.95;}
else if(m==3){al*=.75+.5*tn(vL.xy*6.+vL.z*4.).r;ro=.75;k=6.;x=.35;}
else if(m==10){vec2 u=vec2(dot(vP,vec3(abs(n.z)>.5?1.:0.,0.,abs(n.z)>.5?0.:1.)),vP.y);float f=fb(u*.0021),g=fb(u*.017+3.);vec3 b=al;if(vT.a<.5){vec2 q=u/vec2(24.,7.5);float r=floor(q.y);q.x+=.5*mod(r,2.);vec2 c=floor(q),e=abs(fract(q)-.5);float mo=max(smoothstep(.44,.48,e.x),smoothstep(.36,.44,e.y));al*=.65+.7*h12(c+7.);al=mix(al,vec3(.38,.34,.29),mo*.8);n=bump(n,-mo*(1.-smoothstep(1.,3.,length(fwidth(q))*4.)),.5);}al*=.80+.40*f;al=mix(al,al*vec3(.60,.55,.50),smoothstep(.52,.72,g)*.45);float st=smoothstep(.55,.75,tn(vec2(u.x*.013,u.y*.0011)).g)*smoothstep(60.,300.,330.-mod(vL.y,330.));al*=1.-.25*st;n=bump(n,g,.6);ro=.86;x=0.;}
else if(m==11){float g=fb(vP.xy*.013+vP.z*.017);al*=.78+.44*g;n=bump(n,g,.5);ro=.72;x=0.;}
else if(m==12){vec3 d=-V;vec3 X=normalize(cross(vec3(0,1,0),n)),dl=vec3(dot(d,X),d.y,dot(d,n));vec2 q=vE.yz;float s=h12(floor(vP.xz*.0031)+floor(vP.y*.003)*7.+seed);float lit=step(1.-uDusk,h12(vec2(s*91.,5.)));vec3 r=room(q,normalize(dl),s*77.);vec3 e=r*mix(.16,1.9,lit)*mix(vec3(1.),vec3(1.25,.92,.55),lit);float cu=smoothstep(.0,.03,abs(q.x-.5)-(.24+.2*h12(vec2(s*31.,2.))));e=mix(e,vec3(.62,.56,.46)*(.12+.6*lit)*(.8+.3*sin(q.x*70.)),cu*.92);al=e*.25;ro=.035;n=normalize(n+.006*(tn(vP.xy*.006+vP.z*.004).rgb-.5));k=3.;x=.125;ao=1.;}
else if(m==13){float g=tn(vec2(vL.x*.05,vL.y*.004)+seed).g;al*=.82+.36*g;ro=.45;k=0.;x=0.;}
else if(m==14){ro=.42;x=0.;al*=.9+.3*tn(vP.xy*.05).r;}
else if(m==15){vec2 u=vec2(vL.x+vL.z*.0,vL.y*1.25+vL.z*.9)/vec2(22.,13.);u.x+=.5*mod(floor(u.y),2.);vec2 c=floor(u),f=fract(u);float e=max(smoothstep(.44,.5,abs(f.x-.5)),smoothstep(.12,.0,f.y));al*=(.6+.7*h12(c+3.))*(1.-.65*e);n=bump(n,f.y*.8-e,.9);ro=.42+.25*h12(c);x=0.;}
else if(m==16){float s=step(.5,fract(vE.y*float(6)));al=mix(vec3(.86,.82,.74),al,s);al*=.92+.16*tn(vP.xz*.02).r;ro=.85;k=1.;x=.45;}
else if(m==17){vec4 t=texture(tSign,vec2(vE.y,(vE.z+floor(vT.a*10.+.5))/8.));al=mix(al,vec3(.95,.80,.42),t.r);ro=.35;x=0.;}
else if(m==18){al=vC.rgb*vC.rgb*vT.rgb;k=3.;x=.1+uDusk*.9;ro=.3;}
else if(m==19){vec2 u=vP.xz/60.;vec2 c=floor(u),e=abs(fract(u)-.5);float j=smoothstep(.47,.49,max(e.x,e.y));al*=(.75+.4*h12(c))*(.75+.5*fb(vP.xz*.006))*(1.-.55*j);n=bump(n,-j,.7);float w=smoothstep(.50,.62,fb(vP.xz*.0013+.3));ro=mix(.75,.12,w*.8);al*=1.-.45*w;k=w>.6?4.:0.;x=0.;}
else if(m==20){vec3 p=vL;float ax=abs(p.x),px=length(fwidth(p));vec3 ln=normalize(vLN);bool side=abs(ln.x)>.55;float gl=0.;float top=121.-.0016*(p.z+12.)*(p.z+12.);if(side){float a=52.-(p.y-86.)*.72,b=-90.+(p.y-86.)*.42;gl=step(87.,p.y)*step(p.y,top)*step(p.z,a)*step(b,p.z)*step(3.,abs(p.z+14.));}else if(ln.y<.86&&p.y>87.&&p.y<122.&&ax<55.-(p.y-87.)*.1)gl=1.;al=vT.rgb*vT.rgb;if(p.y<30.)al*=.35;if(ln.y<-.5)al=vec3(.012);if(vT.a<.5&&p.y>70.&&gl<.5&&!(p.z>85.))al=vec3(.86,.80,.66);ro=.28;k=5.;x=0.;if(gl>.5){al=vec3(.012,.018,.018);ro=.04;ao=1.;k=5.;}
 else{float s=9.;if(side&&p.y>30.)s=min(min(abs(p.z-58.),abs(p.z+14.)),abs(p.z+72.)+(p.y<48.?9.:0.));s=min(s,ln.y>.6&&p.z>62.?min(abs(ax-46.),abs(p.z-70.)):9.);s=min(s,side?9.:abs(p.y-85.)+(p.z<0.&&p.z>-60.?9.:0.));al*=1.-.85*smoothstep(.9,.25,s);if(side&&abs(p.y-64.)<1.1){al=vec3(.72);ro=.15;x=.9;}if(side&&abs(p.y-72.)<1.6&&(abs(p.z-46.)<7.||abs(p.z+28.)<7.)){al=vec3(.8);ro=.12;x=.95;}}}
else if(m==21){al=vec3(.018);ro=.7;float a=atan(vL.y,vL.z);if(length(vL.yz)>28.)n=bump(n,step(.5,fract(a*14.+vL.x*.1)),1.);x=0.;}
else if(m==22){ro=.10;x=1.;al=vC.rgb*vC.rgb;}
else if(m==23){al=vC.rgb*vC.rgb;k=3.;x=vE.y;ro=.08;}
else if(m==24){vec3 p=vL;vec3 ln=normalize(vLN);float gl=0.;if(abs(ln.x)>.6){float z=mod(p.z+75.,150.)-75.;gl=step(150.,p.y)*step(p.y,262.)*step(abs(z),67.);if(abs(abs(p.z)-450.)<52.&&p.x>0.)gl=step(70.,p.y)*step(p.y,262.)*step(3.,abs(abs(p.z)-450.));}else if(abs(ln.z)>.4)gl=step(135.,p.y)*step(p.y,265.)*step(abs(p.x),104.)*step(2.5,abs(abs(p.x)-38.)+0.);al=p.y>140.?vec3(.86,.78,.60):vec3(.62,.045,.030);if(abs(p.y-140.)<3.)al=vec3(.85,.6,.2);if(p.y>286.)al=vec3(.28,.27,.25);if(p.y<48.)al=vec3(.03);ro=.25;k=5.;x=0.;if(gl>.5){float s=floor((p.z+75.)/150.);vec3 e=vec3(1.,.80,.5)*(.25+.5*smoothstep(150.,250.,p.y));float bl=smoothstep(26.,18.,length((vec2(mod(p.z+75.+h12(vec2(s,1.))*50.,150.)-75.,p.y-176.))*vec2(1.,.8)));e*=1.-.85*bl*step(.4,h12(vec2(s,4.)));al=e*.25*(.35+uDusk);k=3.;x=.12;ro=.05;ao=1.;}}
else if(m==30){float g=tn(vP.xy*.09+vP.z*.07).g;al*=.75+.5*g;ro=.9;k=6.;x=.1;}
else if(m==31){ro=.5;k=6.;x=.3;}
else if(m==40){vec3 p=vL;float y=p.y/4.2;vec4 h=hexc(vec2(p.z*2.6,p.y*2.6+abs(p.x)));float e=hexd(h.xy);vec3 bk=vec3(.10,.115,.045),be=vec3(.72,.66,.52);al=mix(be,bk,smoothstep(-.45,.35,y+.25*(tn(p.zy*.05).r-.5)));float pk=smoothstep(.20,.05,abs(y-.05));al=mix(al,vec3(.72,.22,.20),pk*.7);float sp=smoothstep(.36,.28,length(fract(vec2(p.z*.55+h12(floor(vec2(p.z*.55,p.y*.9)))*.4,p.y*.9))-.5));al=mix(al,vec3(.015),sp*smoothstep(-.35,.1,y));if(vE.y>.5)al=vC.rgb*vC.rgb;n=normalize(n+.12*(h12(h.zw)-.5)*vec3(.3,1.,.6));ro=.16;k=5.;x=.35;if(vE.y>.5)x=0.;}
else if(m==45){vec3 a=abs(vLN);vec2 u=vec2(a.x>a.z?vP.z:vP.x,vP.y);if(vLN.y>.5){al*=.7;ro=.8;}else{vec2 c=u/vec2(290.,340.);vec2 f=fract(c),i=floor(c);float s=h12(i+seed*31.);float w=step(abs(f.x-.5),.19)*step(abs(f.y-.52),.30);al*=.82+.3*fb(u*.0009);al*=1.-.25*step(.93,f.y);if(w>.5){float lit=step(1.-uDusk*.75,s);al=lit>.5?vec3(1.,.66,.30)*.25*(.5+s*.6):vec3(.03,.04,.055);k=lit>.5?3.:0.;ro=lit>.5?.4:.07;ao=1.;x=lit>.5?.14:0.;}else{ro=.85;x=0.;float sh=step(abs(f.x-.5),.24)*step(abs(f.y-.51),.36);al=mix(al,al*1.35,sh);}}if(k!=3.)x=0.;}
else if(m==46){float g=fb(vP.xz*.011+vP.y*.013),w=vE.z;al*=.65+.7*g;al=mix(al,al*vec3(.45,.52,.36),smoothstep(.5,.75,fb(vP.xz*.004+vP.y*.02))*.6);n=bump(n,g,1.2);ro=mix(.75,.10,w);al*=1.-.5*w;k=w>.5?5.:0.;x=0.;}
else if(m==50){float g=tn(vec2(atan(vL.x,vL.z)*1.3,vL.y*.004)).g;al*=.4+1.1*g;n=bump(n,g,5.);ro=.9;x=0.;}
else if(m==63){k=2.;n=normalize(cross(n,V)+1e-3);x=.6;}
else{k=vE.w>.9?6.:0.;if(k==6.)x=.4;}
put(al,n,ro,ao,k,x);}`;
// ---- plants: everything rooted, bending in the wind and away from the bee ----
const V_PLANT = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;` + G_COM + G_HGT + `uniform mat4 uVP;uniform vec4 uTile,uWind,uBee[4],uClear,uRect;uniform float uFlex,uWide,uLens,uPan;uniform vec2 uSway;out vec3 vP,vN;out vec4 vC,vE;out float vH;
vec2 wind(vec2 p,float ph){float g=textureLod(tN,p*.0009-uWind.xy*uT*.05,0.).r;return uWind.xy*(.15+1.5*g*g)*uWind.z+uWind.w*vec2(sin(uT*3.7+ph*6.28+p.x*.05),cos(uT*3.1+ph*9.+p.y*.05))*.10*(.4+g);}
void main(){vec2 xz=iA.xy+uTile.xy;float s=iA.w,H=uTile.w;float gy=hgt(xz);float keep=1.;if(uScene==0){vec2 q=(xz-POND.xy)/POND.zw;keep=smoothstep(1.02,1.16,length(q)+.06*sin(atan(q.y,q.x)*5.));}if(uRect.z>0.)keep*=step(abs(xz.x-uRect.x),uRect.z)*step(abs(xz.y-uRect.y),uRect.w);keep*=smoothstep(uClear.z*.55,uClear.z+.001,length(xz-uClear.xy)+(1.-uClear.w)*9999.);float cd=length(vec3(xz.x,gy+H*s*.5,xz.y)-uCam);keep*=mix(1.,smoothstep(uLens*.5,uLens,length(xz-uCam.xz)),step(.01,uLens));if(keep<=.02){gl_Position=vec4(2.,2.,2.,0.);return;}s*=keep;
float c=cos(iA.z),q=sin(iA.z);vec3 p=aP*vec3(iB.w*uWide,1.,iB.w*uWide)*s,n=aN.xyz;p.xz=vec2(c*p.x+q*p.z,-q*p.x+c*p.z);n.xz=vec2(c*n.x+q*n.z,-q*n.x+c*n.z);float t=clamp(p.y/(H*s),0.,1.3);vec2 d=vec2(q,c)*iB.x+wind(xz,iB.z)*uFlex+uSway;for(int i=0;i<4;i++){if(uBee[i].w<=0.)continue;vec2 v=xz+d*H*s*t*t-uBee[i].xz;float l=length(v)+.01,k=exp(-l*l/(uBee[i].w*uBee[i].w))*exp(-pow(max(uBee[i].y-gy-H*s,0.)/uBee[i].w,2.));d+=v/l*k*uBee[i].w*1.1/(H*s);}
float dl=length(d);d*=min(1.,1.15/max(dl,.001));dl=min(dl,1.15);vec3 w=vec3(xz.x+p.x+d.x*H*s*t*t,gy+uTile.z+p.y*(1.-.42*dl*dl*t),xz.y+p.z+d.y*H*s*t*t);vec2 sl=d*2.*t;n=normalize(vec3(n.x+0.,n.y-dot(n.xz,sl),n.z)+vec3(sl.x,0.,sl.y)*n.y*.8);vP=w;vN=n;vC=aC;vE=aE;vH=iB.y;gl_Position=uVP*vec4(w,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const F_PLANT = G_COM + G_OUT + `in vec3 vP,vN;in vec4 vC,vE;in float vH;uniform vec3 uHueA,uHueB;
void main(){int m=int(vE.x*255.+.5);vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;vec3 al=vC.rgb*vC.rgb;float u=vE.y,v=vE.z,ro=.5,k=1.,x=.6,ao=vC.a;
if(m==64){float t=v;vec3 a=mix(uHueA,uHueB,vH*vH);al=mix(a*.35,a,smoothstep(.0,.55,t));al=mix(al,vec3(.55,.43,.16),smoothstep(.86+.3*fract(vH*7.),1.25,t)*.8);float r=.5+.5*sin(u*62.);al*=.82+.30*r;al*=1.+.25*smoothstep(.06,.0,abs(u-.5));al*=.75+.5*tn(vec2(u*.2,t*.9)+vH*5.).r;float fw=fwidth(u*62.);n=normalize(n+(fw<2.?.16:0.)*cos(u*62.)*normalize(cross(n,vec3(0,1,0))+1e-4));ro=.36+.2*r;x=.75;ao=mix(.22,1.,smoothstep(0.,.6,t));}
else if(m==60){float r=abs(fract(u*7.-abs(v-.5)*3.)-.5);float mid=smoothstep(.04,.0,abs(v-.5));al*=.8+.4*tn(vec2(u,v)*.4+vH).g;al*=1.+.3*mid+.14*smoothstep(.1,0.,r);ro=.42;x=.7;}
else if(m==61){float r=.5+.5*sin(v*70.+sin(u*5.)*.6);al*=.86+.2*r*(1.-u*.4);al*=.9+.25*tn(vec2(u*.5,v*.7)+vH*3.).r;n=normalize(n+.07*cos(v*70.)*(fwidth(v*70.)<2.?1.:0.)*normalize(cross(n,vec3(.1,1,0))));ro=.52;k=6.;x=.85;}
else if(m==62){al*=.7+.6*tn(vP.xz*3.+vP.y*2.).g;ro=.7;k=6.;x=.4;}
else if(m==63){k=2.;n=normalize(cross(n,V)+1e-3);ro=.5;x=.9;}
else if(m==50){float g=tn(vec2(u*3.,v*9.)).g;al*=.4+1.1*g;k=0.;ro=.9;x=0.;}
else{al*=.75+.4*tn(vP.xy*.6).g;ro=.5;x=.45;}
al*=mix(.86,1.14,fract(vH*13.));put(al,n,ro,ao,k,x);}`;
// ---- ground ----
const V_GROUND = G_COM + G_HGT + `uniform mat4 uVP;out vec3 vP;void main(){const int N=180;int c=gl_VertexID/6,r=gl_VertexID%6;ivec2 g=ivec2(c%N,c/N)+ivec2(r==1||r==2||r==4?1:0,r==2||r==4||r==5?1:0);vec2 q=vec2(g)/float(N)*2.-1.;q=sign(q)*(abs(q)*220.+pow(abs(q),vec2(6.))*(uScene==0?90000.:24000.));vec2 p=q+uCam.xz;vP=vec3(p.x,hgt(p),p.y);gl_Position=uVP*vec4(vP,1.);}`;
const G_RIP = `uniform vec4 uRip[8];uniform float uWet;
vec2 waves(vec2 p,float k){vec2 g=(texture(tN,p*.012+uT*vec2(.05,.03)).rg-.5)*.05+(texture(tN,p*.031-uT*vec2(.04,.06)).ba-.5)*.04;g*=k;for(int i=0;i<8;i++){if(uRip[i].w<=0.)continue;vec2 d=p-uRip[i].xy;float r=length(d)+.01,R=uRip[i].z*34.,b=(r-R)/(2.5+R*.22);g+=d/r*sin((r-R)*1.15)*exp(-b*b)*uRip[i].w/(1.+R*.05);}return g;}
`;
const F_GROUND = G_COM + G_OUT + G_HGT + G_RIP + `in vec3 vP;uniform vec3 uHueA,uHueB;uniform float uPlaza;
void main(){vec3 n=vec3(0,1,0),al;float ro=.85,ao=1.,k=0.,x=0.;float D=length(vP-uCam);vec2 p=vP.xz;
if(uScene==0){float e=1.+D*.002;n=normalize(vec3(hgt(p-vec2(e,0))-hgt(p+vec2(e,0)),2.*e,hgt(p-vec2(0,e))-hgt(p+vec2(0,e))));float g=fb(p*.03),b=fb(p*.0012);vec3 soil=mix(vec3(.055,.035,.018),vec3(.10,.085,.03),g);vec3 gr=mix(uHueA,uHueB,b)*(.5+.7*tn(p*.004).g)*.8;float far=smoothstep(500.,2600.,D);al=mix(soil,gr,far);al=mix(al,vec3(.05,.045,.03),smoothstep(-4.,-8.,vP.y)*(1.-smoothstep(3000.,4000.,D)));ao=mix(.42,1.,far);if(D<900.)n=normalize(n+.35*(tn(p*.07).rgb-.5));float fo=smoothstep(.50,.56,fb(p*.00016+.3))*smoothstep(4000.,9000.,D);al=mix(al,uHueA*.25,fo);ro=.9;k=far>.5?1.:0.;x=.35;}
else{float wear=fb(p*.0019);bool rail=false;float rx=abs(abs(p.x-150.)-72.);vec2 q=p/vec2(13.,10.);
 if(uPlaza>0.&&length(p-vec2(0.,-14000.))<2300.&&p.y<-11900.){vec2 c=p-vec2(0.,-14000.);float r=length(c),a=atan(c.y,c.x);float i=floor(r/11.);q=vec2(a*floor(max(i*11./2.1,6.))/6.2831853,r/11.);}
 q.x+=.5*mod(floor(q.y),2.)+.18*sin(p.y*.03);vec2 c=floor(q),f=fract(q)-.5;float s=h12(c);f.x+=(s-.5)*.1;float e=max(abs(f.x),abs(f.y)),de=smoothstep(.34,.49,e+(tn(p*.05).r-.5)*.10),lod=smoothstep(.9,.25,length(fwidth(p))*.09);
 al=mix(vec3(.115,.105,.098),vec3(.20,.17,.145),s)*(.7+.6*tn(p*.06).g);al*=.72+.5*wear;al=mix(al,vec3(.030,.026,.022),de*.9);n=normalize(vec3(f.x*pow(abs(f.x)*2.,3.)*1.6,1.,f.y*pow(abs(f.y)*2.,3.)*1.6)*vec3(lod,1.,lod)+vec3(.10,0.,.10)*(tn(p*.11).rgb-.5)*lod);ro=.62;
 float d=fb(p*.00115+.37)+.10*(tn(p*.0065).g-.5)-.03*(1.-de)*lod;float damp=smoothstep(.47,.55,d+.05*uWet),pud=smoothstep(.560,.566,d+.05*uWet);al*=mix(1.,.55,damp);ro=mix(ro,.24,damp);if(damp>.5&&pud<.5)k=0.;
 if(uPlaza<.5||p.y>-11900.){if(rx<3.2){al=vec3(.42,.40,.38);ro=.22;x=1.;n=vec3(0,1,0);k=0.;}else if(rx<6.)al*=.25;}
 if(pud>0.){n=normalize(mix(n,vec3(0,1,0),pud));vec2 w=waves(p,.55);n=normalize(vec3(n.x-w.x*pud,1.,n.z-w.y*pud));al*=mix(1.,.45,pud);ro=mix(ro,.02,pud);if(pud>.5)k=4.;x=mix(x,0.,pud);}
 ao=1.-.35*de*lod*(1.-pud);}
put(al,n,ro,ao,k,x);}`;
const V_WATER = `uniform mat4 uVP;uniform vec4 uPool;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vP=vec3(uPool.x+q.x*uPool.z,uPool.y,uPool.w+q.y*uPool.z);gl_Position=uVP*vec4(vP,1.);}`;
const F_WATER = G_COM + G_OUT + G_RIP + `in vec3 vP;uniform vec4 uPool,uFish;uniform float uStone;
void main(){vec2 p=vP.xz;if(uStone>0.&&length(p-uPool.xw)>uPool.z)discard;vec2 w=waves(p,uStone>0.?2.6:.8);vec3 V=normalize(uCam-vP);vec3 al=mix(vec3(.010,.026,.018),vec3(.035,.055,.022),fb(p*.006));if(uStone>0.)al=mix(vec3(.02,.085,.095),vec3(.05,.16,.16),fb(p*.01+uT*.02));
if(uFish.w>0.){vec2 d=p-uFish.xy+V.xz/max(V.y,.12)*2.2;float c=cos(uFish.z),s=sin(uFish.z);d=vec2(c*d.x-s*d.y,s*d.x+c*d.y);d.x+=1.2*sin(d.y*.2+uT*7.)*smoothstep(4.,-16.,d.y);float b=smoothstep(1.25,.6,length(d/vec2(3.4,14.)));b=max(b,smoothstep(1.2,.7,length((d+vec2(0.,16.5))/vec2(3.6,2.6))));al=mix(al,vec3(.075,.070,.035)*.6,b*uFish.w);al=mix(al,vec3(.002,.004,.003),smoothstep(1.7,.9,length(d/vec2(4.,15.)))*(1.-b)*.8*uFish.w);}
put(al,normalize(vec3(-w.x,1.,-w.y)),.02,1.,4.,0.);}`;
// ---- hair ----
const V_FUR = `layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform mat4 uVP,uPM[3];uniform vec3 uCam,uAir;uniform float uCurl,uWd,uT,uSc,uShad;out vec3 vP,vD;out vec4 vC;out float vK;
void main(){float kf=floor(a1.w),r=fract(a1.w);int k=int(kf);float t=float(gl_VertexID/2)/4.,s=float(gl_VertexID%2)*2.-1.;vec3 p=a0.xyz,d=a1.xyz;if(k==2){float a=uCurl*min(p.z,0.)*1.05,c=cos(a),q=sin(a);p=vec3(p.x,p.y*c-p.z*q*.55,p.z*mix(1.,c,.5)+p.y*q);d=vec3(d.x,d.y*c-d.z*q,d.z*c+d.y*q);}
mat4 M=uPM[k];vec3 w=(M*vec4(p,1.)).xyz,D=normalize(mat3(M)*d);float L=a0.w*uSc;vec3 g=uAir+vec3(0.,-.18,0.)+.12*vec3(sin(uT*31.+r*40.),sin(uT*27.+r*70.),cos(uT*35.+r*50.))*length(uAir);vec3 q=w+D*L*t+g*L*t*t*.6;vec3 T=normalize(D+g*t*1.2);vec3 S=normalize(cross(T,uCam-q)+1e-6);if(uShad>0.)S=normalize(cross(T,vec3(.3,.5,.4)));q+=S*s*.0030*uWd*uSc*(1.-t*.82);vP=q;vD=T;vC=vec4(a2.rgb,mix(.30,1.,smoothstep(0.,.8,t)));vK=r;gl_Position=uVP*vec4(q,1.);}`;
const F_FUR = G_COM + G_OUT + `in vec3 vP,vD;in vec4 vC;in float vK;void main(){vec3 c=vC.rgb*vC.rgb*mix(.55,1.1,vC.a)*mix(.8,1.2,vK);put(c,vD,.4,vC.a,2.,1.);}`;
// ---- the drops sitting on the grass: the same bend, a ball at some height on the blade ----
