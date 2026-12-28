#version 330
in vec2 uv;
uniform mat3 cam;
uniform float region,f,pan,time;
uniform int terrain;
uniform sampler2D sky,land;
uniform sampler3D noiseTex;
uniform vec2 wind;
layout(location=0)out vec4 color;
layout(location=1)out vec2 flow;
void main(){
    vec2 q=(uv-.5)*vec2(1.,.5625)/f;
    vec3 ray=normalize(cam*vec3(q,-1.));
    vec2 a=normalize(-cam[2].xz);
    vec2 xy=vec2(dot(ray.xz,vec2(-a.y,a.x)),ray.y);
    vec2 st=vec2(region,.531)+xy*vec2(.51,-.98);
    if(st.y>.86)st.y=.86+.139*(1.-exp(-7.19*(st.y-.86)));
    if(st.x<.1)st.x=.001+.099*exp((st.x-.1)*10.1);
    if(st.x>.9)st.x=.999-.099*exp((.9-st.x)*10.1);
    vec3 c=textureLod(sky,clamp(st,vec2(.001),vec2(.999)),0.).rgb;
    c=mix(c,vec3(.028,.126,.187),smoothstep(.0,.36,-st.y));
    vec2 mountain=vec2(.5+pan*.67,.5)+vec2(xy.x,-xy.y-cam[2].y)*vec2(.56,.86);
    mountain+=.043*vec2(ray.x,ray.z);
    vec3 ground=texture(land,1.-abs(1.-abs(mountain))).rgb;
    float h=terrain==1?1.:smoothstep(.355,.59,-ray.y + .145*(.4-dot(c,vec3(.33))));
    c=mix(c,ground*.91+vec3(.047,.067,.085),h);
    c=mix(c,vec3(.67,.738,.78),.21*h*(1.-h)*4.);
    vec2 pp=(uv-.5)*vec2(1.,.5625);
    vec3 p=vec3(pp.x,pp.y,0.)*2.2+vec3(-time*.56,.11*time,time*.13);
    float mist=texture(noiseTex,p*.043).r+.45*texture(noiseTex,p*.095).r+.21*texture(noiseTex,p*.24).r;
    float thin=smoothstep(.89,1.37,mist)*.32*smoothstep(.08,.47,length(pp));
    c=mix(c,vec3(1.,.926,.818),thin);
    float glare=exp(-4.*length((st-vec2(.005,.51))*vec2(1.8,1.)));
    color=vec4(c+vec3(.65,.32,.09)*glare,1.);
    flow=wind;
}
