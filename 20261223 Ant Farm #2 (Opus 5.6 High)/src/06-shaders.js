// Shaders. One sub-image has one direction for the key light, one for the window or sky, one for occlusion and one lens position;
// the average of many sub-images gives soft shadows, sky light, contact shading, depth of field and motion blur.
const GL_COMMON = `
uniform vec3 uEye,uFwd,uLA,uEA,uLB,uEB,uLC,uLo,uHi,uAmbT,uAmbH,uAmbB;uniform mat4 uMA,uMB,uMC;uniform vec3 uRC[3],uRU[3],uRV[3],uRL[3];uniform vec4 uBias;uniform float uKeyRough,uGiOn,uTime;
uniform sampler2DShadow uShA,uShB,uShC;uniform sampler3D uSdf,uGiR,uGiG,uGiB,uN3;uniform vec3 uDim;
const float PI=3.14159265;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec4 nz(vec3 p){return texture(uN3,p)*2.-1.;}
vec3 uvw(vec3 p){vec3 q=(p-uLo)/(uHi-uLo);return (q*(uDim-1.)+.5)/uDim;}
float sdf(vec3 p){return texture(uSdf,uvw(p)).r;}
bool inside(vec3 p){return all(greaterThan(p,uLo))&&all(lessThan(p,uHi));}
vec3 giL(vec3 p,vec3 w){vec3 q=(p-uLo)/(uHi-uLo);vec4 k=vec4(1.,w);return max(vec3(dot(texture(uGiR,q),k),dot(texture(uGiG,q),k),dot(texture(uGiB,q),k)),0.);}
// the room or garden around the nest, as seen in direction d; e = blur
vec3 env(vec3 d,float e){
  vec3 c=d.y>0.?mix(uAmbH,uAmbT,smoothstep(0.,.9,d.y)):mix(uAmbH,uAmbB,smoothstep(0.,.5,-d.y));
  for(int i=0;i<3;i++){float lu=length(uRU[i]);if(lu<.5)continue;vec3 n=cross(uRU[i],uRV[i]);float dn=dot(d,n),t=dot(uRC[i],n)/(abs(dn)<1e-5?1e-5:dn);if(t<=0.)continue;vec3 q=d*t-uRC[i];vec2 a=vec2(dot(q,uRU[i])/(lu*lu),dot(q,uRV[i])/dot(uRV[i],uRV[i]));float s=.012+e*1.1;vec2 m=smoothstep(1.+s,1.-s,abs(a));float w=m.x*m.y;if(w<=0.)continue;
    if(i==0){vec2 bar=vec2(abs(a.x),abs(a.y-.15));float bw=.035;w*=1.-(1.-smoothstep(bw,bw+s*1.3,min(bar.x*1.,bar.y)))*exp(-e*5.);w*=mix(.55,1.25,smoothstep(-.9,.7,a.y+.25*sin(a.x*5.)*exp(-e*4.)));}
    c+=uRL[i]*w;}
  return c;}
// what a shiny surface at p sees along r: soil if the ray meets soil, otherwise the surroundings
vec3 mirror(vec3 p,vec3 r,float rough,int steps){float t=.05+.1*rough,occ=1.;for(int i=0;i<steps;i++){vec3 q=p+r*t;if(!inside(q))break;float d=sdf(q);if(d<.02){occ=0.;break;}occ=min(occ,smoothstep(0.,.12+.9*rough,d/t));t+=max(d*.9,.05);}
  vec3 c=vec3(0.);if(occ<1.)c+=giL(p+r*min(t,6.)*.8,r)*(1.-occ);if(occ>0.)c+=env(r,rough*.55)*occ;return c;}
float shA(vec3 p){vec4 q=uMA*vec4(p,1.);vec3 u=q.xyz*.5+.5;return any(greaterThan(abs(q.xy),vec2(.995)))?1.:texture(uShA,vec3(u.xy,u.z));}
float shB(vec3 p){vec4 q=uMB*vec4(p,1.);vec3 u=q.xyz*.5+.5;return any(greaterThan(abs(q.xy),vec2(.995)))?1.:texture(uShB,vec3(u.xy,u.z));}
float shC(vec3 p){vec4 q=uMC*vec4(p,1.);vec3 u=q.xyz*.5+.5;return any(greaterThan(abs(q.xy),vec2(.995)))?1.:texture(uShC,vec3(u.xy,u.z));}
float ggx(vec3 n,vec3 v,vec3 l,float r){float a=r*r,a2=a*a;vec3 h=normalize(v+l);float nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),d=nh*nh*(a2-1.)+1.;float k=(r+1.)*(r+1.)*.125;return a2/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
float fres(float f0,float c){return f0+(1.-f0)*pow(clamp(1.-c,0.,1.),5.);}
// diffuse light arriving at p: wrap = how far light creeps round, ao = small-scale occlusion of bounced light
vec3 diffuse(vec3 p,vec3 n,float wrap,float ao){
  float a=clamp((dot(n,uLA)+wrap)/(1.+wrap),0.,1.),b=clamp((dot(n,uLB)+wrap)/(1.+wrap),0.,1.);vec3 e=vec3(0.),q=p+n*uBias.y;
  if(a>0.)e+=uEA*a*shA(q+uLA*uBias.x);if(b>0.)e+=uEB*b*shB(q+uLB*uBias.x);
  float c=dot(n,uLC);if(c>0.)e+=4.*PI*c*giL(p+n*.25,uLC)*shC(q+uLC*uBias.x)*ao;return e/PI;}
vec3 keySpec(vec3 p,vec3 n,vec3 v,float r,float f0){float nl=dot(n,uLA);if(nl<=0.)return vec3(0.);r=sqrt(r*r+uKeyRough*uKeyRough);return uEA*nl*ggx(n,v,uLA,r)*fres(f0,max(dot(normalize(v+uLA),v),0.))*shA(p+n*uBias.y+uLA*uBias.x);}
`;
const VS_GRAIN = `
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=4) in vec4 iP;layout(location=5) in vec4 iQ;layout(location=6) in vec4 iC;layout(location=7) in vec4 iM;
uniform mat4 uVP;uniform float uClampZ;out vec3 vP,vN,vO;flat out vec4 vC,vM;
vec3 rq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec4 q=normalize(iQ);vec3 p=iP.xyz+rq(q,aP)*iP.w,n=rq(q,aN.xyz);if(uClampZ>.5&&iP.z<.0&&p.z>-.012){p.z=-.012;n=vec3(0,0,1);}vP=p;vN=n;vO=aP*iP.w+iM.w*vec3(9.,17.,5.);vC=iC;vM=iM;gl_Position=uVP*vec4(p,1.);}`;
const FS_GRAIN = GL_COMMON + `
in vec3 vP,vN,vO;flat in vec4 vC,vM;out vec4 o;uniform float uWetAll,uInner;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);float hum=step(.98,vM.z);vec4 a=nz(vO*.55),b=nz(vO*2.1+.3),c5=nz(vO*7.3+.1);
  vec3 bump=(a.xyz*.3+b.xyz*.3+c5.xyz*.34)*(1.+hum*.8);n=normalize(n+bump-n*dot(bump,n));if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);
  float d=inside(vP)?sdf(vP):0.,ao=smoothstep(-.55,.12,d)*.85+.15;ao=mix(ao,1.,step(-.02,vP.z)*.3);
  float und=uInner*smoothstep(0.,-5.,vP.y),ins=smoothstep(-.7,-1.9,vP.z),dmp=clamp(vM.y*1.1+uWetAll+und*.7*(1.-ins),0.,1.);vec3 alb=vC.rgb*(.86+.4*a.w+.3*c5.w);alb=mix(alb,vec3(.21,.135,.075),(.3+.45*smoothstep(-.1,.4,b.w+a.x+c5.x*.6))*(1.-hum));alb=mix(alb*(1.-.42*und*(1.-ins)),vec3(.60,.47,.31)*(.55+dot(alb,vec3(1.))*.55),und*ins*.62);
  float lum=dot(alb,vec3(.3,.6,.1));alb=mix(alb,max(alb*1.25-lum*.25,0.)*.5,dmp);float tr=vC.a*(1.-hum);
  float rough=mix(mix(.68,.46,tr)+.2*c5.w,.27,dmp*.8),f0=mix(.03,.04,tr);vec3 c=alb*diffuse(vP,n,.12+.5*tr,ao);
  c+=alb*vec3(1.,.75,.5)*tr*.45*(uEA*max(dot(-n,uLA),0.)*shA(vP+uLA*.35)+uEB*max(dot(-n,uLB),0.)*shB(vP+uLB*.35))/PI;
  c+=keySpec(vP,n,v,rough,f0);float nv=max(dot(n,v),0.);vec3 r=reflect(-v,n);c+=mirror(vP+n*.05,r,rough,5)*fres(f0,nv)*(1.-rough*.55)*ao;
  o=vec4(c,dot(vP-uEye,uFwd));}`;
