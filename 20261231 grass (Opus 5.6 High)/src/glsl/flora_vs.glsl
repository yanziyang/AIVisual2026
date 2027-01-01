// Flowers, stalks, seed heads, reeds: a mesh hung along a bending axis. aP.w says how far up the axis a vertex is fastened.
layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec2 aU;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;
uniform mat4 uVP;uniform vec4 uFl;uniform vec3 uRtF,uUpF;out vec3 vP,vN;out vec4 vC;out vec4 vU;out vec2 vR;
void main(){float ca=cos(i1.x),sa=sin(i1.x),H=uFl.x,s=clamp(aP.w/H,0.,1.),rnd=i1.w;vec3 l=aP.xyz-vec3(0.,aP.w,0.),n=aN.xyz;l.xz=vec2(ca*l.x+sa*l.z,-sa*l.x+ca*l.z);n.xz=vec2(ca*n.x+sa*n.z,-sa*n.x+ca*n.z);
 vec2 w=i0.xz,wb=vec2(0.);float g=0.;if(uFl.w>0.){g=gust(w);wb=soft2(windB(w,rnd,g)*uFl.w,1.25);}vec2 b0=i1.yz*.4+wb*.15,b1=i1.yz*.9+wb;vec3 c=stalk(b0,b1,s,1.5)*H,T=dirOf(b0+b1*pow(s,1.5));
 vec3 X=normalize(vec3(1.,0.,0.)-T*T.x),Z=cross(X,T);if(aN.w>.5&&aN.w<3.5)l+=n*.0012*uFl.w*length(uWind.xy)*sin(uWind.z*17.+aU.x*9.+rnd*60.)*aU.y;
 vec3 p=X*l.x+T*l.y+Z*l.z;vN=X*n.x+T*n.y+Z*n.z;
 if(aN.w>6.5){p=vec3(0.);vec2 q=aU*2.-1.;p=(uRtF*q.x+uUpF*q.y)*aP.x;vN=normalize(cross(uRtF,uUpF));}
 vP=i0.xyz+(c+p)*i0.w;vC=aC;vU=vec4(aU,aN.w,rnd);vR=vec2(aP.y/H,g);gl_Position=i0.w<.001?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}
