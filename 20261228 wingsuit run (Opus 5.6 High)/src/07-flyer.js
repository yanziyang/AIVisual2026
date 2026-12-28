// The wingsuit pilot, modelled as a solid formula like the rock (x sideways, y towards the back, z towards the head; metres).
const G_MAN = `
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 q=p-a,d=b-a;float h=sat(dot(q,d)/dot(d,d));return length(q-d*h)-mix(ra,rb,h);}
float ell(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float seg(vec2 p,vec2 a,vec2 b,inout float s){vec2 e=b-a,w=p-a,q=w-e*sat(dot(w,e)/dot(e,e));bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;return dot(q,q);}
float armWing(vec2 p){float s=1.,d=1e9;const vec2 A=vec2(-.02,.50),B=vec2(.20,.525),C=vec2(.745,.165),D=vec2(.735,.02),E=vec2(.50,-.23),F=vec2(.315,-.66),G=vec2(-.02,-.60);
 d=min(d,seg(p,A,B,s));d=min(d,seg(p,B,C,s));d=min(d,seg(p,C,D,s));d=min(d,seg(p,D,E,s));d=min(d,seg(p,E,F,s));d=min(d,seg(p,F,G,s));d=min(d,seg(p,G,A,s));return s*sqrt(d);}
float legWing(vec2 p){float s=1.,d=1e9;const vec2 A=vec2(-.02,-.02),B=vec2(.13,-.04),C=vec2(.385,-.93),D=vec2(.33,-1.0),E=vec2(-.02,-.90);d=min(d,seg(p,A,B,s));d=min(d,seg(p,B,C,s));d=min(d,seg(p,C,D,s));d=min(d,seg(p,D,E,s));d=min(d,seg(p,E,A,s));return s*sqrt(d);}
float foil(vec3 p,float e,float rib,float t0){float t=.008+t0*(1.-exp(-max(-e,0.)/.11));t*=1.+.16*abs(sin(rib))-.06;return max(e,abs(p.y)-t)*.8;}
float suit(vec3 q){vec3 p=vec3(abs(q.x),q.y,q.z);
 float d=ell(p-vec3(0,.004,.33),vec3(.205,.128,.30));d=sm(d,ell(p-vec3(0,.0,.02),vec3(.172,.118,.22)),.10);d=sm(d,cap(p,vec3(0,.02,.52),vec3(0,.045,.66),.085,.072),.05);
 d=sm(d,cap(p,vec3(.17,.012,.47),vec3(.45,.006,.325),.074,.054),.06);d=sm(d,cap(p,vec3(.45,.006,.325),vec3(.70,.0,.155),.053,.040),.03);
 d=sm(d,cap(p,vec3(.105,.0,-.04),vec3(.215,-.012,-.48),.098,.068),.06);d=sm(d,cap(p,vec3(.215,-.012,-.48),vec3(.335,.006,-.88),.066,.050),.04);
 vec2 w=p.xz;float a=foil(p-vec3(0,.012-.03*sat(p.x*1.4)*sat(1.-p.x),0),armWing(w),(p.x+.30*p.z)*3.14159/.092,.052);d=sm(d,a,.035);
 float l=foil(p-vec3(0,.0,0),legWing(w),p.x*3.14159/.085,.050);d=sm(d,l,.035);
 // boots, gloves, parachute container with its flaps, chest strap
 d=min(d,sm(cap(p,vec3(.345,.012,-.90),vec3(.392,-.028,-1.10),.050,.036),bx(p-vec3(.352,-.042,-.93),vec3(.040,.034,.052),.025),.03));
 d=sm(d,sm(ell(p-vec3(.742,-.004,.128),vec3(.046,.030,.062)),cap(p,vec3(.765,-.006,.10),vec3(.79,-.012,.055),.022,.014),.02),.012);
 vec3 b=p-vec3(0,.158,.235);float taper=.026*sat(-b.z/.25);d=sm(d,bx(b+vec3(0,taper,0),vec3(.142-.02*sat(b.z*4.),.066,.255),.045),.012);d=max(d,-(length(vec2(b.y-.066+taper,abs(b.z+.02)-.0))-.007));d=max(d,-(length(vec2(b.y-.066+taper,b.z-.13))-.007));
 return -d;}
float head(vec3 p){float d=ell(p,vec3(.122,.140,.152));d=sm(d,ell(p-vec3(0,-.075,.052),vec3(.094,.078,.108)),.05);d=max(d,-(p.y+.150));
 float v=length((p.xy-vec2(0,.012))/vec2(.112,.066));if(p.z>.02)d+=.006*smoothstep(.09,.0,abs(v-1.));                                                 // visor seam
 d=min(d,bx(p-vec3(0,.150,.035),vec3(.021,.022,.031),.008));d=min(d,length(max(abs(p-vec3(0,.153,.066))-vec3(.0,.0,.006),0.))-.0125);          // action camera
 return -d;}
`;
const MAN = {};
async function buildMan() {
  const nodes = (h, a, b) => { const L = [], s = h * 32; for (let x = a[0]; x < b[0]; x += s) for (let y = a[1]; y < b[1]; y += s) for (let z = a[2]; z < b[2]; z += s) L.push([x, y, z, h]); return L; };
  const h = hashText(G_MAN + meshField + buildMan), ks = 'suit-' + h, kh = 'head-' + h;
  MAN.suit = await cached(ks) || await meshField(G_MAN, 'FIELD=suit AO0=.02', nodes(.0075, [-.84, -.24, -1.20], [.84, .25, .74]), { eps: .004, keep: ks }); MAN.head = await cached(kh) || await meshField(G_MAN, 'FIELD=head AO0=.01', nodes(.005, [-.16, -.2, -.17], [.16, .19, .18]), { eps: .003, keep: kh });
  console.log('pilot', MAN.suit.nt + MAN.head.nt, 'triangles');
}
// one vertex program for body and head; the cloth bends, twists and flutters here
const V_MAN = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;uniform mat4 uVP,uM;uniform float uT,uSuit,uFlut;uniform vec4 uArm;uniform vec2 uLeg;out vec3 vP,vN,vL;out float vA;
vec3 bend(vec3 p){if(uSuit<.5)return p;float x=abs(p.x),s=p.x>0.?1.:-1.,A=p.x>0.?uArm.x:uArm.y,B=p.x>0.?uArm.z:uArm.w,w=max(x-.16,0.);
 p.y+=A*w*(1.+.35*w)+.045*w*w*4.;p.z+=B*w*w*1.5;p.x-=s*abs(A)*A*w*.25*sign(A);
 float l=max(-p.z-.06,0.);p.y+=(p.x>0.?uLeg.x:uLeg.y)*l*l*1.1*smoothstep(0.,.2,x+.1);
 float te=smoothstep(.10,.55,x)*smoothstep(.42-x*.35,.05-x*.35,p.z)*smoothstep(-.8,-.2,p.z);                              // loose cloth behind the arm
 float tl=smoothstep(-.35,-.95,p.z)*smoothstep(.36,.10,x);
 p.y+=uFlut*(te*.010*(sin(uT*131.+p.x*23.+p.z*17.)+.7*sin(uT*197.-p.z*31.+p.x*9.*s))+tl*.008*sin(uT*151.+p.x*29.+p.z*21.));return p;}
void main(){vec3 n=aN.xyz*2.-1.,p=bend(aP);if(uSuit>.5){vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(n,t);n=normalize(cross(bend(aP+t*.004)-p,bend(aP+b*.004)-p));}
 vL=aP;vA=aN.w;vP=(uM*vec4(p,1.)).xyz;vN=mat3(uM)*n;gl_Position=uVP*vec4(vP,1.);}`;
