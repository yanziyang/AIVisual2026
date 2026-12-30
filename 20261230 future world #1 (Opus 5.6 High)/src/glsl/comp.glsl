in vec2 uv;out vec4 o;uniform sampler2D uC,uV,uD;uniform vec2 uPx;uniform float uNear;
float ld(float z){return uNear/(1.-z+1e-7);}
void main(){vec3 c=texture(uC,uv).rgb;float d=ld(texture(uD,uv).r);vec4 s=vec4(0);float w=0.;for(int i=0;i<4;i++){vec2 u=uv+(vec2(i&1,i>>1)-.5)*uPx*1.4;float q=ld(texture(uD,u).r),k=1./(.02+abs(q-d)/d);s+=texture(uV,u)*k;w+=k;}s/=w;o=vec4(c*s.a+s.rgb,1.);}
