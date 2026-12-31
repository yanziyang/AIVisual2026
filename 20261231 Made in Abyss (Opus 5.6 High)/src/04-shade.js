// Light and materials. Physically based shading with five kinds of light: the moon (sun-like, two shadow maps), the fallen star (a point light with a
// shadow cube), up to three small lamps, sky light from above, and the "glow volume": a coarse 3D grid holding the light of all glowing plants.
const TX = {};
// 64^3 tiling noise. rgb = slope, a = value 0..1. Two octaves are baked, the shaders stack more by sampling at several scales.
function bakeNoise() {
  const n = 64, v = new Float32Array(n * n * n), G = (i, j, k, p, s) => { const h = hash(((i % p) + p) % p + s * 91, ((j % p) + p) % p, ((k % p) + p) % p) * 6.2832, z = hash(((i % p) + p) % p, ((j % p) + p) % p + s * 57, ((k % p) + p) % p + 13) * 2 - 1, r = sqrt(1 - z * z); return [r * cos(h), r * sin(h), z]; };
  for (const [p, amp, s] of [[8, 1, 1], [16, .5, 2]]) {
    const g = []; for (let k = 0; k < p; k++) for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) g.push(G(i, j, k, p, s)); const q = n / p, f5 = x => x * x * x * (x * (x * 6 - 15) + 10);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + .5) / q, Y = (y + .5) / q, Z = (z + .5) / q, i = floor(X), j = floor(Y), k = floor(Z), fx = X - i, fy = Y - j, fz = Z - k, u = f5(fx), w = f5(fy), e = f5(fz); let s = 0; for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, d = c >> 2, t = g[((k + d) % p) * p * p + ((j + b) % p) * p + (i + a) % p]; s += (a ? u : 1 - u) * (b ? w : 1 - w) * (d ? e : 1 - e) * (t[0] * (fx - a) + t[1] * (fy - b) + t[2] * (fz - d)); } v[(z * n + y) * n + x] += s * amp; }
  }
  const o = new Float32Array(n * n * n * 4), at = (x, y, z) => v[(((z + n) % n) * n + (y + n) % n) * n + (x + n) % n];
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = ((z * n + y) * n + x) * 4; o[q] = (at(x + 1, y, z) - at(x - 1, y, z)) * 4; o[q + 1] = (at(x, y + 1, z) - at(x, y - 1, z)) * 4; o[q + 2] = (at(x, y, z + 1) - at(x, y, z - 1)) * 4; o[q + 3] = clamp(at(x, y, z) * .85 + .5); }
  TX.noise = tex3(n, n, n, gl.RGBA16F, o, { levels: 7 });
}
const G_COM = `
uniform vec3 uCam,uMoon,uMoonC,uAmbU,uAmbD,uStC,uLo,uLs,uFogA,uRk1,uRk2,uMoss;uniform float uT,uSeed,uWind,uLvK,uPulse,uFogD,uFogY,uFogH,uFogN,uWet,uTopY;uniform vec4 uSt,uPL[3],uWake[8];uniform vec3 uPC[3];uniform mat4 uS[2];uniform int uShOn,uCuOn;
uniform sampler3D tN,tLV,tLD;uniform sampler2DShadow tS0,tS1;uniform samplerCubeShadow tCu;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float rnd(){return h1(gl_FragCoord.xy+vec2(uSeed*7.7,uSeed*3.1));}
float sm1(sampler2DShadow t,vec3 q,float r){float a=rnd()*6.283,s=0.;for(int i=0;i<4;i++){float b=a+float(i)*1.5708;s+=texture(t,vec3(q.xy+vec2(cos(b),sin(b))*r*(.4+.6*float(i&1)),q.z));}return s*.25;}
float moonSh(vec3 p,vec3 n){if(uShOn==0)return 1.;vec3 q=(uS[0]*vec4(p+n*.006,1.)).xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.49))))return sm1(tS0,q-vec3(0,0,.0006),1.8/2048.);q=(uS[1]*vec4(p+n*.35,1.)).xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.495))))return sm1(tS1,q-vec3(0,0,.0012),1.6/2048.);return 1.;}
float moonFog(vec3 p){if(uShOn==0)return 1.;vec3 q=(uS[1]*vec4(p,1.)).xyz*.5+.5;return all(lessThan(abs(q-.5),vec3(.495)))?texture(tS1,q):1.;}
const float CN=.12,CF=420.;
float starSh(vec3 v,float bias){if(uCuOn==0)return 1.;vec3 a=abs(v);float z=max(a.x,max(a.y,a.z))-bias,d=((CF+CN)/(CF-CN)-2.*CF*CN/((CF-CN)*max(z,CN)))*.5+.5;return texture(tCu,vec4(v,d));}
float starSoft(vec3 p,vec3 n){vec3 v=p+n*.03-uSt.xyz;float l=length(v),a=rnd()*6.283,s=0.;vec3 t=normalize(cross(v,vec3(.3,.9,.2))),b=cross(v/l,t);for(int i=0;i<3;i++){float c=a+float(i)*2.094;s+=starSh(v+(t*cos(c)+b*sin(c))*l*.006,.02+l*.012);}return s/3.;}
vec3 ggx(vec3 L,vec3 C,vec3 n,vec3 V,vec3 alb,float ro,float f0,float tr){float nl=dot(n,L),p=max(nl,0.),nv=max(dot(n,V),.04);vec3 h=normalize(L+V);float a=ro*ro,a2=a*a,nh=max(dot(n,h),0.),k=nh*nh*(a2-1.)+1.,D=a2/(3.1416*k*k),fr=f0+(1.-f0)*pow(1.-max(dot(V,h),0.),5.),vis=.5/max(mix(2.*p*nv,p+nv,a),.02);return C*(alb*(p*(1.-tr*.35)+tr*(max(-nl*.75+.25,0.)+.6*pow(max(dot(V,-L),0.),5.)))+min(D*vis*fr,30.)*p);}
vec4 lvAt(vec3 p,out vec3 d){vec3 q=(p-uLo)*uLs;d=texture(tLD,q).xyz;vec4 v=texture(tLV,q);vec3 e=smoothstep(vec3(.5),vec3(.46),abs(q-.5));return v*uLvK*e.x*e.y*e.z;}
// everything that lights a surface. am returns the share of soft light, which the screen-space shading darkens later
vec3 shade(vec3 alb,vec3 n,vec3 p,vec3 V,float ro,float f0,float ao,float tr,out float am){
 vec3 c=vec3(0),a=alb*mix(uAmbD,uAmbU,n.y*.5+.5)*(.25+.75*ao)*ao;vec3 d;vec4 lv=lvAt(p+n*.4,d);float dl=length(d);vec3 dn=d/max(dl,1e-5);float foc=clamp(dl/max(dot(lv.rgb,vec3(.33)),1e-4)*uLvK,0.,1.);
 a+=alb*lv.rgb*mix(1.,max(dot(n,dn)*.75+.25+tr*.3,0.)*1.5,foc)*(.3+.7*ao);vec3 r=reflect(-V,n);float fr=f0+(1.-f0)*pow(1.-max(dot(n,V),0.),5.)*(1.-ro);a+=fr*(1.-ro*.7)*ao*(mix(uAmbD,uAmbU,smoothstep(-.3,.7,r.y))*1.4+lv.rgb*pow(max(dot(r,dn),0.),mix(24.,2.,ro))*mix(5.,1.5,ro)*foc);
 if(uMoonC.b>0.){float s=moonSh(p,n);if(s>0.)c+=ggx(uMoon,uMoonC*s,n,V,alb,ro,f0,tr);}
 if(uSt.w>0.){vec3 v=uSt.xyz-p;float l2=dot(v,v),w=uSt.w*uSt.w;vec3 C=uStC*w/(l2+.02*w*.05+.004);if(max(C.r,C.g)>.0004){vec3 L=v/sqrt(l2);c+=ggx(L,C*starSoft(p,n),n,V,alb,max(ro,.12),f0,tr);}}
 for(int i=0;i<3;i++){if(uPL[i].w<=0.)continue;vec3 v=uPL[i].xyz-p;float l2=dot(v,v),w=uPL[i].w*uPL[i].w;vec3 C=uPC[i]*w/(l2+w*.03);c+=ggx(normalize(v),C,n,V,alb,max(ro,.2),f0,tr);}
 am=dot(a,vec3(.33))/max(dot(a+c,vec3(.33)),1e-6);return a+c;}
// slope of layered noise, for bump mapping
vec4 nz(vec3 p){return texture(tN,p*.125);}
vec3 bump(vec3 n,vec3 g,float k){g-=n*dot(g,n);return normalize(n-g*k);}
float fogDen(vec3 p){float h=exp(-max(p.y-uFogY,0.)/uFogH);float q=nz(p*.045+vec3(uT*.02,-uT*.03,0)).a*.65+nz(p*.16+vec3(0,uT*.05,uT*.02)).a*.35;return uFogD*h*mix(1.,smoothstep(.34,.72,q)*1.9,uFogN);}
float wake(vec3 p,float r){float s=0.;for(int i=0;i<8;i++){vec3 d=p-uWake[i].xyz;s=max(s,uWake[i].w*exp(-dot(d,d)/(r*r)));}return s;}
`;
// ---- one vertex shader for everything solid ----
const V_OBJ = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;
#ifdef INST
layout(location=4)in vec4 iA;layout(location=5)in vec4 iB;
#endif
uniform mat4 uVP,uM;uniform float uFl,uFb,uFs,uLen,uJaw;uniform vec4 uSpine;uniform vec3 uComb;out vec3 vP,vN,vL;out vec4 vC;out vec4 vE;out float vR;out float vG;out float vSh;uniform float uT,uWind,uPulse;uniform vec4 uWake[8];
float wake(vec3 p,float r){float s=0.;for(int i=0;i<8;i++){vec3 d=p-uWake[i].xyz;s=max(s,uWake[i].w*exp(-dot(d,d)/(r*r)));}return s;}`+`
#ifdef SPINE
// long body: a slow wave runs from head (z=0) to tail (z<0). uSpine = phase, height, side, curl
vec3 spine(float z){float s=max(-z,0.),k=smoothstep(0.,60.,s);return vec3(sin(s*.055-uSpine.x)*uSpine.z*k+uSpine.w*s*s*.0035,sin(s*.045-uSpine.x*.8+1.)*uSpine.y*k,z);}
#endif
void main(){vec3 p=aP,n=aN.xyz;vL=aP;vC=aC;vE=aE;vR=0.;vG=aE.z;vSh=0.;
#ifdef WING
 // aP=(span 0..1, 0, chord -1..1), aE.x: 0 fore wing 1 hind wing
 {float s=vL.x*3.,a=uFl-uFb*s*s*.75+(aE.x>.5?-.10:.05);float x=p.x,y=0.;vec2 q=vec2(0);const int K=6;for(int i=0;i<K;i++){float t=(float(i)+.5)/float(K)*s,b=uFl-uFb*t*t*.75;q+=vec2(cos(b),sin(b))*x/float(K);}float cam=.030*sin(clamp(p.z*4.+.9,0.,3.14))*(1.-s*.5);p=vec3(q.x-sin(a)*cam,q.y+cos(a)*cam+(aE.x>.5?-.008:0.),p.z);p.z-=uFs*x*.55;n=vec3(-sin(a),cos(a),-.3*cos(p.z*8.));}
#endif
#ifdef SPINE
 {float w=aE.w;if(w>0.){float a=uJaw*w;vec2 h=vec2(p.y+1.2,p.z+17.);float c=cos(a),s=sin(a);p.y=h.x*c-h.y*s-1.2;p.z=h.x*s+h.y*c-17.;n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
  vec3 a=spine(p.z-.5),b=spine(p.z+.5),t=normalize(b-a),x=normalize(cross(vec3(0,1,0),t)),y=cross(t,x);vec3 o=spine(p.z);
  float sw=aE.y;p.xy+=vec2(sin(uT*1.1+p.y*.35+p.z*.2),cos(uT*.9+p.x*.3)*.6)*sw*2.2;p=o+x*p.x+y*p.y;n=x*n.x+y*n.y+t*n.z;}
#endif
#ifdef FUR
 {float k=(float(gl_InstanceID)+.5)/uLen;vSh=k;float L=aE.x*.085;vec3 f=n+uComb*k*(.75+.5*aE.y);p+=normalize(mix(n,f,.6))*L*k;}
#endif
#ifdef INST
 {float c=cos(iB.x),s=sin(iB.x),d=cos(iB.y),e=sin(iB.y);mat3 R=mat3(c,0,-s,0,1,0,s,0,c)*mat3(1,0,0,0,d,e,0,-e,d);float ph=iA.x*.31+iA.z*.27+iB.z*6.;p*=iA.w;
  p.xz+=uWind*aE.y*iA.w*vec2(sin(uT*1.7+ph+p.y*.5)+.5*sin(uT*4.3+ph*2.),cos(uT*1.3+ph)*.7)*.16;p=R*p+iA.xyz;n=R*n;vR=iB.z;vG=aE.z*iB.w;}
#endif
 vec4 w=uM*vec4(p,1.);vP=w.xyz;vN=mat3(uM)*n;
#ifdef INST
 vG*=max(0.,.55+.45*sin(uT*1.3+iB.z*40.)*.35+uPulse+3.2*wake(iA.xyz+vec3(0,iA.w*.5,0),7.));
#endif
 gl_Position=uVP*w;}`;
const FS = body => `in vec3 vP,vN,vL;in vec4 vC;in vec4 vE;in float vR;in float vG;in float vSh;layout(location=0)out vec4 o;layout(location=1)out vec4 o1;` + G_COM + `uniform mat4 uM;void main(){\n#ifdef SHADOW\n${body.includes('CUT') ? 'CUTS' : ''}\n#endif\n#ifndef SHADOW\nvec3 V=normalize(uCam-vP),n=normalize(vN);float dc=distance(uCam,vP),am=1.;vec3 c=vec3(0),em=vec3(0);\n${body}\no=vec4(c+em,1.);o1=vec4(dc,am*dot(c,vec3(.33))/max(dot(c+em,vec3(.33)),1e-6),0.,0.);\n#endif\n}`;
// material numbers in vE.x: 0 plain, 1 rock, 2 leaf, 3 fungus and petals, 4 crystal, 5 lamp, 6 ember stone, 7 wet pebble
const F_OBJ = FS(`
 int m=int(vE.x*16.+.5);if(dot(n,V)<0.)n=-n;vec3 a=lin(vC.rgb);float ao=vC.a,ro=.75,f0=.04,tr=0.;
 if(m==1){float f=clamp(1.-dc/26.,0.,1.),g=clamp(1.-dc/160.,0.,1.);vec4 A=nz(vP*.22),B=nz(vP*.75+3.),C=nz(vP*2.6),D=nz(vP*8.5),F=nz(vP*27.);float f2=clamp(1.-dc/7.,0.,1.);vec3 q=A.rgb*.36+B.rgb*.50*(.35+.65*g)+C.rgb*.55*g+D.rgb*.50*f+F.rgb*.30*f2;float ck=max(smoothstep(.045,.0,abs(B.a-.5+(D.a-.5)*.12))*.8,smoothstep(.040,.0,abs(C.a-.52))*.6*g);
  float hz_=(A.a-.5)*1.+(B.a-.5)*.7+(C.a-.5)*.5*g;float st=nz(vec3(vP.x*.03,vP.y*.55+A.a*1.6,vP.z*.03)).a,st2=nz(vec3(vP.x*.05+9.,vP.y*2.4+B.a,vP.z*.05)).a;
  vec3 b=bump(n,q,.62);b=normalize(b+vec3(0,(st2-.5)*1.1*g,0));a=mix(uRk1,uRk2,smoothstep(.36,.64,st+(B.a-.5)*.35))*(.62+.76*smoothstep(.25,.75,C.a*.5+B.a*.5))*(.65+.7*st2)*(1.-.62*ck)*(.75+.5*mix(.5,D.a,f))*vC.rgb;ao*=1.-.45*ck;ro=.82-.25*smoothstep(.5,.7,st2);
  float mo=smoothstep(.30,.62,b.y+hz_*.75+vE.z*.8-.42)*smoothstep(.02,.3,vE.z);if(mo>0.){vec4 E=nz(vP*5.+7.);vec3 gm=uMoss*(.45+1.1*E.a)*mix(vec3(1.),vec3(1.35,1.15,.55),smoothstep(.45,.7,A.a));a=mix(a,gm,mo);ro=mix(ro,.95,mo);b=normalize(mix(b,bump(n,E.rgb*.8+D.rgb*f,.8),mo));a*=1.+mo*.8*pow(1.-max(dot(n,V),0.),3.);}
  if(dc>150.){float fr=smoothstep(150.,500.,dc);vec4 L=nz(vP*vec3(.022,.03,.022)),K=nz(vP*vec3(.007,.010,.007)+5.);b=normalize(mix(b,bump(n,L.rgb*.8+K.rgb*.6,.9),fr));a*=mix(1.,.35+1.2*L.a*K.a*1.6,fr);float sn=smoothstep(.50,.72,b.y+(L.a-.5)*.6)*smoothstep(90.,260.,vP.y)*fr;a=mix(a,vec3(.62,.68,.78),sn);ro=mix(ro,.95,fr);}
  float wt=max(vE.y,uWet*smoothstep(.45,.7,nz(vec3(vP.x*.35,vP.y*.04,vP.z*.35)).a))*(1.-mo*.7);a*=1.-.45*wt;ro=mix(ro,.20+.25*C.a,wt);f0=mix(.04,.05,wt);ao*=.55+.45*smoothstep(-.35,.25,hz_);float rv=smoothstep(.75,.95,vE.y)*smoothstep(.80,.95,n.y);if(rv>0.){vec4 w1=nz(vec3(vP.x*1.3,uT*1.1,vP.z*1.3)),w2=nz(vec3(vP.x*4.,uT*2.+3.,vP.z*4.));b=normalize(mix(b,normalize(vec3(0,1,0)+vec3(w1.r,0,w1.b)*.10+vec3(w2.r,0,w2.b)*.07),rv));a=mix(a,vec3(.012,.022,.03)+.25*smoothstep(.62,.8,w1.a*.5+w2.a*.5),rv);ro=mix(ro,.12,rv);f0=mix(f0,.06,rv);}n=b;}
 else if(m==2){vec4 B=nz(vP*2.3+vR*9.);a*=.7+.6*B.a;a=mix(a,a*vec3(1.5,1.1,.5),step(.6,vR)*.5);ro=.5;tr=.65;n=bump(n,B.rgb,.15);}
 else if(m==3){vec4 B=nz(vL*vec3(6.,3.,6.)+vR*17.),C=nz(vP*1.7);a*=.75+.5*B.a;a=mix(a,a.zxy,vR*.35);ro=.38;tr=.8;n=bump(n,B.rgb,.10);em=a*a*vG*2.6*(.45+.95*C.a)+a*vG*.35;}
 else if(m==4){vec3 h=vec3(vR,fract(vR*7.),fract(vR*13.));vec4 I=nz((vL-V*.35)*vec3(3.,1.,3.)+vR*31.),J=nz((vL-V*.9)*vec3(5.,1.6,5.)+vR*11.);float fr=pow(1.-max(dot(n,V),0.),3.);vec3 t=normalize(cross(n,vec3(.2,1.,.1)));n=bump(n,nz(vP*.9).rgb,.06);
  vec3 dv=.5+.5*cos(6.283*(vec3(0.,.33,.67)+I.a*1.4+dot(n,V)*.9+vR));a=mix(a,a*dv*2.,.35);ro=.07;f0=.12;tr=.95;float hh=clamp(vL.y,0.,1.);em=a*a*vG*(.10+5.*pow(I.a,5.)+1.6*(1.-hh)*(1.-hh)+1.1*fr)+a*vG*2.2*smoothstep(.63,.70,J.a);a*=.20+.55*J.a;ao=1.;}
 else if(m==5){em=a*vG*14.;a*=.3;}
 else if(m==7){a*=.6+.7*nz(vP*4.).a;ro=.25;}
 c=shade(a,n,vP,V,ro,f0,ao,tr,am);
 if(m==4&&uSt.w>0.){vec3 v=uSt.xyz-vP;float w=uSt.w*uSt.w;vec3 rl=refract(-V,n,.66);em+=a*uStC*w/(dot(v,v)+w*.01)*(pow(max(dot(rl,normalize(v)),0.),6.)*3.+.35);}`);
// plush fur drawn as many thin shells; a hair is a column of noise that gets thinner towards the tip
const F_FUR = FS(`
 float k=vSh;vec4 A=nz(vL*760.),B=nz(vL*170.+3.);float hr=A.a*.80+B.a*.32-.06;if(k>.03&&hr<.36+.40*k)discard;
 vec3 a=lin(vC.rgb)*(.80+.45*B.a)*mix(.60,1.12,pow(k,.8));vec3 T=normalize(n+(A.rgb-.0)*.25+vec3(0,-.2,0));n=normalize(n+A.rgb*.35);c=shade(a,n,vP,V,.72,.03,mix(.6,1.,k)*vC.a,.85,am);
 float rim=pow(1.-max(dot(normalize(vN),V),0.),2.5)*k;vec3 d_;vec3 lv=lvAt(vP,d_).rgb;c+=a*rim*(uAmbU*1.2+lv*.9);em=a*uPulse_*(.35+k)*.8;`).replace('uniform mat4 uM;', 'uniform mat4 uM;uniform float uPulse_;');
const F_WING = FS(`
 if(dot(n,V)<0.)n=-n;float s=vL.x*3.,z=vL.z*3.,e=vE.y,hind=step(.5,vE.x);vec4 A=nz(vec3(s*7.,z*7.,2.+hind)),B=nz(vec3(s*46.,z*30.,5.));if(e<.10*B.a+.02*A.a)discard;
 vec3 rose=lin(vec3(.96,.42,.55)),cream=lin(vec3(1.,.90,.60)),deep=lin(vec3(.70,.16,.36));float r=length(vec2(s,z*.8));float w=(A.a-.5)*.16;
 vec3 a=mix(cream,rose,smoothstep(.20,.32,r+w));a=mix(a,cream,smoothstep(.10,.03,abs(r+w-.66)));a=mix(a,deep,smoothstep(.10,.02,abs(r+w-.80))*.7);a=mix(a,cream,smoothstep(.16,.05,e));
 vec2 q=vec2(s-(hind>.5?.52:.56),z-(hind>.5?-.30:.02))*vec2(1.,1.15);float d=length(q)+w*.12;vec3 eye=lin(vec3(1.,.82,.42));a=mix(a,deep*.5,smoothstep(.125,.115,d));a=mix(a,eye,smoothstep(.092,.082,d));a=mix(a,vec3(.03,.012,.05),smoothstep(.055,.045,d));
 float ang=atan(z+.10*hind,s+.12),v=abs(fract(ang*3.6)-.5);a*=1.-.35*smoothstep(.06,.0,v)*smoothstep(.1,.3,r);a*=.78+.45*B.a;n=bump(n,B.rgb,.25);
 c=shade(a,n,vP,V,.6,.04,.75+.25*smoothstep(0.,.3,r),1.,am);em=(eye*smoothstep(.092,.06,d)*smoothstep(.04,.055,d)*2.2+a*.18)*uPulse_;`).replace('uniform mat4 uM;', 'uniform mat4 uM;uniform float uPulse_;');
// big wet eyes: a dark ball under a clear dome, with an iris that catches the light opposite the highlight
const F_EYE = FS(`
 vec3 l=normalize(vL),g=normalize(uLook);float d=acos(clamp(dot(l,g),-1.,1.));vec3 x=normalize(cross(vec3(0,1,0),g)),y=cross(g,x);vec2 q=vec2(dot(l,x),dot(l,y));float a_=atan(q.y,q.x),fb=nz(vec3(cos(a_)*7.,sin(a_)*7.,d*2.5)).a;float ir=uIris.w,pu=ir*uPup;
 vec3 iris=uIris.rgb*(.35+1.3*fb)*(.45+1.2*smoothstep(.5,-.9,q.y/ir));vec3 a=mix(iris,vec3(.004,.003,.006),smoothstep(pu+.05,pu-.02,d));a=mix(a,uScl,smoothstep(ir-.05,ir+.03,d));a*=1.-.7*smoothstep(.10,.0,abs(d-ir));
 c=shade(a,n,vP,V,.55,.0,vC.a,.2,am);em=iris*smoothstep(pu-.02,pu+.06,d)*smoothstep(ir+.02,ir-.06,d)*uGl;vec3 r=reflect(-V,n);float fr=.05+.95*pow(1.-max(dot(n,V),0.),5.);
 vec3 rf=mix(uAmbD,uAmbU,smoothstep(-.2,.6,r.y))*2.;vec3 d_;vec4 lv=lvAt(vP+n*.1,d_);rf+=lv.rgb*pow(max(dot(r,normalize(d_+1e-5)),0.),8.)*5.;em+=rf*fr;
 em+=uKeyC*(smoothstep(.955,.975,dot(r,normalize(uKeyD)))+.35*smoothstep(.985,.992,dot(r,normalize(uKeyD*vec3(-.8,-.5,1.)))));if(uSt.w>0.){vec3 L=normalize(uSt.xyz-vP);em+=min(uStC*uSt.w,vec3(3.))*(smoothstep(.93,.97,dot(r,L))*1.6+.25*pow(max(dot(r,L),0.),8.));}`).replace('uniform mat4 uM;', 'uniform mat4 uM;uniform vec3 uLook,uScl,uKeyC,uKeyD;uniform vec4 uIris;uniform float uPup,uGl;');
// the giant: pale, damp, a little see-through, with rows of light spots and feathery gills
const F_OLM = FS(`
 if(dot(n,V)<0.)n=-n;int m=int(vE.x*16.+.5);vec4 A=nz(vL*.45),B=nz(vL*1.7+5.),C=nz(vL*6.);vec3 a=lin(vC.rgb);float tr=.55,ro=.34,g=clamp(1.-dc/70.,0.,1.);float ph=.55+.45*sin(uT*1.6+vL.z*.16);
 if(m==0){a*=.62+.75*B.a;a=mix(a,a*vec3(1.05,.55,.55),smoothstep(.48,.72,A.a)*.7);n=bump(n,B.rgb*.5+C.rgb*.6*g,.32);
  vec2 q=vec2(vL.z*.42,atan(vL.y+.5,abs(vL.x))*4.);vec2 id=floor(q),f=fract(q)-.5;float h=h1(id+7.),sp=smoothstep(.20*h+.10,.03,length(f-vec2(h-.5,fract(h*9.)-.5)*.5))*step(.55,h)*smoothstep(-1.4,.1,vL.y);em=uOG*sp*ph*2.6*step(vL.z,-3.)*smoothstep(.35,.6,vC.g);}
 else if(m==1){a*=.7+.6*B.a;tr=1.;float tip=vE.z;em=uOG*(.12+1.7*tip*tip)*(.5+.6*ph)+a*uOG*.5;}
 else {a*=.6+.6*B.a;ro=.2;tr=.8;em=a*uOG*.12;}
 c=shade(a,n,vP,V,ro,.045,vC.a,tr,am);float fr=pow(1.-max(dot(n,V),0.),3.);c+=a*fr*uAmbU*1.5;`).replace('uniform mat4 uM;', 'uniform mat4 uM;uniform vec3 uOG;');
// the star: a cold cinder with light in its cracks (uHeat 0..1), later pure fire
const F_STAR = FS(`
 vec4 A=nz(vL*22.),B=nz(vL*60.+uT*.15);vec3 q=vL*15.+A.rgb*.16+nz(vL*9.+4.).rgb*.30;vec3 id=floor(q),f=fract(q);float d1=9.,d2=9.;for(int i=0;i<27;i++){vec3 g=vec3(i%3,(i/3)%3,i/9)-1.;vec3 c_=id+g;vec3 r=g+vec3(h13(c_),h13(c_+17.),h13(c_+41.))*.8+.1-f;float e=dot(r,r);if(e<d1){d2=d1;d1=e;}else d2=min(d2,e);}
 float cr=smoothstep((.085+.11*uHeat)*(.35+1.3*A.a),.0,sqrt(d2)-sqrt(d1)+(B.a-.5)*.10);vec3 a=vec3(.055,.045,.05)*(.5+A.a);n=bump(n,A.rgb+B.rgb*.5,.5);c=shade(a,n,vP,V,.45,.06,1.,0.,am);vec3 hot=mix(vec3(1.,.30,.05),vec3(1.,.78,.42),uHeat);em=hot*cr*uGlow_*7.;float burn=smoothstep(.8,1.,uHeat);em=mix(em,vec3(1.,.80,.48)*(16.+10.*B.a),burn);`).replace('uniform mat4 uM;', 'uniform mat4 uM;uniform float uHeat,uGlow_;');
const F_DEPTH = `in float vSh;void main(){}`;
