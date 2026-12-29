// Shared by every picture: camera rays, hashing, noise lookups, black-body colour, stars.
uniform vec4 uRect; uniform vec2 uJit; uniform vec3 uCam, uCr, uCu, uCf; uniform float uTan, uT, uSeed; uniform vec3 uLens; uniform float uEnvMap; uniform sampler3D tN; uniform sampler2D tSky, tEnv;
const float PI=3.14159265, TAU=6.2831853;
float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 hash3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float sq(float x){ return x*x; }
// changes from pixel to pixel and from image to image, so that errors average out
float dither(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed*.61803399); }
vec2 screen(){ return ((gl_FragCoord.xy-uRect.xy+uJit)*2.-uRect.zw)/uRect.z; }      // x: -1..1
vec3 gLens=vec3(0);
void camRay(out vec3 ro,out vec3 rd){ if(uEnvMap>0.){ vec2 u=gl_FragCoord.xy/uRect.zw; float a=(u.x-.5)*TAU,b=(u.y-.5)*PI; ro=uCam; rd=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a)); return; }
  vec2 q=screen()*uTan; vec3 f=uCf+uCr*q.x+uCu*q.y; vec3 l=uCr*uLens.x+uCu*uLens.y; gLens=l; ro=uCam+l; rd=normalize(f*uLens.z-l); }
// colour of a glowing body at temperature t (1 = 6500 K), brightness left out
vec3 bb(float t){ t=clamp(t,.12,6.); vec3 c; float k=t*65.; c.r=k<=66.?1.:1.2929*pow(k-60.,-.1332); c.g=k<=66.?clamp(.3901*log(k)-.6318,0.,1.):1.1299*pow(k-60.,-.0755); c.b=k>=66.?1.:k<=19.?0.:clamp(.5432*log(k-10.)-1.1962,0.,1.); return c*c; }
vec2 equi(vec3 d){ return vec2(atan(d.z,d.x)/TAU+.5,asin(clamp(d.y,-1.,1.))/PI+.5); }
vec3 envAt(vec3 d,float lod){ return textureLod(tEnv,equi(d),lod).rgb; }
// one layer of stars: at most one star per cell, drawn as a fixed-size point on screen even where the hole stretches the sky
vec3 starLayer(vec2 uv,vec2 dx,vec2 dy,float face,float n,float gain,float px){ vec2 g=(uv*.5+.5)*n,c=floor(g); vec3 h=hash3(c+face*117.3+n*3.1),k=hash3(c.yx+face*71.7+n*1.7); float mag=pow(h.z,60.)*9.+pow(h.z,12.)*.9+pow(h.z,2.5)*.05; if(mag*gain<.0006) return vec3(0);
  vec2 d=(c+.18+.64*h.xy-g)/n*2.; float det=dx.x*dy.y-dx.y*dy.x, ad=max(abs(det),1e-12); vec2 q=vec2(d.x*dy.y-d.y*dy.x,dx.x*d.y-dx.y*d.x)/(det<0.?-ad:ad); float e=exp(-dot(q,q)*1.15); float cellpx=sqrt(ad)*n; float fade=smoothstep(.9,.25,cellpx);
  float t=k.x<.5?mix(.55,1.,k.x*2.):mix(1.,3.2,sq(k.x*2.-1.)); vec3 col=mix(vec3(1),bb(t),.85); return col*mag*gain*e*fade*clamp(px*px/ad,.25,7.); }
vec3 stars(vec3 d,vec3 ddx,vec3 ddy,float px){ vec3 a=abs(d); float f; vec2 uv,x,y; float m;
  if(a.x>a.y&&a.x>a.z){ m=1./d.x; uv=d.yz*m; x=(ddx.yz-uv*ddx.x)*m; y=(ddy.yz-uv*ddy.x)*m; f=d.x>0.?0.:1.; } else if(a.y>a.z){ m=1./d.y; uv=d.zx*m; x=(ddx.zx-uv*ddx.y)*m; y=(ddy.zx-uv*ddy.y)*m; f=d.y>0.?2.:3.; } else { m=1./d.z; uv=d.xy*m; x=(ddx.xy-uv*ddx.z)*m; y=(ddy.xy-uv*ddy.z)*m; f=d.z>0.?4.:5.; }
  return starLayer(uv,x,y,f,26.,3.,px)+starLayer(uv,x,y,f+9.,70.,1.1,px)+starLayer(uv,x,y,f+20.,170.,.5,px); }
vec3 skyTex(vec3 d,vec3 ddx,vec3 ddy){ float l=max(length(ddx),length(ddy)); return textureLod(tSky,equi(d),clamp(log2(l*4096./TAU+1e-9),0.,9.)).rgb; }
// limits runaway bright points, which would leave specks after averaging
vec3 tame(vec3 c,float m){ float l=max(c.r,max(c.g,c.b)); c=l>m?c*(m/l):c; return any(isnan(c))||any(isinf(c))?vec3(0):max(c,0.); }
