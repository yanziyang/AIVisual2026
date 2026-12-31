in vec3 vP,vU,vR;in float vRn;layout(location=0)out vec4 o;uniform mediump sampler2DArray tIA,tIN;uniform vec3 uEye;uniform vec4 uTint;
#ifdef DEPTH
void main(){if(texture(tIA,vU).a<.4)discard;o=vec4(0.);}
#else
void main(){vec4 a=texture(tIA,vU),b=texture(tIN,vU);if(a.a<.35)discard;a.rgb/=max(a.a,.01);b/=max(a.a,.01);vec3 v=normalize(uCam-vP),f=normalize(vec3(uEye.x-vP.x,0.,uEye.z-vP.z)),m=b.xyz*2.-1.;float leaf=step(.4,b.w);vec2 c=(vU.xy-vec2(.5,.60))*vec2(2.2,2.);vec3 round_=normalize(vR*c.x+vec3(0.,1.,0.)*c.y+f*sqrt(max(.05,1.-dot(c,c)))),n=normalize(mix(vR*m.x+vec3(0.,1.,0.)*m.y+f*m.z,round_,.55*leaf));
 float pet=smoothstep(.45,.80,a.b/max(a.g,.01))*step(.18,a.g);vec3 al=a.rgb*mix(vec3(1.),mix(vec3(.8+.5*fract(vRn*3.),.9+.2*fract(vRn*11.),.8),mix(vec3(1.05,1.02,1.03),vec3(1.02,.70,.80),fract(vRn*3.)),pet),uTint.w)*uTint.rgb;al=mix(al,vec3(.78,.82,.88),uSnow*smoothstep(-.1,.7,n.y)*.75);float ao=clamp((b.w-.5)*2.,0.,1.);Surf S;S.p=vP;S.n=n;S.alb=al;S.trans=leaf*al*mix(vec3(1.1,1.2,.6),vec3(1.,.92,.96),pet)*.45;S.rough=.7;S.f0=.03;S.ao=mix(.6,ao*ao,leaf);S.coat=0.;vec3 l=lit(S,v)*mix(1.,.45+.55*ao,leaf);o=vec4(l,1.);}
#endif
