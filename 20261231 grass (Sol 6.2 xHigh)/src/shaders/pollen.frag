in vec2 particle;
in float opacity;
out vec4 frag;
void main(){
    float radial=length(particle*vec2(1.,1.7));
    float alpha=(1.-smoothstep(.06,1.,radial))*opacity;
    frag=vec4(vec3(1.05,.83,.41),alpha);
}
