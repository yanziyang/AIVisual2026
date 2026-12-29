#version 330
in vec2 uv;
uniform sampler2D beauty,noiseTex;
out vec4 outc;
vec3 film(vec3 x){
 return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),.0,1.);
}
void main(){
 vec3 c=textureLod(beauty,uv,0.).rgb;
 vec3 soft=textureLod(beauty,uv,1.4).rgb;
 vec3 veil=textureLod(beauty,uv,4.5).rgb;
 vec3 halo=textureLod(beauty,uv,6.4).rgb;
 c+=clamp(c-soft,-.11,.11)*.21;
 c=mix(c,veil,.023);
 c+=.056*max(vec3(0.),veil-.74)+.065*max(vec3(0.),halo-.84);
 vec2 st=uv-.5;
 c*=1.-dot(st,st)*.57;
 c=film(max(c,vec3(.0))*.723);
 float y=dot(c,vec3(.23,.68,.09));
 c=mix(vec3(y),c,1.133);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));
 c+=vec3(.013,.027,.049)*(1.-y)*(1.-y);
 c+=(texture(noiseTex,gl_FragCoord.xy/512.).b-.5)*.009;
 outc=vec4(c,1.);
}
