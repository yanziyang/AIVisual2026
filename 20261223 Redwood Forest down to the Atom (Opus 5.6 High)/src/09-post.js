// Frame buffers, sharpening over time, light shafts, glow and the final picture.
const POST = (() => {
  let W = 0, H = 0, w = 0, h = 0, T = {}, flip = 0, fresh = true;
  const HAZE = GLSL + `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tDepth;uniform sampler2DShadow tShadow;uniform mat4 uInv,uSh;uniform vec3 uEye,uDir;uniform float uD;
// marches through the mist in metres, adding sunlight wherever the shadow map says the sun gets through
void main(){float z=texelFetch(tDepth,ivec2(uv*vec2(textureSize(tDepth,0))),0).r;vec4 p=uInv*vec4(uv*2.-1.,z*2.-1.,1.);vec3 q=(p.xyz/p.w-uDir)*uD;float L=min(length(q),420.);vec3 d=normalize(q);
  const int N=22;float j=ign(gl_FragCoord.xy),T=1.;vec3 S=vec3(0.);float mu=dot(d,uSun),ph=.32+.9*pow(sat(.5+.5*mu),6.)+1.6*pow(sat(mu),24.);float t0=0.;
  for(int i=0;i<N;i++){float a=(float(i)+1.)/float(N);float t1=L*a*a,t=mix(t0,t1,j);vec3 x=uEye+d*t;float dt=t1-t0;t0=t1;
    float n=nz(x.xz*.006+vec2(uTime*.0012,x.y*.004)).r,den=(.0034*exp(-max(x.y+2.,0.)*.036)*(.35+1.4*n)+.0007*exp(-max(x.y,0.)*.012))*(1.-.62*smoothstep(105.,150.,x.z));
    vec4 s=uSh*vec4(x,1.);vec3 c=s.xyz*.5+.5;float sh=1.;if(all(greaterThan(c.xy,vec2(.002)))&&all(lessThan(c.xy,vec2(.998))))sh=texture(tShadow,vec3(c.xy,c.z-.0015));
    float e=exp(-den*dt);vec3 amb=mix(vec3(.13,.185,.175),vec3(.42,.55,.62),sat(x.y*.012+.10));S+=T*(1.-e)*(amb+vec3(1.,.78,.48)*5.6*ph*sh);T*=e;}
  o=vec4(S,T);}`;
  const haze = prog('mist', VS_SCREEN, HAZE);
  const hazeMix = prog('mist over scene', VS_SCREEN, `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tHaze;void main(){vec2 s=1./vec2(textureSize(tHaze,0));vec4 a=(texture(tHaze,uv+s*vec2(.6,.2))+texture(tHaze,uv+s*vec2(-.2,.6))+texture(tHaze,uv+s*vec2(-.6,-.2))+texture(tHaze,uv+s*vec2(.2,-.6)))*.25;o=a;}`);
  // each frame is drawn with a slightly shifted grid and added to the frames before, which are first moved to where the camera is now
  const taa = prog('smoothing', VS_SCREEN, `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D tNow,tOld,tDepth;uniform mat4 uInv,uOld;uniform vec3 uDir;uniform float uRatio,uFresh,uMove;uniform vec2 uJit;
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-3);}
vec3 ycc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),c.r-c.b,-.25*c.r+.5*c.g-.25*c.b);}vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y*.5,c.x+c.z,t-c.y*.5);}
void main(){vec2 n=vec2(textureSize(tNow,0)),P=uv*n+uJit,b=floor(P);vec3 m=vec3(0.),q=vec3(0.),sum=vec3(0.);float ws=0.,zm=1.,wb=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ivec2 c=clamp(ivec2(b)+ivec2(i,j),ivec2(0),ivec2(n)-1);vec3 s=ycc(tm(texelFetch(tNow,c,0).rgb));vec2 d=vec2(c)+.5-P;float w=exp(-dot(d,d)*2.1);sum+=s*w;ws+=w;wb=max(wb,w);m+=s;q+=s*s;zm=min(zm,texelFetch(tDepth,c,0).r);}
  m/=9.;q=sqrt(max(q/9.-m*m,0.));vec3 now=sum/ws;
  vec4 p=uInv*vec4(uv*2.-1.,zm*2.-1.,1.);vec4 r=uOld*vec4(p.xyz/p.w*uRatio,1.);vec2 u=r.xy/r.w*.5+.5;
  if(uFresh>.5||any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))){o=vec4(max(un(rgb(now)),0.),1.);return;}
  // sharp (Catmull-Rom) lookup of the old picture
  vec2 N=vec2(textureSize(tOld,0)),x=u*N,f=floor(x-.5)+.5,t=x-f;vec2 w0=t*(-.5+t*(1.-.5*t)),w1=1.+t*t*(-2.5+1.5*t),w2=t*(.5+t*(2.-1.5*t)),w3=t*t*(-.5+.5*t),w12=w1+w2,o12=w2/w12;
  vec2 a0=(f-1.)/N,a3=(f+2.)/N,a1=(f+o12)/N;vec3 h=(texture(tOld,vec2(a1.x,a0.y)).rgb*w0.y+texture(tOld,vec2(a1.x,a3.y)).rgb*w3.y)*w12.x+texture(tOld,vec2(a0.x,a1.y)).rgb*w0.x*w12.y+texture(tOld,a1).rgb*w12.x*w12.y+texture(tOld,vec2(a3.x,a1.y)).rgb*w3.x*w12.y;
  h/=w12.x*w12.y+w12.x*(w0.y+w3.y)+w12.y*(w0.x+w3.x);vec3 H=ycc(tm(max(h,0.)));float k=1.25+.75*(1.-uMove);vec3 e=q*k+.002,dH=H-m;float s=max(max(abs(dH.x)/e.x,abs(dH.y)/e.y),max(abs(dH.z)/e.z,1.));H=m+dH/s;
  float al=mix(.045,.11,uMove)*mix(.45,1.35,wb);o=vec4(max(un(rgb(mix(H,now,al))),0.),1.);}`);
  const down = prog('glow down', VS_SCREEN, `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D t;uniform float uFirst;void main(){vec2 s=1./vec2(textureSize(t,0));vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;vec3 a=texture(t,uv+d*s).rgb;if(uFirst>.5)a=min(a,vec3(12.))*smoothstep(.7,2.2,dot(a,vec3(.33)));c+=a*.25;}o=vec4(c,1.);}`);
  const upP = prog('glow up', VS_SCREEN, `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D t;void main(){vec2 s=1./vec2(textureSize(t,0));vec3 c=texture(t,uv).rgb*.25;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=texture(t,uv+d*s).rgb*.1875;}o=vec4(c*.75,1.);}`);
  const final = prog('final picture', VS_SCREEN, `in vec2 uv;layout(location=0) out vec4 o;uniform sampler2D t,tGlow;uniform float uGlow,uSharp,uFrame,uExpo;uniform vec3 uTint;
vec3 aces(vec3 x){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
void main(){vec2 s=1./vec2(textureSize(t,0));vec3 c=texture(t,uv).rgb,n=(texture(t,uv+vec2(s.x,0.)).rgb+texture(t,uv-vec2(s.x,0.)).rgb+texture(t,uv+vec2(0.,s.y)).rgb+texture(t,uv-vec2(0.,s.y)).rgb)*.25;c=max(c+clamp((c-n)*uSharp,-.35*c-.01,.35*c+.01),0.);
  c+=texture(tGlow,uv).rgb*uGlow;vec2 q=uv-.5;c*=1.-.42*dot(q,q)*1.7;c*=uTint*uExpo;c=pow(aces(c),vec3(1./2.2));
  float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*3.7,vec2(.06711056,.00583715))));o=vec4(c+(g-.5)/170.,1.);}`);
  function size(W1, H1, scale) {
    const w1 = Math.max(16, Math.round(W1 * scale)), h1 = Math.max(16, Math.round(H1 * scale)); if (W1 === W && H1 === H && w1 === w && h1 === h) return;
    const big = W1 !== W || H1 !== H; [W, H, w, h] = [W1, H1, w1, h1];
    for (const k of ['scene', 'haze', 'half']) if (T[k]) { T[k].fb.free(); T[k].only?.free(); T[k].c.free(); T[k].z?.free(); }
    const c = texture(w, h, gl.RGBA16F), z = texture(w, h, gl.DEPTH_COMPONENT32F, { filter: gl.NEAREST }); T.scene = { c, z, fb: target([c], z), only: target([c], null) };
    const hc = texture(Math.ceil(w / 3), Math.ceil(h / 3), gl.RGBA16F); T.haze = { c: hc, fb: target([hc], null) }; const h2 = texture(Math.ceil(w / 2), Math.ceil(h / 2), gl.RGBA16F); T.half = { c: h2, fb: target([h2], null) };
    if (big) { for (const k of ['old', 'glow']) (T[k] || []).forEach(x => { x.fb.free(); x.c.free(); }); T.old = [0, 1].map(() => { const c = texture(W, H, gl.RGBA16F); return { c, fb: target([c], null) }; }); T.glow = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 6 && b > 6; i++, a >>= 1, b >>= 1) { const c = texture(a, b, gl.R11F_G11F_B10F); T.glow.push({ c, fb: target([c], null) }); } fresh = true; }
  }
  const over = c => { T.scene.only.bind(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); hazeMix.use({ tHaze: c }); screenTri.draw(); gl.disable(gl.BLEND); };
  return {
    half(f) { gl.disable(gl.DEPTH_TEST); T.half.fb.bind(); f(); over(T.half.c); },
    size, get w() { return w; }, get h() { return h; }, reset() { fresh = true; },
    begin() { T.scene.fb.bind(); gl.clearColor(0, 0, 0, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    haze(U, sh) { gl.disable(gl.DEPTH_TEST); T.haze.fb.bind(); haze.use({ ...U, ...sh, tDepth: T.scene.z }); screenTri.draw(); over(T.haze.c); },
    end({ inv, oldVP, dir, ratio, move, jit, glow, tint, expo, frame }) {
      gl.disable(gl.DEPTH_TEST); const a = T.old[flip], b = T.old[1 - flip]; flip = 1 - flip;
      b.fb.bind(); taa.use({ tNow: T.scene.c, tOld: a.c, tDepth: T.scene.z, uInv: inv, uOld: oldVP, uDir: dir, uRatio: ratio, uFresh: fresh ? 1 : 0, uMove: move, uJit: jit }); screenTri.draw(); fresh = false;
      let src = b.c; T.glow.forEach((g, i) => { g.fb.bind(); down.use({ t: src, uFirst: i ? 0 : 1 }); screenTri.draw(); src = g.c; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.glow.length - 1; i > 0; i--) { T.glow[i - 1].fb.bind(); upP.use({ t: T.glow[i].c }); screenTri.draw(); } gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); final.use({ t: b.c, tGlow: T.glow[0].c, uGlow: glow, uSharp: .45, uFrame: frame % 64, uExpo: expo, uTint: tint }); screenTri.draw();
    },
  };
})();
