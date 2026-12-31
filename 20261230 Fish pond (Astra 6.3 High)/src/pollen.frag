in float strength;
in float radius;
out vec4 frag;
void main(){
    float r=length(gl_PointCoord*2.-1.);
    float f=exp(-4.*r*r)*.38+exp(-51.*r*r)*2.45;
    frag=vec4(vec3(1.,.725,.263)*strength*f,0.);
}
