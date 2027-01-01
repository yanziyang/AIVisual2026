layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 tone;
uniform mat4 viewProjection;
out vec3 point, surfaceNormal;
out vec4 color;
void main(){
    point=position;
    surfaceNormal=normal;
    color=tone;
    gl_Position=viewProjection*vec4(point,1.);
}
