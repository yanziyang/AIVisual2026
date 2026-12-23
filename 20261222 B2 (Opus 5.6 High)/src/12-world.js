// Desert airfield: baked skies, runway and sand, hills, shrubs, ground equipment, lamps.
const SUN_DAY = new V3(.52, .60, -.38).normalize(), SUN_DUSK = new V3(.62, .235, -.66).normalize();
const QUAD = new THREE.PlaneGeometry(2, 2), QCAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, o = {}) => { const m = new THREE.Mesh(QUAD, new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = uniforms; return s; };

// Very bright sky next to a dark wing would leave jagged edges, so colours are squeezed before edge smoothing and restored afterwards.
const SQUEEZE = 'gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,60.); gl_FragColor.rgb/=1.+max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));';
function noiseTexture() {                                               // four repeating noise patterns, coarse to fine
  const S = 512, d = new Uint8Array(S * S * 4), L = [[4, 5], [8, 5], [16, 4], [64, 2]];
  L.forEach(([f, o], ch) => {
    const v = new Float32Array(S * S); let lo = 9, hi = -9;
    for (let k = 0, a = .5; k < o; k++, a *= .5) { const F = f << k, n = makeNoise(F, ch * 17 + k); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) v[y * S + x] += a * n(x / S * F, y / S * F); }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < v.length; i++) d[i * 4 + ch] = (v[i] - lo) / (hi - lo) * 255;
  });
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const SKY_GLSL = `
uniform sampler2D uN; uniform vec3 S; uniform float dusk;
float cl(vec2 p){ float a=texture2D(uN,p*.11).r*.5+texture2D(uN,p*.23+.31).g*.3+texture2D(uN,p*.61+.7).b*.15+texture2D(uN,p*1.4).a*.05; return a; }
vec3 sky(vec3 d){
  vec3 R;
  float y=max(d.y,0.), s=max(dot(d,S),0.); vec2 h=normalize(d.xz+1e-5), sh=normalize(S.xz); float side=dot(h,sh)*.5+.5;
  if(dusk<.5){
    vec3 c=mix(vec3(.60,.56,.50),vec3(.17,.29,.47),pow(smoothstep(0.,.75,y),.62)); c+=vec3(1.,.8,.55)*(pow(s,8.)*.18+pow(s,60.)*.5);
    vec2 p=d.xz/(y+.10); float k=smoothstep(.52,.78,cl(p*vec2(.35,.9)))*smoothstep(.02,.25,y); c=mix(c,vec3(.80,.78,.74),k*.55); c+=vec3(1.,.9,.75)*smoothstep(.9993,.9998,s)*60.; R=c;
  } else {
  float back=pow(1.-side,1.5);
  vec3 lowc=mix(vec3(1.08,.55,.33),vec3(.84,.42,.40),back), mid=mix(vec3(.92,.45,.40),vec3(.64,.36,.44),back), hi=vec3(.24,.24,.36);
  vec3 c=mix(lowc,mid,smoothstep(0.,.17,y)); c=mix(c,hi,smoothstep(.12,.7,y)); c+=vec3(1.3,.60,.20)*(pow(s,5.)*.22+pow(s,30.)*.55);
  vec2 p=d.xz/(y+.12); vec2 q=p*vec2(.50,.66)+vec2(texture2D(uN,p*.03).g*.7,texture2D(uN,p*.04+.5).g*.4); float a=cl(q)+.13*(texture2D(uN,q*.9).b-.5)+.09*(texture2D(uN,q*2.1).b-.5), b=cl(q+S.xz*.42);
  float k=smoothstep(.40,.60,a)*smoothstep(.0,.07,y), lit=smoothstep(-.06,.15,a*.15-.07+(a-b)*.9)*(1.-smoothstep(.52,.74,a)*.75);
  vec3 dark=mix(vec3(.33,.215,.245),vec3(.225,.20,.265),smoothstep(0.,.5,y)), glow=mix(vec3(1.75,.90,.52),vec3(1.28,.60,.54),smoothstep(.05,.5,y)*.7+back*.3);
  c=mix(c,mix(dark,glow,lit),k*.93);
  float w=smoothstep(.55,.78,cl(p*vec2(.16,.6)+3.7))*smoothstep(.05,.3,y)*(1.-k); c=mix(c,vec3(1.2,.62,.48),w*.5);
  R=c; }
  return R;
}`;
function buildSky(renderer) {
  const bake = dusk => { const rt = new THREE.WebGLRenderTarget(4096, 1536, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter }); const s = pass(`varying vec2 vUv; ${SKY_GLSL} void main(){ float p=(vUv.x-.5)*6.2831853, y=sin((vUv.y*1.1-.1)*1.5707963), r=sqrt(max(0.,1.-y*y)); gl_FragColor=vec4(min(sky(vec3(cos(p)*r,y,sin(p)*r)),vec3(60.)),1.); }`, { uN: U.uNoise, S: { value: dusk ? SUN_DUSK : SUN_DAY }, dusk: { value: dusk } }); renderer.setRenderTarget(rt); renderer.render(s, QCAM); renderer.setRenderTarget(null); return rt.texture; };
  const A = bake(0), B = bake(1);
  const make = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { A: { value: A }, B: { value: B }, k: { value: 0 }, env: { value: env } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: 'varying vec3 d; uniform sampler2D A,B; uniform float k,env; void main(){ vec3 n=normalize(d); vec2 q=vec2(atan(n.z,n.x)/6.2831853+.5,(asin(clamp(n.y,-.156,1.))/1.5707963+.1)/1.1); vec3 c=mix(textureLod(A,q,0.).rgb,textureLod(B,q,0.).rgb,k); if(env>.5){ c=min(c,vec3(4.)); vec3 g=mix(vec3(.50,.41,.32),vec3(.62,.33,.22),k); c=mix(g,c,smoothstep(-.03,.03,n.y)); } gl_FragColor=vec4(c,1.); if(env<.5){' + SQUEEZE + '} }' });
  const mat = make(0), mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), mat); mesh.frustumCulled = false; mesh.renderOrder = -1;
  // Reflections and soft light for five moments between day and dusk
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), em = new THREE.Mesh(mesh.geometry, make(1)); es.add(em);
  const envs = [0, .25, .5, .75, 1].map(k => { em.material.uniforms.k.value = k; return pm.fromScene(es, 0, .1, 100).texture; });
  THREE.ShaderChunk.dithering_fragment = SQUEEZE;
  return { mesh, mat, envs };
}

