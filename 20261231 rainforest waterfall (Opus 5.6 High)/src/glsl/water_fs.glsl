// Pool, stream and the river above, found by following the ray into a layer of waves. Reads the finished picture of everything solid.
in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tL;uniform mat3 uRay;uniform mat4 uVPs;uniform float uRiverY;uniform vec4 uSplash[4];
float RX(float z){return 5.*sin(z*.045)*smoothstep(-6.,-30.,z);}
float SX(float z){return 7.*sin((z-30.)*.05)*smoothstep(28.,48.,z);}
float gFar=0.;   // how blurred the fine waves are at this distance
float ring(vec2 p){return length(vec2(max(abs(p.x)-6.,0.),p.y-8.));}
float waveH(vec2 p,bool top,out float rough){float h=0.;vec4 a,b,c;
 if(top){float s=smoothstep(-14.,0.,p.y);vec2 q=p-vec2(0.,uT*mix(1.5,3.4,s));q.x-=RX(p.y);a=textureLod(tN3,vec3(q*vec2(.10,.045),uT*.05),0.);b=textureLod(tN3,vec3(q*vec2(.34,.15),uT*.09),0.);c=textureLod(tN3,vec3(q*vec2(1.1,.55),uT*.2),0.);rough=.8;return (a.r-.5)*.30+(b.r-.5)*.16+(c.r-.5)*.045-.42*smoothstep(-2.4,.4,p.y);}
 float r=ring(p),k=exp(-r/9.),st=smoothstep(26.,40.,p.y);vec2 dir=mix(normalize(p-vec2(clamp(p.x,-6.,6.),7.5)+.001),vec2(0.,1.),st);vec2 q=p-dir*uT*mix(.9,1.3,st);
 a=textureLod(tN3,vec3(q*.085,uT*.045),0.);vec2 q2=mat2(.8,.6,-.6,.8)*q,q3=mat2(.28,.96,-.96,.28)*q;b=textureLod(tN3,vec3(q2*.26+.3,uT*.085),max(gFar-4.,0.));c=textureLod(tN3,vec3(q3*.85+.6,uT*.19),max(gFar-2.3,0.));vec4 e=textureLod(tN3,vec3(q2*2.4+.1,uT*.32),max(gFar-.8,0.));
 float A=mix(.055,.030,st)+.80*k;rough=k;h=(a.r-.5)*.55*A+(b.r-.5)*.34*A+(c.r-.5)*.10*(.22+A)*1.1+(e.r-.5)*.030*(.30+A);h+=.10*k*sin(r*1.9-uT*4.2+a.r*5.)*exp(-r*.05)+.012*sin(r*3.3-uT*5.+b.r*5.)*exp(-r*.07);
 for(int i=0;i<4;i++){float t=uT-uSplash[i].z;if(t>0.&&t<5.&&uSplash[i].w>0.){float x=length(p-uSplash[i].xy),f=x-1.9*t;h+=uSplash[i].w*.09*sin(f*9.)*exp(-f*f*3.)*exp(-t*.9);}}
 return h;}
