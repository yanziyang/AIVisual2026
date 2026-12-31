layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aT;layout(location=3) in vec2 aS;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;
uniform mat4 uVP;uniform float uT;uniform vec4 uGust;   // gust: xyz = centre of moving air, w = strength
out vec3 vP,vN;out vec4 vT,vI;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 l=qr(i1,aP*i0.w),p=i0.xyz+l;float s=aT.w*i2.y;
 if(s>0.){float R=length(l),g=.5+.5*sin(uT*.55+p.x*.11+p.z*.07),near=exp(-length(max(abs(p-vec3(0.,4.,9.))-vec3(9.,3.,4.),0.))/7.);vec3 w=vec3(sin(uT*1.7+p.x*.9+i2.x*30.)+.5*sin(uT*4.3+p.z*2.1+aT.y*5.),.5*sin(uT*2.3+p.x*1.3+i2.x*50.)+.35*sin(uT*5.9+aP.x*9.+i2.x*9.),cos(uT*1.9+p.z*.8+i2.x*20.));float k=.016*(.5+g)+.075*near;p+=w*s*R*k+vec3(p.x*.02,.02,.14)*near*s*R;
  vec3 d=p-uGust.xyz;float e=exp(-dot(d,d)*.45)*uGust.w;p+=normalize(d+1e-3)*e*s*R*.35*(1.+.5*sin(uT*17.+i2.x*40.));}
 vP=p;vN=qr(i1,aN);vT=aT;vI=vec4(i2.x,aS.x,i2.z,i2.w);gl_Position=uVP*vec4(p,1.);}
