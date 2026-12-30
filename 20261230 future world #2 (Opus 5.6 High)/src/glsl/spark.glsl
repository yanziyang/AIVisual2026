in vec2 vU;in vec3 vC;in float vZ;flat in float vL2;flat in float vTail;out vec4 o;
void main(){vec2 q=vec2(max(abs(vU.x)-(vL2-1.),0.),vU.y);float r=length(q);if(r>1.)discard;o=vec4(vC*smoothstep(1.,.55,r)*mix(1.,3.2*pow(clamp(.5-.5*vU.x/vL2,0.,1.),2.6),vTail),0.);}
