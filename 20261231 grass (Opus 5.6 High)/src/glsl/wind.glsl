// One wind for everything that grows. uWind: direction times strength (x, z), clock, flutter | uFront: place of a gust front along the wind, width, strength, wake
#ifndef NOWIND
uniform vec4 uWind;
#endif
uniform vec4 uFront;uniform highp sampler3D tNv;
float gust(vec2 w){float s=length(uWind.xy);vec2 d=uWind.xy/max(s,1e-4);float t=uWind.z,a=textureLod(tNv,vec3(w*.017-d*t*.075,.3+t*.008),0.).r,b=textureLod(tNv,vec3(w*.075-d*t*.36,.6),0.).r;float g=smoothstep(.36,.80,a)*.85+.34*b;
 float x=dot(w,d)+(a-.5)*uFront.y*2.4-uFront.x;if(uFront.w<0.){float P=-uFront.w;x=mod(x,P)-P*.75;return g*.55+uFront.z*(x>0.?exp(-x*x*9./(P*P*.05)):exp(x*5./P));}return g+uFront.z*(x>0.?exp(-x*x/(uFront.y*uFront.y*.10)):mix(uFront.w,1.,exp(x/uFront.y)));}
// how far a stalk leans, in radians at its tip, as a direction on the ground
vec2 windB(vec2 w,float rnd,float g){float s=length(uWind.xy);vec2 d=uWind.xy/max(s,1e-4),c=vec2(-d.y,d.x);float t=uWind.z,f=.05+.16*g;return s*(d*(.12+1.15*g+f*uWind.w*sin(t*(5.+3.5*rnd)+rnd*50.+w.x*3.))+c*f*uWind.w*1.3*sin(t*(4.+3.*fract(rnd*7.3))+rnd*90.+w.y*3.));}
vec2 soft2(vec2 b,float m){return b*m/sqrt(m*m+dot(b,b));}
vec3 dirOf(vec2 b){float a=length(b);return a<1e-4?vec3(0.,1.,0.):vec3(b.x/a*sin(a),cos(a),b.y/a*sin(a));}
// a stalk of constant length: lean grows from b0 at the root by b1 to the tip. Three-point Gauss keeps the length exact enough
vec3 stalk(vec2 b0,vec2 b1,float s,float p){vec3 q=vec3(0.);const vec3 X=vec3(.1127,.5,.8873),Wt=vec3(.27778,.44444,.27778);for(int i=0;i<3;i++)q+=Wt[i]*dirOf(b0+b1*pow(s*X[i],p));return q*s;}
