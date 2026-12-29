// distance to ice cream (x) and chocolate (y): fine volume where the camera looks, coarse one elsewhere
uniform sampler3D uM,uW;uniform vec3 uB0,uB1,uC0,uC1;
vec2 food(vec3 p){vec3 q=(p-uB0)/(uB1-uB0),e=.6/vec3(textureSize(uM,0));if(all(greaterThan(q,e))&&all(lessThan(q,1.-e)))return textureLod(uM,q,0.).xy;
  vec3 h=(uC1-uC0)*.5-.6,c=(uC0+uC1)*.5,z=abs(p-c)-h;float o=length(max(z,0.));if(o>3.)return vec2(o+.3,1e3);return vec2(textureLod(uW,(clamp(p,uC0+.6,uC1-.6)-uC0)/(uC1-uC0),0.).x+o,1e3);}
