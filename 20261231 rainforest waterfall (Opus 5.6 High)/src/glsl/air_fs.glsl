// Falling water and haze over the lit picture, plus the rainbow
in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tL;uniform mat3 uRay;uniform int uSteps;
vec3 bow(float a){float x=(a-uBow.y)/2.1;vec3 c=vec3(smoothstep(.52,.80,x)*smoothstep(1.12,.92,x)+.10*smoothstep(-.1,.05,x)*smoothstep(.25,.1,x),smoothstep(.22,.50,x)*smoothstep(.92,.66,x),smoothstep(-.05,.20,x)*smoothstep(.55,.32,x));float s=(uBow.y+11.-a)/3.;vec3 d=vec3(smoothstep(.55,.8,s)*smoothstep(1.1,.9,s),smoothstep(.25,.5,s)*smoothstep(.9,.65,s),smoothstep(0.,.2,s)*smoothstep(.55,.35,s));return c+d*.22+.05*smoothstep(0.1,-.4,x)*vec3(1.);}
void main(){vec4 L=texelFetch(tL,ivec2(gl_FragCoord.xy),0);vec3 rv=uRay*vec3(uv*2.-1.,1.);float l=length(rv);vec3 rd=rv/l;float j=fract(ign(gl_FragCoord.xy)+uSeed*.618),d;
 vec4 w=falls(uCam,rd,min(L.a,400.),j,uSteps,0.,d);vec4 f0=fogAt(uv,L.a/l),f1=fogAt(uv,min(d,L.a)/l);
 vec3 c=L.rgb*f0.a+f0.rgb;                                                    // without falling water
 vec3 back=L.rgb*f0.a+(f0.rgb-f1.rgb);c=f1.rgb+w.rgb*f1.a+back*w.a;
 if(uBow.x>0.){float a=degrees(acos(clamp(dot(rd,-uSun),-1.,1.)));if(abs(a-46.)<14.){vec3 fr=fogAt(uv,min(L.a,60.)/l).rgb;float s=dot(fr,vec3(.33));c+=bow(a)*uBow.x*s*vec3(1.05,.95,1.15)*smoothstep(4.,16.,L.a);}}
 o=vec4(c,mix(min(d,L.a),L.a,smoothstep(.35,.7,w.a)));}
