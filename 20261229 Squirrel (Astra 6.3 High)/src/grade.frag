#version 430
in vec2 uv;
uniform float time;
uniform sampler2D img;
out vec4 frag;
vec3 film(vec3 x){
 return (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
}
void main(){
 vec2 p=uv-.5;
 vec3 x=textureLod(img,uv,0.).rgb;
 vec3 haze=textureLod(img,uv,4.2).rgb*.38+textureLod(img,uv,5.8).rgb*.34+textureLod(img,uv,7.3).rgb*.28;
 x=x*.955+.054*haze+.091*max(haze-.55,vec3(0.))+.117*(x-textureLod(img,uv,1.8).rgb);
 x*=1.-.82*dot(p,p);
 x=max(x-.006,0.);
 x=pow(film(x*.94),vec3(.445,.452,.455));
 x=mix(x,vec3(.022,.065,.079),.076*(1.-smoothstep(0.,.44,x.r)));
 x+=.0055*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+time))-.5);
 frag=vec4(x,1.);
}
