uniform sampler2D uC;uniform vec2 uD;uniform float uT0;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy*uD;vec2 e=uD*.5;vec3 c=vec3(0);for(int i=0;i<4;i++)c+=texture(uC,u+e*(vec2(i&1,i>>1)*2.-1.)*1.2).xyz;c*=.25;o=vec4(max(c-uT0,0.)*(uT0>0.?1.:1.),1);}
