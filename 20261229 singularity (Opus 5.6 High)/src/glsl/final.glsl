// The camera and the film: glow, lens colour fringes, exposure, film curve, grain, bars and titles.
uniform sampler2D tC, tB, tS, tTx; uniform vec4 uRect, uTxC; uniform float uExp, uFade, uWhite, uTxt, uBloom, uStreak, uCA, uSat, uCon, uVig, uFrame, uGrain, uFlash; uniform vec3 uTintS, uTintH; out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
void main(){ vec2 r=vec2(1920.,1080.),f=gl_FragCoord.xy,uv=f/r,c=uv-.5; bool in_=f.y>uRect.y&&f.y<uRect.y+uRect.w; vec3 x=vec3(0);
  if(in_){ float k=dot(c*vec2(1.,.5625),c*vec2(1.,.5625))*uCA*8.; x=vec3(texture(tC,uv-c*k).r,texture(tC,uv).g,texture(tC,uv+c*k).b);
    vec3 b=vec3(texture(tB,uv-c*k*2.).r,texture(tB,uv).g,texture(tB,uv+c*k*2.).b); x=mix(x,b,uBloom); x+=texture(tS,uv).rgb*vec3(.35,.62,1.3)*uStreak;
    x*=1.-uVig*smoothstep(.18,.62,length(c*vec2(1.,.72))); x=x*uExp+uWhite*uWhite*4.5*vec3(1.,.97,.93); }
  float l=dot(x,vec3(.2126,.7152,.0722)); x=max(mix(vec3(l),x,uSat),0.); l=l/(l+.5); x*=mix(uTintS,uTintH,l); x=aces(x*1.15); x=pow(x,vec3(1./2.2)); x=mix(x,x*x*(3.-2.*x),uCon); x*=uFade;
  if(in_){ float g=h(f+fract(uFrame*.7137)*911.)+h(f*1.31+fract(uFrame*.317)*733.)-1.; float lm=dot(x,vec3(.33)); x+=g*uGrain*(.35+1.3*sqrt(lm)*(1.-lm)); }
  vec4 t=texture(tTx,uv); x=mix(x,uTxC.rgb,t.r*uTxt*uTxC.a); x+=(h(f+uFrame)-.5)/255.; o=vec4(x,1); }
