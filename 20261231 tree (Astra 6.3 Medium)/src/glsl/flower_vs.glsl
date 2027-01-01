// Cherry blossom from bud to falling petals. i0 place, size | i1 axis, random | i2 birth, flex, stalk, phase
layout(location=0)in vec4 aF;layout(location=1)in float aR;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;layout(location=10)in vec4 i2;
uniform mat4 uVP;uniform float uAge,uBig;uniform vec4 uBloom,uAt;out vec3 vP,vN;out vec4 vF;out vec2 vG;
vec3 place(vec3 p){float c=cos(uAt.w),s=sin(uAt.w);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)+uAt.xyz;}
void main(){float rnd=i1.w,oo=smoothstep(rnd*uBloom.z,rnd*uBloom.z+1.-uBloom.z,uBloom.x)*step(i2.x,uAge-.02),gr=smoothstep(0.,.42,oo),op=smoothstep(.36,1.,oo);float sz=i0.w*mix(.30,1.,gr)*step(.004,oo)*uBig;
 vec3 ax=normalize(i1.xyz+vec3(0.,.18*op,0.)),X=normalize(cross(ax,abs(ax.y)>.9?vec3(1,0,0):vec3(0,1,0))),Y=cross(ax,X),b0=sway(i0.xyz,i2.y);float L=i2.z*mix(.12,1.,gr),nod=.12*length(uWind.xy)*sin(uWind.z*4.+i2.w);ax=normalize(ax+X*nod);
 vec3 mid=b0+normalize(i1.xyz)*L,p,n;float kd=aF.w,u=aF.x,v=aF.y;vec2 g=vec2(0.);
 if(kd<.5){float a=aF.z+i2.w,w1=aR-.5;vec3 e=X*cos(a)+Y*sin(a),t=Y*cos(a)-X*sin(a);float f0=mix(.95,.98+.16*w1,op),k=mix(-1.55,.42+.35*w1,op),vv=v*(1.-.085*exp(-u*u*22.)),f=f0+k*vv;if(abs(k)<.02)k=.02;
  float w=.50*pow(max(sin(PI*pow(vv*.90+.045,.80)),0.),.62)*mix(.86,1.,op),cup=mix(.85,.22,op);n=ax*sin(f)-e*cos(f);p=(ax*(sin(f)-sin(f0))+e*(cos(f0)-cos(f)))/k;p+=t*u*w*cos(cup*u*.6)+n*(u*u*w*cup+.022*sin(vv*9.+u*5.+aR*20.)*vv*op+.02*u)*1.;n=normalize(n-t*(2.*u*cup)*.62);float fall=step(fract(aR*7.7+rnd*3.3),uBloom.y);p*=1.-fall;}
 else if(kd<2.5){float a=aF.z+i2.w,tl=mix(.12,.20+.62*aR,op),len=(.40+.26*fract(aR*7.3))*mix(.5,1.,op);vec3 e=X*cos(a)+Y*sin(a),d=normalize(ax*cos(tl)+e*sin(tl)),s=normalize(cross(d,ax+e*.01)),q=cross(s,d);float c=u*6.2831853;
  if(kd<1.5){float r=.0105;n=s*cos(c)+q*sin(c);p=d*len*v+e*.10*v*v*op+n*r;}else{vec3 o=vec3(cos(c)*sin(v*PI),cos(v*PI),sin(c)*sin(v*PI));n=normalize(s*o.x+d*o.y*.6+q*o.z);p=d*len+e*.10*op+(s*o.x*.034+d*o.y*.024+q*o.z*.034);}}
 else if(kd<3.5){float c=u*6.2831853;n=X*cos(c)+Y*sin(c);p=ax*v*.62+n*(.013+.016*smoothstep(.9,1.,v));}
 else if(kd<4.5){float c=u*6.2831853,r=.115*pow(sin(PI*(.18+.70*v)),.8);n=normalize(X*cos(c)+Y*sin(c)-ax*(.5-v)*.6);p=ax*(-.24+v*.27)+n*r;}
 else{float c=u*6.2831853;vec3 d=normalize(i1.xyz),s=normalize(cross(d,vec3(.3,.9,.1))),q=cross(s,d);n=s*cos(c)+q*sin(c);vec3 en=mid-ax*sz*.22;vP=mix(b0,en,v)+vec3(0.,-.10*L*sin(v*PI),0.)+n*sz*.021;p=vec3(0.);}
 if(kd<4.5)vP=mid+p*sz;vec3 z=place(vec3(0.));vP=place(vP);vN=place(n)-z;vF=vec4(u,v,kd,aR);vG=vec2(rnd,op);gl_Position=sz<=0.?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}
