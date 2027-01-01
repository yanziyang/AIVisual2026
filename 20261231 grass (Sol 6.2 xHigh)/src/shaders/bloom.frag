precision highp float;
in vec2 uv;
uniform sampler2D picture;
uniform vec2 stepSize;
uniform bool brightPass;
out vec4 frag;
vec3 source(vec2 p){
    vec3 c=texture(picture,p).rgb;
    return brightPass? c*smoothstep(.67,2.3,max(c.r,max(c.g,c.b))) : c;
}
void main(){
    vec3 c=source(uv)*.227027;
    c+=(source(uv+stepSize*1.384615)+source(uv-stepSize*1.384615))*.316216;
    c+=(source(uv+stepSize*3.230769)+source(uv-stepSize*3.230769))*.070270;
    frag=vec4(c,1.);
}
