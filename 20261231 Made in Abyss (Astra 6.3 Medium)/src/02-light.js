const screen=`out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`
const common=`
uniform mat3 cam,model,lightCam;uniform float shadowPass;uniform highp sampler2DShadow shadowMap;uniform vec3 eye,origin,ship,axis;uniform float time,size,phase,lens,night,flash;uniform vec2 jitter;
uniform sampler2D grain;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){return textureLod(grain,p/512.,0.).x;}
float fb(vec2 p){return hash(p)*.5+hash(p*2.17)*.27+hash(p*4.63)*.15+hash(p*10.5)*.08;}
vec3 sun=normalize(vec3(-.48,.84,-.32));
#define deep mix(vec3(.001,.019,.047),vec3(.009,.003,.034),night)
#define water mix(vec3(.034,.34,.46),vec3(.026,.036,.19),night)
vec3 haze(vec3 d,float t){
 float up=pow(sat(.51+.48*d.y),2.3);
 float spot=pow(sat(dot(d,sun)),10.);
 vec3 fog=mix(deep,water,up)+spot*vec3(.7,1.,.85)*(1.-night*.88);
 vec2 a=eye.xz-eye.y*sun.xz/sun.y,b=d.xz-d.y*sun.xz/sun.y;
 float rays=0.;
 for(int i=0;i<12;i++){
 float f=(float(i)+.5)/12.;vec2 p=(a+b*f*min(t,46.))*vec2(.21,.064)+.053*time;
 rays+=smoothstep(.46,.88,hash(p)*.75+.25*hash(p*3.4));}
 fog+=water*(.08+spot*.23)*rays*(.15+up);
 return fog;
}
vec3 lamps(vec3 d,float t){
 vec3 x=normalize(cross(axis,vec3(0,1,0))),y=cross(x,axis);
 vec3 a=ship+.89*axis-.44*y-eye;
 float b=0.;
 for(int k=-1;k<=1;k+=2){
 vec3 p=a+.89*x*float(k);
 float t0=max(0.,dot(p,d));
 float h=dot(axis,d);
 float u=clamp((dot(p,d)-dot(p,axis)*h)/max(.001,1.-h*h),0.,t);
 float r=dot(d*u-p,axis);
 float delta=length(d*u-p-r*axis);
 float w=.11+.21*max(r,0.);
 b+=smoothstep(-.08,.22,r)*exp(-delta*delta/(w*w))*exp(-.49*max(r,0.)-.054*u)*(.24+.43*abs(h));
 }
 return vec3(1.,.67,.29)*b;}
vec3 absorb(vec3 c,vec3 d,float t){vec3 tr=exp(-t*vec3(.050,.031,.028));return c*tr+haze(d,t)*(1.-tr)+lamps(d,t);}
`
const sky=program(screen,common+`
in vec2 uv;out vec4 frag;void main(){
 vec3 d=normalize(cam*vec3((uv-.5-jitter)*vec2(3.55556,2.),-lens));
 vec3 col=haze(d,80.);
 if(d.y>.03){vec2 q=eye.xz+d.xz*(35.-eye.y)/d.y;
 float w=fb(q*vec2(.54,1.4)+time*.35);
 col+=vec3(.48,.84,.78)*pow(d.y,1.6)*pow(w*1.45,4.)*(1.-.96*night);}
 frag=vec4(col+lamps(d,100.),1);}`)
