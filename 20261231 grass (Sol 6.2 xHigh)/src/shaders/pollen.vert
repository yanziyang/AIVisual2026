layout(location=0) in vec2 corner;
layout(location=1) in vec4 seed;
uniform mat4 viewProjection;
uniform vec3 right, up;
out vec2 particle;
out float opacity;
void main(){
    float speed=.3+seed.w*.44;
    vec3 p=vec3(seed.x+time*speed,seed.y,seed.z+time*speed*.38);
    p.xz+=breeze(p.xz,time,gust)*(1.7+seed.w);
    p.y=land(p.xz)+seed.y+.24*sin(time*(.63+seed.w)+seed.x*.61)+.14*cos(time*1.8+seed.z);
    float size=.004+.015*seed.w*seed.w;
    float spin=time*(1.+seed.w*4.)+seed.x*9.;
    vec2 q=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*corner;
    p+=size*(right*q.x+up*q.y);
    particle=corner;
    opacity=smoothstep(.14,.58,length(p-eye))*(1.-smoothstep(9.,28.,length(p-eye)));
    opacity*=.17+.63*pow(sat(dot(normalize(p-eye),sun)),6.);
    gl_Position=viewProjection*vec4(p,1.);
}
