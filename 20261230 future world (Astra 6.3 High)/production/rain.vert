out vec4 color;
void main(){
    float id=float(gl_VertexID/2);float k=float(gl_VertexID%2);vec3 r=vec3(hash(vec2(id,15)),hash(vec2(id,64)),hash(vec2(id,91)));
    vec3 speed=vec3(2.14,-13.-r.x*5.,-1.);
    vec3 p=mod(r*38.+tm*speed-eye+19.,38.)-19.;
    float fade=(1.-smoothstep(11.,18.,length(p)))*smoothstep(1.5,3.,length(p));
    vec3 q=p+eye;
    float illum=.45+.5*pow(sin(q.z*.34),4.);
    p+=speed*(k-.5)*.009;
    vec3 v=p*cam;
    gl_Position=vec4(v.xy*vec2(res.y/res.x,1.)/fov+2.*jit*v.z,v.z*1.000032-.120002,v.z);
    color=vec4(mix(vec3(.36,.6,.8),vec3(.94,.58,.32),pow(r.y,6.))*fade*illum*(.27+.62*pow(r.z,5.)),length(p));
}
