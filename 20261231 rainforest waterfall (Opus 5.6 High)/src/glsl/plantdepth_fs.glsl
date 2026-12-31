in vec3 vP;in vec4 vT;uniform sampler2DArray tLeafA;uniform float uSeed;
void main(){if(vT.z<19.){float a=texture(tLeafA,vT.xyz,-.5).a;if(a<.12+.76*fract(ign(gl_FragCoord.xy)+uSeed*.618))discard;}}
