// Surfaces. The first pass only writes down what each pixel is made of (colour, normal, roughness, kind); 06-light.js lights it afterwards.
// Kinds: 0 solid, 1 leaf (light shines through), 2 hair (normal = direction of the strand), 3 glowing, 4 wet mirror, 5 lacquer over paint, 6 soft (skin, moss)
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
const G_OUT = `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
uniform float uMove;void put(vec3 al,vec3 n,float ro,float ao,float k,float x){k+=8.*uMove;o0=vec4(sqrt(clamp(al,0.,1.)),x);o1=vec4(octE(normalize(n)),ro,k+clamp(ao,0.,1.)*.98);o2=vec4(.5);}
`;
// the shape of the ground; hgt() here and in the shaders is the same formula. A stream crosses the way at z = -3000.
const WATER = -15, streamZ = x => -3000 + 60 * sin(x * .004);
const hgt = (x, z) => { let h = 26 * sin(x * .0021 + 1) * cos(z * .0017) + 10 * sin(x * .0063 + z * .0041) + 4 * sin(x * .017) * cos(z * .019 + 1) + 110 * smooth(500, 3000, abs(x)); const d = abs(z - streamZ(x)); return lerp(h, 0, smooth(560, 170, d)) - 42 * smooth(175, 70, d); };
const hgtN = (x, z) => nrm([hgt(x - 2, z) - hgt(x + 2, z), 4, hgt(x, z - 2) - hgt(x, z + 2)]);
const G_HGT = `const float WATER=${WATER}.;float hgt(vec2 p){float h=26.*sin(p.x*.0021+1.)*cos(p.y*.0017)+10.*sin(p.x*.0063+p.y*.0041)+4.*sin(p.x*.017)*cos(p.y*.019+1.)+110.*smoothstep(500.,3000.,abs(p.x));float d=abs(p.y+3000.-60.*sin(p.x*.004));return mix(h,0.,smoothstep(560.,170.,d))-42.*smoothstep(175.,70.,d);}
vec3 hgtN(vec2 p){return normalize(vec3(hgt(p-vec2(2,0))-hgt(p+vec2(2,0)),4.,hgt(p-vec2(0,2))-hgt(p+vec2(0,2))));}
`;
const G_SWAY = `uniform vec4 uWind;vec3 sway(vec3 p,float a){float g=sin(uT*.7+p.x*.004+p.z*.003)*.6+sin(uT*1.63+p.z*.011)*.3;return a*uWind.z*(vec3(uWind.x,.12*sin(uT*2.3+p.x*.05),uWind.y)*(.35+g)+.30*vec3(sin(uT*3.1+p.y*.06+p.x*.03),sin(uT*3.9+p.z*.05),cos(uT*2.7+p.x*.06)));}
`;
// ---- rigid things; iP.w chooses a movement: 3 leaves in the wind, 5 paw closing by iP.x, 6 feather bending by iP.x
const VARY = 'vec3 vP,vN,vL;', V_OBJ = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 iT;layout(location=8) in vec4 iP;uniform mat4 uVP;uniform float uPan;` + G_COM + G_SWAY + `out ${VARY}out vec4 vC,vE;out float vU;flat out vec4 vT,vI;
void main(){vec3 p=aP,n=aN.xyz;if(iP.w==5.){float z=max(p.z-.35,0.),a=iP.x*z*1.05,c=cos(a),s=sin(a);p.yz=vec2(p.y*c-z*s*.62,min(p.z,.35)+z*mix(1.,c,.55)+p.y*s);n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);}
if(iP.w==6.){p.y+=iP.x*p.z*p.z;n=normalize(n-vec3(0,0,2.*iP.x*p.z));}
vec4 q=vec4(p,1.);vP=vec3(dot(i0,q),dot(i1,q),dot(i2,q));vec3 cx=vec3(i0.x,i1.x,i2.x),cy=vec3(i0.y,i1.y,i2.y),cz=vec3(i0.z,i1.z,i2.z);vN=cx*n.x/dot(cx,cx)+cy*n.y/dot(cy,cy)+cz*n.z/dot(cz,cz);if(iP.w==3.)vP+=sway(vP,iP.x*(.4+aC.a));vL=aP;vC=aC;vE=aE;vU=aN.w*4096.;vT=iT;vI=iP;gl_Position=uVP*vec4(vP,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const F_OBJ = G_COM + G_OUT + `in ${VARY}in vec4 vC,vE;in float vU;flat in vec4 vT,vI;uniform sampler2D tBark;uniform vec3 uRt,uUp;uniform float uWetB;
vec3 bump(vec3 n,float h,float k){vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g*k);}
void main(){int m=int(vE.x*255.+.5);vec3 n=normalize(vN),V=normalize(uCam-vP);if(!gl_FrontFacing&&(m==60||m==64||m==74||m==52||m==31||m==77))n=dot(n,V)<0.?-n:n;else if(dot(n,V)<0.&&(m==60||m==64||m==74||m==52))n=-n;vec3 al=vC.rgb*vC.rgb*vT.rgb*vT.rgb;float ro=vE.y,ao=vC.a,k=0.,x=0.,far=length(uCam-vP);
if(m==50){vec2 u=vec2(vE.y*vE.w*255.,vU/90.);vec4 b=texture(tBark,u),b2=texture(tBark,u*vec2(3.,2.7)+.31),b3=texture(tBark,u*vec2(11.,7.3)+.17);float nr=1.-smoothstep(60.,420.,far),h=b.r*.74+b2.r*.24*(.4+.6*b.r)+(b3.r-.5)*.16*nr,big=fb(vP.xz*.0016+vP.y*.0021+vT.a*3.);vec3 c=mix(vec3(.030,.021,.016),vec3(.235,.170,.125),smoothstep(.12,.95,h));c=mix(c,c*vec3(1.18,.92,.72),b.g);c=mix(c,vec3(.30,.31,.25),smoothstep(.60,.74,b.b+.25*(b2.g-.5))*.55*smoothstep(.3,.7,h));al=c*al*(.75+.5*big);n=bump(n,h,vE.z*4.*(1.-smoothstep(600.,2600.,far)));
 float mo=smoothstep(.18,.62,n.y*.60+(b.b-.5)*1.1+(fb(vP.xz*.013+vP.y*.011)-.5)*1.7+vI.x-.10+(1.-h)*.12);float mt=tn(vP.xz*.35+vP.y*.29).r;al=mix(al,mix(vec3(.040,.062,.012),vec3(.170,.205,.045),mt*mt*1.3)*(.5+.9*b2.r),mo);n=mo>.02?bump(n,mt,mo*.35*(1.-smoothstep(80.,500.,far))):n;ro=mix(.82,.96,mo);k=mo>.5?6.:0.;x=mo>.5?.35:0.;ao*=mix(.35,1.,smoothstep(.0,.55,h+mo));}
else if(m==51){float r=length(vL.xz),g=sin(r*7.+4.*tn(vL.xz*.05).r);al*=.75+.25*g;ro=.8;}
else if(m==52){al*=.5+.9*vC.a;ao=mix(.4,1.,vC.a);ro=.9;k=1.;x=.55;}
else if(m==60){float s=(vE.z-.5)*2.,u=vE.y,a=abs(s);float mid=smoothstep(.055,.015,a),sv=smoothstep(.10,.0,abs(fract(u*7.-a*1.9)-.5)*.9-.0)*smoothstep(1.,.3,a)*(1.-smoothstep(60.,220.,far));float t=tn(vL.xz*.12+vT.a*7.).r,t2=tn(vL.xz*.7+vT.a*3.).g;al*=.72+.55*t;al=mix(al,al*vec3(.45,.30,.20),smoothstep(.60,.80,t2*.6+a*.45+vE.w*.3)*.75);al=mix(al,al*1.35+vec3(.03,.025,.0),max(mid,sv*.6)*.7);n=bump(n,-max(mid,sv*.7),.05);ro=mix(.38,.55,t2);k=1.;x=vE.w>.5?.45:.95;}
else if(m==64){al*=.75+.5*tn(vP.xz*.02).r;ro=.5;k=1.;x=.85;ao*=mix(.45,1.,vE.y);}
else if(m==46){float a=fb(vP.xz*.021+vP.y*.013),b=tn(vP.xz*.11+vP.y*.09).g;al*=(.55+.7*a)*(.75+.5*b);n=bump(n,a*3.+b,.35);float mo=smoothstep(.45,.75,n.y*.7+(a-.5)*1.5+vI.x);al=mix(al,mix(vec3(.05,.08,.015),vec3(.19,.24,.05),b),mo);ro=mix(mix(.75,.2,vI.y),.95,mo);float w=smoothstep(4.,.5,vP.y+15.)*vI.y;al*=1.-.55*w;ro=mix(ro,.12,w);k=0.;x=0.;}
else if(m==70){float a=atan(vL.x,vL.z),st=tn(vec2(a*1.4,vL.y*.05)).g,s2=tn(vec2(a*6.,vL.y*.04+.3)).r;al*=.80+.40*smoothstep(.25,.75,st*.6+s2*.4);al=mix(al,al*vec3(.55,.36,.22),smoothstep(-.4,-1.0,vL.y)*.6);ro=.16+.10*s2;k=5.;x=0.;}
else if(m==71){ro=.75;al*=.7+.6*tn(vL.xz*1.3+vL.y).r;k=0.;}
else if(m==72){float r=tn(vL.xz*.06).r;al*=.8+.4*r;ro=.22;k=5.;x=0.;}
else if(m==73){float a=atan(vL.x,vL.z);al*=.85+.25*tn(vec2(a*3.,vL.y*.03)).r;ro=.8;k=6.;x=.5;}
else if(m==74){float s=(vE.z-.5)*2.,u=vE.y;float bar=smoothstep(.35,.65,.5+.5*sin(u*vT.a*40.+2.5*abs(s)+tn(vec2(s,u)*.7).r*1.6)),ti=smoothstep(.80,.95,u);vec3 dk=al*vec3(.30,.27,.25);al=mix(al,dk,bar*.75*vE.w*2.);al=mix(al,dk*.8,ti*vE.w);al*=1.-.5*smoothstep(.07,.03,abs(s));al*=.82+.36*tn(vec2(u*1.5-abs(s)*.8,s*.12)*4.).g;ro=.62;k=1.;x=.42*smoothstep(0.,.3,u);ao*=mix(.6,1.,u);}
else if(m==76){float a=acos(clamp(normalize(vL).z,-1.,1.));al=mix(vec3(.004),mix(vec3(.95,.50,.03),vec3(.55,.17,.01),smoothstep(.45,.95,a)),smoothstep(.36,.40,a));al=mix(al,vec3(.01),smoothstep(.92,1.,a));ro=.05;k=5.;}
else if(m==2){vec3 d=normalize(vL);float a=acos(clamp(d.z,-1.,1.)),an=atan(d.y,d.x),rp=mix(.30,.80,vI.x),fi=tn(vec2(an*.95,a*.22)).r*.6+tn(vec2(an*3.1,a*.35)).g*.4;vec3 ir=mix(vec3(.26,.095,.024),vec3(.085,.030,.011),smoothstep(.4,1.15,a));ir*=.45+1.2*fi;ir*=.55+1.9*pow(sat(.5-.62*dot(n,uUp)+.15*dot(n,uRt)),1.6);al=mix(vec3(.0025,.002,.003),ir,smoothstep(rp-.035,rp+.05,a));al=mix(al,vec3(.012,.006,.005),smoothstep(1.02,1.25,a));al+=vec3(.02,.03,.05)*smoothstep(.2,.9,dot(n,uUp));
 vec2 q=vec2(dot(n,uRt),dot(n,uUp));float c1=smoothstep(.155,.12,length((q-vec2(-.30,.42))*vec2(1.,.9))),c2=smoothstep(.06,.03,length(q-vec2(.26,-.28)));al=mix(al,vec3(1.),vI.y*max(c1,c2*.35));ro=.045;k=5.;x=0.;}
else if(m==3){al*=.8+.4*tn(vL.xy*1.7+vL.z).r;n=bump(n,tn(vL.xy*2.3+vL.z*1.1).b,.012);ro=vE.y;k=5.;}
else if(m==31){al*=.75+.5*tn(vL.xy*.7+vL.z*.5).r;if(far<150.)n=bump(n,tn(vL.xz*1.1+vL.y*.4).b,.03*vE.z);ro=vE.y;k=6.;x=vE.z;}
else if(m==75){ro=vE.y;k=6.;x=.15;}
put(al,n,ro,ao,k,x);}`;
// ---- the squirrel: skin and hair, both carried by the bones (three rows a bone) ----
const G_BONE = `uniform vec4 uB[${BONES.length * 3}];uniform float uPov;
void blend(uvec4 k,vec4 w,out vec4 a,out vec4 b,out vec4 c){a=vec4(0.);b=vec4(0.);c=vec4(0.);for(int i=0;i<4;i++){int q=int(k[i])*3;a+=uB[q]*w[i];b+=uB[q+1]*w[i];c+=uB[q+2]*w[i];}}
bool hid(uvec4 k){return uPov>0.&&(k.x<7u||k.x>12u);}
`;
const V_SQ = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in uvec4 aK;layout(location=5) in vec4 aW;uniform mat4 uVP;uniform float uPan;` + G_BONE + `out ${VARY}out vec4 vC,vE;out float vU;flat out vec4 vT,vI;void main(){vec4 a,b,c;vec4 p=vec4(aP,1.);if(hid(aK)){int q=aP.x>0.?21:30;a=uB[q];b=uB[q+1];c=uB[q+2];p=vec4(aP.x>0.?1.45:-1.45,-1.6,8.4,1.);}else blend(aK,aW,a,b,c);vP=vec3(dot(a,p),dot(b,p),dot(c,p));vN=vec3(dot(a.xyz,aN.xyz),dot(b.xyz,aN.xyz),dot(c.xyz,aN.xyz));vL=aP;vC=aC;vE=aE;vU=0.;vT=vec4(1.);vI=vec4(0.);gl_Position=uVP*vec4(vP,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const V_FUR = `layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in uvec4 aK;layout(location=4) in vec4 aW;layout(location=5) in vec4 a5;uniform mat4 uVP;uniform vec3 uAir;uniform float uWd,uSc,uPx,uShad,uPan;` + G_COM + G_BONE + `out vec3 vP,vD,vS,vC;out float vK;flat out float vR;
void main(){if(hid(aK)){gl_Position=vec4(2,2,2,1);vP=vD=vS=vC=vec3(0.);vK=vR=0.;return;}vec4 a,b,c;blend(aK,aW,a,b,c);vec4 q=vec4(a0.xyz,1.);vec3 r=vec3(dot(a,q),dot(b,q),dot(c,q));float st=a5.w;
vec3 tw=textureLod(tN,a0.xz*.055+a0.y*.043,0.).rgb-.5;vec3 d0=normalize(a1.xyz+(tw*.95+(textureLod(tN,a0.xz*.21+a0.y*.17,0.).gbr-.5)*.55)*(1.-st)*(a0.z>12.?.55:1.));
vec3 d=vec3(dot(a.xyz,d0),dot(b.xyz,d0),dot(c.xyz,d0)),n=vec3(dot(a.xyz,a5.xyz),dot(b.xyz,a5.xyz),dot(c.xyz,a5.xyz));float sc=length(d);d/=sc;n=normalize(n);float L=a0.w*sc,t=float(gl_VertexID/2)/5.;
vec3 dr=(uAir*(.7+.6*a1.w)+vec3(0.,-.16,0.)+.10*vec3(sin(uT*7.+r.x*.8),0.,cos(uT*6.+r.z*.7))*length(uAir))*min(L*.5,1.6)*(1.-st*.9);dr-=n*min(dot(dr,n),0.)*.9;
vec3 p=r+d*L*t+dr*L*t*t*.6;vec3 tg=normalize(d+dr*1.2*t);vec3 V=normalize(uShad>0.?uSun:uCam-p),sd=normalize(cross(tg,V));float D=length(uCam-p),w=.0165*uSc*uWd*a2.a*2.*(st>.9?1.1-t*.95:mix(1.,.16,t*t));float mw=.42*D/uPx;w=uShad>0.?w*1.5:max(w,min(mw,w*4.));
p+=sd*w*(float(gl_VertexID%2)*2.-1.);vP=p;vD=tg;vS=n;vC=a2.rgb;vK=t;vR=a1.w;gl_Position=uVP*vec4(p,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const F_FUR = G_COM + G_OUT + `in vec3 vP,vD,vS,vC;in float vK;flat in float vR;uniform float uWetF;void main(){vec3 c=vC*vC;c*=mix(.62,1.10,vK);c=mix(c,c*vec3(.55,.5,.5),uWetF*.6);put(c,vD,.45,mix(.40,1.,sqrt(vK)),2.,0.);o2=vec4(octE(normalize(vS))*.5+.5,uWetF,1.);}`;
// ---- the forest floor ----
const V_GROUND = `uniform mat4 uVP;uniform float uPan;` + G_COM + G_HGT + `out vec3 vP;void main(){int c=gl_VertexID/6,q=gl_VertexID%6;vec2 g=vec2(c%220,c/220)+vec2(q==1||q==4||q==5?1:0,q==2||q==3||q==5?1:0);g=(g-110.)/110.;vec2 s=sign(g),a=abs(g);vec2 w=s*(a*160.+pow(a,vec2(4.))*9000.);vec2 xz=uCam.xz+w;vP=vec3(xz.x,hgt(xz),xz.y);gl_Position=uVP*vec4(vP,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
const F_GROUND = G_COM + G_HGT + G_OUT + `in vec3 vP;uniform sampler2D tLit0,tLit1;void main(){vec3 N=hgtN(vP.xz);vec2 p=vP.xz,pa=p/${'160.'},pb=mat2(.8,.6,-.6,.8)*p/${'137.'}+.37;vec4 a=texture(tLit0,pa),b=texture(tLit0,pb),na=texture(tLit1,pa),nb=texture(tLit1,pb);float bl=smoothstep(.35,.65,tn(p*.0031).r),w=step(bl,.5);w=clamp((b.a+bl)-(a.a+1.-bl)+.5,0.,1.);vec4 c=mix(a,b,w),n1=mix(na,nb,w);vec3 al=c.rgb*c.rgb;float D=length(uCam-vP);float v=fb(p*.0009+.2),v2=fb(p*.0047+.7);al*=(.50+.95*v)*mix(1.,.35+1.25*v2,smoothstep(150.,900.,D));
vec3 n=normalize(N+vec3(n1.x-.5,0.,n1.y-.5)*1.7);float mo=smoothstep(.56,.70,fb(p*.0023+.6)+(.5-c.a)*.25);float mt=tn(p*.21).r;vec3 mc=mix(vec3(.035,.058,.010),vec3(.17,.22,.040),mt);al=mix(al,mc,mo*.85);float wet=smoothstep(WATER+16.,WATER+1.,vP.y)*smoothstep(330.,230.,abs(vP.z+3000.));vec3 peb=mix(vec3(.10,.085,.065),vec3(.26,.22,.17),smoothstep(.3,.7,tn(p*.05).b))*(.6+.6*tn(p*.31).g);al=mix(al,peb*.55,wet);float ro=mix(.72,.35,wet);put(al,n,ro,mix(n1.z,1.,.25),mo>.5?6.:0.,mo>.5?.3:0.);}`;
// things strewn over the ground, a square tile at a time: iA = place in the tile, turn, chance; iB = size, tilt, two chances
const V_SCAT = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;uniform mat4 uVP;uniform float uPan;uniform vec4 uTile,uKind,uHole;uniform vec3 uTi[5];` + G_COM + G_HGT + G_SWAY + `out ${VARY}out vec4 vC,vE;out float vU;flat out vec4 vT,vI;
mat3 rot(vec3 a,float g){float c=cos(g),s=sin(g),d=1.-c;return mat3(c+a.x*a.x*d,a.y*a.x*d+a.z*s,a.z*a.x*d-a.y*s,a.x*a.y*d-a.z*s,c+a.y*a.y*d,a.z*a.y*d+a.x*s,a.x*a.z*d+a.y*s,a.y*a.z*d-a.x*s,c+a.z*a.z*d);}
void main(){vec2 xz=uTile.xy+iA.xy*uTile.z;vec2 cell=floor(uTile.xy/uTile.z+.5);float ha=h12(cell*7.3+iA.xy*91.);float gy=hgt(xz),D=distance(xz,uCam.xz);float den=uKind.x>.5?smoothstep(uKind.z,uKind.z+.12,fb(xz*.0021+uKind.w)):1.;float s=iB.x*smoothstep(uTile.w,uTile.w*.75,D)*step(ha,den);if(gy<WATER+3.&&abs(xz.y+3000.)<330.)s=0.;if(abs(uKind.w-.45)<.01&&abs(xz.x-60.*sin(xz.y*.0016)-25.*sin(xz.y*.0041))<115.)s=0.;if(uHole.w>0.&&distance(xz,uHole.xy)<uHole.w)s=0.;if(s<.01){gl_Position=vec4(2,2,2,1);vP=vN=vL=vec3(0.);vC=vE=vT=vI=vec4(0.);vU=0.;return;}
float ya=iA.z*6.2832+ha*6.2832;vec3 up=hgtN(xz);mat3 R=rot(vec3(0,1,0),ya);vec3 ax=vec3(cos(iB.z*6.28),0.,sin(iB.z*6.28));R=rot(ax,iB.y)*R;vec3 p=R*(aP*s);p.y+=dot(p.xz,-up.xz/up.y);vec3 w=vec3(xz.x,gy+iB.w*uKind.y,xz.y)+p;if(uKind.x>.5){float h=aP.y*s;w+=sway(w,h*.05);}
vP=w;vN=normalize(R*aN.xyz);vL=aP;vC=aC;vE=aE;vU=aN.w*4096.;vec3 ti=uTi[int(floor(fract(ha*17.)*4.99))];vT=vec4(ti*(.8+.4*fract(ha*37.)),ha);vI=vec4(0.);gl_Position=uVP*vec4(w,1.);if(uPan>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w);}`;
// ---- the stream ----
const V_WATER = `uniform mat4 uVP;uniform float uPan;` + G_COM + G_HGT + `out vec3 vP;void main(){int q=gl_VertexID;vec2 c=vec2(q==1||q==4||q==5?1:-1,q==2||q==3||q==5?1:-1);vP=vec3(c.x*5000.,WATER,-3000.+c.y*260.);gl_Position=uVP*vec4(vP,1.);}`;
const F_WATER = G_COM + G_HGT + G_OUT + `in vec3 vP;uniform vec4 uRip[8];void main(){vec2 p=vP.xz;float dep=WATER-hgt(p),D=length(uCam-vP);if(dep<0.)discard;vec2 f=vec2(uT*34.,0.);vec2 g=vec2(0.);float a=tn((p-f)*.0085).r,b=tn((p-f*1.4)*.021+.3).g;vec2 e=vec2(.9,0.);
for(int i=0;i<3;i++){float s=i==0?.0085:i==1?.021:.052,m=i==0?26.:i==1?8.:2.0,v=i==0?1.:i==1?1.4:1.8;vec2 q=(p-f*v)*s+float(i)*.3;g+=m*vec2(tn(q+e.xy*s).r-tn(q-e.xy*s).r,tn(q+e.yx*s).r-tn(q-e.yx*s).r)/1.8;}
g*=.32;for(int i=0;i<8;i++){if(uRip[i].w<=0.)continue;vec2 d=p-uRip[i].xy;float r=length(d)+.01,R=uRip[i].z*62.,w=exp(-pow((r-R)/(3.5+R*.12),2.))*uRip[i].w/(1.+R*.03);g+=d/r*cos((r-R)*1.05)*w;}
float sh=smoothstep(26.,2.,dep);vec3 al=mix(vec3(.010,.017,.012),vec3(.085,.066,.040)*(.6+.8*tn(p*.03).g),sh*.75);float fo=smoothstep(3.2,.2,dep+2.5*(tn((p-f)*.05).r-.5));al=mix(al,vec3(.7),fo*.6*smoothstep(.35,.7,tn((p-f)*.13).b));put(al,normalize(vec3(-g.x,1.,-g.y)),.05,1.,4.,0.);}`;
