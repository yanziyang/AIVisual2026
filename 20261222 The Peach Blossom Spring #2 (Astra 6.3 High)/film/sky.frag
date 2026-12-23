in vec2 st;
out vec4 frag;
void main(){
 vec3 d=ray(st);if(passId==1)d.y*=-1.;
 frag=vec4(background(d),1.);
}
