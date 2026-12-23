in vec2 st;
out vec4 frag;
uniform sampler2D hdr,depth,lightTex,source,blurred;
uniform vec2 delta;uniform float samples;
float readZ(vec2 q){return .091/(1.00076-(texture(depth,q).r*2.-1.));}
#ifdef FOG
void main(){
    vec3 d=ray(st);
    float z=min(readZ(st),30.);
    float scatter=0.;
    float phase=hash(gl_FragCoord.xy);
    for(int i=0;i<40;i++){
        float a=(float(i)+phase)*z/40.;
        vec3 p=eye+d*a;
        vec3 v=shuv(p);
        float s=texture(shade,v);
        scatter+=s*exp(-.055*a)*(1.-cave(p));
    }
    float g=sat(dot(d,sun));
    float mask=1.-.86*smoothstep(60.,68.,eye.z);
    vec3 c=gold*scatter*(.002+.046*pow(g,8.))*z/30.*mask;
    frag=vec4(c,1.);
}
#endif
#ifdef SOFT
void main(){
    vec3 c=texture(source,st).rgb*.227;
    for(int i=1;i<=4;i++){
       vec2 off=delta*float(i);
       c+=(texture(source,st+off).rgb+texture(source,st-off).rgb)*(.195*exp(-.16*(float(i*i)-1.)));
    }
    frag=vec4(c,1.);
}
#endif
#ifdef GRADE
vec3 fetch(vec2 s){
    vec3 c=texture(hdr,s).rgb;
    float z=readZ(s);
    float aperture=3.25*abs(1./z-1./8.);
    aperture=min(10.,aperture);
    if(aperture>.48){
        for(int j=0;j<10;j++){
            float a=float(j)*2.4;
            vec2 o=vec2(cos(a),sin(a))*sqrt((float(j)+.5)*.1);
            c+=texture(hdr,s+o*aperture*px).rgb;
        }
        c/=11.;
    }
    return c;
}
void main(){
    vec2 v=st-.5;
    vec3 c=fetch(st);
    // Estimate local occlusion from opposing pairs in the depth buffer.
    float tz=readZ(st),ao=0.;
    vec2 radius=vec2(1.,1.7778)*min(.037,.16/tz);
    for(int j=0;j<10;j++){
        float a=float(j)*2.4+hash(gl_FragCoord.xy)*1.7;
        vec2 off=radius*vec2(cos(a),sin(a))*(.12+float(j)*.088);
        vec2 h=tz-vec2(readZ(st+off),readZ(st-off));
        vec2 r=h*inversesqrt(h*h+sq(length(off)*tz))*max(vec2(0.),1.-abs(h)/.58);
        ao+=sat((r.x+r.y)*.6-.05);
    }
    c*=1.-.072*ao;
    float outside=smoothstep(56.,62.5,eye.z);
    vec3 shafts=texture(lightTex,st).rgb;
    float z=readZ(st);
    shafts*=smoothstep(.1,3.2,z);
    vec3 glow=texture(blurred,st).rgb;
    c+=shafts+glow*.074;
    float adaptation=1.+1.36*smoothstep(42.,51.,eye.z)*(1.-smoothstep(60.,65.,eye.z));
    c*=adaptation*(1.08-.91*dot(v,v));
    c*=mix(vec3(.98,1.,1.03),vec3(1.05,1.,.967),outside);
    c=max(vec3(0),c);
    c=c*(2.45*c+.09)/(c*(2.27*c+.71)+.18);
    c=pow(max(vec3(.0),c),vec3(.49));
    float lum=dot(c,vec3(.22,.68,.1));
    c=mix(vec3(lum),c,.93);
    c+=vec3(.002,.012,.019)*(1.-lum);
    frag=vec4(c,1.);
}
#endif
#ifdef FINISH
void main(){
    vec3 c=texture(source,st).rgb;
    vec3 u=texture(source,st+vec2(px.x,0)).rgb+texture(source,st-vec2(px.x,0)).rgb+texture(source,st+vec2(0,px.y)).rgb+texture(source,st-vec2(0,px.y)).rgb;
    c=(c+.14*(4.*c-u))/samples;
    float grain=hash(gl_FragCoord.xy+mod(483.*t,113.))-.5;
    c+=grain*.012;
    c*=smoothstep(-.16,1.65,t)*(1.-smoothstep(93.4,96.,t));
    frag=vec4(c,1.);
}
#endif

