in vec3 vP,vN,vQ;uniform vec3 uCam;
void main(){gId=.8;vec2 q=vQ.xy-vec2(0.,.5);float x=q.x,y=q.y,R;if(vQ.z<.5)R=.96-.55*pow(abs(y-.20),1.25)*1.7-.35*smoothstep(-.1,-.5,y);else R=.92-1.5*y*y-.25*smoothstep(.1,.5,y);if(x>R||abs(y)>.12+.62*sqrt(x+.02))discard;
 vec3 N=normalize(vN),V=normalize(uCam-vP);float edge=smoothstep(R-.24,R-.10,x+.05*sin(y*22.));float up=dot(N,V)>0.?1.:0.;vec3 a=mix(vec3(.015,.22,1.),vec3(.03,.55,1.),pow(1.-abs(dot(N,V)),1.5));a*=.75+.35*smoothstep(.1,.0,abs(fract(y*5.+x*1.5)-.5));a=mix(a,vec3(.010,.009,.012),edge);if(edge>.6&&length(vec2(fract(y*7.)-.5,(R-.07-x)*7.))<.25)a=vec3(.8);
 if(up<.5){a=mix(vec3(.10,.065,.04),vec3(.17,.12,.07),vn3(vP*300.));N=-N;}put(a*1.1,.35,N,.24,1.,.9);}
