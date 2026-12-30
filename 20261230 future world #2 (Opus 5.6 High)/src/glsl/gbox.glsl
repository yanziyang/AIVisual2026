flat in vec4 vS,vH;flat in int vM;
vec3 bevel(vec3 l,vec3 n,vec3 h,float px){float bw=min(.022,min(h.x,min(h.y,h.z))*.35);bw=max(bw,0.);vec3 e=smoothstep(h-bw,h,abs(l))*(1.-abs(n))*sign(l);return normalize(n+e*.75*smoothstep(bw*2.5,bw*.3,px));}
void main(){vec3 n=normalize(vLN),l=vL,h=vH.xyz;float px=length(fwidth(vP)),seed=vH.w;vec3 V=normalize(uEye-vP);vec3 al=vS.rgb,e=vec3(0);float ro=.45,me=0.;int m=vM;
 vec3 nb=uCull.x>0.?n:bevel(l,n,h,px);vec3 w=normalize(vN);if(m==4||m==5)nb=n;
 // turn the bevelled local normal into the world by the shortest way: rebuild the rotation from the face normal pair
 vec3 N=w;{vec3 T=dFdx(vP),B=dFdy(vP),Tl=dFdx(vL),Bl=dFdy(vL);mat3 W=mat3(normalize(T),w,normalize(cross(w,T))),L=mat3(normalize(Tl),n,normalize(cross(n,Tl)));if(length(Tl)>1e-7)N=normalize(W*(transpose(L)*nb));}
 vec4 a=tri(vP*.31+seed,w),b=tri(vP*1.9+seed*3.,w);
 if(m==0){ // painted steel: panels, chips, streaks, dust
  float wear=smoothstep(.60,.74,a.r*.5+b.g*.5),edge=1.-sat(dot(nb,n)),st=nz(vec2((vP.x+vP.z)*.9+seed,vP.y*.05)).g;edge=smoothstep(.02,.18,edge)*smoothstep(.40,.60,b.r+.1);
  al*=.65+.6*a.g;al*=mix(.55,1.1,st);al=mix(al,vec3(.10,.045,.022)*(.5+b.b),wear*.7);al=mix(al,vec3(.42,.40,.38),edge*.8);me=edge*.9;ro=mix(vS.w>0.?vS.w:.42,.75,wear);ro=mix(ro,.25,edge);ro+=(b.a-.5)*.25;N=normalize(N+(b.xyz-.5)*.05*smoothstep(.05,.005,px));}
 else if(m==1){float st=nz(vec2((vP.x+vP.z)*.4+seed,vP.y*.03)).r;al*=(.55+.7*a.r)*(.7+.5*b.g)*mix(.6,1.1,st);vec2 q=abs(w.x)>.5?vP.zy:abs(w.y)>.5?vP.xz:vP.xy;vec2 g=abs(fract(q/vec2(3.,1.5))-.5);float j=smoothstep(.490,.497,max(g.x,g.y));al*=1.-.55*j;ro=.8-.3*smoothstep(.55,.35,a.b);N=normalize(N+(b.xyz-.5)*.12*smoothstep(.08,.01,px));}
 else if(m==2){ // platform: dark stone slabs, damp, polished by feet
  vec2 q=vP.xz,g=fract(q/vec2(.85,.85)),id=floor(q/.85);float j=smoothstep(.0+.012+px,.012,min(min(g.x,1.-g.x),min(g.y,1.-g.y))*.85);vec4 c=nz(q*.13+.2),f=nz(q*1.1);float wet=smoothstep(.42,.60,c.r*.7+f.g*.3);al*=(.6+.5*h12(id))*(.7+.6*f.r);al=mix(al,al*.25,j);ro=mix(.34+.18*f.b,.045,wet);ro=mix(ro,.7,j*(1.-wet));N=normalize(N+vec3(f.r-.5,0.,f.g-.5)*mix(.07,.012,wet)+vec3(h12(id)-.5,0,h12(id+9.)-.5)*.012*(1.-wet));al*=1.-.5*wet;
  float yl=smoothstep(.02,.0,abs(abs(vP.x)-1.36)-.09);float dots=smoothstep(.026,.018,length(fract(q*vec2(16.,16.))-.5)/16.);al=mix(al,vec3(.62,.36,.03)*(.4+.6*f.g)*(.75+.5*dots),yl*.9);ro=mix(ro,.5,yl*.8);}
 else if(m==3){float p=power(seed,vP);vec3 q=abs(l)/h;float s=max(q.x*step(h.x,.06),max(q.y*step(h.y,.06),0.));e=vS.rgb*vS.w*p*(1.1-.35*s*s);al=vec3(.05);ro=.3;}
 else if(m==4){if(abs(w.y)<.5){vec2 q=abs(w.x)>.5?vec2(vP.z,vP.y):vec2(vP.x,vP.y);float gl;e=facade(q,seed,vS.w,vP,px,gl,al);al*=.7+.6*a.r;ro=mix(.7,.07+.05*h12(floor(q/3.)),gl);me=0.;if(gl>.5){vec2 id=floor(q/2.5);N=normalize(N+(vec3(h12(id),h12(id+4.),h12(id+9.))-.5)*.02);}}else{al=vec3(.05,.052,.056)*(.6+.8*a.r);ro=.75;}}
 else if(m==5){ // spire: black glass in a fine metal grid
  vec2 q=abs(w.x)>.5?vec2(vP.z,vP.y):vec2(vP.x,vP.y);vec2 c=vec2(1.5,4.),f=fract(q/c),id=floor(q/c);float g=max(smoothstep(.04+px,.04,min(f.x,1.-f.x)),smoothstep(.016+px*.3,.016,min(f.y,1.-f.y)));al=mix(vec3(.010,.014,.018),vec3(.20,.21,.22),g);me=mix(0.,.8,g);ro=mix(.045+.03*h12(id),.35,g);N=normalize(N+(vec3(h12(id),h12(id+4.),h12(id+9.))-.5)*.018*(1.-g));float p=power(1.+.5*h12(id*vec2(1.,3.)),vec3(0.,vP.y,1300.));e=mix(vec3(1.,.62,.28),vec3(.35,.85,1.),step(.6,h12(id+3.)))*step(.62,h12(id+21.))*p*(1.-g)*.9;}
 else if(m==6){float s=step(.5,fract((l.x+l.y+l.z)*2.2));al=mix(vec3(.02),vec3(.75,.40,.03),s)*(.5+.7*b.g);ro=.5;al=mix(al,vec3(.2),smoothstep(.62,.7,b.r));}
 else if(m==7){vec2 q=abs(w.x)>.5?l.zy/h.zy:abs(w.z)>.5?l.xy/h.xy:vec2(0);float p=power(seed,vP);vec2 u=q*.5+.5;float r=h12(floor(u*vec2(3.,9.))+floor(seed*97.)),bar=step(.42,h12(vec2(floor(u.x*26.),floor(u.y*9.))+seed*53.))*step(.18,fract(u.y*9.))*step(.35,r),rim=step(.93,max(abs(q.x),abs(q.y)));e=vS.rgb*vS.w*p*(bar*.8+rim*1.4+.10);al=vec3(.03);ro=.15;}
 emit(al,me,N,clamp(ro,.03,1.),e);}
