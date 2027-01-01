layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 tone;
layout(location=3) in vec4 plant;
uniform mat4 viewProjection;
out vec3 point, surfaceNormal;
out vec4 color;
void main(){
    float c=cos(plant.w),s=sin(plant.w);
    mat2 turn=mat2(c,s,-s,c);
    vec2 wind=breeze(plant.xy,time,gust);
    wind+=vec2(sin(time*3.1+plant.w*11.),cos(time*2.9+plant.w*8.))*.029;
    float h=max(position.y,0.);
    vec2 p=plant.xy+plant.z*(turn*position.xz+wind*h*h*.81);
    point=vec3(p.x,land(plant.xy)+plant.z*(position.y-.24*dot(wind,wind)*h*h),p.y);
    vec2 n=turn*normal.xz;
    surfaceNormal=normalize(vec3(n.x,normal.y-dot(n,wind)*1.6*h,n.y));
    color=vec4(tone.rgb*(.86+.21*fract(plant.w*2.41)),tone.a);
    gl_Position=viewProjection*vec4(point,1.);
}
