in float vS;layout(location=0)out vec4 o;uniform float uBolt;void main(){if(abs(vS)>.9)discard;o=vec4(vec3(26.,29.,38.)*uBolt,1.);}
