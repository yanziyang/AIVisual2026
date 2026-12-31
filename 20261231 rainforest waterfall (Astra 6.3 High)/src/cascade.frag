#version 430
#common
in vec3 P;
in vec2 coord;
flat in vec4 data;
out vec4 frag;
void main(){
    if(P.y<-.04||clipSide<-.5)discard;
    float k=data.z;
    float age=max(coord.y,0.);
    vec2 q=vec2(coord.x+k*7.,coord.y-time*(.95+.065*fract(k*29.)));
    vec4 eddy=texture(field,q*vec2(.235,.224));
    q.x+=.11*(eddy.r-.5)*(.27+age)+.028*sin(eddy.b*7.+age*2.);
    q.y+=.036*(eddy.a-.5);
    vec4 a=texture(field,q*vec2(.384,.555));
    vec4 b=texture(field,q*vec2(1.51,.755));
    vec4 c=texture(field,q*vec2(3.96,1.84));
    float stream=texture(field,vec2(q.x*.58,.07*q.y)).w;
    float stripe=.25*a.x+.23*b.w+.27*c.z+.25*stream;
    float density=.47*eddy.b+.32*a.z+.21*b.g;
    float edge=abs(coord.x*2./data.x);
    float e=1.-smoothstep(.56,.997,edge+.13*(.5-stripe));
    float cov=e*data.y*smoothstep(.29,.73,.38*stripe+.36*density+.26*stream);
    cov*=1.-.57*smoothstep(.51,1.34,age)*smoothstep(.32,.72,eddy.g);
    cov*=smoothstep(-.48,-.04,coord.y);
    cov*=mix(.22+1.12*smoothstep(.28,.68,.38*b.r+.22*c.g+.4*a.b),1.,smoothstep(.09,.44,data.x));
    float side=smoothstep(.93,1.47,abs(P.x+.91));
    cov*=mix(1.,.48+.43*smoothstep(.35,.77,b.g),side);
    if(cov<.006)discard;
    float foam=smoothstep(.18,.72,.4*density+.37*stripe+.23*b.r+.04*age);
    float rim=pow(max(0.,1.-edge),.32);
    float light=.39+.29*shadow(P+sun*.051)+.31*foam+.18*rim;
    float laciness=smoothstep(.24,.79,stripe*.47+b.b*.21+a.r*.32);
    vec3 icy=mix(vec3(.078,.206,.224),vec3(.86,1.,1.07),foam);
    icy*=.34+.90*laciness+.34*(c.b-.38);
    icy*=.69+.29*smoothstep(1.,8.,P.y)+.15*eddy.r;
    icy+=vec3(1.2,1.15,.94)*smoothstep(.58,.85,stripe)*(.24+shadow(P)*.66);
    float cut=texture(field,vec2((P.x+.14*age)*.12,.13)).b;
    vec3 vol=mix(vec3(.14,.24,.28),vec3(.88,.95,1.),smoothstep(.1,.86,.56*cut+.23*eddy.a+.21*foam));
    frag=vec4(icy*light*vol*.81,cov);
}
