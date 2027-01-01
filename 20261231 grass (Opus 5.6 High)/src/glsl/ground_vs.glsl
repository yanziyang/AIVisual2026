layout(location=0)in vec3 aL;uniform mat4 uVP;uniform vec2 uOrg;out vec3 vP;void main(){vec2 p=aL.xz+uOrg;vP=vec3(p.x,landH(p),p.y);gl_Position=uVP*vec4(vP,1.);}
