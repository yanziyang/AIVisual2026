// One dandelion seed: a spindle, a long beak, and a parachute of real hairs. Hairs thinner than a pixel keep a pixel's width and become see-through instead.
// aA: angle, elevation, length, part (0 hair, 1 beak, 2 seed, 3 barb) | aB: along, side, place on parent, random | i0 place of the parachute's base, scale | i1 axis, roll | i2 open, fade, random, bend
layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;layout(location=10)in vec4 i2;uniform mat4 uVP;uniform vec3 uCamS;uniform float uPx,uOrtho;out vec3 vP,vN,vT;out vec4 vK;
vec3 hair(vec3 X,vec3 Y,vec3 A,float an,float el,float L,float t,out vec3 T){float e=el-.35*t*t*aB.w;vec3 r=X*cos(an)+Y*sin(an);T=normalize(r*cos(e)+A*sin(e));return (r*cos(el-.12*t)+A*sin(el-.12*t))*L*t;}
void main(){vec3 A=normalize(i1.xyz),X=normalize(cross(A,abs(A.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))),Y=cross(X,A);float c=cos(i1.w),s=sin(i1.w);vec3 X2=X*c+Y*s;Y=Y*c-X*s;X=X2;float kd=aA.w,S=i0.w;vec3 p,T;float w;
 float el=mix(1.42,aA.y+.10*sin(uPx*0.+i2.z*40.+aA.x*3.)*i2.w,i2.x);
 if(kd<.5){p=hair(X,Y,A,aA.x,el,aA.z,aB.x,T);w=.0000135*(1.15-.6*aB.x);}
 else if(kd>2.5){vec3 q=hair(X,Y,A,aA.x,el,aA.z,aB.z,T);vec3 sd=normalize(cross(T,A)),up=cross(sd,T);float a=aB.w*50.;T=normalize(T*.75+(sd*cos(a)+up*sin(a))*.65);p=q+T*aB.x*.00042;w=.0000062*(1.2-aB.x);}
 else if(kd<1.5){T=-A;p=-A*.0100*aB.x+X*.0009*sin(aB.x*3.)*i2.w;w=.000050*(1.+.6*aB.x);}
 else{float t=aB.x,a=aB.y*6.2831853,r=.00042*pow(sin(3.1416*clamp(.04+t*.93,0.,1.)),.8)*(1.+.10*cos(a*5.));vec3 n=X*cos(a)+Y*sin(a);p=-A*(.0098+.0036*t)+X*.0009*sin(3.)*i2.w*0.+n*r;T=A;vP=i0.xyz+p*S;vN=n;vT=A;vK=vec4(2.,1.,t,aB.y);gl_Position=uVP*vec4(vP,1.);return;}
 vP=i0.xyz+p*S;vec3 V=uOrtho>.5?uCamS:uCamS-vP;float d=uOrtho>.5?1.:length(V);vec3 sd=normalize(cross(T,V));w*=S;float px=2.*w*uPx/d,mw=max(w,.62*d/uPx);vP+=sd*aB.y*mw;vN=normalize(cross(sd,T));vT=T;vK=vec4(kd,min(1.,px/1.24)*i2.y,aB.x,i2.z);gl_Position=uVP*vec4(vP,1.);}
