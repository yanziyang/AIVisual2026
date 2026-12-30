uniform sampler3D uNoise; uniform vec4 uSeedF; // per picture random numbers
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
uint hs;uint pcg(){hs=hs*747796405u+2891336453u;uint w=((hs>>((hs>>28u)+4u))^hs)*277803737u;return (w>>22u)^w;}
float rnd(){return float(pcg()>>8u)/16777216.;}
void seed(vec2 px,float s){hs=uint(px.x)+uint(px.y)*4099u+uint(s*16777216.)*1640531513u;pcg();pcg();}
float gray(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// horizontal distance under water of the ray from an eye at height h to a point e deep and D away: Snell, by Newton steps kept inside their bracket
float bend(float D,float h,float e){float lo=0.,hi=min(D,1.1346*e),q=D/(1.333*sqrt(D*D+h*h)),x=min(e*q/sqrt(1.-q*q),hi);for(int i=0;i<6;i++){float s=D-x,a=sqrt(s*s+h*h),b=sqrt(x*x+e*e),f=1.333*x/b-s/a,g=1.333*e*e/(b*b*b)+h*h/(a*a*a);if(f>0.)hi=x;else lo=x;float y=x-f/g;x=y>lo&&y<hi?y:.5*(lo+hi);}return D-x;}
