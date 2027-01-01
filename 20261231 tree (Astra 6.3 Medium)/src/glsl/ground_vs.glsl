layout(location=0)in vec3 aL;uniform mat4 uVP;uniform float uSoil;out vec3 vP,vN;out float vH;
void main(){vec2 p=aL.xz;float r=length(p),h=soil(p),e=max(.0012,r*.02);vP=vec3(p.x,landH(p)+h,p.y);vH=h;vec3 n=landN(p,max(.01,r*.03));vN=n;if(r<2.6)vN=normalize(n+vec3(soil(p-vec2(e,0))-soil(p+vec2(e,0)),0.,soil(p-vec2(0,e))-soil(p+vec2(0,e)))/(2.*e));gl_Position=uVP*vec4(vP,1.);}
