// Meadow: tiles of loose blades, bent by a gust field that travels over the hill. i0: tile x, z, quarter turns, height
layout(location=0)in vec4 aG;layout(location=1)in vec3 aH;layout(location=8)in vec4 i0;uniform mat4 uVP;uniform vec4 uGrass,uGLod;uniform vec3 uEye;uniform highp sampler3D tNv;uniform vec4 uWind;out vec3 vP,vN;out vec4 vG;
void main(){vec2 l=aG.xy-.5;float q=i0.z;l=q<.5?l:q<1.5?vec2(-l.y,l.x):q<2.5?-l:vec2(l.y,-l.x);vec2 w=i0.xy+.5*uGLod.y+l*uGLod.y;float r=length(w),t=aH.x,rnd=aG.w;
 float cl=textureLod(tNv,vec3(w*.045,.3),0.).r,c2=textureLod(tNv,vec3(w*.31,.7),0.).r;float h=aG.z*uGrass.x*(.45+.75*cl+.55*c2)*mix(1.,smoothstep(.04,.75,r)*.80+.20,uGrass.w);h*=step(.030+.07*c2,r*mix(8.,1.,uGrass.w));
 float d=distance(w,uEye.xz);h*=smoothstep(uGLod.z,uGLod.z*.80,d+rnd*uGLod.z*.18)*smoothstep(uGLod.w*.80,uGLod.w,d+rnd*uGLod.w*.18+1e-3);
 float a=aH.z+q*1.5708;vec2 f=vec2(cos(a),sin(a)),sd=vec2(-f.y,f.x);float wl=length(uWind.xy);vec2 wd=uWind.xy/max(wl,1e-4);float gu=textureLod(tNv,vec3(w*.021-wd*uWind.z*.060,uWind.z*.012),0.).r;gu=smoothstep(.30,.78,gu);
 float lean=.35+.55*fract(rnd*9.7);vec2 push=f*lean+wd*wl*(.20+1.25*gu)+sd*.10*wl*sin(uWind.z*(5.+3.*rnd)+rnd*40.);float m=length(push);push*=min(1.,1.15/m);m=min(m,1.15);
 vec3 p=vec3(w.x,landH(w)-.004,w.y);p.xz+=push*h*t*t*.62;p.y+=h*(t-.30*m*m*t*t);float wid=uGLod.x*(1.-pow(t,1.8))*(.6+.8*fract(rnd*5.3));p.xz+=sd*aH.y*wid;vec3 tg=normalize(vec3(push.x*t*1.24,1.-.6*m*m*t,push.y*t*1.24));vN=normalize(cross(vec3(sd.x,0.,sd.y),tg)+vec3(sd.x,0.,sd.y)*aH.y*.55);
 vP=p;vG=vec4(t,rnd,cl*.6+c2*.4,gu*wl);gl_Position=h<.004?vec4(2.,2.,2.,1.):uVP*vec4(p,1.);}
