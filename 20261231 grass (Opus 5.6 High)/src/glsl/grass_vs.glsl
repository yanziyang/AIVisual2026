// One blade: a strip of constant length that leans, curls and twists, folded along its middle. i0: tile x, z, quarter turns
layout(location=0)in vec4 aG;layout(location=1)in vec4 aH;layout(location=2)in vec4 aC;layout(location=8)in vec4 i0;
uniform mat4 uVP;uniform vec4 uGrass,uGLod,uClear;uniform vec3 uEye;uniform float uNk;out vec3 vP,vN,vT;out vec4 vG;out vec3 vK;out float vW;
void main(){vec2 l=aG.xy-.5;float q=i0.z;l=q<.5?l:q<1.5?vec2(-l.y,l.x):q<2.5?-l:vec2(l.y,-l.x);vec2 w=i0.xy+(.5+l)*uGLod.y;float t=aH.x,rnd=aG.w,d=distance(w,uEye.xz);
 float cl=textureLod(tNv,vec3(w*.045,.3),0.).r,c2=textureLod(tNv,vec3(w*.31,.7),0.).r,can=uGrass.x*(.55+.60*cl+.45*c2);float h=aG.z*can*step(fract(rnd*13.7),uGrass.w);
 h*=smoothstep(uGLod.z,uGLod.z*.78,d+rnd*uGLod.z*.2)*(uGLod.w<0.?1.:smoothstep(uGLod.w*.80,uGLod.w,d+rnd*uGLod.w*.2+1e-3));float cf=1.;if(uClear.z>0.)cf=mix(uClear.w,1.,smoothstep(uClear.z*.5,uClear.z,distance(w,uClear.xy)*(1.+.3*(rnd-.5))));h*=cf;h*=smoothstep(uNk,uNk*1.7+1e-4,d);
 float y0=landH(w);h*=step(WATER-.1,y0);if(h<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
 float a=aH.z+q*1.5708;vec2 f=vec2(cos(a),sin(a));float g=gust(w);vec2 wb=windB(w,rnd,g)*(.55+1.5*aG.z)*(.7+.6*fract(rnd*5.1));wb=soft2(wb,1.45);
 vec2 b0=f*aC.x+wb*.18,b1=f*aC.y*(1.-.35*min(length(wb),1.))+wb*.95;vec3 c=stalk(b0,b1,t,1.35),T=dirOf(b0+b1*pow(t,1.35));
 vec3 sd=normalize(vec3(-f.y,0.,f.x)-T*dot(vec3(-f.y,0.,f.x),T)),N=cross(sd,T);float tw=aC.z*t;vec3 s2=sd*cos(tw)+N*sin(tw);N=cross(s2,T);
 float wd=uGLod.x*aH.w*min(1.,.45+3.*t)*pow(max(1.-pow(t,2.3),0.),.85)*(.75+.5*can)*mix(.42,1.,cf);vec3 p=vec3(w.x,y0-.004,w.y)+c*h+s2*aH.y*wd+N*abs(aH.y)*wd*.42;
 vW=uFront.w<0.?g*1.1-.1:g*length(uWind.xy);vP=p;vN=normalize(N-s2*aH.y*.62);vT=T;vG=vec4(t,rnd,clamp((p.y-y0)/(.30*can),0.,1.4),aH.y);vK=vec3(aC.w,cl*.6+c2*.4,h);gl_Position=uVP*vec4(p,1.);}
