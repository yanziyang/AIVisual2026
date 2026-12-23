// Picture pipeline: scene -> contact shading -> glow -> colour. Everything after the scene is a full-screen pass.
class Post {
  constructor(r) {
    this.r = r; const HF = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: 4, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = rt({ type: THREE.UnsignedByteType }); this.b = [rt(), rt(), rt(), rt()]; this.tmp = [rt(), rt(), rt(), rt()];
    const px = { value: new THREE.Vector2() };
    this.pAO = pass(`varying vec2 vUv; uniform sampler2D D; uniform vec2 px; uniform vec4 P; uniform vec2 NF;
      float lin(vec2 u){ float z=textureLod(D,u,0.).x*2.-1.; return 2.*NF.x*NF.y/(NF.y+NF.x-z*(NF.y-NF.x)); }
      vec3 pos(vec2 u){ float z=lin(u); return vec3((u*2.-1.)*P.xy*z,-z); }
      void main(){ vec3 p=pos(vUv); float z=-p.z; if(z>160.){ gl_FragColor=vec4(1.); return; }
        vec3 a=pos(vUv+vec2(px.x,0.))-p, a2=p-pos(vUv-vec2(px.x,0.)), b=pos(vUv+vec2(0.,px.y))-p, b2=p-pos(vUv-vec2(0.,px.y)); if(abs(a2.z)<abs(a.z)) a=a2; if(abs(b2.z)<abs(b.z)) b=b2; vec3 n=normalize(cross(a,b));
        float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, R=.75, o=0.; float rs=min(R/(z*P.y)*.5,.16);
        for(int i=0;i<8;i++){ float f=(float(i)+.5)/8., t=an+float(i)*2.399963; vec2 q=vUv+vec2(cos(t)*P.y/P.x,sin(t))*rs*sqrt(f); vec3 d=pos(q)-p; float l=length(d); o+=max(0.,dot(d/l,n)-.10)*(1.-smoothstep(R*.55,R*1.3,l)); }
        gl_FragColor=vec4(clamp(1.-o/8.*2.1,0.,1.)); }`, { D: { value: this.main.depthTexture }, px, P: { value: new THREE.Vector4() }, NF: { value: new THREE.Vector2() } });
    this.pDown = pass('varying vec2 vUv; uniform sampler2D T; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=texture2D(T,vUv+px*(vec2(i&1,i>>1)*2.-1.)).rgb; if(th>0.) s/=max(.02,1.-max(s.r,max(s.g,s.b))); s=min(s,vec3(14.)); c+=s*(th>0.?smoothstep(th,th*2.2,max(s.r,max(s.g,s.b))):1.); } gl_FragColor=vec4(c*.25,1.); }', { T: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.pBlur = pass('varying vec2 vUv; uniform sampler2D T; uniform vec2 dir; void main(){ vec3 c=texture2D(T,vUv).rgb*.227; c+=(texture2D(T,vUv+dir*1.385).rgb+texture2D(T,vUv-dir*1.385).rgb)*.316; c+=(texture2D(T,vUv+dir*3.231).rgb+texture2D(T,vUv-dir*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { T: { value: null }, dir: { value: new THREE.Vector2() } });
    this.pOut = pass(`varying vec2 vUv; uniform sampler2D T,AO,B0,B1,B2,B3; uniform vec2 px,apx; uniform float expo,time,dusk,fade,aoOn;
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){ vec3 c=texture2D(T,vUv).rgb; c/=max(.015,1.-max(c.r,max(c.g,c.b))); float o=0.; for(int i=0;i<4;i++) o+=texture2D(AO,vUv+(vec2(i&1,i>>1)*2.-1.)*apx).r; o*=.25; float lum=dot(c,vec3(.2,.7,.1)); c*=mix(1.,o,aoOn*mix(1.,.45,smoothstep(.1,.9,lum)));
        c+=(texture2D(B0,vUv).rgb*.5+texture2D(B1,vUv).rgb*.6+texture2D(B2,vUv).rgb*.7+texture2D(B3,vUv).rgb*.7)*mix(.10,.20,dusk);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.62; c=aces(c*expo*1.55);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,mix(.93,1.04,dusk)); c=mix(c,c*vec3(.96,1.,1.05)+vec3(0.,.004,.010),(1.-l)*(1.-dusk*.6)); c=pow(c,vec3(1./2.2));
        c+=(fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018; gl_FragColor=vec4(c*fade,1.); }`,
      { T: { value: this.main.texture }, AO: { value: this.ao.texture }, B0: { value: this.b[0].texture }, B1: { value: this.b[1].texture }, B2: { value: this.b[2].texture }, B3: { value: this.b[3].texture }, px, apx: { value: new THREE.Vector2() }, expo: { value: 1 }, time: { value: 0 }, dusk: U.uDusk, fade: { value: 1 }, aoOn: { value: 1 } });
  }
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); const a = w >> 1, b = h >> 1; this.ao.setSize(a, b); this.pAO.u.px.value.set(1 / a, 1 / b); this.pOut.u.apx.value.set(1 / a, 1 / b);
    this.b.forEach((t, i) => { const s = 2 << i + 1; t.setSize(Math.max(2, w / s | 0), Math.max(2, h / s | 0)); this.tmp[i].setSize(t.width, t.height); });
  }
  draw(s, t) { this.r.setRenderTarget(t); this.r.render(s, QCAM); }
  render(scene, cam, w, h) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam);
    const f = Math.tan(cam.fov * Math.PI / 360); this.pAO.u.P.value.set(f * cam.aspect, f, 0, 0); this.pAO.u.NF.value.set(cam.near, cam.far); if (this.pOut.u.aoOn.value > 0) this.draw(this.pAO, this.ao);
    let src = this.main, sw = this.w, sh = this.h;
    this.b.forEach((t, i) => { const d = this.pDown.u, b = this.pBlur.u; d.T.value = src.texture; d.px.value.set(1 / sw, 1 / sh); d.th.value = i ? 0 : 1.25; this.draw(this.pDown, t); b.T.value = t.texture; b.dir.value.set(1 / t.width, 0); this.draw(this.pBlur, this.tmp[i]); b.T.value = this.tmp[i].texture; b.dir.value.set(0, 1 / t.height); this.draw(this.pBlur, t); src = t; sw = t.width; sh = t.height; });
    r.setRenderTarget(null); r.render(this.pOut, QCAM);
  }
}
