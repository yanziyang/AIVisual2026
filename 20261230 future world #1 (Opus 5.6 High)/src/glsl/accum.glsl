in vec2 uv;out vec4 o;uniform sampler2D uC;uniform float uK;void main(){vec3 c=texture(uC,uv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0);o=vec4(c*uK,uK);}
