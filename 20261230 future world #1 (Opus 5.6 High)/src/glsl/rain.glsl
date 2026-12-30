in float vA;in vec2 vQ;out vec4 o;uniform vec3 uCol;void main(){float a=vA*(1.-abs(vQ.x*2.-1.));o=vec4(uCol*a,0.);}