const VS_SOIL = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;uniform mat4 uVP;out vec3 vP,vN;out vec4 vC;void main(){vP=aP;vN=aN.xyz;vC=aC;gl_Position=uVP*vec4(aP,1.);}`;
const FS_SOIL = GL_COMMON + `
in vec3 vP,vN;in vec4 vC;out vec4 o;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);vec4 a=nz(vP*.35),b=nz(vP*1.3);n=normalize(n+a.xyz*.7+b.xyz*.7);vec3 alb=mix(vec3(.13,.08,.045),vec3(.24,.16,.09),clamp(b.w+.5,0.,1.))*mix(1.,.45,vC.r);
  o=vec4(alb*diffuse(vP,n,.1,.4),dot(vP-uEye,uFwd));}`;
const VS_PART = `
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 iE;
uniform mat4 uVP;out vec3 vP,vN,vO;out vec4 vC;flat out vec4 vE;
void main(){vec4 p=vec4(aP,1.);vP=vec3(dot(i0,p),dot(i1,p),dot(i2,p));vec3 s=vec3(length(vec3(i0.x,i1.x,i2.x)),length(vec3(i0.y,i1.y,i2.y)),length(vec3(i0.z,i1.z,i2.z)));vec3 n=aN.xyz/max(s,1e-4);vN=vec3(dot(i0.xyz,n),dot(i1.xyz,n),dot(i2.xyz,n));vO=aP*s;vC=aC;vE=iE;gl_Position=uVP*vec4(vP,1.);}`;
const FS_ANT = GL_COMMON + `
in vec3 vP,vN,vO;in vec4 vC;flat in vec4 vE;out vec4 o;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);float k=vC.b;bool hair=k>.9,eye=k>.4&&k<.6,mem=k>.65&&k<.85,gas=k>.15&&k<.4;if(dot(n,v)<0.&&!hair)n=normalize(n-v*dot(n,v)*1.02);
  float cal=vE.x,li=vC.r;vec3 dark=vec3(.013,.0078,.0055),mid=vec3(.05,.022,.011),pale=vec3(.2,.095,.042);vec3 alb=li<.5?mix(dark,mid,li*2.):mix(mid,pale,li*2.-1.);alb=mix(alb,mix(vec3(.36,.225,.125),vec3(.5,.34,.2),li),cal*.9);
  float rough=.27,f0=.046,thin=vC.g;vec4 a=nz(vO*2.3+vE.y),b=nz(vO*7.);
  if(gas){vec4 s=nz(vec3(vO.x*1.6,vO.y*9.,vO.z*9.));n=normalize(n+(s.xyz*.16+b.xyz*.07));rough=.33;}
  else if(eye){vec3 q=vO*26.;vec2 h=vec2(q.x+q.y*.5,q.y*.866);vec2 f=fract(h)-.5;n=normalize(n+.16*vec3(f.x,f.y,0.));rough=.16;alb=mix(vec3(.006,.005,.005),vec3(.05,.03,.02),cal*.4);f0=.05;}
  else if(mem){alb=mix(vec3(.2,.12,.06),vec3(.32,.19,.09),.5+.5*a.x);rough=.22;n=normalize(n+a.xyz*.12);thin=1.;}
  else if(!hair){n=normalize(n+a.xyz*.035+b.xyz*.045+nz(vO*21.).xyz*.07);alb*=1.+.35*a.w;}
  float nv=max(dot(n,v),0.),ao=vC.a;
  if(hair){vec3 hc=mix(vec3(.05,.034,.022),vec3(.36,.25,.15),clamp(cal*.6+(li-.3)*1.5,0.,1.));vec3 q=vP+n*.03;float w1=abs(dot(n,uLA))*.5+.5,w2=abs(dot(n,uLB))*.5+.5;vec3 e=(uEA*w1*shA(q+uLA*.09)+uEB*w2*shB(q+uLB*.09))/PI+giL(vP,uLC)*PI*.8;o=vec4(hc*e*.8+env(reflect(-v,n),.5)*.012,dot(vP-uEye,uFwd));return;}
  vec3 c=alb*diffuse(vP,n,.1+.3*thin,ao);vec3 tc=mix(vec3(.6,.17,.045),vec3(.85,.5,.24),max(cal,mem?.5:0.))*thin*mix(.07,mem?.28:.24,li);
  c+=tc*(uEA*(.25+.75*max(dot(-n,uLA),0.))*shA(vP+uLA*(.1+.3*thin))+uEB*(.25+.75*max(dot(-n,uLB),0.))*shB(vP+uLB*(.1+.3*thin)))/PI*(.35+.65*(1.-nv));
  float F=fres(f0,nv);c+=keySpec(vP,n,v,rough,f0)*1.;c+=mirror(vP+n*.04,reflect(-v,n),rough,14)*F*mix(1.,.72,rough)*(.3+.7*ao);
  if(gas||li<.3){float sh=pow(1.-nv,2.5)*.055*(1.-cal*.5);vec3 e=(uEA*max(dot(n,uLA)+.3,0.)*shA(vP+n*.05+uLA*.05)+uEB*max(dot(n,uLB)+.3,0.)*shB(vP+n*.05+uLB*.05))/PI;c+=e*sh*vec3(1.,.9,.75);}
  o=vec4(c,dot(vP-uEye,uFwd));}`;
// props: vertex colour is the albedo (square root), alpha the translucency; instance x = 0 plain, 1 moist brood, 2 cocoon, 3 leaf, 4 wood, 5 dry plant
const FS_PROP = GL_COMMON + `
in vec3 vP,vN,vO;in vec4 vC;flat in vec4 vE;out vec4 o;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float k=vE.x,tr=vC.a;vec3 alb=vC.rgb*vC.rgb;float rough=.5,f0=.04;vec4 a=nz(vO*.6+vE.y*3.),b=nz(vO*2.4+vE.y);vec3 tc=alb;
  if(k<.5){alb*=1.+.4*a.w;n=normalize(n+b.xyz*.15);}
  else if(k<1.5){n=normalize(n+a.xyz*.1);n=normalize(n+b.xyz*.1);rough=.36;alb*=1.+.2*a.w;tc=mix(alb,vec3(.95,.62,.34),.4);}
  else if(k<2.5){vec4 f=nz(vec3(vO.x*1.2+b.x*.3,vO.y*8.,vO.z*8.)),g=nz(vec3(vO.x*7.,vO.y*1.5+a.x,vO.z*1.5));n=normalize(n+f.xyz*.32+g.xyz*.24);alb*=.86+.3*f.w+.2*g.w;rough=.55;tc=alb*vec3(1.,.72,.42);}
  else if(k<3.5){float ve=abs(sin(vO.z*9.));n=normalize(n+a.xyz*.2+b.xyz*.1);alb*=.8+.3*b.w+.15*ve;rough=.42;tc=alb*vec3(1.1,1.25,.35);}
  else if(k<4.5){vec3 w=vE.z>.5?vO.yxz:vO;float sc=vE.z>1.5?.12:1.;w*=sc;vec4 g=nz(vec3(w.x*.006,w.y*.07,w.z*.07)+vE.y),h=nz(vec3(w.x*.02,w.y*.9,w.z*.9));float gr=smoothstep(-.6,.8,sin((g.w*3.+w.y*.1+w.z*.13)*5.)+h.w*.8);alb*=mix(.62,1.12,gr);n=normalize(n+h.xyz*.06);rough=.38;}
  else {n=normalize(n+a.xyz*.25);alb*=.8+.5*b.w;tc=alb;}
  float nv=max(dot(n,v),0.),ao=inside(vP)?smoothstep(-.4,.3,sdf(vP))*.7+.3:1.;
  if(k<2.5&&k>.5)alb*=.62;vec3 c=alb*diffuse(vP,n,.1+.45*tr,ao);if(tr>0.){float d=k<2.5?.45:.02;c+=tc*tr*(k<2.5?.32:.55)*(uEA*(.35+.65*max(dot(-n,uLA),0.))*(.5*shA(vP+uLA*d)+.5*shA(vP+uLA*d*2.2))+uEB*(.35+.65*max(dot(-n,uLB),0.))*(.5*shB(vP+uLB*d)+.5*shB(vP+uLB*d*2.2)))/PI;if(k<2.5)c+=tc*tr*.35*giL(vP,-v)*ao;}
  c+=keySpec(vP,n,v,rough,f0)+mirror(vP+n*.04,reflect(-v,n),rough,8)*fres(f0,nv)*(1.-rough*.5)*ao;o=vec4(c,dot(vP-uEye,uFwd));}`;
// clear things seen against a copy of the picture so far: 6 drop of sugar water, 7 wing
const FS_CLEAR = GL_COMMON + `
in vec3 vP,vN,vO;in vec4 vC;flat in vec4 vE;out vec4 o;uniform sampler2D uCopy;uniform vec2 uRes;uniform mat4 uVP;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);bool back=dot(n,v)<0.;if(back)n=-n;float nv=max(dot(n,v),0.);vec2 s=gl_FragCoord.xy/uRes;
  if(vE.x<6.5){float th=vE.z*2.*nv;vec3 r=refract(-v,n,.735),q=vP+r*max(th,.05);vec3 n2=normalize(mix(-r,(q-vP)*-1.+n,.3));vec4 h=uVP*vec4(vP+r*(th+.6),1.);vec2 u=clamp(h.xy/h.w*.5+.5,.002,.998);vec3 c=textureLod(uCopy,u,0.).rgb;c=mix(c,env(r,.3)*vec3(1.,.9,.7),.04);
    vec3 ab=exp(-vec3(.03,.15,.42)*th*vE.w);c*=ab;float ca=pow(max(dot(refract(-uLA,n,.735),-n),0.),2.);c+=(1.-ab.b)*(uEA*shA(vP+uLA*.6)*.035+uEB*shB(vP+uLB*.6)*.035+giL(vP,v)*.12)*vec3(1.,.42,.08);
    c+=mirror(vP+n*.05,reflect(-v,n),.03,16)*fres(.022,nv);c+=keySpec(vP,n,v,.07,.022);o=vec4(c,1.);}
  else{vec4 a=nz(vO*.35);float ve=vC.r,film=.5+.5*a.x+1.2*nv;vec3 ir=.5+.5*cos(6.283*(film*vec3(1.,1.25,1.55)+vec3(0.,.33,.6)));vec3 c=mix(vec3(.42,.34,.24),vec3(.10,.05,.025),ve)*diffuse(vP,n,.8,1.)*1.2;float F=fres(.05,nv);c+=mirror(vP,reflect(-v,normalize(n+a.xyz*.06)),.12,6)*(F+.05)*mix(vec3(1.),ir*1.5,.4)*(1.-ve*.6);c+=keySpec(vP,normalize(n+a.xyz*.08),v,.42,.05)*mix(vec3(1.),ir,.35);float al=mix(.24,.9,ve);o=vec4(c,al);o.rgb*=mix(1.,1.,al);}
}`;
// the front pane: faint reflection of the room, dust and wiped smears; and droplets of condensation
const VS_PANE = `layout(location=0) in vec3 aP;uniform mat4 uVP;uniform float uPaneZ;out vec3 vP;void main(){vP=vec3(aP.xy*400.+vec2(0.,-40.),uPaneZ);gl_Position=uVP*vec4(vP,1.);}`;
const FS_PANE = GL_COMMON + `
in vec3 vP;out vec4 o;uniform float uDust,uPaneTop;
float specks(vec2 p,float c,float r0,float r1,float pr){vec2 g=floor(p/c);float s=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 q=g+vec2(x,y);vec3 h=h3(vec3(q,c*7.));if(h.z>pr)continue;vec2 d=p-(q+h.xy)*c;float r=mix(r0,r1,fract(h.z*91.7)*fract(h.z*37.));s+=smoothstep(r,r*.35,length(d*vec2(1.,1.+fract(h.x*17.)))) *(.4+.6*h.y);}return s;}
void main(){if(vP.y>uPaneTop)discard;vec3 v=normalize(uEye-vP);float nv=abs(v.z),F=fres(.04,nv)*1.8;vec3 c=env(reflect(-v,vec3(0,0,1)),.22)*F;c*=.3;
  float px=length(fwidth(vP.xy));float sm=smoothstep(.0,.8,nz(vec3(vP.xy*.012,.3)).x+.5*nz(vec3(vP.x*.03+vP.y*.004,vP.y*.11,.7)).y)*.5;float s=specks(vP.xy,1.7,.008+px*.2,.05,.5)+.8*specks(vP.xy+31.,5.5,.03,.11,.4);
  vec3 e=(uEA*.6+uEB*.8)/PI+uAmbH;float a=clamp(uDust*(s*.5+sm*.012),0.,.8);c+=e*a*vec3(.8,.76,.7);o=vec4(c,a*.6);}`;
const VS_MOTE = `
layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec3 uRight,uUp,uBoxC,uBoxR;uniform float uTime,uMoteR;out vec2 vQ;out vec3 vP;flat out float vS;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float i=float(gl_InstanceID);vec3 s=vec3(h(i+1.),h(i+7.3),h(i+13.7));vec3 dr=vec3(sin(uTime*.31+i)*.03+.02,.018*sin(uTime*.4+i*2.),.02*sin(uTime*.27+i*3.))*1.;vec3 p=fract(s+dr*.12*vec3(1.,1.,1.)+uTime*vec3(.004,.0025,.002)*(h(i+3.)+.4))*2.-1.;p=uBoxC+p*uBoxR;float r=uMoteR*(.35+1.3*pow(h(i+21.),4.));vec2 q=aP.xy;vQ=q;vS=.5+h(i+31.);vP=p;p+=(uRight*q.x+uUp*q.y)*r;gl_Position=uVP*vec4(p,1.);}`;
const FS_MOTE = GL_COMMON + `in vec2 vQ;in vec3 vP;flat in float vS;out vec4 o;void main(){float r=dot(vQ,vQ);if(r>1.||(inside(vP)&&sdf(vP)<.05))discard;vec3 e=uEA*shA(vP)*1.6+uEB*shB(vP)*.6;o=vec4(e*vS*.55*(1.-r*r),0.);}`;
const FS_AIR = GL_COMMON + `
in vec2 vUv;out vec4 o;uniform sampler2D uCopy;uniform vec3 uRay0,uRayX,uRayY;uniform float uAir,uJit,uAirFar;uniform vec4 uAirBox;
void main(){float dz=texture(uCopy,vUv).a;vec3 d=uRay0+uRayX*vUv.x+uRayY*vUv.y;float far=min(dz,uAirFar);float j=fract(h1(vec3(gl_FragCoord.xy,3.))+uJit);vec3 s=vec3(0.);float g=dot(normalize(d),uLA),ph=.35+1.1*pow(max(g,0.),6.)+.25*g*g;float t0=uAirBox.w;for(int i=0;i<14;i++){float t=mix(t0,far,(float(i)+j)/14.);if(t0>=far)break;vec3 p=uEye+d*t;float w=smoothstep(uAirBox.z,uAirBox.z*.4,length(p.xy-uAirBox.xy));float n=.6+.7*nz(p*.035+vec3(uTime*.004,-uTime*.003,0.)).x+.4*nz(p*.11).y;s+=uEA*shA(p)*w*max(n,0.);}o=vec4(s*ph*uAir*(far-t0)/14.,1.);}`;
const VS_DEPTH = `
layout(location=0) in vec3 aP;layout(location=2) in vec4 aC;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;uniform mat4 uVP;uniform float uClampZ;
vec3 rq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
#ifdef GRAIN
vec3 p=i0.xyz+rq(normalize(i1),aP)*i0.w*.97;if(uClampZ>.5&&i0.z<0.)p.z=min(p.z,-.012);gl_Position=uVP*vec4(p,1.);
#elif defined(PART)
vec4 p=vec4(aP,1.);gl_Position=uVP*vec4(dot(i0,p),dot(i1,p),dot(i2,p),1.);
#else
gl_Position=uVP*vec4(aP,1.);
#endif
}`;
const FS_DEPTH = `void main(){}`;
const FS_BACK = GL_COMMON + `in vec2 vUv;out vec4 o;uniform vec3 uRay0,uRayX,uRayY;uniform float uBackBlur,uBackMul;void main(){vec3 d=normalize(uRay0+uRayX*vUv.x+uRayY*vUv.y);vec3 c=env(d,uBackBlur)*uBackMul;float g=nz(d*.6+.2).x*.5+nz(d*1.7).y*.25;c*=1.+.5*g;o=vec4(c,4000.);}`;
// bounced light in the nest: one slice of a grid of voxels; each gathers rays that end on lit soil
const FS_GI = GL_COMMON + `
layout(location=0) out vec4 oR;layout(location=1) out vec4 oG;layout(location=2) out vec4 oB;uniform vec3 uGiDim;uniform float uSlice,uPass,uBounce;uniform vec3 uAlb;uniform vec4 uLP[8];uniform vec3 uLE[8];
float march(vec3 p,vec3 d,int n,out float t){t=.25;for(int i=0;i<n;i++){vec3 q=p+d*t;if(!inside(q))return 0.;float s=sdf(q);if(s<.04)return 1.;t+=max(s*.95,.12);}return 0.;}
vec3 nrmS(vec3 p){vec2 e=vec2(.35,0.);return normalize(vec3(sdf(p+e.xyy)-sdf(p-e.xyy),sdf(p+e.yxy)-sdf(p-e.yxy),sdf(p+e.yyx)-sdf(p-e.yyx))+1e-5);}
void main(){vec3 p=uLo+(vec3(gl_FragCoord.xy,uSlice+.5))/uGiDim*(uHi-uLo);float s=sdf(p);vec3 h0=h3(vec3(gl_FragCoord.xy,uSlice)+.5);oR=oG=oB=vec4(0.);if(s<-2.5)return;if(s<.35)p+=nrmS(p)*(.35-s);
  const int R=32;for(int i=0;i<R;i++){float k=float(i)+uPass*float(R);float z=1.-2.*fract(k*.7548777+h0.x),a=6.2831853*fract(k*.5698403+h0.y),r=sqrt(max(0.,1.-z*z));vec3 d=vec3(r*cos(a),z,r*sin(a));float t;vec3 L=vec3(0.);
    if(march(p,d,22,t)>.5){vec3 q=p+d*t,n=nrmS(q);q+=n*.15;vec3 E=vec3(0.);float tt;int li=int(mod(k,4.));vec3 la=uLP[li].xyz;float c=dot(n,la);if(c>0.&&march(q,la,16,tt)<.5)E+=uLE[li]*c;la=uLP[4+li].xyz;c=dot(n,la);if(c>0.&&march(q,la,16,tt)<.5)E+=uLE[4+li]*c;
      if(uBounce>.5){vec4 w=vec4(1.,n*.6667);vec3 u=(q-uLo)/(uHi-uLo);E+=PI*max(vec3(dot(texture(uGiR,u),w),dot(texture(uGiG,u),w),dot(texture(uGiB,u),w)),0.);}
      float dm=smoothstep(-2.,-16.,q.y);L=E*uAlb*mix(1.,.72,dm)/PI;}
    else L=env(d,2.)*.0+(d.y>0.?mix(uAmbH,uAmbT,smoothstep(0.,.9,d.y)):mix(uAmbH,uAmbB,smoothstep(0.,.5,-d.y)));
    vec4 w=vec4(1.,3.*d)/float(R);oR+=L.r*w;oG+=L.g*w;oB+=L.b*w;}}`;
const FS_RESOLVE = `in vec2 vUv;out vec4 o;uniform sampler2D uSrc,uAirT;uniform vec2 uRes;uniform float uFocus,uCoc,uK,uAirOn,uRot;
float coc(float d){return min(uCoc*abs(1./uFocus-1./max(d,.01)),220.);}
void main(){vec4 c=texture(uSrc,vUv);float r=coc(c.a)*uK;vec3 s=min(c.rgb,vec3(60.));float w=1.;if(r>.7){float a0=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uRot);for(int i=0;i<9;i++){float q=sqrt((float(i)+.7)/9.)*r,a=a0+float(i)*2.3999632;vec4 t=texture(uSrc,vUv+vec2(cos(a),sin(a))*q/uRes);float k=smoothstep(.15,.75,coc(t.a)*uK/r);s+=min(t.rgb,vec3(60.))*k;w+=k;}}
  s/=w;if(uAirOn>.5)s+=texture(uAirT,vUv).rgb;o=vec4(s,1.);}`;
const FS_COPY = `in vec2 vUv;out vec4 o;uniform sampler2D uSrc;uniform float uMul;void main(){o=texture(uSrc,vUv)*uMul;}`;
const FS_DOWN = `in vec2 vUv;out vec4 o;uniform sampler2D uSrc;uniform vec2 uPx;uniform float uFirst;vec3 s(vec2 d){vec3 c=texture(uSrc,vUv+d*uPx).rgb;return uFirst>.5?c/(1.+.12*max(c.r,max(c.g,c.b))):c;}void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;o=vec4(c,1.);}`;
const FS_UP = `in vec2 vUv;out vec4 o;uniform sampler2D uSrc,uAdd;uniform vec2 uPx;uniform float uMix;void main(){vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture(uSrc,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.*uMix+texture(uAdd,vUv).rgb,1.);}`;
const FS_POST = `in vec2 vUv;out vec4 o;uniform sampler2D uSrc,uBloom,uText;uniform float uExp,uMul,uFade,uSeed,uBloomK,uTextA,uVig,uSat,uCon,uGrain;uniform vec3 uTint,uShad;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(1.,.72),c*vec2(1.,.72));vec3 a=texture(uSrc,vUv).rgb;vec2 sh=c*r2*.006;a.r=texture(uSrc,vUv-sh).r;a.b=texture(uSrc,vUv+sh).b;vec3 b=texture(uBloom,vUv).rgb;a=mix(a*uMul,b*uMul,uBloomK)*uExp*uTint;a*=1.-uVig*smoothstep(.04,.42,r2);
  a=film(a*.82);float l=dot(a,vec3(.2126,.7152,.0722));a=mix(vec3(l),a,uSat);a=mix(a,a*a*(3.-2.*a),uCon);a+=uShad*(1.-l)*(1.-l)*.5;a=pow(max(a,0.),vec3(1./2.2));
  float g=(h(gl_FragCoord.xy+uSeed*vec2(37.,91.))+h(gl_FragCoord.xy*1.7+uSeed*vec2(11.,57.)+9.)-1.);a+=g*uGrain*(.35+.65*sqrt(max(l*(1.-l)*4.,0.)));
  vec4 t=texture(uText,vec2(vUv.x,1.-vUv.y));a*=uFade;a=mix(a,t.rgb/max(t.a,1e-3),t.a*uTextA);o=vec4(a+(h(gl_FragCoord.xy+uSeed)-.5)/255.,1.);}`;
