// Per-frame work: where the car and cameras are, the live reflections, the outside view, and the final grade.
let FOV = 63;
const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, near, far), reflCam = new THREE.PerspectiveCamera(), inCam = new THREE.PerspectiveCamera(FOV, 16 / 9, .04, 12);
for (const c of [cam, reflCam, inCam]) { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; }
cubeCam.children.forEach(c => { c.layers.set(0); c.layers.enable(World.LAYER_GROUND); });
cam.layers.enable(World.LAYER_MAIN); cam.layers.enable(World.LAYER_GROUND);

const glowPass = fsPass(/* glsl */`
  uniform sampler2D t; uniform vec2 d; uniform float uDec; varying vec2 vUv; void main(){ vec3 c=vec3(0.); float s=0.;
  for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/14.); vec3 x=texture2D(t,vUv+d*float(i)).rgb; if(uDec>.5) x=x*x*x*4.; c+=x*w; s+=w; } gl_FragColor=vec4(c/s,1.); }`,
  { t: { value: null }, d: { value: new THREE.Vector2() }, uDec: { value: 1 } });
const finalPass = fsPass(/* glsl */`
  uniform sampler2D t, tG; uniform vec2 uPx; uniform float uT, uFade, uStudio, uExp; varying vec2 vUv;
  float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
  vec3 tm(vec3 x){ x*=uExp; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
  vec3 S(vec2 o){ vec3 c=texture2D(t,vUv+o*uPx).rgb; return tm(c*c*c*4.); }
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){
    vec3 m=S(vec2(0.)),a=S(vec2(-1.,-1.)),b=S(vec2(1.,-1.)),c=S(vec2(-1.,1.)),d=S(vec2(1.,1.));
    float lm=lum(m),la=lum(a),lb=lum(b),lc=lum(c),ld=lum(d),mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld)));
    if(mx-mn>max(.05,mx*.14)){
      vec2 r=vec2(-((la+lb)-(lc+ld)),((la+lc)-(lb+ld))); float q=1./(min(abs(r.x),abs(r.y))+max((la+lb+lc+ld)*.03,.008)); r=clamp(r*q,-5.,5.);
      vec3 A=.5*(S(r*(1./3.-.5))+S(r*(2./3.-.5))), B=A*.5+.25*(S(r*-.5)+S(r*.5)); float lB=lum(B); m=(lB<mn||lB>mx)?A:B;
    }
    vec3 g=texture2D(tG,vUv).rgb;                                  // light scattered in the lens and damp air
    vec3 col=m+(1.-m)*pow(max(g,0.),vec3(1.3))*vec3(.115,.125,.135)*(1.-uStudio*.6);
    vec2 p=vUv-.5; col*=1.-dot(p,p)*mix(.62,.8,uStudio);
    float l=lum(col); col=mix(vec3(l),col,.90);
    col=mix(col,col*vec3(.94,1.,1.045),1.-smoothstep(.0,.6,l)); col=max(col,vec3(.010,.013,.015));
    float n=h(gl_FragCoord.xy+fract(uT)*vec2(131.,717.))-.5; col+=n*mix(.034,.012,l)*(1.-uStudio*.15);
    gl_FragColor=vec4(col*uFade,1.);
  }`, { t: { value: rtMain.texture }, tG: { value: rtB2.texture }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uFade: { value: 1 }, uStudio: { value: 0 }, uExp: { value: 1.05 } });

let W = 0, H = 0, scale = 1;
function resize() {
  const iw = innerWidth, ih = innerHeight, a = clamp(iw / ih, 1.5, 2.1), cw = min(iw, ih * a), chh = cw / a, dpr = min(devicePixelRatio || 1, 1.5);
  canvas.style.width = cw + 'px'; canvas.style.height = chh + 'px';
  const full = cw * dpr * chh * dpr, f = min(1, sqrt(2.1e6 / full)) * scale;
  W = max(320, round(cw * dpr * f)); H = max(180, round(chh * dpr * f));
  renderer.setSize(W, H, false);
  for (const r of [rtWorld, rtMain]) r.setSize(W, H);
  rtRefl.setSize(W >> 1, H >> 1); rtB1.setSize(W >> 3, H >> 3); rtB2.setSize(W >> 3, H >> 3);
  U.uRes.value.set(W, H); finalPass.u.uPx.value.set(1 / W, 1 / H);
  for (const c of [cam, inCam, reflCam]) c.aspect = W / H;
}

const st = {}, stPrev = {}, carM = new THREE.Matrix4(), carPrev = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E1 = new THREE.Euler(), P1 = V3(), P2 = V3();
function carMatrix(o, m) {
  const a = Road.atA(Road.psi, o.s), rx = cos(a), rz = -sin(a);
  Road.at3(o.s, P1); P1.x += rx * o.lat; P1.z += rz * o.lat; P1.y += o.heave;
  E1.set(Math.atan(o.slope) + o.pitch, o.psi, o.roll, 'YXZ');
  return m.makeRotationFromEuler(E1).setPosition(P1);
}
function camLocal(o, t, m) {
  const r = min(o.v / 28, 1.2);
  E1.set(camBase.pitch + noise1(t * 14, 31) * .0035 * r, camBase.yaw + noise1(t * 11, 32) * .003 * r + o.gLat * .0012, camBase.roll + noise1(t * 12, 33) * .0045 * r, 'YXZ');
  return m.makeRotationFromEuler(E1).setPosition(camBase.x + noise1(t * 13, 34) * .0016 * r, camBase.y + noise1(t * 16, 35) * .0022 * r, camBase.z);
}

