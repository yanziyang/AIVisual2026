in vec3 vP;in vec3 vU;in vec4 vK;in vec3 vR;layout(location=0)out vec4 o;uniform highp sampler2DArray tIA,tIN;uniform float uClip;
void main(){if(vP.y<uClip)discard;vec4 a=texture(tIA,vU);if(a.a<.42)discard;vec4 q=texture(tIN,vU);vec3 l=q.xyz*2.-1.,v=normalize(uCam-vP),f=normalize(vec3(v.x,0.,v.z)),n=normalize(vR*l.x+vec3(0.,l.y,0.)+f*l.z);
 vec3 al=a.rgb/max(a.a,.3)*mix(vec3(.75,.85,.75),vec3(1.25,1.1,.8),fract(vK.x*3.3));float ao=q.a*mix(.45,1.,vK.z),nl=dot(n,uSun),mu=max(dot(-v,uSun),0.);
 // the crown's own shade: the side away from the sun is dark, thin edges glow against it
 float cs=smoothstep(-.35,.8,nl),ed=smoothstep(.9,.45,a.a);vec3 c=al*uSunC*(cs*.85*ao+.55*ed*pow(mu,4.))*cloudSh(vP)+al*mix(uGnd,uSkyA,n.y*.5+.5)*(uAmb*.85+uFill*.5)*ao;o=vec4(c,1.);}
