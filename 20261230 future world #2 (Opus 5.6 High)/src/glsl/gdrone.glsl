in vec4 vE;flat in float vMt;uniform sampler2D uDecal;uniform int uPart;uniform vec4 uFace;
// a face made of light: eyes as soft shapes. uEyeS: brightness, openness, joy, focus. uEyeL: look x, look y, blink, wide
vec3 eyes(vec2 p){vec3 c=vec3(0);float px=.0012;for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 q=p-vec2(s*.080+uEyeL.x*.022,.002+uEyeL.y*.014);float op=max(uEyeS.y*(1.-uEyeL.z),.05),W=.030*(1.+.18*uEyeL.w),H=.040*op*(1.+.25*uEyeL.w);
 vec2 k=abs(q)-vec2(W,H)+min(W,H)*.85;float d=length(max(k,0.))+min(max(k.x,k.y),0.)-min(W,H)*.85;
 // determined: the lid comes down on the inside. happy: the lower half is cut away by a circle
 d=max(d,(q.y-H*.55-s*q.x*.75)*.8*step(.01,uEyeS.w)-(1.-uEyeS.w)*.05);float hp=.040-length(q-vec2(0.,-.040+.014))+.012;d=mix(d,max(length(q-vec2(0.,-.012))-.034,.026-length((q-vec2(0.,-.026))*vec2(.86,1.))),uEyeS.z);
 float f=smoothstep(px,-px,d);vec2 g=abs(fract(p/.0052)-.5);float dot=.55+.45*smoothstep(.48,.34,max(g.x,g.y));vec2 pq=q-vec2(uEyeL.x,uEyeL.y)*.007;float pu=smoothstep(.0145,.0125,length(pq))*(1.-uEyeS.z);float gl=smoothstep(.0058,.0045,length(pq-vec2(.0055,.0065)))*(1.-uEyeS.z)+.7*smoothstep(.003,.002,length(pq+vec2(.005,.005)))*(1.-uEyeS.z);float ir=smoothstep(.021,.019,length(pq))*(1.-uEyeS.z);vec3 b=mix(vec3(.26,.86,1.),vec3(.03,.36,.62),ir);b=mix(b,vec3(.002,.012,.03),pu);b=mix(b,vec3(.9,1.,1.),gl);
 c+=b*f*dot*(1.+.5*smoothstep(-.012,0.,d));c+=vec3(.25,.65,.8)*exp(-max(d,0.)*85.)*.10;}return c*uEyeS.x;}
