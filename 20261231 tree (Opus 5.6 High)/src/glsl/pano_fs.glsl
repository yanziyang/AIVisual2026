in vec2 uv;out vec4 o;void main(){float a=(uv.x-.5)*6.2831853,b=(uv.y-.5)*3.14159265;vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));o=vec4(min(skyAll(d,14,.5),vec3(30.)),1.);}
