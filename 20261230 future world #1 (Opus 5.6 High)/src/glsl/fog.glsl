// closed-form haze for reflections and see-through things: density falls off exponentially with height
uniform vec4 uFog;uniform vec3 uFogC,uFogS;uniform vec3 uFogSun;
float fogT(vec3 e,vec3 d,float t){float k=1./uFog.z,y=(e.y-uFog.y)*k,s=d.y*k;float a=abs(s)<1e-5?t:(1.-exp(-clamp(s*t,-40.,40.)))/s;return exp(-min(uFog.x*exp(-clamp(y,-4.,30.))*a,60.));}
vec3 fogCol(vec3 d){float m=sat(dot(d,uFogSun)*.5+.5);return uFogC+uFogS*(pow(m,7.)*.45+pow(m,30.)*.8);}
void fogA(inout vec3 c,vec3 e,vec3 d,float t){float T=fogT(e,d,t);c=c*T+fogCol(d)*(1.-T);}
