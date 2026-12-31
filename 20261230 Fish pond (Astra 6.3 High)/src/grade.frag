in vec2 uv;
uniform sampler2D scene,under;
out vec4 frag;
float coc(float d){
    return min(.039*size.x,.014*aperture*size.x*abs(d-focus)/max(d,.08));
}
void main(){
    vec4 c=textureLod(scene,uv,0.);
    float blur=coc(c.a);
    bool macro=story>=6.&&story<13.;
    if(macro&&c.a>focus+.06)blur=max(blur,.034*size.x);
    float angle=fract(time*0.311)*6.283185;
    float occ=0.;
    vec3 sum=c.rgb; float total=1.;
    vec2 rot=vec2(cos(angle),sin(angle));
    vec3 bloom=vec3(0.);
    for(int i=0;i<36;i++){
        rot=mat2(-.73737,.67549,-.67549,-.73737)*rot;
        float rad=sqrt((float(i)+.57)/36.);
        float dist=rad*max(blur,1.1);
        vec2 q=uv+rot*dist/size;
        vec4 s=textureLod(scene,q,clamp(log2(max(.1,blur))-.29*rad-2.12,0.,4.6));
        if(macro&&c.a>focus+.04)s=textureLod(under,q,clamp(log2(max(.1,blur))-2.26,0.,4.8));
        float wt=smoothstep(dist-1.,dist+.3,coc(s.a));
        wt=mix(max(wt,step(c.a,s.a)*.54),1.,smoothstep(4.,13.,blur));
        if(macro&&c.a>focus+.04)wt*=smoothstep(focus+.004,focus+.05,s.a);
        sum+=s.rgb*wt;total+=wt;
        if(i<12){
            float depth=textureLod(scene,uv+rot*rad*.018,1.).a;
            float delta=(c.a-depth)/min(1.,focus);
            occ+=smoothstep(.002,.014,delta)*(1.-smoothstep(.03,.117,delta));
            bloom+=max(vec3(.0),textureLod(scene,uv+rot*rad*.045,4.).rgb-.58);
        }
    }
    vec3 color=mix(c.rgb,sum/total,smoothstep(.21,1.75,blur));
    color*=1.-occ*.054*(1.-smoothstep(1.,9.,blur));
    color+=bloom*.005*(macro?.1:1.);
    vec2 w=uv*2.-1.;
    color*=1.12-.168*dot(w,w);
    color=mat3(1.054,-.012,-.021,-.031,1.016,-.008,-.014,.004,1.073)*color;
    color=max(vec3(0.),color);
    color=(color*(2.51*color+.03))/(color*(2.43*color+.59)+.14);
    color+=vec3(.0027,.006,.0065);
    frag=vec4(sqrt(clamp(color,0.,1.)),1.);
}
