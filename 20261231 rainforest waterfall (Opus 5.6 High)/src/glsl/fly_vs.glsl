// Morpho butterflies: four wings each, carried along looping paths
uniform mat4 uVP;uniform float uT;uniform vec4 uFly,uFly2;out vec3 vP,vN;out vec3 vQ;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
vec3 path(float t,float i){float a=h(i)*6.28+t*(.5+.7*h(i+3.)),b=h(i+5.)*6.28+t*(.9+.9*h(i+8.));vec3 r=vec3(cos(a),.62*sin(b),sin(a))*(.35+.65*h(i+11.));return uFly.xyz+uFly2.xyz*t*(.5+.8*h(i+4.))+uFly.w*r+vec3(.12*sin(t*5.+i),.16*sin(t*7.3+i*2.),.1*cos(t*4.+i));}
void main(){float i=float(gl_InstanceID)+1.;int v=gl_VertexID;float s=v<12?-1.:1.;int q=v%12;bool hind=q>=6;q=q%6;vec2 c=vec2(q==1||q==2||q==4?1.:0.,q==2||q==4||q==5?1.:0.);
 vec3 p=path(uT,i),f=normalize(path(uT+.05,i)-p),r=normalize(cross(f,vec3(0.,1.,0.))+1e-4),u=cross(r,f);float fl=sin(uT*(26.+9.*h(i+2.))+i*4.),a=.25+1.0*fl;vec3 o=r*s*cos(a)+u*sin(a);float sz=.085*(.8+.4*h(i+6.));
 vec3 l=o*c.x*sz*(hind?.86:1.12)+f*((c.y-.5)*sz*1.25+(hind?-.045:.028)*sz/.07);vP=p+l;vN=normalize(cross(f,o)*s);vQ=vec3(c,hind?1.:0.);gl_Position=uVP*vec4(vP,1.);}
