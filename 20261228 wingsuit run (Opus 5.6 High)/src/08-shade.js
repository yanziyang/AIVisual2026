// How rock, mountains, water, cloth, smoke and sky look. Every program writes light in rgb and distance from the eye in alpha (negative = the pilot).
const V_ROCK = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;uniform mat4 uVP;out vec3 vP,vN;out float vA;void main(){vP=aP;vN=aN.xyz*2.-1.;vA=aN.w;gl_Position=uVP*vec4(aP,1.);}`;
const V_DEPTH = `layout(location=0)in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1.);}`, F_DEPTH = 'void main(){}';
const G_SURF = `
uniform sampler2D tN;uniform vec3 uCam;uniform float uSeed;
vec2 jit(){float a=ign(gl_FragCoord.xy+uSeed*vec2(47.,17.))*6.2831853,r=sqrt(fract(ign(gl_FragCoord.yx+31.)+uSeed*.61803399));return vec2(cos(a),sin(a))*r;}
vec4 tri(vec3 p,vec3 w,float s){return texture(tN,p.zy/s)*w.x+texture(tN,p.xz/s+.37)*w.y+texture(tN,p.xy/s+.71)*w.z;}
vec3 bump(vec3 P,vec3 N,float h){vec3 a=dFdx(P),b=dFdy(P);float x=dFdx(h),y=dFdy(h);vec3 r=cross(b,N),s=cross(N,a);float d=dot(a,r);return normalize(abs(d)*N-sign(d)*(x*r+y*s));}
`;
const F_ROCK = `in vec3 vP,vN;in float vA;out vec4 o;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_GI}${G_SURF}uniform float uSnow;
void main(){vec3 N=normalize(vN),w=pow(abs(N),vec3(5.));w/=w.x+w.y+w.z;vec3 v=vP-uCam;float D=length(v);
 vec4 a=tri(vP*vec3(1.,.55,1.),w,9.),b=tri(vP,w,2.3),c=tri(vP*vec3(1.,.35,1.),w,47.);float fine=smoothstep(60.,6.,D);
 float h=a.x*1.15+b.x*.27+fine*tri(vP,w,.62).x*.05;vec3 n=bump(vP,N,h*1.0);
 float cav=sat(a.x*1.5-.12)*mix(.65,1.,sat(b.x*1.7))*mix(.7,1.,a.w);float bandy=texture(tN,vec2(.31,(vP.y+4.*c.z+vP.x*.14)*.0089)).z,b2=texture(tN,vec2(.77,(vP.y+2.*a.z)*.051)).y;
 vec3 alb=mix(vec3(.300,.272,.245),vec3(.43,.345,.255),smoothstep(.38,.66,bandy+.25*(c.z-.5)));alb=mix(alb,vec3(.26,.245,.235),smoothstep(.52,.72,c.y*.5+c.z*.5)*.7);alb*=.82+.36*b2;
 float streak=smoothstep(.53,.74,texture(tN,vec2((vP.x+vP.z)*.033+.02*c.z,vP.y*.0035)).z+.12*(a.y-.5))*smoothstep(.55,.15,abs(N.y));alb=mix(alb,vec3(.105,.095,.09),streak*.62);
 float rust=smoothstep(.60,.80,c.x*.6+a.z*.5);alb=mix(alb,vec3(.42,.25,.15),rust*.34);if(vP.z>600.&&vP.z<1110.)alb*=mix(1.,mix(.62,1.45,smoothstep(.36,.64,texture(tN,vec2(.13,(vP.y+3.*c.z+vP.z*.05)*.021)).z*.6+c.x*.4)),exp(-pow((vP.x-path(vP.z).x)/34.,2.)));alb*=mix(.42,1.16,cav);alb*=mix(.72,1.,smoothstep(.0,.35,vA));
 float sn=smoothstep(.56,.74,n.y*.55+N.y*.45+.20*(c.z-.5)+.10*(a.x-.5)+uSnow)*smoothstep(610.,900.,vP.y+160.*(c.z-.5))*smoothstep(.15,.5,vA);if(vP.z<60.)sn=max(sn,smoothstep(.45,.66,N.y*.7+n.y*.3+.12*(a.z-.5)));if(vP.z>600.&&vP.z<1100.){vec4 P=path(vP.z);sn*=1.-smoothstep(40.,15.,abs(vP.x-P.x))*smoothstep(110.,50.,vP.y-P.y);}alb=mix(alb,vec3(.84,.86,.90),sn);n=normalize(mix(n,bump(vP,N,(a.z*.5+tri(vP,w,1.1).y*.010)),sn*.93));
 float nl=dot(n,SUN),s=nl>0.&&dot(N,SUN)>-.12?sunVis(vP+N*(.05+D*.0009),jit()):0.;float ao=vA*vA*.4+vA*.6;ao*=mix(.62,1.,cav);
 vec3 V=-v/D,H=normalize(V+SUN);float wet=streak*(1.-sn);float sp=pow(sat(dot(n,H)),mix(18.,60.,wet))*mix(.05,.35,wet);
 vec3 col=alb*(SUNC*max(nl,0.)*s*.3183+ambient(vP+N*1.2,n,ao)*mix(1.,.8,sn))+SUNC*sp*s*max(nl,0.)*.3+ambient(vP,reflect(-V,n),ao)*wet*.05;
 col+=sn*alb*SUNC*.05*s*pow(sat(dot(-V,SUN)),3.);
 o=vec4(air(col,uCam,vP),D);}`;
const V_LAND = `layout(location=0)in vec2 aQ;uniform mat4 uVP;out vec3 vP;${G_LAND}void main(){float h=landM(toMap(aQ));vP=vec3(aQ.x,max(h,0.),aQ.y);vP.y-=dot(aQ-vec2(0.,1500.),aQ-vec2(0.,1500.))/1.5e7;gl_Position=uVP*vec4(vP,1.);}`;
const F_LAND = `in vec3 vP;out vec4 o;${G_NOISE}${G_LIGHT}${G_SURF}${G_LAND}uniform sampler2D tLH,tLF;uniform float uT;
float cloudOver(vec3 p){vec2 q=p.xz+SUN.xz/SUN.y*max(0.,380.-p.y);if(p.y>540.)return 1.;float e=${f(CLOUD.front)}+max(0.,abs(q.x)-350.)*.55+170.*(texture(tN,q/2600.).z-.5);return mix(.16,1.,smoothstep(-120.,160.,q.y-e));}
void main(){vec2 m=toMap(vP.xz);vec3 v=vP-uCam;float D=length(v);vec3 V=v/D;float h=landM(m),k=heroK(m);
 float cs=cloudOver(vP);vec3 col;
 vec4 L=mix(texture(tLF,m/40960.+.5),texture(tLH,m/10240.+.5),k);
 if(h<.25&&k>=0.&&L.w>-1.){ // the fjord
  float f1=1./(1.+D*.0016);vec2 q=vP.xz;vec4 a=texture(tN,q/61.+uT*vec2(.010,.016)),b=texture(tN,q.yx/23.+uT*vec2(-.021,.013)),c=texture(tN,q/310.+uT*.003);
  vec2 g=vec2(dFdx(a.z*2.4+b.z*.9+c.z*5.),0.);vec3 e=vec3(.4,0,0);vec2 u=q/61.+uT*vec2(.010,.016);const float E=1./256.;g=vec2(texture(tN,u+vec2(E,0)).z-texture(tN,u-vec2(E,0)).z,texture(tN,u+vec2(0,E)).z-texture(tN,u-vec2(0,E)).z)*2.6;u=q.yx/23.+uT*vec2(-.021,.013);g+=vec2(texture(tN,u+vec2(0,E)).z-texture(tN,u-vec2(0,E)).z,texture(tN,u+vec2(E,0)).z-texture(tN,u-vec2(E,0)).z)*1.6*f1;
  vec3 n=normalize(vec3(-g.x*f1*.30,1.,-g.y*f1*.30));vec3 R=reflect(V,n);R.y=abs(R.y)+.01;R=normalize(R);float F=.02+.98*pow(1.-sat(dot(-V,n)),5.);F=min(F,.85);
  float hit=1.,t=60.;vec3 rl=skyBlur(R,2.);for(int i=0;i<14;i++){vec3 s=vP+R*t;if(landM(toMap(s.xz))>s.y){hit=0.;break;}t*=1.55;}rl=mix(vec3(.10,.14,.17)*(.6+.5*exp(-t/3000.)),rl,hit);
  float rough=mix(.045,.13,1.-f1);vec3 H=normalize(SUN-V);float nh=dot(n,H),a2=rough*rough;float gx=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));float gust=.55+.9*smoothstep(.35,.7,c.z);
  float depth=smoothstep(-26.,-.5,h);vec3 deep=mix(vec3(.004,.030,.040),vec3(.03,.16,.15),depth*depth);
  col=mix(deep*(1.2+3.*cs),rl,F)+SUNC*min(gx*gust,60.)*F*.22*cs*hit;}
 else{vec2 nm=L.xy*2.-1.;nm=fromMapDir(nm);vec3 N=normalize(vec3(nm.x,sqrt(max(.02,1.-dot(nm,nm))),nm.y));
  vec4 a=texture(tN,vP.xz/190.),b=texture(tN,vP.xz/47.),c=texture(tN,vP.xz/1300.),s=texture(tN,vec2((vP.x+vP.z)/160.,vP.y/90.));float steep=1.-smoothstep(.62,.80,N.y+.10*(a.z-.5));
  float hh=mix(a.x,s.x,steep)*mix(3.,11.,steep)+b.x*1.6*exp(-D/2500.);vec3 n=bump(vP,N,hh*exp(-D/9000.));
  vec3 rock=mix(vec3(.25,.225,.20),vec3(.36,.28,.20),smoothstep(.4,.65,texture(tN,vec2(.4,(vP.y+60.*c.z)*.0031)).z))*(.6+.7*s.x);
  float line=680.+260.*(c.z-.5)+120.*(a.z-.5),fo=smoothstep(line,line-130.,vP.y)*(1.-steep)*smoothstep(3.,14.,h+4.*a.z);float crown=texture(tN,vP.xz/29.).x*.6+texture(tN,vP.xz/11.).x*.4;
  vec3 forest=mix(vec3(.018,.040,.020),vec3(.075,.085,.022),smoothstep(.45,.75,c.x*.5+a.z*.5))*(.35+1.2*crown),grass=mix(vec3(.10,.115,.035),vec3(.19,.14,.055),a.z);
  float gr=(1.-steep)*smoothstep(1150.,820.,vP.y+200.*(a.z-.5));col=mix(rock,grass,gr);fo*=smoothstep(.34,.46,c.y*.4+a.z*.7+.05);col=mix(col,forest,fo);n=normalize(mix(n,bump(vP,N,crown*5.*exp(-D/3500.)),fo));
  float sn=smoothstep(.55,.75,N.y*.6+n.y*.4+.25*(a.z-.5))*smoothstep(880.,1230.,vP.y+300.*(c.z-.5));col=mix(col,vec3(.82,.85,.90),sn);
  float nl=max(dot(n,SUN),0.),ao=L.z*L.z;col=col*(SUNC*nl*smoothstep(.2,.8,L.w)*cs*.3183+openSky(n)*ao*mix(.55,1.,cs));
  if(h<6.)col=mix(col,vec3(.34,.30,.24)*(SUNC*max(SUN.y,0.)*cs*L.w*.3183+SKYC*.5),smoothstep(5.,1.,h));}
 o=vec4(air(col,uCam,vP),D);}`.replace('void main(){vec2 m', G_GI.slice(G_GI.indexOf('vec3 openSky'), G_GI.indexOf('vec3 ambient')) + 'void main(){vec2 m');
// ---- the pilot ----
const F_MAN = `in vec3 vP,vN,vL;in float vA;out vec4 o;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_GI}${G_SURF}uniform float uSuit,uFogMan;uniform mat4 uM;
float line(float x,float w){float f=fwidth(x)+1e-4;return smoothstep(w+f,w-f,abs(x));}
float st(float a,float b,float x){float f=fwidth(x)*.75+1e-4;return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));}
void main(){vec3 v=vP-uCam;float D=length(v);vec3 V=-v/D,N=normalize(vN);float ax=abs(vL.x),z=vL.z;vec3 alb,lcl=normalize(transpose(mat3(uM))*N);float rough=.6,coat=0.,h=0.,sheen=.25;vec3 mir=vec3(1.);
 const vec3 BLK=vec3(.022,.024,.028),RED=vec3(.80,.085,.022),ORG=vec3(.95,.30,.03),WHT=vec3(.78,.77,.74);
 if(uSuit>.5){ // panels follow the cut of the suit
  float q=z+.62*ax;alb=BLK;bool top=lcl.y>-.05;
  if(top){alb=mix(alb,RED,st(.02,.60,q)*step(.185,ax));alb=mix(alb,ORG,st(-.20,.02,q)*step(.13,ax));alb=mix(alb,WHT,st(-.245,-.20,q)*step(.13,ax));alb=mix(alb,WHT,st(.255,.285,q)*step(.2,ax));}
  else{alb=mix(alb,RED,st(.28,.70,q)*step(.12,ax));alb=mix(alb,WHT,st(.245,.28,q)*step(.12,ax));alb=mix(alb,ORG,st(-.36,-.17,q)*step(.10,ax));}
  float ch=z+1.0+ax*.9;if(z<-.12)alb=mix(alb,top?RED:ORG,st(.30,.62,ch));if(z<-.12)alb=mix(alb,WHT,st(.255,.30,ch));
  float leg=smoothstep(.085,.06,abs(ax-(.105+(-.04-z)*.25)));if(z<-.05)alb=mix(alb,BLK*1.4,leg*.0);
  float pack=st(-.02,.49,z)*step(ax,.143)*step(.085,vL.y);if(pack>.5){alb=vec3(.030,.032,.036);alb=mix(alb,RED,st(.095,.112,ax));alb=mix(alb,WHT,st(.10,.112,z)*step(ax,.06));h+=.0004*sin(vL.z*420.)*sin(vL.x*420.)*smoothstep(2.6,1.2,D);rough=.5;}
  if(length(vec3(ax,vL.y,z)-vec3(.752,-.006,.115))<.078){alb=mix(vec3(.03),WHT,st(.725,.742,ax));rough=.55;}
  if(z<-.885&&ax>.28){alb=vec3(.026);rough=.42;alb=mix(alb,ORG,st(-.99,-.965,z));}
  if(z>.55&&ax<.14)alb=vec3(.03);
  float ribs=(ax+.30*z)/.092;if(ax>.2&&z>-.65&&pack<.5){float r=abs(fract(ribs)-.5);alb*=1.-.45*smoothstep(.055,.02,.5-r);h+=.0035*smoothstep(.10,.0,.5-r)*-1.;}
  if(z<-.12&&ax<.3){float r=abs(fract(ax/.085)-.5);alb*=1.-.4*smoothstep(.055,.02,.5-r);}
  vec3 w=abs(lcl);float wr=textureLod(tN,vL.xz*vec2(1.1,.55)+vL.y,4.6).z*.65+textureLod(tN,vL.zx*vec2(2.3,1.1)+.3,4.6).z*.35;h+=(wr-.5)*.034*(1.-pack);
 }else{ // helmet: painted shell, mirrored visor, small camera
  float e=length((vL.xy-vec2(0,.012))/vec2(.112,.066));alb=WHT;alb=mix(alb,RED,st(.016,.052,ax));alb=mix(alb,BLK,st(.052,.060,ax));alb=mix(alb,BLK,smoothstep(-.035,-.045,vL.y+.25*vL.z));coat=1.;rough=.28;
  if(vL.z>.02&&e<1.0){alb=vec3(.012,.010,.010);coat=4.;rough=.05;mir=mix(vec3(1.,.52,.18),vec3(.55,.35,.95),smoothstep(-.05,.07,vL.y));}else if(vL.z>.02&&e<1.09){alb=vec3(.015);coat=.3;}
  if(vL.y>.143){alb=vec3(.02);coat=.5;if(length(vL.xy-vec2(0,.153))<.0095&&vL.z>.06){coat=3.;mir=vec3(.4,.5,1.);}}}
 vec3 n=h!=0.?bump(vP,N,h):N;float nl=dot(n,SUN),s=sunVis(vP+N*.012,jit())*uFogMan;float ao=mix(.45,1.,vA);
 float thin=uSuit>.5?smoothstep(.2,.45,ax)*step(-.75,z):0.;
 vec3 amb=ambient(vP,n,ao);vec3 col=alb*(SUNC*(max(nl,0.)*s+thin*.30*max(-nl,0.)*s)*.3183+amb);float fr=pow(1.-sat(dot(n,V)),5.);
 vec3 H=normalize(V+SUN);float nh=sat(dot(n,H)),a2=rough*rough*rough*rough;float ggx=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));col+=SUNC*s*max(nl,0.)*min(ggx,80.)*.045*(coat>1.?2.*mir:vec3(1.));
 col+=sheen*alb*amb*pow(1.-sat(dot(n,V)),3.)*1.5;
 if(coat>0.){vec3 R=reflect(-V,n);vec4 g=giUV(vP);float up=smoothstep(-.12,.10,R.y);vec3 env=mix(vec3(.75,.62,.50)*.8,skyBlur(vec3(R.x,max(R.y,.02),R.z),1.),up);vec3 cav=ambient(vP,R,1.)*1.1;env=mix(env,mix(cav,env*1.2,smoothstep(.62,.9,R.y)),g.w);float F=(.04+.96*fr);if(coat>1.)F=.55+.45*fr;else F*=coat;col=col*(1.-F*.6)+env*mir*F;if(coat>1.)col+=mir*SUNC*s*smoothstep(.9988,.9996,dot(R,SUN))*14.;}
 o=vec4(col,-D);}`;
const F_SKYQ = `in vec2 uv;out vec4 o;uniform vec3 uCam;uniform mat3 uRay;${G_NOISE}${G_LIGHT}void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));vec3 c=skyBlur(d,0.);float m=dot(d,SUN);c+=vec3(1.,.72,.42)*(4.5*pow(sat(m),380.)+1.0*pow(sat(m),40.));c+=vec3(1.,.86,.62)*900.*smoothstep(.99990,.99994,m);o=vec4(c,60000.);}`;
// ---- soft things: vapour, smoke, spray, dust streaks. One sprite is a flat square turned to the eye ----
const V_PUFF = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;uniform mat4 uVP;uniform vec3 uCam,uR,uUp;out vec2 vQ;out vec4 vB;out vec3 vP;flat out float vS;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;vB=aB;vS=aB.w;float a=aB.w*6.2831853,c=cos(a),s=sin(a);q=mat2(c,s,-s,c)*q;vP=aA.xyz+(uR*q.x+uUp*q.y)*aA.w;gl_Position=uVP*vec4(vP,1.);}`;
const F_PUFF = `in vec2 vQ;in vec4 vB;in vec3 vP;flat in float vS;out vec4 o;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_GI}uniform sampler2D tN;uniform vec3 uCam,uCol;
void main(){float r=dot(vQ,vQ);if(r>1.)discard;float n=texture(tN,vQ*.16+vS*7.).z*.6+texture(tN,vQ*.43+vS*3.).z*.4;float a=vB.x*(1.-r)*(1.-r)*smoothstep(.30,.68,n+.28*(1.-r));a*=smoothstep(.25,1.6,length(vP-uCam));
 float mu=dot(normalize(vP-uCam),SUN),s=sunVis(vP,vec2(0));vec3 L=SUNC*s*(.16+.55*pow(sat(mu),6.))*(.65+.5*n)+ambient(vP,vec3(0,1,0),.8)*.75;o=vec4(L*uCol*a,a);}`;
