// Haze and the cloud of spray at the foot of the falls; density per metre
uniform vec4 uHaze;uniform vec4 uPlume;          // uHaze: base, height, patches, drift; uPlume: strength, height, radius, speed
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
float mist(vec3 p,float t){float y=max(p.y,0.);float n=textureLod(tN3,p*vec3(.013,.021,.013)+vec3(.010,.004,.016)*t*uHaze.w,0.).r;float h=uHaze.x*(exp(-y/uHaze.y)+.25)*(1.+uHaze.z*(smoothstep(.40,.75,n)-.35));
 vec3 q=p-vec3(0.,0.,8.);float r=length(vec2(max(abs(q.x)-4.5,0.),q.z*(q.z<0.?1.5:.85)));if(r<uPlume.z*2.2&&y<uPlume.y*4.5){float s=t*uPlume.w;vec2 od=normalize(q.xz+.001);vec3 a=p*vec3(.055,.050,.055)-vec3(od.x*.10,.16,od.y*.13)*s;float b=textureLod(tN3,a,0.).g*.62+textureLod(tN3,a*2.3+vec3(.3,-.10*s,.1),0.).g*.38;float hh=uPlume.y*(1.+.35*sin(s*.7+p.x*.3));
  float e=exp(-y/hh)*exp(-r*r/(uPlume.z*uPlume.z))*smoothstep(0.,.5,b-.30+.30*exp(-y/hh)*exp(-r/uPlume.z));h+=uPlume.x*e;}
 if(p.z<3.&&p.z>-14.&&abs(p.x)<14.&&y<36.)h+=.010*uPlume.x/.3;return h;}
