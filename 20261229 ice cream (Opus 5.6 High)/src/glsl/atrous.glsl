// edge-aware smoothing that only touches what is still noise: neighbours count when shape, material and brightness agree
uniform sampler2D uC,uG,uA;uniform int uStep;uniform float uSig;layout(location=0)out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),S=textureSize(uC,0)-1;vec4 c=texelFetch(uC,p,0),g=texelFetch(uG,p,0),a=texelFetch(uA,p,0);float l=dot(c.xyz,vec3(.3,.6,.1)),sd=uSig*sqrt(max(c.w,0.))+.0015;
  vec3 sum=c.xyz;float w=1.,v=c.w;const float K[3]=float[3](1.,.667,.1667);
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){if(x==0&&y==0)continue;ivec2 q=clamp(p+ivec2(x,y)*uStep,ivec2(0),S);vec4 d=texelFetch(uC,q,0),h=texelFetch(uG,q,0),b=texelFetch(uA,q,0);vec3 dn=h.xyz-g.xyz,da=b.xyz-a.xyz;
    float k=K[abs(x)]*K[abs(y)]*exp(-dot(dn,dn)*42.-dot(da,da)*100.-abs(b.w-a.w)*2.5-abs(dot(d.xyz,vec3(.3,.6,.1))-l)/sd);sum+=d.xyz*k;v+=d.w*k*k;w+=k;}
  o=vec4(sum/w,v/(w*w));}
