// Glowing specks, drawn as short streaks along their path: a round soft spot, averaged exactly over the way it moves. So the pieces of one path join without beads.
in vec3 vC; in vec2 vQ; in float vL; out vec4 o; float erf(float x){ float q=x*x; return sign(x)*sqrt(1.-exp(-q*(1.2732+.147*q)/(1.+.147*q))); }
void main(){ float L=max(vL,.03); o=vec4(vC*exp(-vQ.y*vQ.y*2.2)*.5975/(2.*L)*(erf(1.483*(vQ.x+L))-erf(1.483*(vQ.x-L))),0.); }