// the breakdown moves this camera away from its mount
let viewOverride = null;
const view = (o, t, m) => viewOverride ? m.copy(viewOverride) : camLocal(o, t, m);
// lowest screen row (0..1 from the bottom) that any window reaches
const windowFloor = () => { M2.copy(M1).invert().premultiply(cam.projectionMatrix); let lo = 1; for (const p of [Glass.at(-Glass.hw0, -.02), Glass.at(Glass.hw0, -.02), V3(Glass.side, 1.01, -.5), V3(Glass.side, 1.01, -.15), V3(-Glass.side, 1.01, -.5)]) { P2.copy(p).applyMatrix4(M2); if (P2.z < 1 && abs(P2.x) < 1.3) lo = min(lo, P2.y * .5 + .5); } return clamp(lo - .015, 0, .9); };
let frameNo = 0; const SHUTTER = 1 / 64; const R4 = new THREE.Matrix4(), planeN = V3();
function renderWorld(t, skip) {
  const r = renderer, W_ = World;
  Road.state(t, st); Road.state(t - SHUTTER, stPrev);
  U.uTime.value = t; U.uAir.value = st.open;
  carMatrix(st, carM); carMatrix(stPrev, carPrev);
  view(st, t, M1); cam.matrixWorld.multiplyMatrices(carM, M1); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  cam.fov = inCam.fov = FOV; cam.updateProjectionMatrix(); inCam.updateProjectionMatrix();
  P2.setFromMatrixPosition(cam.matrixWorld); W_.update(P2);

  if (skip) return;      // the plain studio does not show the outside

  // live surroundings for the visor and cabin, in the car's own axes
  cubeCam.matrixWorld.copy(carM).multiply(M2.makeTranslation(-.2, 1.2, -.2));
  W_.groundMat.uniforms.uReflOn.value = 0;
  const order = [5, 0, 5, 1, 5, 2, 5, 3, 5, 0, 5, 1, 5, 4], faces = frameNo < 2 ? [0, 1, 2, 3, 4, 5] : [order[frameNo % order.length]];
  const pass = U.uPass.value; U.uPass.value = 0; cubeRT.texture.generateMipmaps = false;
  faces.forEach((f, i) => {
    const c = cubeCam.children[f]; c.matrixWorld.multiplyMatrices(cubeCam.matrixWorld, c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    if (i === faces.length - 1) cubeRT.texture.generateMipmaps = true;
    r.setRenderTarget(cubeRT, f); r.clear(); r.render(W_.scene, c);
  });
  W_.groundMat.uniforms.uReflOn.value = 1;

  // mirror image of the forest in the wet road: same camera, world flipped about the road surface ahead
  Road.at3(st.s + 5, P1); Road.at3(st.s + 34, P2); const a = Road.atA(Road.psi, st.s);
  planeN.set(P2.x - P1.x, P2.y - P1.y, P2.z - P1.z).normalize(); const sl = planeN.y; planeN.set(sin(a) * sl, 1, cos(a) * sl).normalize();
  const n = planeN, d = n.dot(P1);
  R4.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * d * n.x, -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * d * n.y, -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 2 * d * n.z, 0, 0, 0, 1);
  reflCam.projectionMatrix.copy(cam.projectionMatrix); reflCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  reflCam.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, R4); reflCam.matrixWorld.copy(reflCam.matrixWorldInverse).invert();
  // only what can be seen is drawn: the outside through the windows, the mirror image where road shows
  const top = viewOverride ? 0 : floor(H * windowFloor()), rb = viewOverride ? 0 : max(0, (top >> 1) - 6), rh = viewOverride ? rtRefl.height : Math.ceil(rtRefl.height * .60) - rb;
  rtRefl.scissorTest = rtWorld.scissorTest = !viewOverride; rtRefl.scissor.set(0, rb, rtRefl.width, rh); rtWorld.scissor.set(0, top, W, H - top);
  r.setRenderTarget(rtRefl); r.clear(); r.render(W_.scene, reflCam);

  U.uPass.value = pass;
  W_.groundMat.uniforms.uRefl.value = rtRefl.texture;
  r.setRenderTarget(rtWorld); r.clear(); r.render(W_.scene, cam);
  view(stPrev, t - SHUTTER, M1); M2.multiplyMatrices(carPrev, M1).invert();
  blurPass.u.uPrev.value.multiplyMatrices(cam.projectionMatrix, M2);
  blurPass.u.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
}
function glow() {
  glowPass.u.uDec.value = 1; glowPass.u.t.value = rtMain.texture; glowPass.u.d.value.set(1.6 / rtB1.width, 0); glowPass.render(renderer, rtB1);
  glowPass.u.uDec.value = 0; glowPass.u.t.value = rtB1.texture; glowPass.u.d.value.set(0, 2.2 / rtB1.height); glowPass.render(renderer, rtB2);
}
