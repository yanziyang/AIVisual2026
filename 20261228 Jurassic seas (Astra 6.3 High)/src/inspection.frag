#version 330
in vec3 local,world;
in vec2 st;
in float blade;
out vec4 col;
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec2 coords=vec2(local.x*54.,atan(local.y,abs(local.z))*4.8);
 if(abs(blade)>.5)coords=vec2(st.x*56.,st.y*21.);
 vec2 s=abs(fract(coords+.5)-.5)/max(fwidth(coords),vec2(.0001));
 float line=1.-smoothstep(.12,1.02,min(s.x,s.y));
 float edge=pow(1.-abs(dot(n,normalize(-world))),2.);
 vec3 c=mix(vec3(.027,.13,.15),vec3(.35,.94,.87),line*.78+edge*.36);
 if(blade!=0.)c=mix(c,vec3(.99,.64,.26),line*.8);
 col=vec4(c*(.78+.25*n.y),1.);
}
