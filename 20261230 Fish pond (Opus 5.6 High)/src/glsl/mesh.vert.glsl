layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec2 aT;layout(location=3) in vec4 aC;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 iC;
uniform mat4 uVP;uniform vec3 uEye;uniform float uTime,uWind;uniform int uView;
out vec3 vP,vN,vO;out vec2 vT;out vec4 vC,vI;out float vAO;
#ifdef SKIN
uniform vec4 uSpine[32];uniform vec3 uUpRef,uFin;uniform float uLen;
vec3 sp(float f){float i=floor(f),k=f-i;int a=int(i);vec3 p0=uSpine[clamp(a-1,0,31)].xyz,p1=uSpine[clamp(a,0,31)].xyz,p2=uSpine[clamp(a+1,0,31)].xyz,p3=uSpine[clamp(a+2,0,31)].xyz;return .5*(2.*p1+(p2-p0)*k+(2.*p0-5.*p1+4.*p2-p3)*k*k+(3.*p1-p0-3.*p2+p3)*k*k*k);}
#endif
// where on the flat water surface does the eye see a point below it 
vec4 viaWater(vec3 p){vec2 d=p.xz-uEye.xz;float D=length(d)+1e-4,e=max(-p.y,0.)+1e-3,s=bend(D,uEye.y,e);vec4 q=uVP*vec4(uEye.x+d.x*s/D,0.,uEye.z+d.y*s/D,1.);q.z=(e/40.*2.-1.)*q.w;return q;}
void main(){
  vec3 p=aP,n=aN.xyz;vO=p;vT=aT;vC=aC;vI=iC;vAO=aN.w;
#ifdef SKIN
  float u=p.x,ph=uFin.x;vec3 q=p;
#ifdef FIN
  float t=aC.g,k=aC.r,sd=sign(p.z);
  if(k<.2){q.y*=mix(1.,uFin.z,t);q.z+=.035*t*t*sin(ph*1.-4.6-t*2.2+aC.b*2.5*sign(p.y));}
  else if(k<.4){q.z+=.022*t*sin(ph*.8-u*7.-t);}
  else if(k<.6)q.z+=.03*t*sin(ph*.9-5.-t*1.5);
  else if(k<.8){q.z+=sd*.03*t*sin(ph*.6+1.);q.y+=.03*t*sin(ph*.6);}
  else{float a=(uFin.y-.35)*1.3*t;float o=abs(p.z)-.074,b=p.x-.232;q.z=sd*(.074+o*cos(a)+b*.55*sin(max(a,0.))+.02*t*sin(ph*.7+aC.b*3.)) ;q.x=.232+b*cos(a*.6);q.y+=.055*t*sin(a*1.5+.4);}
  p=q;u=p.x;
#endif
  float f=clamp(u/1.55*31.,0.,30.999);vec3 c=sp(f),T=normalize(sp(min(f+.6,31.))-sp(max(f-.6,0.))),S=normalize(cross(uUpRef,T)),U=cross(T,S);
  vec3 w=c+(U*p.y+S*p.z)*uLen;vP=w;
  vec3 m=normalize(T*n.x+U*n.y+S*n.z);vN=m;
#else
  vec3 w=vec3(dot(i0,vec4(p,1.)),dot(i1,vec4(p,1.)),dot(i2,vec4(p,1.)));
  vec3 cx=vec3(i0.x,i1.x,i2.x),cy=vec3(i0.y,i1.y,i2.y),cz=vec3(i0.z,i1.z,i2.z);vN=normalize(cx*n.x/dot(cx,cx)+cy*n.y/dot(cy,cy)+cz*n.z/dot(cz,cz));
#ifdef SWAY
  float g=aC.a*aC.a*uWind;vec3 r0=vec3(i0.w,i1.w,i2.w);w+=g*vec3(sin(uTime*1.7+r0.x*.05+w.y*.05)+.5*sin(uTime*4.1+iC.x*6.),.5*sin(uTime*2.3+r0.z*.07+iC.y*6.),.7*sin(uTime*1.3+r0.z*.06+iC.x*6.));
#endif
  vP=w;
#endif
  gl_Position=uView==1?viaWater(w):uVP*vec4(w,1.);
}
