in vec3 pos,normal;
out vec3 P,N;
uniform int drop;
void main(){
    P=pos; N=normal;
    if(drop==0){
        float e=.00045;
        P.z=water(P.xy);
        vec2 h=vec2(e,0.);
        N=vec3(water(P.xy-h)-water(P.xy+h),water(P.xy-h.yx)-water(P.xy+h.yx),2.*e);
    }
    gl_Position=vp*vec4(P,1.);
}
