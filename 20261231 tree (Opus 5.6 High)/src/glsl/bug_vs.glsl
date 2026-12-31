// The ladybird. Parts: 0 belly, 1 wing case, 2 shield, 3 head, 4 eye, 5 leg, 6 feeler, 7 flying wing. Body length is 1, forward is +z, up is +y.
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aK;uniform mat4 uVP,uBug;uniform vec4 uPose;out vec3 vP,vN,vL;out vec2 vK;
// uPose: wing cases open, wings out, walk phase, flap angle
mat3 ax(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
void main(){vec3 p=aP,n=aN;float k=aK.x,s=aK.y;vL=aP;if(k==1.){vec3 h=vec3(s*.10,.34,.20);mat3 M=ax(normalize(vec3(.35,.25*s,-s)),uPose.x*1.25)*ax(vec3(0.,1.,0.),s*uPose.x*.85);p=M*(p-h)+h;n=M*n;}
 else if(k==7.){vec3 h=vec3(s*.12,.30,.12);float o=uPose.y;p=(p-h)*vec3(mix(.35,1.,o),1.,mix(.55,1.,o));mat3 M=ax(vec3(0.,0.,1.),s*uPose.w*o)*ax(vec3(0.,1.,0.),s*mix(-1.35,.25,o));p=M*p+h;n=M*n;}
 else if(k==5.){float ph=uPose.z+aK.z*3.14159+(s>0.?3.14159:0.),lift=max(sin(ph),0.)*(1.-uPose.y),sw=cos(ph)*.10*(1.-uPose.y);float w=aK.w;p.y+=lift*.09*w-uPose.y*.10*w*w;p.z+=sw*w-uPose.y*.10*w;p.x-=s*uPose.y*.12*w;}
 vP=(uBug*vec4(p,1.)).xyz;vN=normalize((uBug*vec4(n,0.)).xyz);vK=vec2(k,s);gl_Position=uVP*vec4(vP,1.);}
