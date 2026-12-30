in vec4 vE;uniform vec4 uCar;uniform float uVelZ,uHeadK;
// uCar: seed, light, which way the nose points, 1 if it has a nose.  Windows are holes: the room behind is found by following the view ray into a box.
float person(vec2 q,float s){float b=length(max(abs(q-vec2(0.,.42))-vec2(.17,.40),0.))-.06,h=length(q-vec2(.01*s,1.10))-.115;return min(b,h);}
vec3 room(vec3 p,vec3 d,float sd,out float al){ // p on the glass, x inwards positive
 vec3 lo=vec3(0.,-.15,-9.6),hi=vec3(2.7,2.32,9.6),id=1./d;vec3 t3=max((lo-p)*id,(hi-p)*id);t3.x=(hi.x-p.x)*id.x;float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+d*t;vec3 c;vec3 L=uCar.w>1.5||uCar.z<0.?vec3(.50,.80,1.):vec3(1.,.72,.42);
 if(t==t3.y){if(d.y>0.){float s=smoothstep(.10,.07,abs(abs(q.x-1.35)-.55));c=mix(vec3(.55,.5,.44)*.38,vec3(1.,.90,.76)*7.0,s);}else c=vec3(.10,.085,.075)*(.7+.5*nz(q.xz).r);}
 else if(t==t3.x){float dr;float w=bandWin(q.z,q.y,.02,dr);c=mix(vec3(.60,.52,.44)*(q.y<.75?.16:.40),vec3(.05,.04,.045),w);}else c=vec3(.40,.36,.32);
 // seats and people on two planes; hand rails
 for(int k=0;k<2;k++){float tx=(k==0?.55:1.95)*id.x-p.x*id.x;if(tx<t&&tx>0.){vec3 r=p+d*tx;float cell=floor(r.z/.78),h=h12(vec2(cell,float(k)*7.+sd*31.));vec2 u=vec2(r.z-(cell+.5)*.78,r.y);bool near=abs(abs((cell+.5)*.78)-5.2)<1.1;float sb=near?9.:max(abs(u.x)-.30,abs(u.y-.42)-.52);
   float pe=9.;if(h>.42){float sit=near?.15:step(.72,h);float tall=.82+.22*h11(h*77.);pe=person(vec2(u.x+(h-.7)*.2,(u.y-(sit>.5?.05:-.12))/tall),h)*tall;}
   if(pe<0.){vec3 cl=mix(vec3(.10,.09,.10),h32(vec2(h*91.,3.))*vec3(.34,.22,.20),.5);c=cl*(.35+.9*smoothstep(.2,1.5,u.y));if(u.y>1.02*(.8)+.0)c=mix(c,vec3(.36,.20,.13),.6);t=tx;}else if(sb<0.){c=vec3(.20,.045,.03)*(.45+.6*sat(u.y));t=tx;}}}
 float tr=(1.25-p.x)*id.x;if(tr<t&&tr>0.){vec3 r=p+d*tr;if(abs(r.y-2.02)<.017||abs(fract(r.z/1.95)-.5)*1.95<.018)c=vec3(1.,.85,.6)*.9;}
 float f=1./(1.+.10*t*t);al=1.;return c*L*(.45+.75*f);}
void main(){vec3 l=vL,n=normalize(vLN),N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;
 // the pattern slides by the distance covered during this sub-frame: smooth streaks instead of separate copies
 float slide=uVelZ*(ign(gl_FragCoord.xy+uJ*7.7)-.5);l.z+=slide;float px=length(fwidth(vL)),y=vP.y,sd=uCar.x,nose=uCar.w*smoothstep(4.6,5.4,l.z);
 vec4 a=tri(vec3(l.x,l.y,l.z)*.23+sd,n),b=tri(l*1.7+sd,n);vec3 al=vec3(.13,.14,.155)*(.70+.5*a.g),e=vec3(0);float ro=.24+.14*b.r,me=.55;
 bool side=abs(n.x)>.55;float dr=0.,w=side?bandWin(l.z,y,px*.7,dr):0.;w*=1.-nose;
 if(side){float gap=smoothstep(.012+px,.004,abs(abs(abs(l.z)-5.2)-.86))+smoothstep(.010+px,.003,abs(abs(l.z)-5.2));gap*=step(-.2,y)*step(y,2.1);al*=1.-.8*sat(gap);float pn=smoothstep(.008+px,.002,abs(fract(l.z/3.25)-.5)*3.25-0.)*(1.-dr);al*=1.-.5*pn;al=mix(al,al*vec3(.30,.31,.34),step(y,.35)*.7);al=mix(al,vec3(.80,.16,.02)*(.8+.3*a.r),smoothstep(.02,.0,abs(y-.45)-.05)*(1.-w));
  float st=smoothstep(.022+px*.5,.014,abs(y-.62));e+=vec3(1.,.12,.035)*st*7.*uCar.y;float riv=smoothstep(.012,.007,length(vec2(fract(l.z/.24)-.5,(y-.22)/.24))*.24)*smoothstep(.01,.002,px);al*=1.-.4*riv;
  float gr=smoothstep(.45,.75,nz(vec2(l.z*.35+sd,y*.05)).r)*smoothstep(1.4,-.6,y);al*=1.-.6*gr;ro=mix(ro,.6,gr);}
 else{al*=n.y>.4?.35:.5;ro=.5;}
 if(w>.01){vec3 d=-V;d.x=abs(d.x)<.03?.03:d.x;vec3 p=vec3(0.,y,l.z),r=vec3(abs(d.x),d.y,d.z);float q;vec3 c=room(p,r,sd,q);c*=1.7*uCar.y*mix(1.,.0,step(.985,h11(floor(l.z/1.95)+sd*9.)));e+=c*w;al=mix(al,vec3(.006),w);ro=mix(ro,.035,w);me*=1.-w;}
 if(nose>0.){ // windscreen, lamps
  float f=l.z;float ws=smoothstep(.02,-.02,abs(y-1.62)-.44)*step(abs(l.x),1.16)*step(6.4,f);al=mix(al,vec3(.004),ws);ro=mix(ro,.04,ws);me*=1.-ws;vec2 q=vec2(abs(l.x)-.86,y-.42);float bar=smoothstep(.02,.0,max(abs(q.x)-.26,abs(q.y)-.045))*step(7.2,f);vec3 hc=uHeadK>0.?vec3(1.,.88,.68)*uHeadK:vec3(1.,.05,.02)*(-uHeadK);e+=hc*bar;float top=smoothstep(.02,0.,max(abs(l.x)-.9,abs(y-2.20)-.02))*step(6.3,f);e+=hc*top*.25;}
 emit(al,me,N,clamp(ro,.03,1.),e);}
