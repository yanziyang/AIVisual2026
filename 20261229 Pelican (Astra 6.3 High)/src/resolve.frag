#version 330
in vec2 uv;
uniform sampler2D beauty,geom,noiseTex;
uniform mat3 rays;
uniform float weight,phase;
out vec4 accum;
void main(){
 vec4 m=texture(geom,uv);
 vec3 light=texture(beauty,uv).rgb;
 if(m.w>0.&&m.w<23.){
    float ang=6.283185*(texture(noiseTex,gl_FragCoord.xy/512.).g+phase);
    vec2 u=vec2(cos(ang),sin(ang));
    float occ=0.;
    vec3 p=normalize(rays*vec3(uv*2.-1.,1.))*m.w;
    float rad=.215/(m.w*length(rays[1]));
    for(int i=0;i<10;i++){
       float t=(float(i)+.5)*.1;
       vec2 xy=uv+u*vec2(.5625,1.)*rad*(.018+t*t)*.52;
       float z=texture(geom,xy).w;
       vec3 d=normalize(rays*vec3(xy*2.-1.,1.))*z-p;
       float k=dot(d,d);
       occ+=max(0.,dot(m.xyz,d)*inversesqrt(k+.000003)-.115)/(1.+k*26.);
       u=mat2(-.737369,.67549,-.67549,-.737369)*u;
    }
    light*=max(vec3(.169),exp(-vec3(.233,.257,.268)*occ));
 }
 accum=vec4(min(light,vec3(12.)),1.)*weight;
}
