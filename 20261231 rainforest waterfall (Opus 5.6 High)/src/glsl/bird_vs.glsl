layout(location=0) in vec4 aC;layout(location=1) in vec2 aQ;uniform sampler2D tPose,tPoseN;uniform mat4 uVP,uM;uniform vec4 uRow,uRow2;out vec3 vP,vN;out vec4 vC;out vec2 vQ;out vec3 vL;
vec3 at(sampler2D s){int i=gl_VertexID;vec3 a=mix(texelFetch(s,ivec2(i,int(uRow.x)),0).xyz,texelFetch(s,ivec2(i,int(uRow.y)),0).xyz,uRow.z),b=mix(texelFetch(s,ivec2(i,int(uRow2.x)),0).xyz,texelFetch(s,ivec2(i,int(uRow2.y)),0).xyz,uRow2.z);return mix(a,b,uRow2.w);}
void main(){vL=at(tPose);vec4 p=uM*vec4(vL,1.);vP=p.xyz;vN=mat3(uM)*at(tPoseN);vC=aC;vQ=aQ;gl_Position=uVP*p;}
