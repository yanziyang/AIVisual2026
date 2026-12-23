// Turns the kit into two draw calls. The vertex shader looks up each piece's row in a table and flies it into place.
const U = {                                                              // values shared by all shaders
  uT: { value: 1e4 }, uWheel: { value: 0 }, uExp: { value: [0, 0, 0, 0, 0] }, uPaint: { value: 99 }, uLines: { value: 0 }, uDusk: { value: 0 }, uLights: { value: 0 },
  uNoise: { value: null }, uTopTex: { value: null }, uBotTex: { value: null }, uPlane: { value: new THREE.Vector4(0, 0, 0, 1) }, uSun: { value: new V3() }, uAmb: { value: new THREE.Color() }, uTime: { value: 0 },
};
const COLS = 170, TEX = 6;
const PIECE_GLSL = `
attribute float aP,aEnd; attribute vec4 aC,aQ; uniform sampler2D uTab; uniform float uT,uWheel; uniform float uExp[5];
varying vec3 vRest; varying vec4 vPa, vPb;
vec4 tab(int k){ int i=int(aP+.5); return texelFetch(uTab, ivec2((i%${COLS})*${TEX}+k, i/${COLS}), 0); }
vec3 turn(vec3 v, vec3 a){ float l=length(a); if(l<1e-4) return v; a/=l; float c=cos(l), s=sin(l); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }
void movePiece(inout vec3 p, inout vec3 n){
  float ly=mod(aQ.x,8.); if(uT>=aEnd&&aQ.x<8.){ p.y+=uExp[int(ly+.5)]; return; }   // already in place: nothing to work out
  vec4 A=tab(0), B=tab(1), C=tab(2), E=tab(4); float q=clamp((uT-A.w)/B.w,0.,1.), k=pow(1.-q,3.);
  if(E.y>.3){ float a=uWheel/E.y; vec3 c=vec3(p.x,E.z,E.w); p=c+turn(p-c,vec3(a,0.,0.)); n=turn(n,vec3(a,0.,0.)); }
  vec3 r=C.xyz*k*2.4; p=A.xyz+turn(p-A.xyz,r)*smoothstep(0.,.22,q)+B.xyz*k; n=turn(n,r); p.y+=uExp[int(C.w+.5)];
  if(q<=0.) p=vec3(0.,-60.,0.);
}
`;
function patchVertex(sh, colour) {
  sh.vertexShader = PIECE_GLSL + sh.vertexShader;
  if (colour) sh.vertexShader = sh.vertexShader
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vec3 pp=position; movePiece(pp,objectNormal); vRest=position; vPa=vec4(aC.rgb*aC.rgb,aC.a); vPb=vec4(aQ.z/255.,aQ.w/50.,floor(aQ.y/4.),mod(aQ.y,4.));`)
    .replace('#include <begin_vertex>', 'vec3 transformed=pp;');
  else sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 nn=vec3(0.,1.,0.); movePiece(transformed,nn); vRest=position; vPa=vec4(0.); vPb=vec4(0.,0.,floor(aQ.y/4.),0.);');
}
// The thin plates are seen from both sides, so the normal is simply turned to face the viewer.
const FACE = ['#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); if(dot(normal,vViewPosition)<0.) normal=-normal; vec3 nonPerturbedNormal=normal;'];
const FRAG_HEAD = 'varying vec3 vRest; varying vec4 vPa, vPb; uniform sampler2D uNoise; uniform float uLights;\n';
const SKIN_HEAD = `uniform sampler2D uTopTex,uBotTex; uniform float uPaint,uLines; const vec2 SK=vec2(${SKIN_W.toFixed(2)},${SKIN_U.toFixed(2)});
vec4 skinTex(){ vec2 q=vec2(abs(vRest.x),${NOSE_Z.toFixed(1)}-vRest.z)/SK; return vPb.z>1.5? texture2D(uBotTex,q) : texture2D(uTopTex,q); }\n`;

function kitMeshes(kit, schedule) {
  const order = Object.fromEntries(STAGES.map((s, i) => [s.id, i]));
  const isSkin = p => p.o.skin !== undefined;
  const list = kit.pieces.slice().sort((a, b) => order[a.stage] - order[b.stage]);
  const rows = Math.ceil(list.length / COLS), tab = new Float32Array(COLS * TEX * rows * 4), times = {};
  let id = 0; const groups = [[], []];
  for (const p of list) {
    const { geo, o } = p; let c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < geo.p.length; k++) { const a = k % 3, v = geo.p[k]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    for (let a = 0; a < 3; a++) c[a] = (lo[a] + hi[a]) / 2; p.cast = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) > .17;
    const t0 = schedule ? schedule(p.stage, o.at) : -1e3, dur = o.dur || 1, [col, rough, metal] = PAINT[o.paint], tint = o.tint || col, sh = o.shade || .88 + hash1(id * 3.7) * .24;
    const row = [c[0], c[1], c[2], t0, ...(o.from || [0, 0, 0]), dur, ...(o.spin || [0, 0, 0]), o.layer || 0, tint[0] * sh, tint[1] * sh, tint[2] * sh, rough, metal, ...(o.wheel || [0, 0, 0]), o.glow || 0, o.skin || 0, o.screen ? 2 : o.glass ? 1 : o.inside ? 3 : 0, 0];
    tab.set(row, ((id / COLS | 0) * COLS * TEX + (id % COLS) * TEX) * 4);
    (times[p.stage] ||= []).push(t0 + dur * .8); p.id = id; p.t1 = t0; p.end = t0 + dur; p.c = [0, 1, 2].map(k => Math.round(Math.sqrt(clamp(tint[k] * sh)) * 255)).concat(Math.round(rough * 255)); p.q = [(o.layer || 0) + (o.wheel ? 8 : 0), row[22] + 4 * row[21], Math.round(metal * 255), Math.round((o.glow || 0) * 50)]; groups[isSkin(p) ? 1 : 0].push(p); id++;
  }
  for (const k in times) times[k].sort((a, b) => a - b);
  const tex = new THREE.DataTexture(tab, COLS * TEX, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; const uTab = { value: tex };
  const out = groups.map((ps, g) => {
    if (!ps.length) return null;
    let nv = 0, ni = 0; for (const p of ps) { nv += p.geo.p.length / 3; ni += p.geo.i.length; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), aP = new Float32Array(nv), aE = new Float32Array(nv), aC = new Uint8Array(nv * 4), aQ = new Uint8Array(nv * 4), idx = new Uint32Array(ni), ends = [], cast = [], castEnds = [], skin = g === 1; let v = 0, i = 0;
    for (const p of ps) { const G = p.geo, b = v; pos.set(G.p, v * 3); for (let k = 0; k < G.p.length / 3; k++, v++) { nor[v * 4] = G.n[k * 3] * 127; nor[v * 4 + 1] = G.n[k * 3 + 1] * 127; nor[v * 4 + 2] = G.n[k * 3 + 2] * 127; aP[v] = p.id; aE[v] = p.end; aC.set(p.c, v * 4); aQ.set(p.q, v * 4); } for (const q of G.i) idx[i++] = q + b; if (p.cast) for (const q of G.shadow || G.i) cast.push(q + b); castEnds.push([p.t1, cast.length, skin && p.o.skin === 2 ? 'under' : p.stage]); ends.push([p.t1, i, p.stage]); p.geo = null; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('aP', new THREE.BufferAttribute(aP, 1)); geo.setAttribute('aEnd', new THREE.BufferAttribute(aE, 1)); geo.setAttribute('aC', new THREE.BufferAttribute(aC, 4, true)); geo.setAttribute('aQ', new THREE.BufferAttribute(aQ, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new V3(), 1e5);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    const uni = sh => { for (const k in U) sh.uniforms[k] = U[k]; sh.uniforms.uTab = uTab; };
    mat.onBeforeCompile = sh => {
      uni(sh); patchVertex(sh, true);
      sh.fragmentShader = FRAG_HEAD + (skin ? SKIN_HEAD : '') + sh.fragmentShader.replace(...FACE)
        .replace('#include <map_fragment>', skin ? SKIN_COLOUR : `vec3 w3=texture2D(uNoise,vRest.xz*.31+vRest.y*.17).rgb; float wear=w3.r*.6+w3.g*.4; diffuseColor.rgb=vPa.rgb*mix(.84,1.12,wear);
          if(vPb.w>.5&&vPb.w<1.5) diffuseColor.rgb=vec3(.004,.006,.008); if(vPb.w>2.5&&dot(vNormal,vViewPosition)<0.) diffuseColor.rgb*=.05;`)
        .replace('#include <roughnessmap_fragment>', skin ? 'float roughnessFactor=skR;' : 'float roughnessFactor=clamp(vPa.w*mix(.75,1.3,w3.b),.06,1.); if(vPb.w>.5&&vPb.w<1.5) roughnessFactor=.05;')
        .replace('#include <metalnessmap_fragment>', skin ? 'float metalnessFactor=skM;' : 'float metalnessFactor=vPb.x;')
        .replace('#include <emissivemap_fragment>', skin ? 'totalEmissiveRadiance=skE;' : `if(vPb.w>1.5&&vPb.w<2.5){ vec2 q=fract(vRest.xy*vec2(38.,46.)); totalEmissiveRadiance=vPa.rgb*vPb.y*(.18+step(.62,texture2D(uNoise,vRest.xy*2.3).g)*step(.35,q.y)); } else totalEmissiveRadiance=vPa.rgb*vPb.y*(vPb.y>1.9?uLights*9.:1.);`)
        .replace('#include <aomap_fragment>', skin ? '' : 'float dp=mix(.55,1.1,smoothstep(-1.5,1.7,vRest.y)); reflectedLight.indirectDiffuse*=dp; reflectedLight.indirectSpecular*=dp;');
    };
    dep.onBeforeCompile = sh => { uni(sh); patchVertex(sh, false); if (skin) sh.fragmentShader = 'varying vec3 vRest; varying vec4 vPa, vPb;\n' + SKIN_HEAD + sh.fragmentShader.replace('#include <map_fragment>', 'if((vPb.z<.5||vPb.z>1.5)&&skinTex().g<.5) discard;'); };
    mat.customProgramCacheKey = dep.customProgramCacheKey = () => 'b2' + g;
    // Shadow copy: same points, far fewer triangles. It is only ever drawn into the shadow map.
    const sg = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aP', 'aEnd', 'aC', 'aQ']) sg.setAttribute(k, geo.attributes[k]); sg.setIndex(new THREE.BufferAttribute(new Uint32Array(cast), 1)); sg.boundingSphere = geo.boundingSphere;
    const sm = new THREE.Mesh(sg, [new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })]); sm.customDepthMaterial = dep; sm.castShadow = true; sm.onBeforeShadow = () => sg.setDrawRange(0, Infinity); sm.onBeforeRender = () => sg.setDrawRange(0, 0);
    // Depth copy: drawn first so that hidden parts are never shaded.
    const pre = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); pre.onBeforeCompile = sh => { uni(sh); patchVertex(sh, false); }; pre.customProgramCacheKey = () => 'b2pre';
    const pm = skin ? null : new THREE.Mesh(geo, [pre]); if (pm) pm.renderOrder = -3;
    const m = new THREE.Mesh(geo, [mat]); m.renderOrder = skin ? -1 : -2; m.receiveShadow = true; m.add(sm); if (pm) m.add(pm); m.userData = { ends, tris: ni / 3, castTris: cast.length / 3 };
    const spans = list => { const r = {}; list.forEach(([, e, s], k) => { (r[s] ||= [k ? list[k - 1][1] : 0, e])[1] = e; }); return r; }, SP = spans(ends), SC = spans(castEnds);
    const last = (list, t) => { for (let k = list.length - 1; k >= 0; k--) if (list[k][0] <= t) return list[k][1]; return 0; };
    // Skip pieces that have not appeared yet. With the skin closed only gear, ducts and windows can be seen, so nothing else is drawn.
    m.userData.trim = (t, closed) => {
      const n = last(ends, t), shut = closed && !skin; geo.clearGroups(); sg.clearGroups(); m.visible = n > 0; if (pm) pm.visible = !closed;
      if (shut) for (const s of ['gear', 'engines', 'glass']) { if (SP[s]) geo.addGroup(SP[s][0], SP[s][1] - SP[s][0], 0); } else geo.addGroup(0, n, 0);
      if (closed) { for (const s of skin ? ['skin', 'under'] : ['gear']) if (SC[s]) sg.addGroup(SC[s][0], SC[s][1] - SC[s][0], 0); } else sg.addGroup(0, last(castEnds, t), 0);
    };
    return m;
  });
  return { parts: out[0], skin: out[1], times, count: list.length, list };
}
// Primer first, then the dark coat spreads aft from the nose as uPaint grows.
const SKIN_COLOUR = `
  vec4 st=skinTex(); if((vPb.z<.5||vPb.z>1.5)&&st.g<.5) discard;
  vec3 n1=texture2D(uNoise,vRest.xz*.045).rgb, n2=texture2D(uNoise,vRest.xz*.37+.3).rgb;
  if(vPb.z>.5&&vPb.z<1.5){ float cu=${NOSE_Z.toFixed(1)}-vRest.z; st.r=1.-smoothstep(.012,.03,min(abs(cu-9.2),abs(cu-11.8))); }
  float pid=fract(sin(vPa.x*913.7)*4375.5);
  vec3 prim=mix(vec3(.245,.285,.135),vec3(.33,.32,.235),smoothstep(.42,.62,n1.r)); prim=mix(prim,vec3(.33,.36,.33),smoothstep(.55,.72,n1.g)*.8); prim=mix(prim,vec3(.27,.20,.12),smoothstep(.66,.8,n1.b)*.5)*mix(.86,1.1,pid)*mix(.86,1.1,n2.g);
  vec3 coat=vec3(.060,.078,.096)*mix(.72,1.3,n1.r)*mix(.82,1.16,n2.r)*mix(.88,1.12,pid);
  coat=mix(coat,vec3(.095,.098,.098),st.b*.7); coat*=vPb.z>1.5?.85:1.;
  if(vPb.z<1.5){ float ex=smoothstep(14.2,14.6,${NOSE_Z.toFixed(1)}-vRest.z)*(1.-smoothstep(1.4,1.8,abs(abs(vRest.x)-${NAC_X}))); coat=mix(coat,vec3(.10,.085,.075)*mix(.7,1.2,n2.g),ex*.8); }
  float d=length(vec2(vRest.x,(${NOSE_Z.toFixed(1)}-vRest.z)-3.))+(n1.g-.5)*7.+(n2.r-.5)*2.4, pa=smoothstep(0.,1.1,uPaint-d), edge=pa*(1.-smoothstep(.6,2.4,uPaint-d));
  bool inner=dot(vNormal,vViewPosition)<0.; vec2 rb=abs(fract(vRest.xz*vec2(1.11,1.4))-.5);
  diffuseColor.rgb=inner&&vPb.z>.5&&vPb.z<1.5? coat*.45 : inner? vec3(.25,.30,.055)*mix(.8,1.15,n2.g)*mix(.86,1.1,pid)*(1.-.35*smoothstep(.45,.49,max(rb.x,rb.y))) : mix(prim,coat,pa)*(1.-st.r*mix(.42,.55,pa));
  float skR=clamp(mix(.62,mix(.40,.52,n2.b)+st.b*.15,pa)-edge*.2+st.r*.15,.1,1.), skM=mix(.0,.26,pa); if(inner){ skR=.6; skM=0.; }
  vec3 skE=vec3(.62,.60,.22)*st.r*uLines*1.3;`;
