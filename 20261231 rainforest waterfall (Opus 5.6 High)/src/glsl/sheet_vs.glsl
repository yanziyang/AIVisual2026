layout(location=0) in vec2 aG;layout(location=1) in vec3 aO;uniform mat4 uVP;uniform sampler2D tPos;out vec3 vP;out vec2 vUV;
void main(){ivec2 z=textureSize(tPos,0);vec2 g=clamp(aG,0.,32.);ivec2 q=min(ivec2(aO.xy+g*aO.z),z-1);vec3 p=texelFetch(tPos,q,0).xyz;
 if(aG!=g){ivec2 e=ivec2(max(1.,aO.z));vec3 a=texelFetch(tPos,clamp(q-ivec2(e.x,0),ivec2(0),z-1),0).xyz,b=texelFetch(tPos,clamp(q+ivec2(e.x,0),ivec2(0),z-1),0).xyz,c=texelFetch(tPos,clamp(q-ivec2(0,e.y),ivec2(0),z-1),0).xyz,d=texelFetch(tPos,clamp(q+ivec2(0,e.y),ivec2(0),z-1),0).xyz;vec3 n=normalize(cross(b-a,d-c)+1e-5);p-=n*.10*aO.z*(aO.x<-1.?0.:1.)*SKIRT;}
 vP=p;vUV=(vec2(q)+.5)/vec2(z);gl_Position=uVP*vec4(p,1.);}
