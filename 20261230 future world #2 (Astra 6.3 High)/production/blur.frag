in vec2 st;out vec4 color;
uniform vec2 axis;
uniform float threshold;
void main(){
 vec3 c=texture(pic,st).rgb*.227027;
 c+=.316216*(texture(pic,st+1.384615*axis).rgb+texture(pic,st-1.384615*axis).rgb);
 c+=.0702703*(texture(pic,st+3.230769*axis).rgb+texture(pic,st-3.230769*axis).rgb);
 color=vec4(c*(1.-threshold*.94/(1.+dot(c,vec3(.45,.49,.22)))),1.);
}
