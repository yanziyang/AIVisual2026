in vec3 pos,normal,color,params;
out vec3 P,N,C,V;
uniform int mode;
void main(){
    P=pos;N=normal;C=color;V=params;
    if(params.x==6.||params.x==8.){
        P.x+=.015*max(0.,P.z+.12)*sin(2.8*time+P.x*3.4+P.y*2.4);
    }
    vec3 p=P;
    if(mode==0&&P.z<0.){
        vec3 v=normalize(eye-P);
        p.z*=clamp(v.z/sqrt(.777+v.z*v.z),.19,.751);
    }
    gl_Position=vp*vec4(p,1.);
}
