// Lights every solid point: sun with leaf-shaped shadows, light through leaves, baked sky and bounce, small-scale shade, wet shine
in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tG0,tG1,tG2,tZ;uniform mat3 uRay;uniform vec2 uNF;uniform mat4 uVPs;uniform float uPx;
float zv(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
float ggx(float r,float h){float a=r*r;a*=a;float d=h*h*(a-1.)+1.;return a/(PI*d*d);}
void main(){vec3 rd=uRay*vec3(uv*2.-1.,1.);float d=texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r;vec3 D=normalize(rd);
 if(d>=1.){o=vec4(sky(D,0.),900.);return;}
 float z=zv(d);vec3 P=uCam+rd*z,V=-D;vec4 a=texelFetch(tG0,ivec2(gl_FragCoord.xy),0),g=texelFetch(tG2,ivec2(gl_FragCoord.xy),0);vec3 N=normalize(texelFetch(tG1,ivec2(gl_FragCoord.xy),0).xyz*2.-1.),alb=a.rgb*a.rgb;float tr=a.a,ro=max(g.x,.09),j=fract(ign(gl_FragCoord.xy)+uSeed*.618);
 // near shade: sixteen looks around the point, spread over the pictures of a frame
 float occ=0.;{float R=clamp(z*.05,.12,.9),pr=R*uPx/z;float an=j*6.2832;for(int i=0;i<5;i++){float f=(float(i)+fract(j*5.3+.3))/5.;vec2 q=uv+vec2(cos(an),sin(an))*f*pr/vec2(1920.,1080.);an+=2.39996;float zz=zv(textureLod(tZ,q,0.).r);vec3 S=uCam+(uRay*vec3(q*2.-1.,1.))*zz-P;float l=length(S);occ+=max(dot(S/l,N)-.12,0.)*smoothstep(R*1.6,R*.4,l);}occ=clamp(1.-occ*.42,.15,1.);}
 float nl=dot(N,uSun),sh=shadeSun(P,N,j);vec3 sun=uSunC*sh;
 vec3 amb=ambient(P,N)*occ*g.y;
 if(tr>0.)amb+=ambient(P,-N)*tr*.45*vec3(1.05,1.1,.55)*g.y;
 vec3 c=alb*(sun*max(nl,0.)+amb);
 if(tr>0.){c+=sqrt(alb)*alb*vec3(1.55,1.65,.42)*sun*tr*2.3*max(-nl,0.)*(.45+.55*pow(max(dot(D,uSun),0.),3.));c+=alb*sun*.10*tr;}
 vec3 H=normalize(V+uSun);float nv=max(dot(N,V),.03),F=.04+.96*pow(1.-max(dot(H,V),0.),5.),wet=g.z;
 float sp=ggx(ro,max(dot(N,H),0.))*F*max(nl,0.)/(4.*mix(nv,1.,.5)*mix(max(nl,.05),1.,.5));c+=sun*min(sp,14.)*mix(.35,1.,wet);
 // sky mirrored in wet rock and waxy leaves, only where the sky can be seen
 vec3 R=reflect(D,N);R.y=abs(R.y);vec4 v=vis(P+N*.8);float vR=sat(v.x*1.1+dot(v.yzw,R)*2.2);float fr=(.035+.5*pow(1.-nv,5.))*(1.-ro*.75);c+=(skyTint(R)*vR*uAmb*1.2+bounceAt(P)*.5)*fr*mix(.4,1.6,wet)*occ;
 o=vec4(c,length(P-uCam));}
