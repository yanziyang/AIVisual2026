#version 330
uniform mat4 VP;
uniform sampler2D rig;
in vec3 pos;
in vec3 normal;
in vec3 base;
in vec3 props;
in float bone;
out vec3 P,N,C,M,L;
void main(){
 int k=int(bone+.5);
 mat4 B=mat4(texelFetch(rig,ivec2(0,k),0),texelFetch(rig,ivec2(1,k),0),texelFetch(rig,ivec2(2,k),0),texelFetch(rig,ivec2(3,k),0));
 P=(B*vec4(pos,1.)).xyz;
 N=normalize(mat3(B)*(normal/vec3(dot(B[0],B[0]),dot(B[1],B[1]),dot(B[2],B[2]))));
 C=base; M=props; L=pos;
 gl_Position=VP*vec4(P,1.);
}
