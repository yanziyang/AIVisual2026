layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;flat out vec4 vB;out vec3 vW;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 p=iA.xyz+(uR*q.x+uU*q.y)*iA.w;vQ=q;vB=iB;vW=p;gl_Position=uVP*vec4(p,1.);}
