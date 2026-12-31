in vec2 uv;
uniform sampler2D scene;
uniform mat4 back;
out vec4 frag;
void main(){
    vec4 c=texture(scene,uv);
    vec4 q=back*vec4(uv*2.-1.,0.,1.);
    vec3 d=normalize(q.xyz/q.w-eye);
    float distance=min(c.a,1.65);
    float ray=0.;
    float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(3.73,78.259)))*4173.163);
    for(int i=0;i<18;i++){
        vec3 pos=eye+distance*((float(i)+jitter)/18.)*d;
        vec2 p=(pos.xy-pos.z*sun.xy/sun.z)*vec2(.52,1.);
        float beam=noiseVal(vec3(p*17.,time*.28))*.61+noiseVal(vec3(52.*p,time*.19))*.39;
        ray+=smoothstep(.548,.746,beam);
    }
    vec3 fog=vec3(.004,.084,.093);
    vec3 extinction=exp(-distance*vec3(1.32,1.04,.896));
    vec3 col=mix(fog,c.rgb,extinction);
    col+=vec3(.306,.439,.332)*(ray/18.)*(1.-exp(-3.*distance))*(.66+.52*d.z);
    col*=.89+.27*smoothstep(-.28,.18,d.z);
    frag=vec4(col,c.a);
}
