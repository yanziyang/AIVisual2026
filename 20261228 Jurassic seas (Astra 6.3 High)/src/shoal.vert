#version 330
in vec3 pos;
in vec4 seed;
uniform vec4 group;
uniform vec3 spread;
uniform float time,panic;
out vec3 tint;
out vec3 shape;
void main(){
 float s=seed.w*63.;
 float off=seed.x*spread.x;
 float z=group.z*exp(.22*seed.z);
 float angle=time*2.7+off*6.;
 float fall=sin(angle)*.053;
 float jump=sign(seed.y)*panic*(.23+.18*abs(seed.y));
 vec3 p=vec3((group.x+off-.5)*1.3889,(.5-group.y+seed.y*spread.y+fall+jump)*.78125,-1.)*z;
 vec3 q=pos;
 float beat=sin(s+time*24.-pos.x*7.);
 q.z+=.16*pow(pos.x+.5,2.)*beat;
 float f=.27*cos(angle)+.12*sin(time*3.5+s)+jump*1.4;
 q.xy=mat2(cos(f),sin(f),-sin(f),cos(f))*q.xy;
 q.xz=mat2(.88,.45*sin(s+time*3.),-.45*sin(s+time*3.),.88)*q.xz;
 q.x*=sign(group.w);
 p+=q*abs(group.w)*(.55+.7*seed.w);
 float sparkle=pow(max(0.,sin(s+time*6.)),12.);
 tint=mix(vec3(.016,.064,.097)+vec3(.83,.93,1.)*(sparkle*.64+.18+seed.w*.20),vec3(.025,.25,.34),spread.z);
 shape=pos;
 gl_Position=vec4(p.xy*vec2(1.44,2.56),-p.z*1.002-.2,-p.z);
}
