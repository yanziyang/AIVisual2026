// hash and smooth noise
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 hash3(ivec3 p){return vec3(pcg3(uvec3(p+1000)))*(1./4294967296.);}
float vnoise(vec3 p){ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define H(a,b,c) hash3(i+ivec3(a,b,c)).x
return mix(mix(mix(H(0,0,0),H(1,0,0),f.x),mix(H(0,1,0),H(1,1,0),f.x),f.y),mix(mix(H(0,0,1),H(1,0,1),f.x),mix(H(0,1,1),H(1,1,1),f.x),f.y),f.z)*2.-1.;}
float fbm(vec3 p){return vnoise(p)*.55+vnoise(p*2.03+7.1)*.28+vnoise(p*4.1+3.3)*.17;}
