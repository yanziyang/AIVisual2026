// Distant conifers: pictures of real ones, baked at the start. i0: x, z, height, random
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uWind;uniform sampler2D tMt;out vec3 vP;out vec3 vU;out vec4 vK;out vec3 vR;
void main(){float s=i0.z;vec3 b=vec3(i0.x,landH(i0.xy)-.3,i0.y);float r=length(i0.xy);if(r>560.)b.y+=textureLod(tMt,i0.xy/14000.+.5,0.).r-6.*smoothstep(760.,600.,r);vec3 f=normalize(vec3(b.x-uCam.x,0.,b.z-uCam.z)),x=vec3(-f.z,0.,f.x);if(i0.w>.5)x=-x;float sw=sin(uWind.z*.9+i0.x*.3+i0.w*9.)*.010*length(uWind.xy);
 vP=b+x*(aL.x-.5)*s*.55+vec3(0.,aL.y*s,0.)+vec3(uWind.x,0.,uWind.y)*.02*aL.y*aL.y*s+x*sw*aL.y*aL.y*s;vU=vec3(aL.xy,floor(fract(i0.w*7.)*4.));vK=vec4(i0.w,s,aL.y,0.);vR=x;gl_Position=uVP*vec4(vP,1.);}
