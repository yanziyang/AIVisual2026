// smooth random fields from a small 3D texture
vec4 n3(vec3 p){vec3 q=p-.5,i=floor(q),f=q-i;f=f*f*(3.-2.*f);return textureGrad(uNoise,(i+f+.5)/64.,dFdx(p)/64.,dFdy(p)/64.);}
float fbm(vec3 p){return (n3(p).x*.5+n3(p*2.03+7.3).y*.25+n3(p*4.11+3.1).z*.125+n3(p*8.23+1.7).w*.0625)*1.0667;}