float ggx(float r,float h){float a=r*r;a*=a;float d=h*h*(a-1.)+1.;return a/(PI*d*d);}
bool surface(vec4 L,vec3 rd,bool top){float Y=top?uRiverY:0.;if(uCam.y<Y+.02)return false;
 float A=top?.45:.42;if(rd.y>-1e-4&&uCam.y>Y+A)return false;float t0=max((uCam.y-Y-A)/-rd.y,0.),t1=(uCam.y-Y+A)/max(-rd.y,1e-4);if(t0>L.a||t0>420.)return false;t1=min(t1,t0+60.);gFar=log2(max(t0*t0*.0022/max(-rd.y*t0,.3)*.9,.02)*18.);
 float rg,t=t0,dt=(t1-t0)/14.,pv=0.;bool hit=false;for(int i=0;i<=14;i++){vec3 p=uCam+rd*t;float g=p.y-Y-waveH(p.xz,top,rg);if(g<0.){float a=t-dt,b=t;for(int k=0;k<5;k++){float m=.5*(a+b);vec3 q=uCam+rd*m;if(q.y-Y-waveH(q.xz,top,rg)<0.)b=m;else a=m;}t=.5*(a+b);hit=true;break;}t+=dt;}
 if(!hit)t=(uCam.y-Y)/max(-rd.y,1e-4);if(t>L.a)return false;vec3 P=uCam+rd*t;
 if(top){if(P.z>.55||abs(P.x-RX(P.z))>11.||P.z<-140.)return false;}else if(P.z<-1.5||P.z>153.||abs(P.x)>30.)return false;
 float e=clamp(t*.0022,.018,.5),rr;float h0=waveH(P.xz,top,rg),hx=waveH(P.xz+vec2(e,0.),top,rr),hz=waveH(P.xz+vec2(0.,e),top,rr);vec3 N=normalize(vec3(h0-hx,e,h0-hz));
 if(dot(N,-rd)<.02)N=normalize(N-rd*(.03+dot(N,rd)));
 float j=fract(ign(gl_FragCoord.xy)+uSeed*.618),sh=shadeSun(P,vec3(0,1,0),j);vec3 am=ambient(P+vec3(0.,.4,0.),vec3(0,1,0));
 // what lies below, seen through the bent surface
 vec2 off=N.xz*vec2(1.,-.6)*min(.05,.9/t)*vec2(1.,1.777);vec4 B=textureLod(tL,uv+off,0.);if(B.a<t)B=L;float th=max(B.a-t,0.);
 vec3 ab=exp(-th*vec3(.62,.20,.24)*(top?.7:1.));float turb=top?.25:.35+.5*rg;vec3 body=vec3(.030,.120,.098)*(uSunC*sh*.17*max(uSun.y,0.)+am*.55)*(1.+turb*2.);vec3 c=B.rgb*ab+body*(1.-ab.g);
 // mirror: the picture itself where possible, the falls again in rough, else the sky the place can see
 vec3 R=reflect(rd,N);R.y=max(R.y,.015);R=normalize(R);float F=.02+.98*pow(1.-max(dot(N,-rd),0.),5.);
 vec4 v=vis(P+vec3(0.,1.5,0.)+R*2.);vec3 rc=skyTint(R)*uAmb*sat(v.x*1.05+dot(v.yzw,R)*2.3)+bounceAt(P+R*7.)*.55;
 {float s=.35+.3*j;for(int i=0;i<18;i++){vec3 q=P+R*s;vec4 k=uVPs*vec4(q,1.);if(k.w<.1)break;vec2 u=k.xy/k.w*.5+.5;if(any(greaterThan(abs(u-.5),vec2(.498))))break;float z=textureLod(tL,u,0.).a,dq=length(q-uCam);if(z<dq){if(dq-z<s*.35+.5){float ed=smoothstep(.5,.42,abs(u.x-.5))*smoothstep(.5,.44,abs(u.y-.5));rc=mix(rc,min(textureLod(tL,u,0.).rgb,vec3(20.)),ed);}break;}s*=1.33;}}
 if(!top){float dd;vec4 f=falls(P,R,90.,j,11,1.5,dd);rc=rc*f.a+f.rgb;}
 c=mix(c,rc,F);vec3 H=normalize(uSun-rd);c+=uSunC*sh*min(ggx(mix(.11,.26,sat(gFar*.12)),max(dot(N,H),0.))*(.02+.98*pow(1.-max(dot(H,-rd),0.),5.))*.25,30.);
 // foam
 float fm;if(top){vec2 q=P.xz-vec2(RX(P.z),uT*mix(1.5,3.4,smoothstep(-14.,0.,P.z)));vec4 n=texture(tN3,vec3(q*vec2(.19,.05),uT*.02)),m=texture(tN3,vec3(q*vec2(.8,.26),uT*.05));float x=abs(P.x-RX(P.z));fm=smoothstep(.58,.80,n.g*.55+m.g*.35+.18*smoothstep(5.,8.5,x)+.30*smoothstep(-5.,.3,P.z)+.10*m.r);}
 else{float r=ring(P.xz),st=smoothstep(26.,40.,P.z);vec2 dir=mix(normalize(P.xz-vec2(clamp(P.x,-6.,6.),7.5)+.001),vec2(0.,1.),st);float ph=fract(uT*.14),p2=fract(uT*.14+.5),w=abs(ph*2.-1.);vec2 qa=P.xz-dir*(ph-.5)*6.5,qb=P.xz-dir*(p2-.5)*6.5+31.;
  float a=mix(texture(tN3,vec3(qa*.10,uT*.03)).g*.5+texture(tN3,vec3(qa*.37,uT*.06)).g*.5,texture(tN3,vec3(qb*.10,uT*.03)).g*.5+texture(tN3,vec3(qb*.37,uT*.06)).g*.5,w);float f2=texture(tN3,vec3(P.xz*1.4,uT*.25)).g;
  float k=.92*exp(-r/6.5)+.16*exp(-r/22.)+.05*st*smoothstep(3.2,4.6,abs(P.x-SX(P.z)));fm=smoothstep(.76,.98,a*.82+f2*.18+k*.75);fm=max(fm,smoothstep(3.,1.,r));}
 float edge=smoothstep(.16,0.,th)*.35;fm=max(fm,edge*smoothstep(.4,.7,vn3(vec3(P.xz*5.,uT))));
 vec3 fc=vec3(.86,.90,.91)*(uSunC*sh*max(dot(normalize(N+vec3(0.,.6,0.)),uSun),0.)*.34+am*.95);c=mix(c,fc,fm*.93);
 o=vec4(c,t);return true;}
void main(){vec4 L=texelFetch(tL,ivec2(gl_FragCoord.xy),0);o=L;vec3 rd=normalize(uRay*vec3(uv*2.-1.,1.));if(uCam.y>uRiverY-.4&&surface(L,rd,true))return;surface(L,rd,false);}
