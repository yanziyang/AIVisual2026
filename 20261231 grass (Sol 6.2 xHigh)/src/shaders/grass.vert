layout(location=0) in vec2 strip;
layout(location=1) in vec4 root;
layout(location=2) in vec4 form;
uniform mat4 viewProjection;
out vec3 point, bladeNormal;
out vec2 local;
flat out vec3 rootInfo;
flat out float cultivar;
void main(){
    float u=strip.x, side=strip.y;
    float y=land(root.xy);
    vec2 axis=vec2(cos(form.x),sin(form.x));
    vec2 tangent=vec2(-axis.y,axis.x);
    vec2 flow=breeze(root.xy,time,gust);
    float flutter=sin(time*(5.+form.y*4.)+form.y*61.+u*3.)*.034
                 +sin(time*2.7+dot(root.xy,vec2(1.6,2.3)))*.017;
    vec2 bend=flow*(.61+.58*form.z)+axis*form.w+tangent*flutter;
    bool heroBlade=time<7. && distance(root.xy,vec2(-.16,.21))<.002;
    if(heroBlade && time>5.52){
        float rebound=time-5.52;
        bend-=axis*.12*sin(rebound*27.)*exp(-rebound*5.4);
    }
    bend*=min(1.,1.02/max(.001,length(bend)));
    float curvature=u*u*(.58+.42*u);
    vec2 mid=root.xy+root.z*bend*curvature;
    float bladeY=y+root.z*(u-.46*dot(bend,bend)*u*u*u);
    float twist=form.y*1.12+.8*u+flutter*4.;
    vec2 along=heroBlade?normalize(vec2(.96,-.18+.22*u+flutter*2.)):mix(tangent,axis,twist*.58);
    float opening=pow(max(0.,1.-pow(u,1.44)),.78)*mix(.53,1.,smoothstep(0.,.22,u));
    float halfWidth=root.w*opening;
    float fold=abs(side)*halfWidth*(.23+.12*sin(form.y*21.));
    point=vec3(mid.x,bladeY,mid.y)+vec3(along.x,-.14*side,along.y)*side*halfWidth-vec3(0.,fold,0.);
    vec3 across=normalize(vec3(along.x,-.22*sign(side)-.14,along.y));
    vec3 up=normalize(vec3(2.*bend.x*u,1.-1.38*dot(bend,bend)*u*u,2.*bend.y*u));
    bladeNormal=normalize(cross(across,up));
    local=strip;
    rootInfo=vec3(root.xy,form.y);
    cultivar=form.z;
    gl_Position=viewProjection*vec4(point,1.);
}
