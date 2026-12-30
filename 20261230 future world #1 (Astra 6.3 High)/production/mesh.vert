in vec3 position,normal,tint;
in vec2 uv;
in float material;
out vec3 P,N,C,L;
out vec2 U;
flat out float M;
void main(){
    P=(model*vec4(position,1.)).xyz;N=mat3(model)*normal;C=tint;U=uv;M=material;L=position;
    if(M==15.||M==16.){
        vec3 o=M==15.?vec3((position.z<0.?1.153:1.19)*sign(position.x),-.094,sign(position.z)*1.665):vec3(sign(position.x)*.655,-.096,2.53);
        float dt=max(0.,tm-2.82),speed=dt<2.?dt*dt:4.+4.*(dt-2.);
        float th=(M==15.?3.83:5.37)*speed+(M==16.?boost*tm*2.:0.);
        mat2 rr=mat2(cos(th),sin(th),-sin(th),cos(th));vec3 a=position-o,b=normal;
        if(M==15.){a.yz=rr*a.yz;b.yz=rr*b.yz;}else{a.xy=rr*a.xy;b.xy=rr*b.xy;}
        P=(model*vec4(a+o,1.)).xyz;N=mat3(model)*b;M=8.;
    }
    if(M==11.){
        vec3 q=position;
        if(q.z>2.42&&q.x>3.05&&q.y<.6){
            float a=sin(tm*5.2)*.26;
            q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*(q.xy-vec2(4,-2.7))+vec2(4,-2.7);
        }
        if(q.z>3.53&&abs(abs(q.x)-1.8)<.62&&q.y>.401&&q.y<2.22&&tint.x!=1.85){
            q.y=mix(q.y,1.31,.91*exp(-pow(abs(tm-31.66)*10.,2.)));
        }
        P=(model*vec4(q,1.)).xyz;
    }
    vec3 v=(P-eye)*cam;
    gl_Position=vec4(v.xy*vec2(res.y/res.x,1.)/fov+2.*jit*v.z,v.z*1.000032-.120002,v.z);
}
