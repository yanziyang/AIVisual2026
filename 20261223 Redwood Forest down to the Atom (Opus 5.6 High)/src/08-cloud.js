// The last step: an atom has no hard surface. Its electrons are a cloud that is dense at the nucleus and thins out.
// The spheres before this are drawn at the usual (van der Waals) radius, where the cloud has almost ended.
const CLOUD = (() => {
  const T = NANO.target, F = NANO.frame(T.rot), at = p => [0, 1, 2].map(i => [T.x, T.y, T.z][i] + F[0][i] * p[0] + F[1][i] * p[1] + F[2][i] * p[2]);
  const MAX = 26, list = FIBRIL.atoms.map(p => ({ l: p, w: at(p) })).map(o => ({ ...o, r: V.len(o.w) - (o.l[3] === 2 ? .02 : 0) })).sort((a, b) => a.r - b.r).slice(0, MAX), A = new Float32Array(MAX * 4);
  const P = prog('electron cloud', VS_SCREEN.replace('out vec2 uv;', 'out vec2 uv;out vec3 vR;uniform vec3 uRt,uUp,uFw;uniform vec2 uT;').replace('uv=p*.5+.5;', 'uv=p*.5+.5;vR=uFw+uRt*p.x*uT.x+uUp*p.y*uT.y;'), GLSL + `
in vec2 uv;in vec3 vR;layout(location=0) out vec4 o;uniform vec4 uA[${MAX}];uniform vec3 uDir;uniform float uNm,uOn;
void main(){vec3 d=normalize(vR),e=uDir*uNm;const int N=22;float t0=max(uNm-.42,.02),t1=uNm+.40,dt=(t1-t0)/float(N),t=t0+dt*ign(gl_FragCoord.xy),T=1.;vec3 S=vec3(0.);
  for(int i=0;i<N;i++){vec3 p=e+d*t;float rho=0.,core=0.;vec3 c=vec3(0.),g=vec3(0.);
    for(int k=0;k<${MAX};k++){vec3 q=p-uA[k].xyz;float r=length(q),el=uA[k].w,z=el<.5?1.:el<1.5?1.25:.34,w=z*exp(-r*(el<1.5?27.:25.));rho+=w;c+=w*(el<.5?vec3(.50,.66,.78):el<1.5?vec3(1.,.20,.09):vec3(1.,.90,.72));g-=q/max(r,.004)*w;core+=z*exp(-r*r*22000.);}
    c/=rho+1e-5;vec3 n=normalize(g+1e-5);float k=smoothstep(.15,.33,rho),a=1.-exp(-(150.*k*k+1.5*rho)*dt);float l=.24+1.5*pow(sat(dot(n,uSun)*.5+.5),2.2),rim=pow(1.-abs(dot(n,d)),2.);
    S+=T*(a*c*(l+.45*rim+smoothstep(.45,.95,rho)*1.1)+core*dt*vec3(1.,.95,.85)*120.);T*=1.-a;t+=dt;}
  o=vec4(S*uOn,mix(1.,T*.015,uOn));}`);
  return { draw(cam, U, L) {
    const on = smooth(-8.98, -9.2, L); if (on <= 0) return;
    list.forEach((o, i) => { const l = o.l, t = U.uTime, j = [Math.sin(t * 7 + l[1] * 41 + l[2] * 23), Math.sin(t * 8.3 + l[2] * 41 + l[0] * 23), Math.sin(t * 6.1 + l[0] * 41 + l[1] * 23)], w = at([l[0] + .0045 * j[0], l[1] + .0045 * j[1], l[2] + .0045 * j[2]]); A.set([...w, l[3]], i * 4); });
    POST.half(() => { P.use({ ...U, uA: A, uDir: cam.dir, uNm: cam.d * 1e9, uOn: on, uRt: cam.r, uUp: cam.u, uFw: cam.f, uT: [TAN * canvas.width / canvas.height, TAN] }); screenTri.draw(); });
  } };
})();
