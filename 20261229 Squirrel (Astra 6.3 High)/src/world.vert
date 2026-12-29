#version 430
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in vec3 coord;
layout(location=4) in float kind;
layout(location=5) in float joint;
uniform mat4 VP,bones[72];
uniform float time;
out vec3 P,N,C,Q;
flat out int K;
void main(){
 K=int(kind);N=normal;Q=coord;C=color;P=vertex;
 if(joint>0.){
   int j=int(joint);
   mat4 M=bones[j];
   if(j>=8&&j<31) M=M+(bones[j+1]-M)*fract(joint);
   P=(M*vec4(P,1)).xyz;
   N=normalize(mat3(M)*N);
   if(K==1)Q=mat3(M)*Q;
 }
 if(K==9||K==10)P+=vec3(.087,.051,.029)*sin(time*2.6+P.x*.91+P.y*1.2+P.z)*coord.z;
 if(K==11){
   P+=vec3(.61*sin(time*.74+Q.x),.35*sin(time+Q.y),.71*cos(time*.85+Q.y));
   Q=vec3((gl_VertexID%3==0)?vec2(-1.73,-1.):((gl_VertexID%3==1)?vec2(0.,2.):vec2(1.73,-1.)),0.);
 }
 if(K==12){
   float w=time*1.38+Q.z;
   P.y-=time*(1.04+fract(Q.z*712.)*.8)-8.;
   P.x+=1.53*sin(w)+.53*sin(4.9*w)*.21;P.z+=1.25*cos(w);
 }
 gl_Position=VP*vec4(P,1.);
}
