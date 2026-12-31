// What every solid surface hands to the lighting: colour + light let through, normal, roughness + shade + wetness
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
float gId=1.;
void put(vec3 alb,float trans,vec3 n,float rough,float shade,float wet){g0=vec4(sqrt(sat(alb)),trans);g1=vec4(n*.5+.5,1.);g2=vec4(rough,shade,wet,gId);}
