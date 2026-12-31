#version 430
#common
in vec3 P,N;
in vec2 body;
flat in vec2 kind;
out vec4 frag;
void main(){
    if(P.y*clipSide<0.)discard;
    vec3 n=normalize(N);
    vec3 view=normalize(eye-P);
    if(dot(n,view)<0.)n=-n;
    float sh=shadow(P);
    float x=body.x,y=body.y;
    vec3 belly=mix(vec3(.82,.69,.42),vec3(.023,.112,.13),smoothstep(-.095,.083,y));
    float scales=.035*sin(x*197.)*cos(238.*y);
    vec3 c=belly+scales;
    c=mix(c,vec3(.025,.046,.054),1.-smoothstep(.024,.045,abs(y-.005)));
    float stripe=(1.-smoothstep(.011,.024,abs(y-.03+.023*x)))*smoothstep(.17,.26,x);
    c=mix(c,mix(vec3(.031,.71,.81),vec3(.93,.66,.12),smoothstep(.44,.79,kind.y)),stripe);
    if(kind.x>.5){
        c=mix(vec3(.53,.18,.034),vec3(1.,.48,.068),kind.y);
        c*=.83+.17*cos(165.*y-41.*x);
    }
    float r=length(body-vec2(.127,.033));
    c=mix(c,vec3(.91,.8,.42),1.-smoothstep(.036,.041,r));
    c=mix(c,vec3(.0015),1.-smoothstep(.024,.03,r));
    float glint=1.-smoothstep(.003,.009,length(body-vec2(.118,.046)));
    vec3 lit=c*(.23+.15*n.y+sh*caustic(P)*vec3(.78,1.,.97)*max(.0,dot(sun,n)));
    lit+=stripe*c*.27+pow(sat(dot(n,normalize(sun+view))),45.)*(.62+.84*sh)+glint;
    frag=vec4(lit,length(P-eye));
}
