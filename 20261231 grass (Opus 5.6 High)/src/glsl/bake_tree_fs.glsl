in vec3 vN;in vec4 vC;in float vA;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;a=vec4(vC.rgb,1.);b=vec4(n*.5+.5,vA);}
