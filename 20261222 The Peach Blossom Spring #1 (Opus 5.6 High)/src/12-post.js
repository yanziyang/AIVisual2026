// Main picture with 4x antialiasing, half-size mirror for the water, shadow map, glow and final colour.
const Post = (() => {
  const Q = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new THREE.PlaneGeometry(2, 2), pass = (frag, u) => { const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; varying vec2 vUv; ' + frag }), s = new THREE.Scene(), q = new THREE.Mesh(geo, m); q.frustumCulled = false; s.add(q); s.u = u; return s; };
  let r, main, refl, sh, shB, slice = 0, sList = null, b = [], tmp = [], pDown, pBlur, pOut, W = 0, Hh = 0;
  const sun = new THREE.OrthographicCamera(-40, 40, 40, -40, 1, 420), mir = new THREE.PerspectiveCamera(), clip = new THREE.Plane(), qv = new THREE.Vector4();
  function init(renderer) {
    r = renderer; const hf = { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', generateMipmaps: false };
    main = new THREE.WebGLRenderTarget(4, 4, { ...hf, samples: 4 }); refl = new THREE.WebGLRenderTarget(4, 4, hf); U.uRefl.value = refl.texture;
    const mk = () => { const s = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType), generateMipmaps: false }); s.depthTexture.compareFunction = THREE.LessEqualCompare; s.depthTexture.magFilter = s.depthTexture.minFilter = THREE.LinearFilter; return s; }; sh = mk(); shB = mk(); U.uSh.value = sh.depthTexture;
    for (let i = 0; i < 5; i++) { b.push(new THREE.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false })); tmp.push(new THREE.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false })); }
    pDown = pass('uniform sampler2D T; uniform vec2 px; uniform float th; void main(){ vec3 c=(texture2D(T,vUv+px*vec2(-1.,-1.)).rgb+texture2D(T,vUv+px*vec2(1.,-1.)).rgb+texture2D(T,vUv+px).rgb+texture2D(T,vUv+px*vec2(-1.,1.)).rgb)*.25; float l=max(c.r,max(c.g,c.b)); if(th>0.) c=min(c,vec3(12.))*smoothstep(th,th*2.2,l); gl_FragColor=vec4(c,1.); }', { T: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    pBlur = pass('uniform sampler2D T; uniform vec2 dir; void main(){ vec3 c=texture2D(T,vUv).rgb*.227; c+=(texture2D(T,vUv+dir*1.385).rgb+texture2D(T,vUv-dir*1.385).rgb)*.316; c+=(texture2D(T,vUv+dir*3.231).rgb+texture2D(T,vUv-dir*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { T: { value: null }, dir: { value: new THREE.Vector2() } });
    pOut = pass(`uniform sampler2D T,B0,B1,B2,B3,B4; uniform float expo,time,glow,night,ink;
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){ vec3 c=texture2D(T,vUv).rgb; vec3 g=texture2D(B0,vUv).rgb*.35+texture2D(B1,vUv).rgb*.5+texture2D(B2,vUv).rgb*.6+texture2D(B3,vUv).rgb*.8+texture2D(B4,vUv).rgb*1.; c+=g*glow; vec2 q=vUv-.5; c*=1.-dot(q,q)*.5; c=aces(c*expo*1.22);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.09-.35*night); c=mix(c*vec3(.95,1.,1.03)+vec3(.004,.008,.010),c*vec3(1.02,1.,.965),smoothstep(.08,.75,l)); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22);
        c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(mix(c,vec3(.93,.93,.915),ink),1.); }`, { T: { value: main.texture }, B0: { value: b[0].texture }, B1: { value: b[1].texture }, B2: { value: b[2].texture }, B3: { value: b[3].texture }, B4: { value: b[4].texture }, expo: { value: 1 }, time: { value: 0 }, glow: { value: .1 }, night: U.uNight, ink: { value: 0 } });
  }
  function size(w, h) { if (w === W && h === Hh) return; W = w; Hh = h; main.setSize(w, h); refl.setSize(w * .5 | 0, h * .5 | 0); b.forEach((t, i) => { const s = 4 << i; t.setSize(max(2, w / s | 0), max(2, h / s | 0)); tmp[i].setSize(t.width, t.height); }); }
  // optional GPU timing of each pass (used by PBS.prof)
  const gpu = { on: false, q: [], start(n) { if (!this.on) return; const g = r.getContext(); this.ext = this.ext || g.getExtension('EXT_disjoint_timer_query_webgl2'); const q = g.createQuery(); g.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.q.push([n, q]); }, stop() { if (this.on) r.getContext().endQuery(this.ext.TIME_ELAPSED_EXT); } };
  const draw = (s, t) => { r.setRenderTarget(t); r.render(s, Q); };
  const f = V3(), rt = V3(), up = V3(), ce = V3(), M = new THREE.Matrix4();
  // The map is drawn over several frames into a spare texture, then swapped in. parts = 1 draws it all at once.
  const SM = new THREE.Matrix4();
  function shadow(scene, cam, dir, R, ahead, list, parts) {
    if (parts === 1 || slice >= parts) slice = 0; if (slice === 0) {
    cam.getWorldDirection(f); f.y = 0; f.normalize(); ce.copy(cam.position).addScaledVector(f, ahead); rt.crossVectors(V3(0, 0, 1), dir).normalize(); up.crossVectors(dir, rt); const tx = 2 * R / 2048, a = round(ce.dot(rt) / tx) * tx, c = round(ce.dot(up) / tx) * tx, d = ce.dot(dir);
    sun.left = sun.bottom = -R; sun.right = sun.top = R; sun.position.set(0, 0, 0).addScaledVector(rt, a).addScaledVector(up, c).addScaledVector(dir, d + 210); sun.up.copy(up); sun.matrixAutoUpdate = true; sun.lookAt(sun.position.x - dir.x, sun.position.y - dir.y, sun.position.z - dir.z); sun.updateProjectionMatrix(); sun.updateMatrixWorld();
    SM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - .00028, 0, 0, 0, 1).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    }
    const old = []; list.forEach((o, i) => { old.push(o.material, o.visible); if (!o.material.depth || i % parts !== slice) o.visible = false; else o.material = o.material.depth; }); gpu.start('shadow'); r.setRenderTarget(shB); if (slice === 0) r.clear(); r.render(scene, sun); gpu.stop(); list.forEach((o, i) => { o.material = old[i * 2]; o.visible = old[i * 2 + 1]; });
    if (++slice >= parts) { const t = sh; sh = shB; shB = t; U.uSh.value = sh.depthTexture; U.uShM.value.copy(SM); slice = 0; }
  }
  function mirror(scene, cam) { // the camera reflected in y = 0, with its near plane tilted onto the water
    mir.fov = cam.fov; mir.aspect = cam.aspect; mir.near = cam.near; mir.far = cam.far; mir.position.set(cam.position.x, -cam.position.y, cam.position.z); cam.getWorldDirection(f); up.set(0, 1, 0).applyQuaternion(cam.quaternion); mir.up.set(up.x, -up.y, up.z); mir.up.negate(); mir.lookAt(mir.position.x + f.x, mir.position.y - f.y, mir.position.z + f.z); mir.updateMatrixWorld(); mir.projectionMatrix.copy(cam.projectionMatrix);
    U.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    clip.set(V3(0, 1, 0), .02).applyMatrix4(mir.matrixWorldInverse); const p = mir.projectionMatrix.elements, c = new THREE.Vector4(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant); qv.set((Math.sign(c.x) + p[8]) / p[0], (Math.sign(c.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); c.multiplyScalar(2 / c.dot(qv)); p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert(); gpu.start('mirror'); r.setRenderTarget(refl); r.clear(); r.render(scene, mir); gpu.stop();
  }
  function picture(scene, cam) { gpu.start('main'); r.setRenderTarget(main); r.clear(); r.render(scene, cam); gpu.stop(); }
  function finish() {
    gpu.start('post'); let src = main, sw = W, s2 = Hh; b.forEach((t, i) => { const d = pDown.u, q = pBlur.u; d.T.value = src.texture; d.px.value.set(1 / sw, 1 / s2); d.th.value = i ? 0 : .85 / pOut.u.expo.value; draw(pDown, t); q.T.value = t.texture; q.dir.value.set(1 / t.width, 0); draw(pBlur, tmp[i]); q.T.value = tmp[i].texture; q.dir.value.set(0, 1 / t.height); draw(pBlur, t); src = t; sw = t.width; s2 = t.height; });
    draw(pOut, null); gpu.stop();
  }
  return { gpu, init, size, shadow, mirror, picture, finish, get u() { return pOut.u; }, info: () => [W, Hh] };
})();
