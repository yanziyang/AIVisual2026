#version 330
in vec2 q;
flat in vec3 params;
uniform float time;
uniform sampler3D noiseTex;
out vec4 color;
float n(vec3 p){return texture(noiseTex,p/96.).r;}
void main(){
    float l=length(q);if(l>1.)discard;
    int m=int(params.y);float a=params.x;
    vec3 p=vec3(q*3.05,params.z*19.32+time*2.34);
    p.y-=time*1.69;
    vec3 c=vec3(.928,.945,.95);
    if(m==0){
        a*=pow(1.-l,1.42)*(.43+n(p)*1.04);
    } else if(m<3){
        c=(m==1?vec3(4.,1.562,.32):vec3(.36,.72,1.46));
        a*=pow(1.-l,2.);
    } else if(m<5){
        float f=n(p)+.55*n(p*2.07)+.25*n(p*4.28)+.137*n(p*9.)+.065*n(p*21.);
        float d=f+.45-1.52*l;
        float bright=clamp((d+.62*f)*.76+1.56*(a-.96),0.,1.67);
        float fire=(m==3?smoothstep(.58,1.16,bright)*smoothstep(.36,.86,a):0.);
        c=vec3(.089,.09,.097)*(.44+.71*f)+vec3(.17,.136,.112)*max(0.,q.y+q.x*.38);
        c+=fire*mix(vec3(1.43,.195,.008),vec3(3.4,1.95,.55),smoothstep(1.02,1.62,bright));
        a=clamp(a*2.42,0.,.91)*smoothstep(.15,.74,d)*(1.-smoothstep(.71,1.,l));
    } else c=vec3(.052,.04,.04);
    color=vec4(c*min(1.,a),m==1||m==2?0.:min(1.,a));
}
