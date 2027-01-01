vec3 skyBase(vec3 d){
    float h=max(0.,d.y);
    float mu=max(0.,dot(d,sun));
    vec3 high=mix(vec3(.12,.29,.58),vec3(.20,.32,.53),warmth);
    vec3 horizon=mix(vec3(.49,.58,.73),vec3(.93,.60,.32),warmth);
    vec3 c=mix(horizon,high,1.-exp(-4.2*h));
    c+=vec3(.70,.32,.085)*pow(mu,15.)*(.52+.46*warmth);
    c+=vec3(1.45,.63,.17)*pow(mu,128.);
    return c;
}
vec3 skyColor(vec3 d){
    vec3 c=skyBase(d);
    float mu=dot(d,sun);
    if(d.y>.016){
        vec2 plane=eye.xz*.0017+d.xz/(.24+d.y)*vec2(1.75,3.6);
        plane+=vec2(time*.005,-time*.002);
        vec2 warp=vec2(noise(plane*.6),noise(plane*.7+11.));
        float cloud=fbm(plane+warp*1.5);
        float mask=smoothstep(.472,.620,cloud)*smoothstep(.016,.086,d.y);
        float edge=smoothstep(.46,.64,cloud-fbm(plane+warp*1.5+vec2(.12,.08))+.55);
        vec3 body=mix(vec3(.20,.29,.40),vec3(.44,.37,.37),warmth);
        vec3 rim=mix(vec3(.77,.81,.83),vec3(1.03,.64,.36),warmth);
        c=mix(c,mix(body,rim,edge*.72+pow(max(0.,mu),12.)*.23),mask*.85);
    }
    c+=vec3(15.,8.8,3.6)*smoothstep(.999885,.999935,mu);
    return c;
}
