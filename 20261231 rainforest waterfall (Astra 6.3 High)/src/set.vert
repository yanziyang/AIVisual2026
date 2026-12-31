#version 430
uniform mat4 VP;
uniform float time;
uniform bool baking;
in vec3 pos,normal;
in vec4 attr;
in float species;
out vec3 P,N;
out vec4 A;
flat out float K;
void main(){
    P=pos; N=normal; A=attr; K=species;
    if(!baking && A.z>=4.) {
        vec3 a=P*vec3(.72,1.4,.56);
        float gust=sin(time*1.56+a.z+a.x)+.52*sin(a.y+a.x*2.4-time*2.57);
        float s=P.y<0.? .051:.015;
        P.xz+=s*(.52+.48*A.y)*vec2(gust,cos(a.x+a.y+time*1.37));
        P.y+=.005*A.y*gust;
    }
    gl_Position=VP*vec4(P,1);
}
