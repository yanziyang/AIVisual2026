#version 330
uniform sampler2D plate;
uniform vec2 shift;
uniform float tilt,scale,time;
in vec2 uv;
layout(location=0)out vec4 color;
layout(location=1)out vec2 vel;
void main(){
    vec2 p=uv-.5;
    p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
    p.y*=-1.;
    p=vec2(p.x*.756,p.y)*scale+shift;
    if(time>13.){
        vec2 a=p-vec2(.51,.23);
        p-=a*.16*smoothstep(14.,20.,time)*smoothstep(.2,.9,p.y+abs(a.x)*.25);
    }
    color=vec4(texture(plate,p).rgb,1.);
    vel=vec2(0.);
}
