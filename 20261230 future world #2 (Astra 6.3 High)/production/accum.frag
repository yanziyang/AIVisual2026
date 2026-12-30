in vec2 st;out vec4 color;
uniform float weight;
uniform float seed;
vec3 point(vec2 uv,float z){return vec3((uv*2.-1.)*vec2(length(sx.xyz),length(sy.xyz))*z,z);}
void main(){
    vec4 c=texture(pic,st);
    vec2 px=1./vec2(textureSize(pic,0));
    vec3 p=point(st,c.a);
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 n=-normalize(cross(dx,dy));
    float occ=0.;
    if(c.a<12.&&abs(n.z)<1.1){
        float t=hash(st+seed)*6.28318;
        vec2 a=vec2(cos(t),sin(t));
        for(int i=0;i<16;i++){
            a=mat2(-.73737,.67549,-.67549,-.73737)*a;
            float r=(float(i)+.7)/16.;
            vec2 uv=st+a*px*(2.+r*r*min(162.,.092/(c.a*length(sy.xyz)*px.y)));
            float z=texture(pic,uv).a;
            vec3 q=point(uv,z)-p;
            float dis=length(q);
            occ+=max(0.,dot(n,q)/max(.001,dis)-.127)*smoothstep(.17,.01,dis);
        }
    }
    vec3 rgb=max(vec3(0.),c.rgb);
    rgb*=mix(exp(-occ*.177),1.,smoothstep(.92,2.5,max(rgb.x,max(rgb.y,rgb.z))));
    color=vec4(min(rgb,vec3(35.))*weight,weight);
}