const vertex=common+`
layout(location=0) in vec3 p; layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec3 attr;
out vec3 N,C,X,L;out vec2 uv;flat out int m;
void main(){
 m=int(attr.x+.5);uv=attr.yz;vec3 v=p;C=c;float t=time*2.5+phase;
 if(m==5)v.x+=.27*uv.y*uv.y*sin(time*1.9+v.z+v.y);
 if(m==6||m==7){
 float pulse=sin(t-uv.y*1.8);
 v.xz*=1.+.12*pulse;v.y+=.16*sin(t);
 if(m==7)v.xz+=uv.y*vec2(.26*sin(t+v.y*3.+phase)+.32,.22*cos(v.y*3.-t));}
 if(m==8)v.x+=.24*smoothstep(.0,1.,p.z)*sin(10.*time+phase-4.*p.z);
 if(m==9||m==10||m==11||m==12){
 float w=abs(p.x)*.2;v.y+=w*w*2.1*sin(time*1.6-2.5*w-p.z*.37+phase);
 v.x*=1.-.12*w*abs(sin(time*1.6-2.5*w+phase));v.y+=.1*p.z*sin(time*1.6-p.z*.5);}
 X=origin+model*v*size;L=p;N=model*n;
 vec3 q=(X-eye)*cam;float z=-q.z;
 gl_Position=vec4(q.xy*lens*vec2(.5625,1.)+jitter*2.*z,z*1.0004-.06001,z);
 if(shadowPass>.5){vec3 h=(X-ship)*lightCam;gl_Position=vec4(h.xy/34.,-h.z/66.,1);}
}`
const caster=program(vertex,`void main(){}`)
const geo=program(vertex,common+`
in vec3 N,C,X,L;in vec2 uv;flat in int m;out vec4 frag;
void main(){
 vec3 ray=X-eye;float t=length(ray);vec3 d=ray/t;
 vec3 n=normalize(N);if(dot(n,d)>0.)n=-n;
 vec2 q=X.xz+X.y*vec2(.57,.38);
 vec3 diff=C;
 float metal=0.,gloss=24.;
 if(m==0||m==4||m==5){
 vec2 st=vec2(X.x+X.z*.83,X.y-.31*X.x);
 float a=fb(st*2.3),b=fb(st*16.);
 n=normalize(n+.6*(texture(grain,st*.065).rgb-.5)+.24*(texture(grain,st*.36).rgb-.5));
 diff*=.16+1.85*a*b;
 if(m==0)diff=mix(diff,vec3(.22,.38,.18)*b,smoothstep(.5,.85,n.y*.46+a*.68));}
 if(m==1||m==2){
 metal=m==1?.88:1.;gloss=m==1?75.:170.;
 vec2 st=(L.xy+L.z*.55)*.24;
 vec3 s=texture(grain,st).rgb;
 if(m==1){diff*=.63+.57*s.x;n=normalize(n+.085*(s-.5));}}
 float rim=pow(1.-sat(dot(-d,n)),3.);
 float ca=fb(q*1.6+vec2(time*.37,-time*.8));
 float light=(.27+1.65*pow(1.-abs(ca-.5),19.))*(1.-night*.75);
 vec3 sc=(X-ship)*lightCam;
 vec3 proj=vec3(sc.xy/68.,-sc.z/132.)+.5;
 float shadow=0.;
 for(int i=0;i<4;i++)shadow+=.25*texture(shadowMap,proj+vec3((vec2(i%2,i/2)-.5)*.00032,-.00048));
 light*=mix(.26+.74*shadow,1.,smoothstep(27.,34.,max(abs(sc.x),abs(sc.y))));
 float nd=sat(dot(n,sun));vec3 R=reflect(d,n);
 vec3 col=diff*(vec3(.048,.12,.18)*(.63+.53*n.y)+nd*light*vec3(.88,1.12,1.05));
 col+=vec3(.36,.85,1.)*light*pow(sat(dot(R,sun)),gloss)*(.23+4.*metal);
 col+=vec3(.14,.61,.74)*(.13*rim+metal*(.16+rim)*pow(sat(R.y*.5+.5),3.));
 vec3 lp=ship+axis*1.6-X;float l=length(lp);vec3 ld=lp/max(.001,l);
 float beam=smoothstep(.72,.985,dot(-ld,axis));
 col+=vec3(1.,.47,.14)*(diff*sat(dot(ld,n))+metal*pow(sat(dot(R,ld)),24.))*(2.+beam*17.)/(1.+.52*l*l);
 if(m==1||m==2)col+=diff*vec3(.32,.17,.09)*(.65+.35*n.y);
 if(m==2){
 if(L.z<-.56){
 vec2 xy=L.xy+.07*d.xy;
 float radius=length(xy),angle=atan(xy.y,xy.x);
 float ring=exp(-abs(radius-.33)*80.)+.5*exp(-abs(radius-.395)*180.);
 float blades=.5+.5*cos(36.*angle+radius*12.);
 vec3 iris=vec3(.07,.91,1.)*(ring+blades*.26*smoothstep(.165,.18,radius)*(1.-smoothstep(.25,.32,radius)));
 float env=fb(R.xz*4.+ship.xz*.2);
 col=.22*col+iris+vec3(.3,.83,1.)*(.32+rim)*pow(sat(R.y*.62+.4),4.)*env+vec3(3.,2.,1.)*pow(sat(dot(R,sun)),105.);
 }else col+=C*(.7+1.3*rim);
 }
 if(m==3||m==10)col=C*(.8+.2*sin(3.*time+L.z));
 if(m==6){
 float veins=pow(.5+.5*cos(uv.x*100.531+sin(uv.y*12.)*.5),15.);
 float dots=smoothstep(.79,.96,hash(uv*vec2(82,21)));
 col=C*(.09+1.8*rim+veins*.48+2.3*dots+2.2*pow(uv.y,14.)+.55*pow(1.-uv.y,4.));}
 if(m==7)col=C*(1.-uv.y)*1.4;
 if(m==9||m==11){
 vec2 st=vec2(abs(L.x),L.z);
 vec2 cells=st*7.+.16*sin(st.yx*7.);
 vec2 seed=floor(cells);
 float dots=smoothstep(.63,.87,hash(seed+.5))*(1.-smoothstep(.045,.19,length(fract(cells)-.5)));
 float along=st.x+.19*sin(L.z*1.7)+.21*L.z;
 float veins=pow(.5+.5*cos(66.*along+sin(6.*L.z)),6.);
 float fine=fb(st*26.);
 vec3 aqua=vec3(.045,1.34,1.54);
 vec3 pearl=vec3(.39,.48,.44);
 float pulse=.59+.41*cos(3.2*along-2.6*time);
 float belly=smoothstep(.05,.46,-L.y);
 col=col*(.59+.31*fine)+C*.08+pearl*belly*(.32+.36*rim);
 col+=aqua*(.11*rim+dots*(.42+.77*pulse)*smoothstep(.65,1.,st.x));
 if(m==11){
 float v=uv.y,u=uv.x;
 float border=exp(-140.*abs(v-.064))+exp(-150.*abs(v-.944));
 float band=sin(17.*u+v*4.);
 float ribbon=exp(-62.*abs(v-.69-.073*band))+.53*exp(-96.*abs(v-.76-.053*band));
 float wave=pow(.5+.5*cos(17.*u-2.8*time),4.);
 col+=aqua*(.11*veins*smoothstep(.48,.9,v)+.44*border+.52*ribbon*(.2+.8*wave)+.16*wave*pow(v,3.))*smoothstep(.07,.22,u);
 col+=vec3(.095,.055,.28)*pow(.5+.5*cos(27.*along),2.)*v;
 }}
 if(m==12)col=C*(.9+.1*cos(time*3.))+.11*rim;
 frag=vec4(absorb(col,d,t),1.);
}`)
const quad=()=>{g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)}
const down=program(screen,`in vec2 uv;uniform sampler2D img;uniform vec2 px;uniform float first;out vec4 frag;
void main(){vec3 c=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
 c+=texture(img,uv+px*vec2(i,j)).rgb*float((2-abs(i))*(2-abs(j)))/16.;
 frag=vec4(mix(c,max(c-.55,0.),first),1);}`)
