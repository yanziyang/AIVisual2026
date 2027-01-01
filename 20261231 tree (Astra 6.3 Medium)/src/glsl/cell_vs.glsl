// Inside the leaf. GRAIN: green grains drifting along the walls. Otherwise the clear cell itself.
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;uniform mat4 uVP;uniform float uCellT;out vec3 vP,vN,vO;out float vR;
#ifdef GRAIN
layout(location=9)in vec4 i1;
#endif
float wallR(float y,float r){float q=clamp(abs(y)/1.62,0.,1.);return .485*pow(1.-pow(q,7.),.5)*(1.+.05*sin(y*2.3+r*30.));}
void main(){vec3 c=i0.xyz;vR=i0.w;
#ifdef GRAIN
 float t=uCellT*(.30+.25*i0.w),y=i1.y+.10*sin(t*2.+i1.x*3.),a=i1.x+t*(i1.z<.5?1.:.7)+.2*sin(t*1.7+i1.z*20.);y=mod(y+t*(i1.z-.5)*.8+1.45,2.9)-1.45;float R=wallR(y,i0.w)-.085;vec3 n=vec3(cos(a),0.,sin(a)),x=vec3(-n.z,0.,n.x);float w=i1.z*6.28+t;vec3 u=x*cos(w)+vec3(0.,1.,0.)*sin(w),v=cross(n,u);vec3 l=(u*aL.x*.125+v*aL.y*.092+n*aL.z*.052)*i1.w;vP=c+vec3(0.,y,0.)+n*R+l;vN=normalize(u*aL.x/.125+v*aL.y/.092+n*aL.z/.052);vO=aL;vR=i1.z;
#else
 float y=aL.y*1.62,R=wallR(y,i0.w);vec2 d=normalize(aL.xz+1e-5);vP=c+vec3(d.x*R,y,d.y*R)*vec3(1.,1.,1.);float e=.01,dr=(wallR(y+e,i0.w)-wallR(y-e,i0.w))/(2.*e);vN=normalize(vec3(d.x,-clamp(dr,-6.,6.),d.y));vO=vec3(aL.x,y,aL.z);
#endif
 gl_Position=uVP*vec4(vP,1.);}
