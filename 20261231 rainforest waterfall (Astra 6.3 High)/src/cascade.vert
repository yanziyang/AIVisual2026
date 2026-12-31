#version 430
uniform mat4 VP;
uniform float time;
in vec2 st;
in vec4 startWidth,jet;
out vec3 P;
out vec2 coord;
flat out vec4 data;
void main(){
    float f=st.y;
    float k=jet.z;
    float x=st.x*startWidth.w;
    float r=max(f,0.);
    float w=f-time;
    float offset=.027*sin(x*11.+k*15.+w*8.)+.018*sin(x*27.-w*17.2+k);
    float spread=(.86+.14*exp(-r*3.4)+.248*r*r);
    float b=sin(6.283*st.x+k*83.)*.06;
    P=startWidth.xyz+vec3(x*spread+jet.y*r+offset*(.15+.75*r)+b*r+.11*r*r*sin(w*13.+k*41.)+.058*r*sin(27.*w+k*73.)+.014*sin(41.*w+9.*x+k),
            -4.905*r*r+.026*sin(12.*w+12.*x)+offset*.43,
            f*jet.x+(.18+.64*r)*(.102*cos(9.*x+k*6.3)+offset*3.+r*.148*sin(8.*w+x*7.+k))+b);
    coord=vec2(x,f);
    data=vec4(startWidth.w,jet.w,k,startWidth.y);
    gl_Position=VP*vec4(P,1.);
}
