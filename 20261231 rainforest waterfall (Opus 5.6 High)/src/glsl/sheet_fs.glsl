in vec3 vP;in vec2 vUV;uniform sampler2D tNrm;uniform int uKind;
void main(){vec3 n=normalize(texture(tNrm,vUV).xyz*2.-1.),alb,N;float r,w;
 stone(vP,n,0.,0.,alb,N,r,w);
 float soil=uKind==1?smoothstep(.35,.62,n.y+.35*(vn3(vP*.7)-.5))*smoothstep(.10,.8,vP.y)*smoothstep(-2.,3.,vP.z):smoothstep(.55,.8,n.y+.3*(vn3(vP*.6)-.5))*smoothstep(.700,.735,vUV.y)*.85;
 if(soil>.01){vec4 a;vec3 m;tri(vP,n,2.,.55,a,m);float k=smoothstep(.3,.7,soil+.5*(a.a-.5)-.35*smoothstep(.45,.7,vn3(vP*.9+3.)));alb=mix(alb,a.rgb*1.1,k);N=normalize(mix(N,n+m,k));r=mix(r,.62,k);w=mix(w,.35,k);}
 if(uKind==1&&vP.y<.12){float g=vn3(vP*vec3(4.,4.,4.));vec4 a;vec3 m;tri(vP,n,0.,1.1,a,m);alb=mix(alb,a.rgb*vec3(1.3,1.15,.8)*(.6+.8*g),smoothstep(.12,-.1,vP.y)*.7);}
 put(alb,0.,N,r,1.,w);}
