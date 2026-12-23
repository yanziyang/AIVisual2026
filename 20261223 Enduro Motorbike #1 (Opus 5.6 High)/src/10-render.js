// One frame: bike shadow, the live surroundings for the goggles, the mirrored picture for water, the bar mirror, the scene, then blur, glow and grade.
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
const Render = (() => {
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, r = renderer;
  const depthTex = () => { const d = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
  const rtMain = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthTexture: depthTex() }), rtBlur = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), rtRefl = new THREE.WebGLRenderTarget(4, 4, HF), rtMir = new THREE.WebGLRenderTarget(400, 280, HF), rtB1 = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), rtB2 = rtB1.clone();
  const SHN = 1024, rtSh = new THREE.WebGLRenderTarget(SHN, SHN, { depthTexture: new THREE.DepthTexture(SHN, SHN, THREE.UnsignedIntType) }); rtSh.depthTexture.minFilter = rtSh.depthTexture.magFilter = THREE.NearestFilter; U.tShadow.value = rtSh.depthTexture;
  const cubeRT = new THREE.WebGLCubeRenderTarget(512, { ...HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(.05, 4500, cubeRT); cube.coordinateSystem = THREE.WebGLCoordinateSystem; cube.updateCoordinateSystem(); U.tEnv.value = cubeRT.texture;
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, .05, 5200), refl = new THREE.PerspectiveCamera(45, 16 / 9, .05, 5200), mir = new THREE.PerspectiveCamera(45, 1.4, .05, 5200), shCam = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0, 16);
  for (const c of [cam, refl, mir, shCam, ...cube.children]) { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; }
  const lay = (c, l) => { c.layers.disableAll(); l.forEach(k => c.layers.enable(k)); }; lay(cam, [0, 1, 2, 3, 4]); cube.children.forEach(c => { c.updateMatrix(); lay(c, [0, 6, 4]); }); lay(refl, [0, 6, 7, 3, 4]); lay(mir, [0, 6, 7, 3, 4]); Rider.helm.layers.set(2);

  const blur = fsPass(/* glsl */`precision highp float; precision highp sampler2D; uniform sampler2D t,tD; uniform mat4 uInv,uPrev,uD0,uD1,uD2,uD3; uniform vec2 uRes; uniform float uAmt,uFocus,uAp,uNear,uFar; varying vec2 vUv;
    float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(t,ip,0); float z=texelFetch(tD,ip,0).r; vec4 w=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); w/=w.w; vec4 pw=c.a>.85?w:c.a<.1?uD0*w:c.a<.3?uD3*w:c.a<.55?uD1*w:uD2*w; vec4 q=uPrev*pw; vec2 vel=q.w>0.?(vUv-(q.xy/q.w*.5+.5))*uAmt:vec2(0.); float vl=length(vel*uRes); vel*=min(1.,uRes.x*.045/max(vl,1e-4));
      float d=uNear*uFar/(uFar-z*(uFar-uNear)), co=min(uAp*abs(1./uFocus-1./d),.016); if(vl<.7&&co*uRes.x<.7){ gl_FragColor=vec4(c.rgb,1.); return; }
      float j=ign(gl_FragCoord.xy), a=j*6.2831; vec3 s=c.rgb; float W=1.; vec2 as=vec2(1.,uRes.x/uRes.y);
      for(int i=0;i<11;i++){ float k=(float(i)+j)/11.; vec2 o=vec2(cos(a),sin(a))*sqrt(k)*co*as; a+=2.39996; vec4 x=textureLod(t,vUv+vel*(k-.5)+o,0.); float wt=abs(x.a-c.a)>.25?.10:1.; s+=min(x.rgb,vec3(24.))*wt; W+=wt; }
      gl_FragColor=vec4(s/W,1.); }`, { t: { value: rtMain.texture }, tD: { value: rtMain.depthTexture }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uD0: { value: new THREE.Matrix4() }, uD1: { value: new THREE.Matrix4() }, uD2: { value: new THREE.Matrix4() }, uD3: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uAmt: { value: .55 }, uFocus: { value: 5 }, uAp: { value: 0 }, uNear: { value: .05 }, uFar: { value: 5200 } });
  const glow = fsPass(`precision highp float; uniform sampler2D t; uniform vec2 d; uniform float uDec; varying vec2 vUv; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-5;i<=5;i++){ float w=exp(-float(i*i)/9.); vec3 x=min(texture2D(t,vUv+d*float(i)).rgb,vec3(30.)); if(uDec>.5) x*=smoothstep(1.2,4.,max(x.r,max(x.g,x.b))); c+=x*w; s+=w; } gl_FragColor=vec4(c/s,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() }, uDec: { value: 1 } });
  const final = fsPass(/* glsl */`precision highp float; uniform sampler2D t,tG; uniform vec2 uPx; uniform float uT,uFade,uExp,uBars; uniform vec2 uSunUv; uniform float uFlare; varying vec2 vUv;
    float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
    vec3 tm(vec3 x){ x*=uExp; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); } vec3 S(vec2 o){ return tm(texture2D(t,vUv+o*uPx).rgb); }
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){ vec3 m=S(vec2(0.)),a=S(vec2(-1.,-1.)),b=S(vec2(1.,-1.)),c=S(vec2(-1.,1.)),d=S(vec2(1.,1.)); float lm=lum(m),la=lum(a),lb=lum(b),lc=lum(c),ld=lum(d),mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld)));
      if(mx-mn>max(.045,mx*.13)){ vec2 r=vec2(-((la+lb)-(lc+ld)),((la+lc)-(lb+ld))); float q=1./(min(abs(r.x),abs(r.y))+max((la+lb+lc+ld)*.03,.008)); r=clamp(r*q,-6.,6.); vec3 A=.5*(S(r*(1./3.-.5))+S(r*(2./3.-.5))),B=A*.5+.25*(S(r*-.5)+S(r*.5)); float l=lum(B); m=(l<mn||l>mx)?A:B; }
      vec3 g=texture2D(tG,vUv).rgb; vec2 sd=(vUv-uSunUv)*vec2(uPx.y/uPx.x,1.); vec3 fl=vec3(1.,.55,.25)*uFlare*(.16*exp(-dot(sd,sd)*5.)+.05*exp(-abs(sd.y)*26.)*exp(-abs(sd.x)*2.));
      vec3 col=m+(1.-m)*(1.-exp(-g*vec3(.20,.17,.15)*1.1-fl)); vec2 p=vUv-.5; col*=1.-dot(p,p)*.55;
      float l=lum(col); col=mix(vec3(l),col,1.04); col=mix(col*vec3(.93,.99,1.06),col*vec3(1.02,1.,.97),smoothstep(.05,.7,l)); col=max(col*1.02-.006,0.);
      col+=(h(gl_FragCoord.xy+fract(uT)*vec2(131.,717.))-.5)*mix(.034,.012,l); if(abs(p.y)>.5-uBars) col=vec3(0.); gl_FragColor=vec4(col*uFade,1.); }`,
    { t: { value: rtBlur.texture }, tG: { value: rtB2.texture }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uFade: { value: 1 }, uExp: { value: .92 }, uBars: { value: 0 }, uSunUv: { value: new THREE.Vector2() }, uFlare: { value: 0 } });
  Mats.refl.tRefl.value = rtRefl.texture;

  let W = 0, H = 0, scale = 1, tier = 1;
  function resize() {
    const iw = innerWidth, ih = innerHeight, a = clamp(iw / ih, 1.2, 2.4), cw = min(iw, ih * a), ch = cw / a, dpr = min(devicePixelRatio || 1, 1.5), full = cw * dpr * ch * dpr, f = min(1, sqrt(2.1e6 / full)) * scale;
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; W = max(320, round(cw * dpr * f)); H = max(180, round(ch * dpr * f)); r.setSize(W, H, false);
    rtMain.setSize(W, H); rtBlur.setSize(W, H); rtRefl.setSize(W >> 1, H >> 1); rtB1.setSize(W >> 3, H >> 3); rtB2.setSize(W >> 3, H >> 3); blur.u.uRes.value.set(W, H); final.u.uPx.value.set(1 / W, 1 / H); cam.aspect = refl.aspect = W / H;
  }
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), P = V3(), Q = V3(), F = V3(), prevVP = new THREE.Matrix4(), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), BIAS = new THREE.Matrix4();
  const setCam = c => { c.matrixWorldInverse.copy(c.matrixWorld).invert(); };
  // world mirrored in the plane through p with normal n, seen from camera c: an ordinary camera on the far side of the plane
  function mirrorCam(out, c, n, p) { const d = n.dot(p); M1.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * d * n.x, -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * d * n.y, -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 2 * d * n.z, 0, 0, 0, 1); out.matrixWorld.copy(M1).multiply(c.matrixWorld).multiply(FLIP); setCam(out); }
  const UP = V3(0, 1, 0); let faceN = 0, wasOn = -1; const stats = { planar: 0, mirror: 0, faces: 0 };

  function shadow(o) {
    P.copy(o.pos); P.y += .95; shCam.position.copy(P).addScaledVector(SUN, 3.2); shCam.matrixWorld.copy(M1.identity().lookAt(shCam.position, P, UP)).setPosition(shCam.position); setCam(shCam); shCam.updateProjectionMatrix(); U.uShadowM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    lay(shCam, [6, 7]); const sw = []; for (const m of o.casters) { sw.push([m, m.material]); m.material = m.material.userData.depth || m.material; } U.uShadowOn.value = 0; r.setRenderTarget(rtSh); r.clear(); r.render(World.scene, shCam); for (const [m, q] of sw) m.material = q; U.uShadowOn.value = 1;
  }
  function surroundings(o, all) {
    const e = [[0, 1, 0, 0], [1, -1, 0, 0], [2, 0, 1, 0], [3, 0, -1, 0], [4, 0, 0, 1], [5, 0, 0, -1]].map(f => [f[0], f[1] * o.look.x + f[2] * o.look.y + f[3] * o.look.z]).sort((a, b) => b[1] - a[1]).map(f => f[0]), n = o.faces || 2;
    let list = all ? e : n === 1 ? [[e[0], e[1], e[0], e[2], e[0], e[3], e[0], e[4], e[1], e[5]][faceN++ % 10]] : (faceN++, n === 2 ? [e[0], faceN & 1 ? e[1] : e[2 + ((faceN >> 1) % 4)]] : [e[0], e[1], e[2 + (faceN % 4)]]);
    const pass = U.uPass.value; if (pass === 1) U.uPass.value = 0; const keep = U.tEnv.value; U.tEnv.value = null; const lampOn = U.uLampOn.value; World.thinGrass(true); cubeRT.texture.generateMipmaps = false; stats.faces = list.length;
    list.forEach((f, i) => { const c = cube.children[f]; c.matrixWorld.copy(c.matrix).setPosition(o.eye); setCam(c); if (i === list.length - 1) cubeRT.texture.generateMipmaps = true; r.setRenderTarget(cubeRT, f); r.clear(); r.render(World.scene, c); }); U.tEnv.value = keep; U.uPass.value = pass; U.uLampOn.value = lampOn; World.thinGrass(false);
  }
  // the water surface most worth mirroring: the nearest one in front of the camera
  function pickWater() {
    cam.matrixWorld.extractBasis(P, Q, F); F.negate(); const e = cam.matrixWorld.elements, px = e[12], pz = e[14]; let best = 1e9, lv = null; const tst = (x, z, y, w) => { const dx = x - px, dz = z - pz, d = max(0, hypot(dx, dz) - w), a = (dx * F.x + dz * F.z) / (hypot(dx, dz) + .01); if (d > 45 || (a < .25 && d > 2.5) || e[13] < y + .02) return; const q = d * (1.6 - a); if (q < best) { best = q; lv = y; } };
    for (const p of Trail.puddles) { const c = p.c || (p.c = Trail.pos(p.s, p.lat)); tst(c.x, c.z, p.level, p.len * .8); } const f = Trail.ford; for (let u = -30; u <= 30; u += 6) { const a = -7 * sin(u * .045) * sstep(9, 34, abs(u)); tst(f.x + f.tz * u + f.tx * a, f.z - f.tx * u + f.tz * a, f.level, 4); } return lv;
  }
  function frame(o) {
    r.info.reset(); const S = World.scene; U.uTime.value = o.time; World.update(o.camPos || P.setFromMatrixPosition(cam.matrixWorld), tier); setCam(cam); cam.updateProjectionMatrix();
    U.uPix.value = 2 * tan(PI / 4) / 512; if (o.casters) shadow(o); if (o.eye) surroundings(o, o.allFaces);
    U.uPix.value = 2 * tan(cam.fov * PI / 360) / H; if (o.mirror) { stats.mirror = 1; mirrorCam(mir, cam, o.mirror.n, o.mirror.p); mir.projectionMatrix.copy(cam.projectionMatrix); mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse); o.mirror.aim(mir); Mats.clip.value = -1e3; const e = U.tEnv.value; o.mirror.mesh.visible = false; World.thinGrass(true); r.setRenderTarget(rtMir); r.clear(); r.render(S, mir); World.thinGrass(false); o.mirror.mesh.visible = true; } else stats.mirror = 0;
    const lv = pickWater(); stats.planar = lv === null ? 0 : 1; Mats.refl.uPlaneY.value = lv ?? -1e3;
    if (lv !== null) { mirrorCam(refl, cam, UP, P.set(0, lv, 0)); refl.projectionMatrix.copy(cam.projectionMatrix); refl.projectionMatrixInverse.copy(cam.projectionMatrixInverse); Mats.refl.uReflVP.value.multiplyMatrices(refl.projectionMatrix, refl.matrixWorldInverse); const ps = U.uPass.value; if (ps === 1) U.uPass.value = 0; Mats.clip.value = lv - .015; World.thinGrass(true); r.setRenderTarget(rtRefl); r.clear(); r.render(S, refl); Mats.clip.value = -1e3; U.uPass.value = ps; World.thinGrass(false); }
    r.setRenderTarget(rtMain); r.clear(); r.render(S, cam);
    // blur by how far each pixel moved while the shutter was open
    const vp = M2.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); blur.u.uInv.value.copy(vp).invert(); blur.u.uPrev.value.copy(o.cut ? vp : prevVP); prevVP.copy(vp); blur.u.uD0.value.copy(o.D[0]); blur.u.uD1.value.copy(o.D[1]); blur.u.uD2.value.copy(o.D[2]); blur.u.uD3.value.copy(o.D[3]); blur.u.uAmt.value = o.cut ? 0 : o.blur ?? .5; blur.u.uFocus.value = o.focus || 5; blur.u.uAp.value = o.aperture || 0; blur.render(r, rtBlur);
    glow.u.uDec.value = 1; glow.u.t.value = rtBlur.texture; glow.u.d.value.set(2.1 / rtB1.width, 0); glow.render(r, rtB1); glow.u.uDec.value = 0; glow.u.t.value = rtB1.texture; glow.u.d.value.set(0, 2.7 / rtB1.height); glow.render(r, rtB2);
    P.setFromMatrixPosition(cam.matrixWorld).addScaledVector(SUN, 1000).project(cam); const vis = P.z < 1 && abs(P.x) < 1.5 && abs(P.y) < 1.5; final.u.uSunUv.value.set(P.x * .5 + .5, P.y * .5 + .5); final.u.uFlare.value = vis ? (o.sunSeen ?? 1) * (1 - sstep(.8, 1.5, max(abs(P.x), abs(P.y)))) : 0;
    final.u.uT.value = o.time; final.u.uFade.value = o.fade ?? 1; final.u.uExp.value = o.exposure || .92; final.u.uBars.value = o.bars || 0; final.render(r, null);
  }
  return { blurU: blur.u, mark() { setCam(cam); cam.updateProjectionMatrix(); prevVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }, cam, frame, resize, rtMir, rtMain, cubeRT, stats, get size() { return [W, H]; }, get scale() { return scale; }, set scale(v) { scale = v; resize(); }, get tier() { return tier; }, set tier(v) { tier = v; } };
})();
