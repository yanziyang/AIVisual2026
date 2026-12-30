layout(location=0) in vec3 P;
uniform mat4 model;
uniform mat4 light;
void main(){gl_Position=light*model*vec4(P,1.);}