void main(){vec3 n=normalize(vLN),N=normalize(vN),V=normalize(uEye-vP),l=vL;if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);int m=int(vMt*8.);
 // round edges between two materials are cut here by formula, finer than the triangles
 if(uPart==0){float rc=length(vec2(l.x,l.y+.178));if(rc<.0595&&abs(l.z+.005)>.112)m=rc<.0455?5:2;if((m==2||m==3)&&l.z>.16&&l.y<-.07)m=length(l.xy-vec2(0.,-.1))<.0098?3:2;}
 float cv=(vE.y-.25)/.22,ao=1.-vE.z,px=length(fwidth(vL));vec3 al=vec3(.05),e=vec3(0);float ro=.4,me=0.;
 vec3 p=l+float(uPart)*3.7;vec4 a=tri(p*1.9,n),b=tri(p*9.,n),c=tri(p*31.,n);float grime=sat(vE.z*1.5)*(.6+.8*a.g);
 if(m==0||m==7){ // enamel over primer over metal
  vec3 base=m==0?vec3(.98,.205,.008):vec3(.74,.71,.64);al=base*(.88+.24*a.r);ro=.13+.10*b.g+.10*a.b;
  if(uPart==0){vec2 t=l.xz/vec2(.5,.44)+.5;vec4 d=n.y>.55?texture(uDecal,vec2(t.x*.5,t.y*.5)):abs(n.x)>.6?texture(uDecal,vec2(.5+(l.z*-sign(n.x)/.44+.5)*.5,(l.y/.30+.5)*.5)):n.z<-.5?texture(uDecal,vec2((.5+l.x/.5)*.5,.5+(l.y/.30+.5)*.5)):vec4(0);if(m==0){float k=d.a*smoothstep(.70,.55,b.r*.6+c.g*.4);al=mix(al,d.rgb*d.rgb,k);ro=mix(ro,.42,k);}}
  float scr=smoothstep(.70,.735,nz(vec2(dot(l,vec3(2.1,5.,1.3)),dot(l,vec3(-.35,.2,.42)))*vec2(1.,7.)).r)*smoothstep(.45,.65,a.g);
  float ch=smoothstep(.70,1.05,cv*.80+(c.r-.5)*1.3+(b.b-.5)*1.5);ch=max(ch,smoothstep(.80,.82,b.a*.62+a.a*.38)*.9);vec3 under=mix(vec3(.055,.05,.05),vec3(.50,.48,.46),smoothstep(.35,.8,ch+.25*(c.g-.5)));al=mix(al,under,ch);me=ch*.75;ro=mix(ro,.36,ch);al=mix(al,al*.45+.03,scr*.7);ro+=scr*.2;}
 else if(m==1){al=vec3(.020,.021,.023)*(.7+.7*b.g);ro=.38+.22*b.r;float ch=smoothstep(.75,1.25,cv*.8+(c.r-.5)*1.4);al=mix(al,vec3(.22,.21,.20),ch*.7);me=ch*.6;}
 else if(m==2){al=vec3(.50,.48,.46)*(.7+.5*b.r);me=1.;ro=.24+.22*b.g;}
 else if(m==3){al=vec3(.003);ro=.035+.05*smoothstep(.5,.75,b.r)*smoothstep(.45,.6,a.b);if(uPart==0&&l.z>.12&&l.y>-.07){vec2 q=vec2(l.x,l.y-.012);e=eyes(q)*1.55;float st=step(abs(q.y+.050),.0022)*step(abs(q.x),.030)*step(.3,fract(q.x*160.));e+=vec3(.6,.9,1.)*st*.6*uEyeS.x;}}
 else if(m==4){vec3 k=uPart==0?vec3(1.,.07,.02)*uFace.x:vec3(.2,.85,1.)*uFace.y;e=k*6.;al=vec3(.05,.01,.01);ro=.25;}
 else if(m==5){float r=length(vec2(l.x,l.y+.178)),fz=l.z+.005;vec4 q=nz(vec2(atan(l.x,l.y+.178)*.32+uTime*.10,fz*1.4-uTime*.35)),q2=nz(vec2(atan(l.x,l.y+.178)*.32-uTime*.07,fz*3.1+uTime*.21));float pl=q.r*.6+q2.g*.4,fr=pow(sat(dot(N,V)),1.6);vec3 cc=mix(vec3(.02,.42,.62),vec3(.35,1.,1.),smoothstep(.35,.7,pl));e=cc*uCellK*(.45+3.6*fr*(.35+pl*pl*1.9));if(abs(n.z)>.8)e=vec3(.25,1.,1.)*uCellK*(1.6*smoothstep(.040,.0,r)+1.8*smoothstep(.0035,.001,abs(r-.030))+.25);al=vec3(.02,.05,.06);ro=.05;}
 else{al=vec3(.016)*(.8+.6*b.g);ro=.62;}
 if(m!=3&&m!=5&&m!=4){al*=mix(1.,.42,sat(grime)*.8);al=mix(al,vec3(.10,.085,.07)*(.5+a.r),smoothstep(.45,.85,a.b*.6+vE.z*.7)*.16);ro=mix(ro,.7,sat(grime)*.5);al*=.35+.65*ao;OCC=mix(1.,ao*ao*ao,.96);N=normalize(N+(b.xyz-.5)*.028+(c.xyz-.5)*.022*smoothstep(.0016,.0004,px));}
 if(uPart==9){al=vec3(.02);ro=.4;if(l.y>uFace.z){e=vec3(1.,.55,.25)*uFace.w;al=vec3(.5,.3,.2);}}
 emit(al,me,N,clamp(ro,.03,1.),e);}