const average=program(screen,`in vec2 uv;uniform sampler2D img;uniform highp sampler2D depthTex;uniform float weight,lens,seq;out vec4 frag;
 float zAt(vec2 q){return .030005/(1.0002-texture(depthTex,q).r);}
 void main(){
 float z=zAt(uv),oc=0.;
 float a=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+seq));
 vec2 d=vec2(cos(a),sin(a));float size=min(.72,.09*z);
 for(int i=0;i<6;i++){
 float r=float(i+1)*size/6.;vec2 v=d*vec2(.5625,1.)*(lens*.5*r/z);
 vec2 h=vec2(z-zAt(uv+v),z-zAt(uv-v));
 vec2 cover=h/sqrt(h*h+r*r);
 oc+=max(0.,dot(cover,1.-smoothstep(vec2(size),vec2(2.5*size),abs(h)))-.08);
 d=mat2(-.737,.676,-.676,-.737)*d;
 }
 frag=texture(img,uv)*weight*max(.33,1.-.113*oc*exp(-.029*z));}`)
const grade=program(screen,`in vec2 uv;uniform sampler2D img,b0,b1,b2,b3,b4,b5;uniform float fade,time;out vec4 frag;
void main(){
 vec2 a=uv-.5;vec3 c=texture(img,uv).rgb;
 c+=.13*(texture(b0,uv).rgb+texture(b1,uv).rgb+texture(b2,uv).rgb)+.21*(texture(b3,uv).rgb+texture(b4,uv).rgb+texture(b5,uv).rgb);
 c*=1.29*(1.-.99*dot(a,a));
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 c=pow(c,vec3(.475));
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+time,vec2(.06711,.005837))));
 frag=vec4((c+.017*(grain-.5))*fade,1);}`)

const shadows=target(3072,3072,true)
g.bindTexture(g.TEXTURE_2D,shadows.depth)
g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE)
for(let t of [g.TEXTURE_MAG_FILTER,g.TEXTURE_MIN_FILTER])g.texParameteri(g.TEXTURE_2D,t,g.LINEAR)

