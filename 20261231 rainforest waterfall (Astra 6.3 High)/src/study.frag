#version 430
#cut
in vec3 P,N;
in vec4 A;
flat in float K;
uniform mat4 sunVP;
uniform sampler2DShadow solar;
uniform sampler3D volume;
uniform vec3 sun,eye;
layout(location=0) out vec3 clay;
layout(location=1) out vec3 lighting;
void main(){
    if(cutout(A,K))discard;
    vec3 v=normalize(eye-P);
    vec3 n=normalize(N);
    if(dot(v,n)<0.)n=-n;
    float z=length(P-eye);
    vec4 open=texture(volume,(P+n*.21+vec3(14,5,7))/vec3(28,26,46));
    vec3 st=(sunVP*vec4(P+n*.028,1.)).xyz*.5+.5;
    float vis=texture(solar,st-vec3(0,0,.00026));
    float diff=.42+.43*dot(n,normalize(vec3(.62,1.,.35)));
    float soft=smoothstep(.04,.78,open.g);
    vec3 pale=mix(vec3(.15,.192,.211),vec3(.975,.935,.82),diff);
    clay=mix(pale*(.56+.53*soft),vec3(.82,.84,.82),.012*z);
    vec3 ambient=vec3(.23,.315,.374)*(.25+.8*soft)+vec3(.25,.33,.31)*sqrt(open.r);
    lighting=ambient+vec3(.68,.546,.33)*vis*(.38+.71*abs(dot(n,sun)));
}
