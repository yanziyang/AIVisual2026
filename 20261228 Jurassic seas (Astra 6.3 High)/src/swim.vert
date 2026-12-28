#version 330
in vec3 pos;
in vec2 tex, joint;
uniform int kind;
uniform vec3 angles,center;
uniform float phase,body,ratio;
out vec3 world,local;
out vec2 st;
out float blade;
mat2 r(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 p=pos*.001;
 float x=p.x;
 float s=joint.x,h=joint.y*.001;
 blade=0.;
 if(abs(s)>0. && abs(s)<3.){
   float u=phase-(abs(s)-1.)*1.26-1.5*h;
   float flap=kind==0?-.65+.21*sin(u):-.23+.83*sin(u);
   float sweep=kind==0?.03:.26;
   p.z+=sign(s)*(h*cos(flap)*1.24-.010*exp(-60.*h));
   p.y+=h*sin(flap)*1.24;
   p.x+=sweep*h*cos(u);
   blade=sign(s);
 }
 if(kind==0){
   float t=max(0.,(x-.35)/.65);
   p.z+=.148*t*t*sin(phase-7.*x)+.013*sin(phase-4.*x);
   p.x-=.044*t*t*t*(.55+.45*cos(2.*phase-13.*x));
 } else {
   float neck=kind==1?pow(max(0.,1.-x*2.),2.):0.;
   p.y+=neck*.071*sin(phase*.55+.8+x*4.);
   p.z+=neck*.088*cos(phase*.45+x*4.)+.052*smoothstep(.68,1.,x)*sin(phase-5.*x);
   p.y+=.009*sin(phase-.6);
 }
 st=tex*.001*vec2(1,ratio);local=p;
 p.x-=.50;
 p.yz=r(angles.z+.08*cos(phase))*p.yz;
 p.xz=r(-angles.x)*p.xz;
 p.xy=r(-angles.y)*p.xy;
 if(body<0.)p.x=-p.x;
 world=center+abs(body)*p;
 gl_Position=vec4(world.xy*vec2(1.44,2.56),-1.002*world.z-.2,-world.z);
}
