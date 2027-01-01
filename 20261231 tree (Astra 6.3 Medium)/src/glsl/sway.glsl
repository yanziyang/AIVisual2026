// Wind: depends only on where a point is and how flexible it is, so wood, leaves and flowers move together.
uniform vec4 uHook,uWind;
float hookA(float y){return uHook.x==0.?0.:uHook.x*clamp((y-uHook.y)/uHook.z,0.,1.);}
vec3 hookV(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.y*s,v.y*c-v.x*s,v.z);}          // a young stem's bend: an arc of even curvature
vec3 sway(vec3 p,float flex){
 if(uHook.x!=0.&&p.y>uHook.y){float k=uHook.x/uHook.z,l=p.y-uHook.y,m=min(l,uHook.z),a=k*m,c=cos(a),s=sin(a);bool tiny=abs(a)<.02;p.xy=vec2((tiny?m*a*.5:(1.-c)/k)+(l-m)*s+p.x*c,uHook.y+(tiny?m:s/k)+(l-m)*c-p.x*s);}
 float w=length(uWind.xy);if(w<1e-4)return p;vec2 d=uWind.xy/w;float t=uWind.z,g=.55+.45*sin(dot(p.xz,d)*.55-t*1.9)+.25*sin(dot(p.xz,vec2(-d.y,d.x))*.9-t*2.7+1.);
 vec3 o=vec3(d.x,0.,d.y)*w*p.y*p.y*.0016*(1.+.35*sin(t*1.25));
 o+=flex*w*(vec3(sin(t*2.3+p.x*1.7+p.z*.9),.8*sin(t*2.9+p.x*1.1+p.y*1.4),cos(t*2.1+p.z*1.6+p.y*.8))*.42+vec3(d.x,-.12*w,d.y)*g*.9);return p+o;}
