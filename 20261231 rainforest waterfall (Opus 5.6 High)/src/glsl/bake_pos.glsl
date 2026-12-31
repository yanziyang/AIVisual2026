in vec2 uv;out vec4 o;uniform int uKind;uniform vec2 uSize;
void main(){vec2 q=(gl_FragCoord.xy-.5)/(uSize-1.);vec3 p=sheet(uKind,q);o=vec4(p,uKind==1?shore(p.xz):1.);}
