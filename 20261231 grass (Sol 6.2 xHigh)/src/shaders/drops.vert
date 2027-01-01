layout(location=0) in vec3 sphere;
layout(location=1) in vec4 placement;
layout(location=2) in vec4 shape;
uniform mat4 viewProjection;
out vec3 point, surfaceNormal;
void main(){
    vec3 radii=placement.w*shape.xyz;
    point=placement.xyz+radii*sphere;
    surfaceNormal=sphere/max(vec3(.0002),radii);
    gl_Position=viewProjection*vec4(point,1.);
}
