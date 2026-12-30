in vec3 vO,vN,vD,vP;in vec4 vE;layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;uniform float uSh,uDen;uniform int uHead;uniform sampler2D uNoise;uniform vec3 uEye;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define Q(a) h33(i+a).x
return mix(mix(mix(Q(vec3(0)),Q(vec3(1,0,0)),f.x),mix(Q(vec3(0,1,0)),Q(vec3(1,1,0)),f.x),f.y),mix(mix(Q(vec3(0,0,1)),Q(vec3(1,0,1)),f.x),mix(Q(vec3(0,1,1)),Q(vec3(1)),f.x),f.y),f.z);}
void main(){vec3 q=vO*uDen,i=floor(q),f=fract(q)-.5;vec3 h=h33(i);float bare=max(vE.x,vE.y);if(uSh>0.){float len=.45+.55*h.x;if(uSh>len||bare>.6)discard;f-=(h.yzx-.5)*.5;f-=vN*dot(f,vN);if(length(f)>.56*(1.-uSh/len)+.06)discard;}
// calico coat: white, ginger and black patches
vec3 white=vec3(.80,.76,.70),gin=vec3(.70,.27,.06),blk=vec3(.030,.026,.026),c;float w=n3(vO*34.+3.)*.02+(h.y-.5)*.007+(n3(vO*150.)-.5)*.004;
if(uHead==1){float x=vO.x+w-.010,y=vO.y;float blaze=smoothstep(.004,.010,abs(vO.x+w*.3-.001)-.003-.55*max(0.,.056-y));c=x>0.?gin:blk;float low=smoothstep(.030,.038,y+w*.9-.42*max(0.,abs(vO.x)-.018)-(x>0.?0.:.006));c=mix(white,c,min(blaze,low));if(vO.z<.0)c=x>0.?gin:blk;c=mix(c,vec3(.80,.42,.38),vE.z*.75);c=mix(c,vec3(.74,.30,.30),vE.y);c=mix(c,vec3(.02,.014,.012),vE.x);float st=abs(vO.x)<.0011&&vO.z>.07&&y<.036&&y>.024?1.:0.;c=mix(c,vec3(.10,.03,.03),st*(1.-uSh));}
else{float a=n3(vO*15.+vec3(1.7,4.1,2.2))+.35*n3(vO*40.);c=white;float back=smoothstep(.055,.02,vO.z+w)*step(.03,vO.y);float g=step(.52,a+(h.x-.5)*.10),b=step(n3(vO*13.+9.)+(h.y-.5)*.08,.47);vec3 pc=b>.5?blk:gin;c=mix(c,pc,g*back);if(vO.z<-.03&&vO.y>.2)c=vO.x+w>.01?gin:blk;if(vO.x>.09||vO.z<-.13)c=fract(vO.z*14.+vO.x*9.)<.5?gin:gin*.55;}
c*=.86+.28*h.z;c*=mix(.42,1.08,uSh);g0=vec4(sqrt(clamp(c,0.,1.)),4.5/8.);g1=vec4(normalize(mix(vN,vD,.55*uSh)),.62);g2=vec4(0.);if(bare>.6&&uHead==1){g0.a=(vE.x>.6?.5:1.5)/8.;g1.w=vE.x>.6?.55:.25;g2.a=0.;}}
