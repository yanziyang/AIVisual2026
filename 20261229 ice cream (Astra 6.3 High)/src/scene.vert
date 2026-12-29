#version 430
in vec3 pos,nrm,data;
uniform mat4 vp;
out vec3 P,N,D;
void main(){
 P=pos;N=nrm;D=data;
 gl_Position=vp*vec4(P,1);
}
