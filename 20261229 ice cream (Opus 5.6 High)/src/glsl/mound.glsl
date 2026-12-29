uniform float uZ,uVox;uniform vec3 uB0,uC0;uniform sampler2D uH,uL,uT;uniform int uNL,uNT;out vec4 o;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec3 p=uB0+(vec3(gl_FragCoord.xy,uZ+.5))*uVox,p0=p;
  // slow drift of the whole shape, so that nothing is geometrically perfect
  p+=vec3(fbm(p*.045),fbm(p*.045+31.),fbm(p*.045+57.))*vec3(2.2,1.2,2.2);
  vec2 hs=vec2(textureSize(uH,0));vec2 uv=(p.xz-uC0.xz+.5)/hs;
  float h=texture(uH,uv).x,hx=(texture(uH,uv+vec2(2./hs.x,0)).x-texture(uH,uv-vec2(2./hs.x,0)).x)*.25,hz=(texture(uH,uv+vec2(0,2./hs.y)).x-texture(uH,uv-vec2(0,2./hs.y)).x)*.25;
  float f=(p.y-h)/sqrt(1.+hx*hx+hz*hz);
  // rolls and tongues
  float tube=1e3;int i=0;
  for(;i<uNT;i++){vec4 a=texelFetch(uT,ivec2(0,i),0),b=texelFetch(uT,ivec2(1,i),0),c=texelFetch(uT,ivec2(2,i),0);vec3 d=b.xyz-a.xyz,v=p-a.xyz;float q=clamp(dot(v,d)/dot(d,d),0.,1.);tube=min(tube,length(v-d*q)-mix(a.w,b.w,q));
    if(c.z>.5){f=c.y>0.?smin(f,tube,c.x*2.):-smin(-f,tube,c.x*2.);tube=1e3;}}
  // laps: the sheet rises towards its edge, then drops; leaning the edge outward makes a small overhang
  float best=1e9,add=0.,cur=0.;
  for(i=0;i<uNL;i++){vec4 a=texelFetch(uL,ivec2(0,i),0),b=texelFetch(uL,ivec2(1,i),0),n=texelFetch(uL,ivec2(2,i),0),m=texelFetch(uL,ivec2(3,i),0);vec3 d=b.xyz-a.xyz,v=p-a.xyz;float q=clamp(dot(v,d)/dot(d,d),0.,1.);vec3 r=v-d*q;float D=dot(r,r);
    if(D<best){best=D;float A=mix(a.w,b.w,q),up=dot(r,n.xyz),s=dot(r,normalize(cross(n.xyz,d)));float wob=vnoise(p*.05)*2.2+vnoise(p*.2)*.35;float t=s+wob+m.x*clamp(up,-1.,A);
      float g=t>0.?pow(max(1.-t/(n.w*1.6),0.),1.6):1.-smoothstep(0.,1.6,-t);
      g-=.16*exp(-(t+1.6)*(t+1.6)*.5);
      cur=A*g*smoothstep(n.w*1.8+6.,n.w,sqrt(D));}
    if(m.y>.5){add+=cur;best=1e9;cur=0.;}}
  f-=add;
  // drag marks along the strokes, fine wrinkles, a few pits
  vec3 q=vec3(dot(p,vec3(.86,.1,.45)),p.y,dot(p,vec3(-.45,.2,.86)));
  float ridg=vnoise(vec3(q.x*.03,q.y*.3,q.z*.34))*.16+vnoise(vec3(q.x*.05+9.,q.y*.75,q.z*.8))*.05;
  f-=ridg*(.35+.65*smoothstep(-.2,.5,vnoise(p*.05+5.)))+fbm(p*.07)*.8+vnoise(p*1.1)*.035;
  float pit=vnoise(p*.55+20.);f+=smoothstep(.70,.85,pit)*.35;
  // keep inside the pan
  float wall=rr(p0.xz,vec2(168.,70.5)-(-p0.y)*.035,28.);f=max(f,wall+.4);
  o=vec4(clamp(f,-20.,30.),0,0,1);}
