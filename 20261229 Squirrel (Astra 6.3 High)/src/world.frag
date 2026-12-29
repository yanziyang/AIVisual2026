#version 430
in vec3 P,N,C,Q;
flat in int K;
uniform mat4 nearVP,farVP;
uniform sampler2DShadow closeMap,farMap;
uniform sampler2D grain;
uniform vec3 sun,eye;
uniform float time;
out vec4 frag;
float noiseAt(vec2 p){return texture(grain,p/512.).r;}
float sat(float a){return clamp(a,0.,1.);}
float visibility(vec3 p,float f){
 vec3 a=(nearVP*vec4(p,1)).xyz*.5+.5;
 vec3 b=(farVP*vec4(p,1)).xyz*.5+.5;
 float d=max(abs(a.x-.5),abs(a.y-.5));
 if(d<.496){
   a.z-=.000049+f*.00006;
   vec2 k=vec2(.00032,.000128);
   float local=(texture(closeMap,a+vec3(k,0))+texture(closeMap,a-vec3(k,0))+texture(closeMap,a+vec3(-k.y,k.x,0))+texture(closeMap,a+vec3(k.y,-k.x,0)))*.25;
   float forest=texture(farMap,b-vec3(0,0,.0014));
   return mix(local*(.38+.62*forest),forest,smoothstep(.38,.496,d));
 }
 if(max(abs(b.x-.5),abs(b.y-.5))>.497)return .75;
 b.z-=.00035+f*.00043;
 return texture(farMap,b);
}
vec3 sky(vec3 d){
 float c=max(dot(sun,d),0.);
 vec3 h=mix(vec3(1.61,1.44,1.15),vec3(.235,.58,1.06),smoothstep(-.12,.61,d.y));
 return h+vec3(1.,.66,.29)*(pow(c,8.)*.65+pow(c,100.)*1.7+pow(c,1100.)*4.+pow(c,3020.)*21.);
}
float fb(vec2 st){
 return .52*noiseAt(st)+.26*noiseAt(st*2.12)+.14*noiseAt(st*4.35)+.08*noiseAt(st*8.9);
}
void main(){
 vec3 n=normalize(N),V=normalize(eye-P),col=C;
 float dist=length(eye-P),shine=.024,gloss=26.,ao=1.,trans=0.,extra=0.;
 if(K==11 && (dist<1.64||length(Q.xy)>1.))discard;
 if(K==10){
   float a=abs(Q.x);
   if(a>.39+.29*sin(Q.y*3.14)+.161*sin(Q.y*27.)+.064*sin(Q.y*69.))discard;
   col*=.73+.33*Q.y+.25*smoothstep(.1,.0,a);
 }
 if(K==6||K==7){
   vec2 q=Q.xy;
   q.x+=.078*noiseAt(q*vec2(1.8,3.7))+.032*noiseAt(q*vec2(5.,8.));
   vec2 st=q*vec2(14.,3.5);
   float b=fb(st),a=noiseAt(st*vec2(6.,3.)),g=fb(st*vec2(.14,.25));
   float crack=smoothstep(.32,.49,b);
   col*=.38+1.02*crack+.7*(a-.5)+.9*(g-.5);
   float h=.045*b+.012*crack+.005*a+.0021*noiseAt(st*23.);
   if(K==6&&n.y>.22){
     float m=smoothstep(.69,.85,1.3*g+.46*(b-.53)+.25*(n.y-.82));
     col=mix(col,vec3(.115,.186,.019)*(.26+1.5*a),m);
     h+=m*.03;
   }
   vec3 s=cross(dFdy(P),n),t=cross(n,dFdx(P));float det=dot(dFdx(P),s);
   n=normalize(n-sign(det)*(s*dFdx(h)+t*dFdy(h))/max(abs(det),.000000001));
   shine=.009;
 }
 if(K==4){
    vec2 st=vec2(atan(Q.x,Q.z)*15.,Q.y*2.);
    float f=fb(st);
    col*=.64+.54*f+.22*noiseAt(st*4.)+.14*Q.y;
    col=mix(col,vec3(.83,.52,.18),smoothstep(.82,1.,-Q.y));
    shine=.21;gloss=54.;ao*=1.-.69*smoothstep(.09,.46,Q.y);
 }
 if(K==5) col*=(.79+.54*noiseAt((Q.xy+Q.z)*13.))*(.855+.295*Q.y);
 if(K==3){shine=.116;gloss=32.;}
 if(K==8||K==9||K==10||K==12){
    if(dot(n,V)<0.) n=-n;
    trans=K==8?.22:.58;
    if(K==9||K==12){
       float u=abs(Q.x),v=Q.y;
       float vein=abs(fract(v*7.-u*.67)-.5);
       col*=.77+.245*v+.15*noiseAt(vec2(u,v)*80.)+.21*(1.-smoothstep(.0,.044,vein))+.3*(1.-smoothstep(.0,.062,u));
       shine=.058;
    }
 }
 if(K==13){
    vec2 u=Q.xy;
    float f=fract(u.x*8.1+u.y*.37);
    float a=(1.-smoothstep(.73,.83,u.y))*smoothstep(.02,.12,u.x)*(1.-smoothstep(.87,.97,u.x));
    col=mix(vec3(.012,.011,.023),mix(vec3(.008,.123,.57),vec3(.016,.86,1.28),abs(dot(n,V))),a*(.57+.43*smoothstep(.01,.1,f))*(.71+.29*step(f,.96)));
    if(length(vec2((fract(u.x*6.)-.5)*.46,u.y-.897))<.046)col=vec3(.97,.92,.7);
    if(dot(n,V)<0.)n=-n;
    trans=.64;
 }
 float nd=dot(n,sun),nv=sat(dot(n,V));
 float vis=visibility(P,1.-abs(nd));
 vec3 light=vec3(2.57,1.753,.926);
 vec3 ambient=mix(vec3(.115,.099,.091),vec3(.31,.493,.698),n.y*.5+.5);
 if(K<6)vis=mix(vis,sqrt(vis),.63);
 float lit=sat((nd+.19)/1.19)+trans*max(-nd,0.);
 vec3 H=normalize(sun+V);
 float spec=shine*pow(sat(dot(n,H)),gloss);
 if(K==0||K==1){
    float fuzz=pow(1.-nv,3.);
    lit=.76*sat(.4+.6*nd)+.21;
    spec=.031*pow(sat(dot(n,H)),8.);
    if(K==1){
       float f=dot(H,normalize(Q));
       spec+=.051*pow(max(1.-f*f,0.),8.)*sat(.5+nd);
    }
    extra=fuzz*(.11+vis*1.54*(.58-.48*dot(sun,V)));
    ambient*=.89;
    vec3 bounceDir=normalize(vec3(.61,.76,.39));
    ambient+=vec3(.49,.363,.219)*sat(dot(n,bounceDir));
    extra+=.27*fuzz*sat(.37+.63*dot(n,sun));
 }
 vec3 result=col*(ambient*ao+light*vis*lit)+light*vis*spec+vec3(1.,.55,.233)*extra;
 if(K==2){
    vec3 r=reflect(-V,n);
    float edge=smoothstep(.72,.88,length(Q.xy));
    float iris=smoothstep(.52,.59,length(Q.xy));
    result=vec3(.006,.003,.002)+vec3(.27,.083,.019)*iris*(1.-edge)*(.43+.54*max(-n.y,0.));
    result+=sky(r)*(.033+.45*pow(1.-nv,4.))*smoothstep(-.4,.8,r.y)*(.15+.85*smoothstep(.17,.54,fb(r.xz*6.)));
    result+=vec3(2.35,2.22,2.)*smoothstep(.953,.976,dot(r,normalize(vec3(.37,.76,.59))));
    result+=vec3(.85,1.,1.25)*smoothstep(.984,.995,dot(r,normalize(vec3(-.44,.45,.7))));
 }
 if(K==3||K==4){
    vec3 side=normalize(vec3(.81,.67,-.95));
    vec3 soft=normalize(side+V);
    result+=vec3(1.,.812,.59)*(.38*pow(sat(dot(n,soft)),57.)+.108*pow(sat(dot(n,soft)),7.));
 }
 if(K==13)result+=col*.38;
 if(K==4||K==5)result+=vec3(.297,.299,.33)*col*sat(.64+.48*n.y);
 if(K==11)result=vec3(1.,.68,.26)*(vis*5.2+.93)*C*(1.43-.83*length(Q.xy));
 if(K==14)result=col;
 if(K==15){
    vec2 u=P.xz*vec2(1.5,6.5);
    float f=fb(u+time*.82)+.47*fb(u*3.5-time*.77);
    vec3 r=reflect(-V,normalize(vec3((noiseAt(u-time*.85)-.5)*.21,1.,(f-.735)*.69)));
    float a=sat(dot(r,sun));
    result=mix(vec3(.019,.171,.207),vec3(.28,.641,.74),f*.78)+vec3(1.,.82,.52)*(pow(a,65.)*.85+pow(a,480.)*8.+pow(a,1500.)*27.);
 }
 float haze=1.-exp(-max(0.,dist-3.)*.007);
 float s=sat(dot(-V,sun));
 vec3 fog=mix(vec3(.48,.701,.825),vec3(1.81,1.18,.57),pow(s,4.));
 frag=vec4(mix(result,fog,haze)+vec3(.91,.499,.17)*pow(s,26.)*.28,1.);
}
