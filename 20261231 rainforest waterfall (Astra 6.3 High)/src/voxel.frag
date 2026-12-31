#version 430
in vec4 A;
in vec3 P;
flat in float K;
layout(r32ui,binding=1) uniform uimage3D solid;
#cut
void main(){
    if(cutout(A,K))discard;
    ivec3 coord=ivec3((P+vec3(14,5,7))*8.);
    imageAtomicMax(solid,coord,A.z<3.?255u:132u);
}
