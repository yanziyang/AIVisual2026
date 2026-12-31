// One cherry leaf, drawn by rule: outline with double teeth, midrib, eleven pairs of side veins, ladder veins and the net of tiny cells between them.
// uK 0: main veins, fine veins, blotches, distance to the edge.  uK 1: height.
in vec2 uv;out vec4 o;uniform int uK;
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+h22(i+g)*.86+.07-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h2(i+g+9.);}else b=min(b,d);}return vec3(sqrt(b)-sqrt(a),sqrt(a),id);}
float halfW(float y){float w=.275*pow(max(sin(PI*pow(clamp(y,0.,1.),.80)),0.),.80);return w*(1.-.42*smoothstep(.76,.95,y));}
void main(){vec2 p=vec2((uv.x-.5)*.64,uv.y*1.04-.02);float s=sign(p.x),ax=abs(p.x),y=p.y;float w=halfW(y);
 float tp=fract(y*31.+s*.21),tq=fract(y*93.+.3);w+=smoothstep(.02,.12,y)*smoothstep(1.,.93,y)*(.0095*pow(tp,1.5)+.0028*tq-.004);float sd=(w-ax)*.86;if(y<0.)sd=min(sd,y);
 vec2 q=p+.006*(vec2(vn2(p*26.),vn2(p*26.+7.))-.5);ax=abs(q.x);float yi=q.y-(.66*ax+1.15*ax*ax),v=pow(max(yi+.03,0.),.90)*11.5+(s>0.?.38:0.)+.10*sin(yi*23.+s);
 float k=round(v),dv=abs(v-k)/11.5*.80,on=step(.5,k)*step(k,11.5),wr=clamp(ax/max(w,.01),0.,1.);
 float wm=.0095*(1.-y*.86),mid=smoothstep(wm,wm*.45,ax),ws=.0040*(1.-wr*.72),sec=on*smoothstep(ws,ws*.35,dv);
 float f=v-k,t=ax*36.+1.6*abs(f)+h1(k+s*17.)*7.+(vn2(q*70.)-.5)*1.1,dt=abs(t-round(t))/36.,ter=smoothstep(.0021,.0006,dt)*smoothstep(0.,.02,ax);
 vec2 c=q+.004*(vec2(vn2(p*90.),vn2(p*90.+5.))-.5);vec3 a=vor(c*vec2(62.,58.)),b=vor(c*170.);float net=smoothstep(.085,.02,a.x),net2=smoothstep(.11,.03,b.x);
 if(uK==0){float blot=.55*vn2(p*14.+3.)+.3*vn2(p*45.)+.15*b.z;o=vec4(max(mid,sec),clamp(ter*.85+net*.55+net2*.28,0.,1.),blot,clamp(.5+sd*8.,0.,1.));return;}
 float puff=smoothstep(0.,.030,dv*mix(1.,.6,wr))*smoothstep(0.,.05,ax),pt=smoothstep(0.,.010,dt),pc=smoothstep(0.,.30,a.x),pf=smoothstep(0.,.35,b.x);
 float h=.14+.46*puff+.15*pt*puff+.12*pc+.045*pf-.10*mid-.05*sec+.05*vn2(p*9.);h*=smoothstep(-.004,.008,sd);o=vec4(h,0.,0.,1.);}
