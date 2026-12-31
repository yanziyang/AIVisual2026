in vec2 uv;out vec4 o;uniform int uKind;uniform vec2 uSize;
void main(){vec2 e=.75/uSize;vec3 a=sheet(uKind,uv-vec2(e.x,0.)),b=sheet(uKind,uv+vec2(e.x,0.)),c=sheet(uKind,uv-vec2(0.,e.y)),d=sheet(uKind,uv+vec2(0.,e.y));vec3 n=normalize(cross(d-c,b-a));if(uKind==0)n=-n;o=vec4(n*.5+.5,1.);}
