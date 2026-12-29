// first hit of a ray with the ice cream
uniform sampler2D uO,uD;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec3 a=texelFetch(uO,i,0).xyz,d=texelFetch(uD,i,0).xyz;vec3 u=(uC0-a)/d,v=(uC1-a)/d,n=min(u,v),f=max(u,v);float t=max(max(n.x,n.y),max(n.z,0.))+.2,e=min(f.x,min(f.y,f.z))-.2;
  for(int k=0;k<400&&t<e;k++){float s=food(a+d*t).x;if(s<.03){o=vec4(a+d*t,1);return;}t+=max(s*.8,.04);}o=vec4(a+d*t,0);}
