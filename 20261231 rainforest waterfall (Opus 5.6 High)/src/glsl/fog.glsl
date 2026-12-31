uniform sampler3D tFog;uniform vec2 uFogZ;uniform vec4 uBow;     // uBow: strength of the rainbow, its inner edge
vec4 fogAt(vec2 uv,float z){float k=log(max(z,uFogZ.x)/uFogZ.x)/log(uFogZ.y/uFogZ.x);vec4 f=texture(tFog,vec3(uv,clamp(k-.5/64.,0.,1.)));if(z<uFogZ.x*1.1)f=mix(vec4(0,0,0,1),f,sat(z/uFogZ.x));return f;}
