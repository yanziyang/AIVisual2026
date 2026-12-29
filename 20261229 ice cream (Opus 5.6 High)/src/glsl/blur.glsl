uniform sampler2D uC;uniform vec2 uD;out vec4 o;
void main(){vec2 s=vec2(textureSize(uC,0));vec3 c=vec3(0);float w=0.;for(int i=-9;i<10;i++){float k=exp(-float(i*i)/30.);c+=texture(uC,(gl_FragCoord.xy+uD*float(i))/s).xyz*k;w+=k;}o=vec4(c/w,1);}
