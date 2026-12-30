uniform vec4 uWake;
void main(){vec2 p=vP.xz;float t=uTime,D=length(uEye-vP),fa=exp(-D*.010);vec2 s=(nz(p*.013+t*vec2(.006,.004)).rg-.5)*.05+(nz(p.yx*.047*vec2(1.,.6)-t*vec2(.012,.009)).rg-.5)*.09*exp(-D*.003)+(nz(p*vec2(.16,.10)+t*vec2(.03,-.02)).rg-.5)*.13*fa+(nz(p.yx*vec2(.43,.71)-t*vec2(.05,.07)).rg-.5)*.17*exp(-D*.03)+(nz(p*2.3+t*vec2(.11,-.08)).rg-.5)*.13*exp(-D*.10);
 // wake: a dent under the drone and two arms spreading behind it
 float f=0.;if(uWake.w>0.){vec2 q=p-uWake.xz;float b=-q.y,a=abs(q.x),arm=a-(.35+b*.22);float k=uWake.w*exp(-max(b,0.)*.035)*step(-.6,b);float g=exp(-arm*arm*2.2/(1.+max(b,0.)*.05));s.x+=sign(q.x)*g*k*.9*cos(arm*5.);s.y+=g*k*.4;f=k*(g*.55+exp(-a*a*2.)*exp(-max(b,0.)*.10)*.8)*smoothstep(.42,.66,nz(p*.55+vec2(0.,t*.05)).r+.12*g);s+=(nz(p*1.3).rg-.5)*exp(-dot(q,q)*.25)*uWake.w*1.6;}
 vec3 N=normalize(vec3(-s.x,1.,-s.y));emit(mix(vec3(.004,.012,.015),vec3(.80,.80,.80),sat(f*3.)),0.,N,mix(.045+.10*sat(D*.002),.7,sat(f*3.)),vec3(0));}
