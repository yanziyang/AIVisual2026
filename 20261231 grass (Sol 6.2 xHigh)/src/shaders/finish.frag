in vec2 uv;
uniform sampler2D picture, bloom, focus;
uniform float exposure, fade, time;
uniform vec2 sunScreen;
out vec4 frag;
vec3 filmic(vec3 x){return clamp((x*(2.34*x+.039))/(x*(2.26*x+.68)+.138),0.,1.);}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
    vec2 p=uv-.5;
    float vignette=1.-.35*dot(p*vec2(1.15,.83),p*vec2(1.15,.83));
    vec4 soft=texture(focus,uv);
    vec3 c=mix(texture(picture,uv).rgb,soft.rgb,soft.a);
    vec3 glare=texture(bloom,uv).rgb;
    c+=glare*vec3(.25,.20,.15);
    vec2 ds=(uv-sunScreen)*vec2(1.77,1.);
    float veil=exp(-7.2*length(ds))*.035;
    c+=vec3(1.,.56,.22)*veil;
    c*=exposure*vignette;
    c=mix(c,vec3(dot(c,vec3(.27,.66,.07))),.12*smoothstep(.44,2.2,max(c.r,c.g)));
    c=filmic(c);
    c=pow(c,vec3(.455,.463,.465));
    c=mix(c,c*vec3(.90,.97,1.03),1.-smoothstep(.04,.54,c.g));
    c+=.005*(grain(gl_FragCoord.xy+vec2(floor(time*24.)*7.3,17.))- .5);
    frag=vec4(clamp(c,0.,1.)*fade,1.);
}
