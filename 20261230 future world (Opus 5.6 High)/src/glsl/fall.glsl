in vec3 vP,vO,vN,vNo,vRo;in vec4 vE;in vec3 vC;in vec2 vT;flat in vec4 vS;flat in int vM;out vec4 o;uniform vec3 uEye,uL,uA;uniform float uTime;uniform sampler2D uNoise;
// falling water: strands that stretch, break up and turn to mist on the way down
void main(){float y=vT.y,v=sqrt(y+4.)*2.2,x=(vT.x-.5)*2.,sp=1.+y*.012;float wob=(texture(uNoise,vec2(y*.012-uTime*.12,.3)).r-.5)*.5*smoothstep(0.,60.,y);x=(x+wob)/mix(.62,1.,smoothstep(0.,70.,y));float a=texture(uNoise,vec2(x*.55,v*.13-uTime*.55)).r,b=texture(uNoise,vec2(x*2.3,v*.30-uTime*1.05)).g,c0=texture(uNoise,vec2(x*6.1+.4,v*.55-uTime*1.6)).b;
float d=smoothstep(.46,.80,a*.5+b*.45+c0*.22-.05*sp+.10);float mist=.20*smoothstep(8.,90.,y)*(1.-x*x);d=(d*mix(1.,.45,smoothstep(20.,130.,y))+max(mist,0.))*smoothstep(1.,.45,abs(x));d*=smoothstep(0.,1.5,y)*smoothstep(170.,60.,y);d=sat(d);
vec3 c=uL*(.30+.9*b)*(.6+.5*c0)+uA;o=vec4(c*d,d*.8);}
