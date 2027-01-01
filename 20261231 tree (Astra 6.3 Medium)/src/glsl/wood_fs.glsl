// Cherry bark: smooth and banded, rows of pale breathing slits, rougher towards the foot of the trunk. Young shoots are green.
in vec3 vP,vN;in vec4 vW;in float vG;layout(location=0)out vec4 o;
#ifdef IMP
layout(location=1)out vec4 o1;uniform mat3 uIV;
#endif
#ifdef DEPTH
void main(){if(vG<0.)discard;o=vec4(0.);}
#else
float barkH(vec3 q,float s,float old,out float slit){vec2 c=vec2(cos(vW.y),sin(vW.y));float R=max(vW.w,.004);vec3 a=vec3(c*R*7.,s*11.);float band=texture(tN,vec3(c*R*1.6,s*2.6)).r;
 slit=0.;for(int i=0;i<2;i++){float n=i==0?34.:61.;float row=floor(s*n+.6*texture(tN,vec3(c*.06,s*.5)).r),f=fract(s*n+.6*texture(tN,vec3(c*.06,s*.5)).r)-.5;float w=texture(tN,vec3(c*R*3.5+row*.37,row*.173)).a;slit=max(slit,smoothstep(.60,.74,w)*smoothstep(.30,.08,abs(f)));}
 float fine=texture(tN,vec3(c*R*9.,s*30.)).r,crack=smoothstep(.55,.35,texture(tN,vec3(c*R*5.+3.,s*1.7)).g);return .35*band+.12*fine+.32*slit*(1.-old*.4)+old*(.9*crack+.35*texture(tN,a*.55).g);}
void main(){if(vG<0.)discard;vec3 v=normalize(uCam-vP),n=normalize(vN);float s=vW.x,old=smoothstep(.05,.15,vW.w)*smoothstep(2.6,.2,s)*smoothstep(.04,.13,vW.z),sl,s2,s3;float px=length(fwidth(vP)),e=max(.0008,px);float h=barkH(vP,s,old,sl);
 vec3 t=normalize(cross(abs(n.y)>.9?vec3(1,0,0):vec3(0,1,0),n)),b=cross(n,t);float hx=dFdx(h),hy=dFdy(h);vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 gr=sign(det)*(hx*r1+hy*r2);float amp=mix(.0016,.011,old)*smoothstep(.002,.02,vW.w)*smoothstep(.03,.004,px);n=normalize(abs(det)*n-amp*gr);
 float yg=smoothstep(.0065,.0022,vW.z),n1=texture(tN,vP*1.3).r,n2=texture(tN,vP*23.).r;vec3 c=mix(vec3(.115,.070,.052),vec3(.20,.155,.135),smoothstep(.35,.7,n1*.6+h*.4));c=mix(c,vec3(.30,.20,.13),sl*.75);c=mix(c,vec3(.075,.055,.046)*(1.+n2),old*.8);
 float moss=smoothstep(.45,.75,texture(tN,vP*2.1+.3).r+.25*n.y)*smoothstep(2.4,.2,vP.y)*smoothstep(.03,.1,vW.z);c=mix(c,vec3(.055,.085,.018)*(.6+n2),moss*.65);c=mix(c,mix(vec3(.16,.19,.045),vec3(.17,.075,.045),smoothstep(-.2,.7,n.y+n2-.5)),yg);
 float sn=uSnow*smoothstep(.35,.75,n.y+.35*(n2-.5));c=mix(c,vec3(.80,.84,.90),sn);Surf S;S.p=vP;S.n=n;S.alb=c;S.trans=vec3(0.);S.rough=mix(mix(.52,.82,old),.40,yg*.6+uWet*.4);S.f0=.04;S.ao=mix(1.,.55+.45*smoothstep(.2,.6,h),old);S.coat=0.;
#ifdef IMP
 o=vec4(c,1.);o1=vec4(uIV*n*.5+.5,0.);return;
#endif
 o=vec4(lit(S,v),1.);}
#endif
