// Ground, road, forest and sky.
const World = (() => {
  const CH = 60, NC = Math.ceil(Road.L / CH), scene = new THREE.Scene();
  const LAYER_MAIN = 1, LAYER_GROUND = 2;   // small plants: main view only; ground: main view and visor, not the road's own mirror image

  const groundMat = new THREE.ShaderMaterial({
    uniforms: mergeU({ uRefl: { value: null }, uReflOn: { value: 1 } }),
    vertexShader: /* glsl */`
      attribute vec4 aG; varying vec4 vG; varying vec3 vW, vN;
      void main(){ vG=aG; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_COMMON + GLSL_SKY + /* glsl */`
      uniform sampler2D uRefl; uniform float uReflOn; varying vec4 vG; varying vec3 vW, vN; // vG: lateral, along, sky openness, mud
      void main(){
        vec2 p=vW.xz; float u=vG.x, au=abs(u), dist=distance(vW,cameraPosition);
        vec4 n1=texture2D(uNoise,p*.031), n2=texture2D(uNoise,p*.21), n3=texture2D(uNoise,p*1.3), n4=texture2D(uNoise,vec2(u*.22,vG.y*.016));
        float wob=(n2.r-.5)*.42+(n1.r-.5)*.5+(n3.g-.5)*.12;
        float edge=au+wob, road=1.-smoothstep(${(Road.HALF - .1).toFixed(2)},${(Road.HALF + .06).toFixed(2)},edge);
        float shoulder=(1.-smoothstep(${(Road.HALF + .15).toFixed(2)},${(Road.HALF + .85).toFixed(2)},edge))*(1.-road);
        // verge
        vec3 grass=mix(vec3(.085,.105,.028),vec3(.21,.165,.062),smoothstep(.35,.72,n1.r*.55+n2.r*.45));
        grass=mix(grass,vec3(.125,.062,.022),smoothstep(.55,.75,n1.b*.2+n2.g*.35+n1.r*.5)*.6);
        grass*=.45+1.1*n3.g*n2.g*2.;
        vec3 mud=mix(vec3(.10,.075,.05),vec3(.19,.15,.10),n3.g)*(.65+.6*n2.r);
        // tarmac: patched, cracked, worn in two wheel tracks
        float track=exp(-pow((au-.82)/.36,2.));
        vec3 tar=vec3(.052,.054,.057)*(.62+.75*n3.g)*(.8+.45*n1.r);
        float patch_=step(.62,texture2D(uNoise,floor(vec2(u*.42+.5,vG.y*.09))*.137).a)*step(.4,n4.r);
        tar*=mix(1.,.62,patch_); tar*=mix(1.,.8,track); tar*=1.-.6*n2.b*smoothstep(.45,.7,n1.r)*smoothstep(40.,12.,dist);
        float spill=sat(vG.w*1.6-(1.-n2.r)*1.05+.25*(n3.g-.5)); spill*=.85;
        tar=mix(tar,mud*.95,spill);
        // water: a film everywhere, standing in tracks and hollows
        float pud=smoothstep(.5,.66,n1.r*.42+n4.r*.34+track*.2+(n2.r-.5)*.25)*(1.-spill*.7);
        float wet=mix(.42+.3*track,1.,pud);
        vec3 col=mix(grass,mud,shoulder*.8); col=mix(col,tar,road);
        float sky=mix(.42,1.,vG.z)*mix(1.,.72,smoothstep(3.,9.,au)*(1.-vG.z));
        vec3 N=normalize(vN); col*=sky*(.72+.45*N.y)*1.15;
        float lift=road+shoulder*.35*pud;
        if(lift>.01){
          vec3 V=normalize(cameraPosition-vW);
          float rough=mix(.9,.12,pud)*(1.+spill);
          vec2 rip=(vec2(n3.g,texture2D(uNoise,p*1.3+.37).g)-.5)*.055*rough+(vec2(n2.r,texture2D(uNoise,p*.21+.53).r)-.5)*.03;
          vec3 Nn=normalize(vec3(rip.x,1.,rip.y)+(N-vec3(0.,1.,0.)));
          float c=max(dot(Nn,V),0.), F=.022+.978*pow(1.-c,5.);
          F=mix(F,sqrt(F),.45); F*=mix(.66,1.,pud)*mix(1.,.55,spill);
          vec3 R;
          if(uReflOn>.5){
            vec2 s=gl_FragCoord.xy/uRes; float near=sat(6./dist), spread=(.030+.085*near)*(.35+rough);
            s+=vec2(rip.x*.22,rip.y*1.1)*(.25+near); R=vec3(0.);
            float j=hash21(gl_FragCoord.xy)-.5;
            for(int i=0;i<6;i++){ float q=(float(i)+.5+j)/6.-.5; R+=textureLod(uRefl,clamp(s+vec2(q*.12*spread,-(q+.36)*spread*2.6),.002,.998),rough*2.2).rgb; }
            R/=6.;
          } else R=skyColor(reflect(-V,Nn))*mix(.35,1.,vG.z);
          vec3 lit=col*(1.-F*.8*wet*lift)+R*F*wet*lift*1.05;
          float vl=layerOn(2.);
          if(vl>.5&&road>.5&&uReflOn>.5){ float l=dot(R,vec3(.33)); lit=mix(vec3(.004,.030,.055),vec3(.05,.30,.45),sat(l*F*2.2)); if(l*(.45+F*.6)>.36) lit=vec3(1.05,.86,.62); gl_FragColor=vec4(lit,1.); return; }
          col=lit;
        }
        gl_FragColor=vec4(fogged(col,vW,cameraPosition),1.);
      }`
  });

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, uniforms: mergeU({}),
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position*800.,1.); gl_Position=p.xyww*vec4(1.,1.,.99999,1.); }',
    fragmentShader: GLSL_COMMON + GLSL_SKY + /* glsl */`
      varying vec3 vD;
      float ridge(float a,float f,float s){ return texture2D(uNoise,vec2(a*f+s,s*.37+.11)).r*.75+texture2D(uNoise,vec2(a*f*5.+s,s)).r*.25; }
      void main(){
        vec3 d=normalize(vD); vec3 c=skyColor(d); float a=atan(d.x,d.z)/6.28318;
        float side=smoothstep(.25,.75,texture2D(uNoise,vec2(a*1.,.71)).r);
        float h1=.02+.26*side*ridge(a,3.,.2), h2=.012+.12*ridge(a,4.,.63), h3=.004+.05*ridge(a,14.,.4);
        vec2 rq=vec2(a*22.,d.y*6.); float tx=texture2D(uNoise,rq).r;
        vec3 f=fogColor()*1.15;
        c=mix(c,mix(vec3(.30,.34,.37),vec3(.42,.46,.49),tx)*mix(.75,1.,uAir)*1.5,smoothstep(.003,-.003,d.y-h1)*.62*(1.-.45*smoothstep(.02,.24,d.y)));
        c=mix(c,vec3(.24,.28,.285)*mix(.8,1.35,tx),smoothstep(.003,-.003,d.y-h2)*.72);
        c=mix(c,vec3(.105,.13,.115)*mix(.7,1.4,tx)+.05,smoothstep(.002,-.002,d.y-h3)*.8);
        c=mix(c,f,.55*smoothstep(.10,-.01,d.y));
        gl_FragColor=vec4(c,1.);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skyMat);
  sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky);

  const plantMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: mergeU({ uAtlas: { value: null }, uRects: { value: [] } }),
    vertexShader: /* glsl */`
      attribute vec4 iPos, iDat; uniform vec4 uRects[${Foliage.defs.length}]; uniform float uTime;
      varying vec2 vQ; varying vec3 vW; varying vec4 vS; varying vec2 vT;
      void main(){
        vec4 r=uRects[int(iDat.x+.5)]; vec3 b=(modelMatrix*vec4(iPos.xyz,1.)).xyz;
        vec2 t=normalize(cameraPosition.xz-b.xz); vec3 right=vec3(t.y,0.,-t.x);
        float fl=iDat.y<0.?-1.:1.; float h=iPos.w, w=h*abs(iDat.y);
        vec3 p=b+right*position.x*w+vec3(0.,position.y*h-.03*h,0.);
        float sw=sin(uTime*1.7+iPos.x*.7+iPos.z)*.5+sin(uTime*3.1+iPos.z*1.3)*.3; p+=right*sw*position.y*position.y*.022*h*step(h,14.);
        vQ=r.xy+vec2((position.x*fl+.5)*r.z,position.y*r.w); vT=vec2(position.x,position.y); vS=vec4(iDat.z,iDat.w,h,0.); vW=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_SKY + /* glsl */`
      uniform sampler2D uAtlas; varying vec2 vQ; varying vec3 vW; varying vec4 vS; varying vec2 vT;
      void main(){
        vec2 px=vQ*vec2(${Foliage.AW}.,${Foliage.AH}.); float lod=.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))+1e-6);
        lod=clamp(lod-.35,0.,5.5);
        vec4 t=textureLod(uAtlas,vQ,lod);
        if(t.a*(1.+max(lod,0.)*mix(.10,.24,step(3.,vS.z)))<mix(.52,.42,step(3.,vS.z))) discard;
        vec3 c=t.rgb*t.rgb; float hue=vS.y-.5;
        c*=vec3(1.+hue*.42,1.,.92-hue*.2); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86);
        c*=vS.x*mix(.55,1.,smoothstep(0.,.35,vT.y+.25*step(vS.z,3.)));
        gl_FragColor=vec4(fogged(c*1.25,vW,cameraPosition),1.);
      }`
  });
  const quad = { p: new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3), i: [0, 1, 2, 0, 2, 3] };

  function strip(c) {
    const us = [-15, -12, -9.5, -7.5, -6, -4.8, -4, -3.4, -2.9, -2.45, -1.6, -.8, 0, .8, 1.6, 2.45, 2.9, 3.4, 4, 4.8, 6, 7.5, 9.5, 12, 15];
    const pos = [], g = [], idx = [], s0 = c * CH, s1 = min(Road.L, s0 + CH), rows = Math.ceil((s1 - s0) / 2), nu = us.length;
    for (let r = 0; r <= rows; r++) {
      const s = min(s1, s0 + r * 2), px = Road.at1(Road.x, s), pz = Road.at1(Road.z, s), a = Road.atA(Road.psi, s), rx = cos(a), rz = -sin(a), k = Road.at1(Road.k, s), op = Road.at1(Road.open, s);
      for (const u of us) {
        pos.push(px + rx * u, Road.profile(s, u), pz + rz * u);
        // mud is dragged onto the road from the inside of tight bends
        const inside = sign(k) * -u, mud = sstep(.011, .026, abs(k)) * sstep(-1.2, 2.2, inside);
        g.push(u, s, op, mud);
        if (r < rows && u !== us[nu - 1]) { const i = pos.length / 3 - 1; idx.push(i, i + 1, i + nu, i + 1, i + nu + 1, i + nu); }
      }
    }
    return mesh(pos, g, idx);
  }
  function mesh(pos, g, idx) {
    const o = V3(), n = pos.length / 3; for (let i = 0; i < n; i++) o.add(V3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); o.divideScalar(n);
    for (let i = 0; i < n; i++) { pos[i * 3] -= o.x; pos[i * 3 + 1] -= o.y; pos[i * 3 + 2] -= o.z; }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('aG', new THREE.Float32BufferAttribute(g, 4)); b.setIndex(idx);
    b.computeVertexNormals(); b.computeBoundingSphere();
    const nn = b.attributes.normal; if (nn.getY(n >> 1) < 0) for (let i = 0; i < n; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
    const m = new THREE.Mesh(b, groundMat); m.position.copy(o); m.layers.set(LAYER_GROUND); scene.add(m); return m;
  }

  const GS = 6; let gw, gx0, gz0, near, gn;
  function terrain() {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < Road.L; i++) { x0 = min(x0, Road.x[i]); x1 = max(x1, Road.x[i]); z0 = min(z0, Road.z[i]); z1 = max(z1, Road.z[i]); }
    const M = 110; gx0 = x0 - M; gz0 = z0 - M; gw = Math.ceil((x1 - x0 + 2 * M) / GS) + 1; const gh = Math.ceil((z1 - z0 + 2 * M) / GS) + 1;
    near = new Float32Array(gw * gh).fill(1e9); gn = new Int32Array(gw * gh).fill(-1);
    const rr = 18;
    for (let i = 0; i < Road.L; i += 2) {
      const cx = round((Road.x[i] - gx0) / GS), cz = round((Road.z[i] - gz0) / GS);
      for (let b = max(0, cz - rr); b <= min(gh - 1, cz + rr); b++) for (let a = max(0, cx - rr); a <= min(gw - 1, cx + rr); a++) {
        const d = hypot(gx0 + a * GS - Road.x[i], gz0 + b * GS - Road.z[i]), q = b * gw + a; if (d < near[q]) { near[q] = d; gn[q] = i; }
      }
    }
    const T = 24, H = new Float32Array(gw * gh), Uu = new Float32Array(gw * gh);
    for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) {
      const q = b * gw + a, i = gn[q]; if (i < 0) { H[q] = NaN; continue; }
      const wx = gx0 + a * GS, wz = gz0 + b * GS, u = (wx - Road.x[i]) * cos(Road.psi[i]) - (wz - Road.z[i]) * sin(Road.psi[i]);
      Uu[q] = sign(u) * near[q]; H[q] = Road.profile(i, Uu[q]) - (near[q] < 13 ? 1.4 : .06);
    }
    for (let tb = 0; tb < gh - 1; tb += T) for (let ta = 0; ta < gw - 1; ta += T) {
      const pos = [], g = [], idx = [], map = new Map();
      const vert = (a, b) => {
        const q = b * gw + a; if (map.has(q)) return map.get(q);
        const i = gn[q]; pos.push(gx0 + a * GS, H[q], gz0 + b * GS); g.push(Uu[q], i, Road.open[i], 0); map.set(q, map.size); return map.size - 1;
      };
      for (let b = tb; b < min(gh - 1, tb + T); b++) for (let a = ta; a < min(gw - 1, ta + T); a++) {
        const qs = [b * gw + a, b * gw + a + 1, (b + 1) * gw + a, (b + 1) * gw + a + 1];
        if (qs.some(q => isNaN(H[q])) || qs.every(q => near[q] < 8)) continue;
        const v = [vert(a, b), vert(a + 1, b), vert(a, b + 1), vert(a + 1, b + 1)]; idx.push(v[0], v[2], v[1], v[1], v[2], v[3]);
      }
      if (idx.length) mesh(pos, g, idx);
    }
  }
  const nearAt = (wx, wz) => {
    const a = (wx - gx0) / GS, b = (wz - gz0) / GS, i = floor(a), j = floor(b), f = a - i, h = b - j, q = j * gw + i;
    return lerp(lerp(near[q], near[q + 1], f), lerp(near[q + gw], near[q + gw + 1], f), h);
  };

  function plants() {
    const R = rng(99), K = Foliage.kinds, trees = Array.from({ length: NC }, () => []), low = Array.from({ length: NC }, () => []);
    const pick = a => a[R() * a.length | 0];
    const put = (list, s, u, kind, h, light) => {
      const i = Road.wrap(floor(s)), a = Road.psi[i], x = Road.at1(Road.x, s) + cos(a) * u, z = Road.at1(Road.z, s) - sin(a) * u;
      if (abs(u) > 5 && nearAt(x, z) < abs(u) * .82 - 1.2) return;   // inside of a bend, already covered
      const d = Foliage.defs[kind], hh = d.H * h;
      list[min(NC - 1, floor(i / CH))].push([x, Road.profile(s, u), z, hh, kind, (R() < .5 ? -1 : 1) * d.W / d.H * (.9 + R() * .25), light, R()]);
    };
    for (let s = 0; s < Road.L; s += 1) for (const sd of [-1, 1]) {
      const z = Road.zoneAt(s, sd), op = Road.at1(Road.open, s), j = () => s + R();
      const deep = u => lerp(1.15, .5, sstep(6, 26, u)) * lerp(.72, 1, op);
      if (z === 1) {
        if (R() < .30) { const u = 7 + R() * 4; put(trees, j(), sd * u, pick(K.spruce), .75 + R() * .4, deep(u)); }
        for (let n = 0; n < 2; n++) if (R() < .42) { const u = 11 + R() * 26; put(trees, j(), sd * u, pick(R() < .8 ? K.spruce : K.pole), .8 + R() * .4, deep(u)); }
        if (R() < .13) put(trees, j(), sd * (5.6 + R() * 3), K.young[0], .35 + R() * .7, 1);
      } else if (z === 3) {
        if (R() < .34) { const u = 6 + R() * 3.5; put(trees, j(), sd * u, pick(K.pole), .85 + R() * .3, deep(u)); }
        for (let n = 0; n < 2; n++) if (R() < .5) { const u = 9.5 + R() * 24; put(trees, j(), sd * u, pick(R() < .72 ? K.pole : K.spruce), .85 + R() * .3, deep(u)); }
        if (R() < .05) put(trees, j(), sd * (5.4 + R() * 3), pick(K.leafy), .3 + R() * .3, .9);
      } else if (z === 2) {
        if (R() < .15) { const u = 6 + R() * 6; put(trees, j(), sd * u, pick(K.leafy), .55 + R() * .55, 1.05); }
        if (R() < .12) { const u = 11 + R() * 14; put(trees, j(), sd * u, pick(K.leafy), .8 + R() * .5, .95); }
        if (R() < .13) { const u = 7 + R() * 16; put(trees, j(), sd * u, K.young[0], .4 + R() * 1.1, .95); }
        if (R() < .30) { const u = 21 + R() * 20; put(trees, j(), sd * u, pick(K.spruce), .7 + R() * .4, deep(u) * 1.1); }
      } else {
        if (R() < .035) { const u = 8 + R() * 22; put(trees, j(), sd * u, pick(K.leafy), .4 + R() * .5, 1.05); }
        if (R() < .05) { const u = 10 + R() * 30; put(trees, j(), sd * u, K.young[0], .3 + R() * .8, 1); }
        if (R() < .16) { const u = 45 + R() * 45; put(trees, j(), sd * u, pick(K.spruce), .6 + R() * .4, .95); }
      }
      const wild = [1.0, .35, .8, .28][z], dim = lerp(.7, 1.1, op);
      if (R() < .30 * wild) put(low, j(), sd * (4.4 + R() * 9), pick(K.shrub), .45 + R() * .75, dim);
      if (R() < .55 * wild + .1) put(low, j(), sd * (4.1 + R() * 8), K.bracken[0], .55 + R() * .6, dim);
      for (let n = 0; n < 9; n++) { const q = R(), u = 2.75 + q * q * 7.5; if (R() < (z === 3 ? .55 : .85)) put(low, j(), sd * u, pick(K.grass), (.3 + R() * .75) * lerp(.5, 1, sstep(2.7, 4, u)), dim * (.8 + R() * .4)); }
    }
    let count = 0;
    const build = (list, main) => {
      if (!list.length) return null;
      const o = V3(); list.forEach(t => o.add(V3(t[0], t[1], t[2]))); o.divideScalar(list.length); let rad = 0;
      const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4);
      list.forEach((t, i) => { a.set([t[0] - o.x, t[1] - o.y, t[2] - o.z, t[3]], i * 4); b.set([t[4], t[5], t[6], t[7]], i * 4); rad = max(rad, hypot(t[0] - o.x, t[1] - o.y, t[2] - o.z) + t[3]); });
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad.p); g.setIndex(quad.i);
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iDat', new THREE.InstancedBufferAttribute(b, 4));
      g.boundingSphere = new THREE.Sphere(V3(), rad); g.instanceCount = list.length; count += list.length;
      const m = new THREE.Mesh(g, plantMat); m.position.copy(o); if (main) m.layers.set(LAYER_MAIN); scene.add(m); return m;
    };
    trees.forEach(l => build(l, false)); const lows = low.map(l => build(l, true));
    return { count, lows };
  }

  // white marker posts on the outside of bends
  function posts() {
    const P = []; for (let s = 0; s < Road.L; s += 14) { const k = Road.at1(Road.k, s); if (abs(k) > .009) P.push([s, sign(k) * 3.3]); }
    const g = new THREE.CylinderGeometry(.055, .055, 1, 8); g.translate(0, .5, 0);
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: mergeU({}), vertexShader: 'varying vec3 vW,vP,vN; void main(){vP=position; vN=normal; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: GLSL_COMMON + GLSL_SKY + 'varying vec3 vW,vP,vN; void main(){ vec3 c=vec3(.62,.63,.62)*mix(.55,1.,vP.y)*(.75+.25*vN.y+.12*vN.x); if(vP.y>.74&&vP.y<.86) c=vec3(.03); gl_FragColor=vec4(fogged(c*mix(.5,1.,uAir),vW,cameraPosition),1.); }'
    }), P.length);
    const M = new THREE.Matrix4();
    P.forEach(([s, u], i) => { const a = Road.atA(Road.psi, s); M.makeRotationZ(noise1(i * 3.3) * .06); M.setPosition(Road.at1(Road.x, s) + cos(a) * u, Road.profile(s, u) - .1, Road.at1(Road.z, s) - sin(a) * u); m.setMatrixAt(i, M); });
    m.frustumCulled = false; m.layers.set(LAYER_MAIN); scene.add(m);
  }

  let info;
  function build(atlasTex) {
    plantMat.uniforms.uAtlas.value = atlasTex;
    plantMat.uniforms.uRects.value = Foliage.defs.map(d => new THREE.Vector4((d.px + 3) / Foliage.AW, (d.py + 2) / Foliage.AH, (d.pw - 6) / Foliage.AW, (d.ph - 4) / Foliage.AH));
    terrain(); for (let c = 0; c < NC; c++) strip(c); info = plants(); posts();
    scene.traverse(o => { o.updateMatrixWorld(); o.matrixAutoUpdate = false; });
    return info.count;
  }
  function update(eye) { for (const m of info.lows) if (m) m.visible = m.position.distanceTo(eye) < 130; }
  return { scene, build, update, groundMat, plantMat, LAYER_MAIN, LAYER_GROUND };
})();