// Matt surfaces far from the aircraft: sun plus one average sky colour, which is much cheaper than full reflections.
const AMB = 'reflectedLight.indirectDiffuse+=uAmb*diffuseColor.rgb;';
function skyLit(o) { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = sh => { sh.uniforms.uAmb = U.uAmb; sh.fragmentShader = 'uniform vec3 uAmb;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', AMB); }; m.customProgramCacheKey = () => 'sky' + (o.vertexColors ? 1 : 0); return m; }
function buildGround() {
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = sh => {
    for (const k in U) sh.uniforms[k] = U[k];
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; vW=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vW; uniform sampler2D uNoise,uTopTex; uniform vec4 uPlane; uniform float uDusk; uniform vec3 uAmb,uSun; float gR; vec3 gN;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
      vec2 p=vW.xz; vec4 a=texture2D(uNoise,p*.0031), b=texture2D(uNoise,p*.021+.37), c=texture2D(uNoise,p*.13), f=texture2D(uNoise,p*.71);
      // sand
      vec3 sand=mix(vec3(.40,.285,.185),vec3(.50,.375,.26),smoothstep(.3,.7,a.r)); sand=mix(sand,vec3(.315,.235,.165),smoothstep(.52,.75,b.g)*.65); sand*=mix(.80,1.14,c.b)*mix(.86,1.12,f.a);
      sand=mix(sand,vec3(.24,.19,.135),smoothstep(.72,.86,c.r)*.45);
      // concrete, with paving joints, long dirt streaks and tyre marks
      float s1=texture2D(uNoise,vec2(p.x*.16,p.y*.0035)).b, s2=texture2D(uNoise,vec2(p.x*.62,p.y*.011)+.4).a, s3=texture2D(uNoise,vec2(p.x*.045,p.y*.002)+.2).g;
      vec3 con=mix(vec3(.235,.200,.168),vec3(.305,.262,.222),smoothstep(.2,.8,b.r*.6+a.g*.4))*mix(.90,1.08,s1)*mix(.95,1.04,s2)*mix(.86,1.12,f.a)*mix(.9,1.08,c.g); vec2 sl=floor(p/7.6+.5); con*=.93+.12*fract(sin(dot(sl,vec2(12.99,78.2)))*4375.);
      vec2 j=abs(fract(vec2(p.x/7.6,p.y/7.6)+.5)-.5)*7.6, jw=fwidth(p)*.9+.035; float jt=max(1.-smoothstep(jw.x*.4,jw.x,j.x),1.-smoothstep(jw.y*.4,jw.y,j.y)); con*=1.-.17*jt*smoothstep(1.2,.1,max(jw.x,jw.y));
      float ty=smoothstep(.50,.74,texture2D(uNoise,vec2(p.x*.28,p.y*.0021)+.13).b*.75+s2*.25)*exp(-pow((abs(p.x)-5.4)/3.0,2.))*1.25; ty+=smoothstep(.52,.72,texture2D(uNoise,vec2(p.x*.33+.5,p.y*.003)).b)*exp(-p.x*p.x/7.)*.6; con*=1.-.40*clamp(ty,0.,1.);
      con=mix(con,con*vec3(1.12,1.02,.90),smoothstep(12.,26.,abs(p.x))*.6);
      // paint
      vec2 w=fwidth(p)*.75+.012; float ln=1.-smoothstep(.45-w.x,.45+w.x,abs(abs(p.x)-18.6)); float dz=abs(fract(p.y/36.+.25)-.5)*36.; ln=max(ln,(1.-smoothstep(.45-w.x,.45+w.x,abs(p.x)))*(1.-smoothstep(9.-w.y,9.+w.y,dz)));
      con=mix(con,vec3(.60,.565,.51)*mix(.86,1.05,f.a),ln*mix(.55,.97,smoothstep(.22,.5,s2*.5+c.g*.5)));
      float e=abs(p.x)-25.5+(b.g-.5)*7.+(c.r-.5)*2.2, run=1.-smoothstep(-.5,.6,e); con=mix(con,sand*.86,smoothstep(-6.,.2,e)*.55*c.g*1.4);
      vec3 col=mix(sand,con,run);
      // soft dark patch under the aircraft
      vec2 q=vec2(abs(p.x-uPlane.x),${NOSE_Z.toFixed(1)}-(p.y-uPlane.y))/vec2(${SKIN_W.toFixed(2)},${SKIN_U.toFixed(2)});
      float in1=1.-smoothstep(-2.2,2.2,abs(p.x-uPlane.x)*.70-(${NOSE_Z.toFixed(1)}-(p.y-uPlane.y))), out1=1.-smoothstep(3.,9.,(${NOSE_Z.toFixed(1)}-(p.y-uPlane.y))-7.-abs(p.x-uPlane.x)*.45), oc=in1*out1*(1.-smoothstep(22.,27.,abs(p.x-uPlane.x)))*uPlane.w;
      gN=vec3((c.b-.5)*.22+(f.a-.5)*.3,1.,(c.r-.5)*.22+(f.b-.5)*.3); gN.xz*=mix(1.,.22,run)*exp(-length(vViewPosition)*.012);
      gR=mix(.35,1.,run); diffuseColor.rgb=col; float gAO=1.-.42*oc;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(normalize(gN),0.)).xyz); vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', AMB + `reflectedLight.indirectDiffuse*=gAO; vec3 vd=normalize(cameraPosition-vW), hv=normalize(vd+uSun); float sp=pow(max(dot(normalize(gN*vec3(1.6,1.,1.6)),hv),0.),26.)*(.04+.96*pow(1.-max(dot(vd,hv),0.),5.));
      totalEmissiveRadiance+=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.02))*sp*gR + uAmb*pow(1.-max(vd.y,0.),6.)*.16*(1.6-gR)*gAO;`);
  };
  const g = new THREE.PlaneGeometry(16000, 16000, 40, 40).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, mat); m.position.y = GROUND; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function buildHills() {
  const n = makeNoise(64, 3), N = 900, K = 14, p = [], c = [], idx = [], ridge = (a, s, o) => 1 - Math.abs(n(a * s + o, o) * 2 - 1);
  for (let i = 0; i <= N; i++) for (let k = 0; k <= K; k++) {
    const a = i / N * TAU, t = k / K, A = i / N * 64, R = 2700 + 2000 * t, h = Math.pow(sstep(0, .9, t), 1.0) * .62 * (20 + 130 * n(A * .5, 1) + 90 * ridge(A * 1, 1, 5 + t) + 46 * ridge(A * 3, 1, t * 2.2) + 22 * ridge(A * 8, 1, t * 4)) * (.35 + .75 * n(A * .25, 9));
    p.push(Math.cos(a) * R, GROUND - 4 + h, Math.sin(a) * R); const q = .8 + .35 * ridge(A * 6, 1, t * 5); c.push(.33 * q, .195 * q, .125 * q);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k; idx.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, skyLit({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; return m;
}
function buildShrubs() {
  const r = rng(31), group = new THREE.Group();
  const bush = (leaves, wide) => {                                      // thin leaves fanning from the ground
    const p = [], c = [];
    for (let k = 0; k < leaves; k++) {
      const a = r() * TAU, e = .12 + r() * 1.3, l = .5 + r() * .5, d = new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), s = new V3(-Math.sin(a), (r() - .5) * .8, Math.cos(a)).multiplyScalar((.035 + r() * .055) * wide), b = d.clone().multiplyScalar(l * .25), m = d.clone().multiplyScalar(l * .75), t = d.clone().multiplyScalar(l), q = .55 + r() * .7;
      for (const [v, w] of [[b, .45], [m.clone().add(s), 1], [m.clone().sub(s), .85], [m.clone().add(s), 1], [t, 1.25], [m.clone().sub(s), .85]]) { p.push(v.x, v.y * .85, v.z); c.push(.245 * q * w, .20 * q * w, .095 * q * w); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((v, i) => i % 3 === 1 ? 1 : v * .8), 3)); return g;
  };
  const spots = [], nz = makeNoise(64, 8); let guard = 0;
  while (spots.length < 3600 && guard++ < 60000) { const near = r() < .55, x = (r() < .5 ? -1 : 1) * (30 + Math.pow(r(), near ? 1.4 : .8) * (near ? 150 : 620)), z = near ? -330 + r() * 620 : -1400 + r() * 2600; if (nz(x * .03 + 20, z * .03 + 20) < .40 + r() * .22) continue; spots.push([x, z, .55 + Math.pow(r(), 3) * 1.35]); }
  const mat = skyLit({ vertexColors: true, side: THREE.DoubleSide }), sets = [[bush(64, 1.15), q => Math.abs(q[0]) < 110 && Math.abs(q[1]) < 200], [bush(14, 2.4), q => !(Math.abs(q[0]) < 110 && Math.abs(q[1]) < 200)]], sg = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
  const smat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sun: U.uSun, k: U.uDusk }, vertexShader: 'uniform vec3 sun; uniform float k; varying float v; varying float vd; void main(){ v=1.-length(position.xz); vec4 w=instanceMatrix*vec4(position,1.); vec2 s=-normalize(sun.xz)*min(length(sun.xz)/sun.y,3.5); float r=length(instanceMatrix[0].xyz); vec2 c=instanceMatrix[3].xz; float al=dot(w.xz-c,normalize(s)); w.xz+=normalize(s)*al*length(s)*.6+s*r*.45; vec4 q=viewMatrix*w; vd=-q.z; gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float v,vd; void main(){ gl_FragColor=vec4(.10,.07,.06,smoothstep(0.,.55,v)*.62*exp(-vd*.0016)); }' });
  const sm = new THREE.InstancedMesh(sg, smat, spots.length), o = new THREE.Object3D(), col = new THREE.Color();
  for (const [g, pick] of sets) { const near = spots.filter(pick), im = new THREE.InstancedMesh(g, mat, near.length); near.forEach(([x, z, s], i) => { o.position.set(x, GROUND, z); o.rotation.set(0, r() * TAU, 0); o.scale.set(s * (.95 + r() * .5), s * (.6 + r() * .4), s * 1.1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.setRGB(.8 + r() * .6, .8 + r() * .45, .7 + r() * .5)); }); im.frustumCulled = false; group.add(im); }
  spots.forEach(([x, z, s], i) => { o.position.set(x, GROUND + .03, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s * .75); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); });
  sm.frustumCulled = false; sm.renderOrder = 1; group.add(sm); return group;
}
function buildProps(kit) {                                               // equipment left beside the runway
  const L = 0, r = rng(12), P = (m, paint, o = {}) => kit.add('gear', m, { paint, at: 0, layer: L, ...o });
  const drum = (x, z, tip) => { const m = tip ? M(x, GROUND + .3, z, Math.PI / 2, 0, tip) : M(x, GROUND + .45, z); P(cyl(.3, .3, .9, 18, m), 'red'); for (const k of [-.15, .15, -.44, .44]) P(torus(.3, .02, 5, 18, m.clone().multiply(M(0, k, 0, Math.PI / 2))), 'red', { shade: .7 }); };
  const cart = (x, z, a, c) => { const T = M(x, GROUND, z, 0, a), q = (...v) => T.clone().multiply(M(...v)); P(box(1.7, .07, .95, q(0, .95, 0)), c); P(box(1.7, .07, .95, q(0, .45, 0)), c); for (const i of [-1, 1]) for (const j of [-1, 1]) { P(box(.06, 1.0, .06, q(i * .8, .6, j * .43)), 'dark'); P(cyl(.13, .13, .07, 12, q(i * .75, .13, j * .43, 0, 0, Math.PI / 2)), 'rubber'); } P(box(.5, .22, .4, q(-.45, 1.1, .1)), 'red'); P(box(.35, .16, .3, q(.4, 1.07, -.15)), 'steel'); P(cyl(.05, .05, .6, 8, q(.1, 1.03, .25, 0, .4, Math.PI / 2)), 'chrome'); P(box(.7, .3, .5, q(.2, .64, 0)), 'pale'); };
  const genset = (x, z, a) => { const T = M(x, GROUND, z, 0, a), q = (...v) => T.clone().multiply(M(...v)); P(box(1.9, .95, 1.05, q(0, .85, 0)), 'yellow'); P(box(1.7, .1, .95, q(0, 1.37, 0)), 'dark'); for (let k = 0; k < 6; k++) P(box(.04, .5, .02, q(-.6 + k * .13, .9, .535)), 'black'); P(cyl(.05, .05, .45, 8, q(.6, 1.6, .2)), 'burnt'); for (const i of [-1, 1]) for (const j of [-1, 1]) P(cyl(.27, .27, .16, 16, q(i * .6, .27, j * .5, Math.PI / 2)), 'rubber'); P(box(1.1, .06, .07, q(1.4, .4, 0)), 'dark'); };
  const cone = (x, z) => { P(cyl(.03, .16, .6, 12, M(x, GROUND + .32, z)), 'orange', { tint: [.75, .18, .02] }); P(cyl(.085, .115, .12, 12, M(x, GROUND + .36, z)), 'white'); P(box(.38, .04, .38, M(x, GROUND + .02, z)), 'dark'); };
  drum(-20.5, 9.2); drum(-21.4, 8.7); drum(-20.8, 6.9, .7); cart(-23, 6.6, .5, 'green'); genset(-22.4, 3.6, -.4); cone(-19.6, 4.8); cone(-19.4, 11.3);
  drum(21, 9.6); drum(21.8, 9.1); drum(22.1, 10.1); cart(22.6, 6.2, -.35, 'green'); genset(21.4, 3.2, 1.2); cone(19.6, 7.5); cone(20.2, 1.6); cone(19.9, 12.4);
  // step ladder
  for (const s of [-1, 1]) P(rod([21.2 + s * .3, GROUND, -1.4], [21.2 + s * .3, GROUND + 2.5, -.5], .035, 6), 'yellow'); for (let k = 1; k < 8; k++) P(box(.6, .03, .12, M(21.2, GROUND + k * .31, -1.4 + k * .11)), 'pale');
}
function buildLamps() {
  const z = []; for (let k = -46; k <= 46; k++) for (const s of [-1, 1]) z.push([s * 21.6, k * 40 + 14]);
  const g = new THREE.Group(), post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .09, .34, 8), skyLit({ color: 0x8a8a86 }), z.length), o = new THREE.Object3D();
  z.forEach(([x, q], i) => { o.position.set(x, GROUND + .17, q); o.updateMatrix(); post.setMatrixAt(i, o.matrix); }); post.frustumCulled = false; g.add(post);
  g.add(glows(z.map(([x, q]) => [x, GROUND + .42, q, 1, .80, .52, 1])));
  // low airfield buildings on the horizon
  const r = rng(4), b = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skyLit({ color: 0xb9ab9c }), 26);
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; o.position.set(s * (420 + r() * 900), GROUND + 5, -900 - r() * 900 + (i > 15 ? 2600 : 0)); o.scale.set(30 + r() * 90, 8 + r() * 12, 25 + r() * 30); o.rotation.y = r() * .3; o.updateMatrix(); b.setMatrixAt(i, o.matrix); } b.frustumCulled = false; g.add(b);
  return g;
}
// Soft round light sprites with a constant minimum size on screen.
function glows(list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(3, 7)), 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { on: U.uLights, h: { value: 1000 } }, vertexShader: 'attribute vec4 col; uniform float on,h; varying vec3 c; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; float s=col.w*.55*h/-q.z; gl_PointSize=clamp(s,5.,160.); c=col.rgb*on*min(1.,.35+s*.06); if(on<.01) gl_Position.z=9e9; }', fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*7.)*1.2+smoothstep(.22,.0,d)*5.; gl_FragColor=vec4(c*a*(1.-smoothstep(.8,1.,d)),1.); ' + SQUEEZE + ' }' })); m.frustumCulled = false; m.renderOrder = 5; return m;
}
