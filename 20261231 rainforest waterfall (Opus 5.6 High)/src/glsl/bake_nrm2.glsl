in vec2 uv;out vec4 o;uniform sampler2D tP;uniform int uKind;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tP,0)-1;vec3 a=texelFetch(tP,max(p-ivec2(1,0),ivec2(0)),0).xyz,b=texelFetch(tP,min(p+ivec2(1,0),m),0).xyz,c=texelFetch(tP,max(p-ivec2(0,1),ivec2(0)),0).xyz,d=texelFetch(tP,min(p+ivec2(0,1),m),0).xyz;vec3 n=normalize(cross(d-c,b-a));if(uKind==0)n=-n;o=vec4(n*.5+.5,1.);}
