// The shape of the land. 03-land.js uses the same numbers.
const vec3 LAKE=vec3(-230.,-250.,105.);const float WATER=-5.;
float landH(vec2 p){float r=length(p),h=1.9*sin(p.x*.021+1.)*cos(p.y*.017+.4)+1.1*sin(p.x*.043-p.y*.031)+.35*sin(p.x*.083+1.)*sin(p.y*.071+2.)+.10*sin(p.x*.41+.7)*sin(p.y*.37+1.9)+.05*sin(p.x*.93+p.y*.71);
 h+=smoothstep(110.,620.,r)*(20.+22.*sin(p.x*.0061+1.3)*cos(p.y*.0053+.4)+12.*sin(p.x*.013+p.y*.009+2.)+6.*sin(p.x*.021-p.y*.017));
 float d=distance(p,LAKE.xy)+9.*sin(p.x*.06)*cos(p.y*.05),b=WATER+clamp((d-LAKE.z)*.05,-4.,40.)+.10*sin(p.x*.41+.7)*sin(p.y*.37+1.9);return mix(b,h,smoothstep(LAKE.z+6.,LAKE.z+130.,d));}
vec3 landN(vec2 p,float e){return normalize(vec3(landH(p-vec2(e,0))-landH(p+vec2(e,0)),2.*e,landH(p-vec2(0,e))-landH(p+vec2(0,e))));}
