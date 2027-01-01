layout(location=0) in vec3 position;
uniform mat4 lightProjection;
void main(){gl_Position=lightProjection*vec4(position,1.);}
