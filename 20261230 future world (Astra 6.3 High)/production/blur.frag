in vec2 uv;out vec4 frag;
uniform vec2 stepUV;
uniform float weight;
void main(){
    vec3 a=texture(src,uv+stepUV).rgb+texture(src,uv-stepUV).rgb+texture(src,uv+stepUV*vec2(1,-1)).rgb+texture(src,uv-stepUV*vec2(1,-1)).rgb;
    a*=weight*.25;
    if(passID==5)a=max(vec3(0),a-.24);
    frag=vec4(a,1.);
}
