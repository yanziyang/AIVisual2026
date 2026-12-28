#version 330
uniform sampler2D frame,titleTex,b,c1,d1;
uniform float time,fade,card,flash;
in vec2 uv;
out vec4 col;
float hash(vec2 p){return fract(52.982*fract(.06711056*p.x+.00583715*p.y));}
void main(){
 vec2 p=uv-.5;
 float d=dot(p,p);
 vec3 c=.25*(texture(frame,uv).rgb+texture(b,uv).rgb+texture(c1,uv).rgb+texture(d1,uv).rgb);
 vec3 glint=textureLod(frame,uv,4.1).rgb;
 c+=max(vec3(0.),glint-.48)*.22;
 c*=1.07-.72*d;
 c=clamp((c-.032)*1.08,0.,1.);
 if(card>0.){
    vec2 q=p/(.94+.030*card)+.5;
    float m=texture(titleTex,vec2(q.x,1.-q.y)).r;
    float f=textureLod(titleTex,vec2(q.x,1.-q.y),4.).r;
    float streak=exp(-pow(abs(uv.x-card*.48),2.)*26.);
    c*=.46;
    c+=vec3(.7,.86,.98)*f*.44;
    c=mix(c,mix(vec3(.64,.78,.82),vec3(1.,.95,.77),smoothstep(.40,.61,uv.y))+streak*.25,m);
 }
 c+=flash*vec3(.66,.93,1.);
 c+=(hash(gl_FragCoord.xy+time*248.)-.5)*.021;
 col=vec4(c*fade,1.);
}
