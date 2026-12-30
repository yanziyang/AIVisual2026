layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=4) in vec4 iS;layout(location=5) in vec4 iV;uniform mat4 uVP;out vec3 vP,vN;out float vR;
// one ball per drop: centre and radius; stretched along its velocity
void main(){vec3 n=aN,p=aP*iS.w;float l=length(iV.xyz);if(l<1e-4&&iV.w>0.){float y=aN.y;if(y>0.){p.y*=1.+iV.w*1.5*y;p.xz*=1.-min(iV.w,1.)*.62*y;n=normalize(vec3(n.x,n.y*(1.-.5*min(iV.w,1.))+.0,n.z));}}else if(l>1e-4){vec3 d=iV.xyz/l;p+=d*dot(p,d)*iV.w;n=normalize(n-d*dot(n,d)*iV.w/(1.+iV.w));}vP=iS.xyz+p;vN=n;vR=iS.w;gl_Position=uVP*vec4(vP,1.);}
