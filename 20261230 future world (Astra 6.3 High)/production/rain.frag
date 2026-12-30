in vec4 color;out vec4 frag;
void main(){
    float z=texture(src,gl_FragCoord.xy/res).a;
    frag=vec4(color.rgb*step(color.w,z),0.);
}
