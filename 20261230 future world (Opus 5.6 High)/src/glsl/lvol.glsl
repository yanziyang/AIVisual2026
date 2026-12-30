// light volume: what all signs and lamps together shed on each point of the street
in vec2 uv;layout(location=0) out vec4 a;layout(location=1) out vec4 b;uniform float uZ;uniform vec3 uLVo,uLVs;uniform highp sampler2D uList;uniform int uN;
void main(){vec3 p=uLVo+vec3(uv,uZ)*uLVs,c=vec3(0),d=vec3(0);for(int i=0;i<uN;i++){vec4 l=texelFetch(uList,ivec2(i%64,i/64*2),0),k=texelFetch(uList,ivec2(i%64,i/64*2+1),0);vec3 v=l.xyz-p;float r2=dot(v,v);if(r2>l.w*l.w)continue;float w=1.-sqrt(r2)/l.w;vec3 e=k.rgb*w*w/(r2+14.);c+=e;d+=v/sqrt(r2+1.)*lum(e);}
a=vec4(c,1.);b=vec4(d/(lum(c)+1e-5),1.);}
