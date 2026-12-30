in vec2 tile;
in vec3 heat;
in float depth;
out vec4 color;
void main(){
 float r=dot(tile,tile);if(r>.96)discard;
 color=vec4(heat*(1.-r),depth);
}