const V_DUST = `layout(location=0)in vec4 aA;uniform mat4 uVP,uVP2;uniform vec3 uCam,uCam2,uWind;uniform float uBox,uT,uW,uBr;out float vA;out vec2 vQ;out vec3 vP;
void main(){vec3 h=vec3(aA.xyz);vec3 w=h*uBox+uWind*uT;w=uCam+mod(w-uCam,uBox)-uBox*.5;vec4 a=uVP*vec4(w,1.),b=uVP2*vec4(w+uWind*.0,1.);vP=w;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);float d=length(w-uCam);vA=0.;gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(q.y*2.-1.,q.x*2.-1.);
 if(a.w<.35||b.w<.35)return;vec2 A=a.xy/a.w*vec2(1.7778,1.),B=b.xy/b.w*vec2(1.7778,1.);vec2 e=B-A;float l=length(e);vec2 t=l>1e-5?e/l:vec2(1,0),n=vec2(-t.y,t.x);float r=max(uW*(.4+aA.w)/a.w,.0011);A-=t*r;B+=t*r;vec2 P=mix(A,B,q.x)+n*(q.y*2.-1.)*r;vec4 c=q.x<.5?a:b;gl_Position=vec4(P/vec2(1.7778,1.)*c.w,c.z,c.w);
 float px=uW*(.4+aA.w)/a.w/r;vA=uBr*px*r/(r+l*.35)*smoothstep(uBox*.5,uBox*.3,d)*smoothstep(.4,1.4,d);}`;
const F_DUST = `in float vA;in vec2 vQ;in vec3 vP;out vec4 o;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_GI}uniform vec3 uCam;void main(){float a=vA*(1.-vQ.x*vQ.x)*(1.-pow(abs(vQ.y),6.));if(a<.002)discard;float mu=dot(normalize(vP-uCam),SUN);vec3 L=SUNC*sunVis(vP,vec2(0))*(.18+1.1*pow(sat(mu),5.))+ambient(vP,vec3(0,1,0),1.)*.7;o=vec4(L*a,a);}`;
