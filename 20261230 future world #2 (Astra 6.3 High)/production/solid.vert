layout(location=0)in vec3 P;
layout(location=1)in vec3 N;
layout(location=2)in vec2 UV;
layout(location=3)in vec4 col;
layout(location=4)in vec4 params;
uniform mat4 model;
out vec3 wp,wn,lp,ln;
out vec2 uv;
out vec4 paint,mat;
void main(){
 wp=(model*vec4(P,1)).xyz;wn=mat3(model)*N;lp=P;ln=N;
 uv=UV;paint=col;mat=params;gl_Position=VP*vec4(wp,1);
}
