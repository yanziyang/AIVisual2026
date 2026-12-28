#version 330
in vec3 tint,shape;
out vec4 col;
void main(){
 float dark=smoothstep(-.01,.045,shape.y);
 float eye=smoothstep(.012,.027,length(shape.xy-vec2(-.355,.021)));
 float silver=(1.0-.58*dark)*(.12+.88*eye)*(shape.x>.26?.72:1.);
 vec3 c=tint*silver*vec3(.67,.88,.99);
 c+=vec3(.13,.19,.22)*exp(-120.*abs(shape.y-.019));
 col=vec4(mix(c,vec3(.015,.27,.36),clamp(.23+.37*gl_FragCoord.z-.92*gl_FragCoord.w,.1,.64)),1);
}
