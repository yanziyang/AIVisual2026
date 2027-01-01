uniform sampler2D sunDepth;
uniform mat4 lightProjection;
float visibilityQuick(vec3 p){
    vec3 q=(lightProjection*vec4(p,1.)).xyz*.5+.5;
    if(any(lessThan(q,vec3(.009))) || any(greaterThan(q,vec3(.991))))return 1.;
    return q.z-.0026<texture(sunDepth,q.xy).r ? 1. : .49;
}
float visibility(vec3 p){
    vec3 q=(lightProjection*vec4(p,1.)).xyz*.5+.5;
    if(q.z<=0. || q.z>=1. || any(lessThan(q.xy,vec2(.012))) || any(greaterThan(q.xy,vec2(.988)))) return 1.;
    vec2 size=vec2(textureSize(sunDepth,0));
    vec2 texel=1.8/size;
    float visibility=0.;
    for(int x=-1;x<=1;x++){
        for(int y=-1;y<=1;y++){
            float threshold=texture(sunDepth,q.xy+vec2(x,y)*texel).r;
            visibility+=float(q.z-.0026<threshold);
        }
    }
    return mix(.43,1.,visibility/9.);
}
