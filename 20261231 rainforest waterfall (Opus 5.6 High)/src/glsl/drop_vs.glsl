uniform mat4 uVP;uniform vec3 uRt,uUp;uniform vec4 uDrop;uniform float uLong;out vec2 vU;out vec3 vP;
void main(){vec2 e=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*vec2(1.05,1.6);vU=e;vP=uDrop.xyz+(uRt*e.x+uUp*e.y)*uDrop.w;gl_Position=uVP*vec4(vP,1.);}
