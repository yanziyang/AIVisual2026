in vec2 uv;
uniform sampler2D picture, depths;
uniform vec2 pixel;
uniform float sharpDistance, lensScale;
out vec4 frag;
const float nearClip=.045;
const float farClip=530.;
float distanceAt(vec2 sampleUV){
    float depth=texture(depths,sampleUV).r;
    return nearClip*farClip/(farClip-depth*(farClip-nearClip));
}
float circle(float z){return clamp(lensScale*(1./sharpDistance-1./z),-49.,49.);}
void main(){
    float centre=distanceAt(uv);
    float coc=circle(centre);
    float radius=max(1.0,abs(coc));
    float halfTurn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283185;
    vec3 farSum=texture(picture,uv).rgb*2.;
    vec3 frontSum=vec3(0.);
    float farWeight=2., frontWeight=0.;
    for(int i=0;i<28;i++){
        float ordinal=float(i)+.5;
        float ratio=sqrt(ordinal/28.);
        float angle=ordinal*2.399963+halfTurn;
        vec2 arm=vec2(cos(angle),sin(angle))*ratio;
        vec2 farUV=uv+arm*radius*pixel;
        float farZ=distanceAt(farUV);
        float farW=farZ>centre*.94 || coc< -2. ? 1. : .08;
        farSum+=texture(picture,farUV).rgb*farW;
        farWeight+=farW;
        vec2 frontUV=uv+arm*49.*pixel;
        float frontZ=distanceAt(frontUV);
        float contribution=smoothstep(49.*ratio-3.,49.*ratio+2.,-circle(frontZ));
        contribution*=1.-smoothstep(centre*.90,centre*.99,frontZ);
        frontSum+=texture(picture,frontUV).rgb*contribution;
        frontWeight+=contribution;
    }
    vec3 background=farSum/farWeight;
    float frontAlpha=1.-exp(-frontWeight*.19);
    vec3 foreground=frontSum/max(.0001,frontWeight);
    float mixWeight=max(smoothstep(.70,6.8,radius),frontAlpha);
    frag=vec4(mix(background,foreground,frontAlpha),mixWeight);
}
