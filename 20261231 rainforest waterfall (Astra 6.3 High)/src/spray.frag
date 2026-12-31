#version 430
#common
in vec2 uv;
in vec3 P;
flat in vec4 data;
out vec4 frag;
void main(){
    float r=dot(uv,uv);
    if(r>1.)discard;
    float m=data.x,a=data.y;
    float light=texture(solar,solarCoord(P)-vec3(0,0,.0003));
    vec3 c=vec3(.62,.79,.89)*(.53+.41*data.z+.39*light);
    if(m==1.){
        float cloud=texture(field,uv*.21+data.zw+time*.026).z;
        a*=sq(1.-r)*(.35+1.4*cloud);
    }else if(m==2.){
        c=mix(vec3(.21,.29,.23),vec3(3.5,2.76,1.42),light);
        a*=(1.-r)*(.31+.69*light);
    }else if(m==3.){
        c=vec3(.37,.74,.79)*(.43+1.63*light);
        a*=1.-r;
    }else if(m==4.){
        float glint=1.-smoothstep(.03,.22,length(uv-vec2(.19,.49)));
        c=vec3(.64,.97,1.3)*(.15+1.45*r*r+2.*glint);
        a*=.13+.64*pow(r,3.)+.51*glint;
    }else{
        a*=1.-r;
        c*=1.+.72*light;
    }
    frag=vec4(c,a);
}
