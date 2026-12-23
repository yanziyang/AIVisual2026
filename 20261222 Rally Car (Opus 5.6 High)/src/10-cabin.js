// Visor, rain-covered glass, cabin shadows, and the onboard picture put together.
const Cabin = (() => {
  const visorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...cabU, uClayVis: cabU.uClay },
    vertexShader: 'varying vec3 vP,vN; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: GLSL_COMMON + GLSL_ROOM + /* glsl */`
      varying vec3 vP,vN; varying vec2 vUv; uniform float uClay;
      void main(){
        vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float side=dot(N,V); 
        if(uClay>.5){ vec3 R=reflect(-V,side<0.?-N:N); float f=pow(1.-abs(side),2.5); vec3 c=vec3(.10,.20,.30)+vec3(.45,.62,.75)*(f*.7+smoothstep(.55,.9,R.y)*.35); gl_FragColor=vec4(pow(c*.25,vec3(1./3.)),.62+.3*f); return; }
        if(side<0.){ N=-N; side=-side; }
        vec3 R=reflect(-V,N); float F=.17+.83*pow(1.-side,3.2);
        vec3 r=roomTrace(vP,R,.035,0.)*F; float L=dot(r,vec3(.3,.59,.11));
        // the inner face gives a second, fainter image
        vec3 N2=normalize(N+vec3(0.,.05,.0)); r+=roomTrace(vP,reflect(-V,N2),.12,0.)*F*.16;
        float scr=smoothstep(.72,.9,texture2D(uNoise,vUv*vec2(3.,.6)).g)*.05; r*=1.+scr*4.;
        float a=clamp(.16+F*.45+L*1.1,0.,1.);
        vec3 c=r/a+vec3(.004,.005,.006);
        if(layerOn(2.)>.5){
          vec2 g=abs(fract(vUv*vec2(16.,8.))-.5); float w=max(fwidth(vUv.x)*16.,fwidth(vUv.y)*8.); float line=smoothstep(.5-w*1.2,.5,max(g.x,g.y));
          c=vec3(.012,.085,.135)+vec3(.02,.09,.12)*line+vec3(.04,.2,.28)*sat(L*3.); a=.92; float lit=dot(roomTrace(vP,R,.035,0.),vec3(.3,.59,.11)); if(lit>.52){ c=vec3(1.05,.86,.62); a=1.; }
        }
        gl_FragColor=vec4(pow(c*.25,vec3(1./3.)),a);
      }`
  });

  // Rain on the glass. Each drop knows when it landed; the wiper's last pass over that spot is known exactly from its
  // sine motion, so a drop is drawn only if it landed after the blade went by.
  const glassFrag = (side) => GLSL_COMMON + GLSL_ROOM + /* glsl */`
      uniform sampler2D uWorld; uniform float uClay; varying vec2 vQ; varying vec3 vP;
      const float WM=${Car.WM.toFixed(3)}, AMP=1.20;
      float since(vec2 q){
        vec2 d=q-vec2(${Glass.pivot[0].toFixed(4)},${Glass.pivot[1].toFixed(4)}); float r=length(d); if(r<.05||r>.535) return 1e3;
        float x=(atan(d.y,d.x)-1.5708)/AMP; if(abs(x)>.995) return 1e3;
        float a=asin(x), f=uTime*6.28318/WM; return min(mod(f-a,6.28318),mod(f-3.14159+a,6.28318))*WM/6.28318;
      }
      // xy: surface tilt, z: cover
      vec3 drops(vec2 q,float cs,float dens,float seed,float P,vec2 flow){
        vec2 id=floor(q/cs), f=q/cs-id; vec3 h=hash23(id+seed), h2=hash23(id*1.7+seed*3.1+5.);
        if(h.x>dens) return vec3(0.);
        float per=P*(.6+h.y), age=mod(uTime+h.z*per,per); vec2 c=.5+(h2.xy-.5)*.36;
        float sw=${side ? '1e3' : 'since((id+c)*cs)'}; if(age>sw) return vec3(0.);
        float edge=${side ? '.6' : 'step(900.,sw)'}, el=edge*(.6+2.2*h2.z)*(.4+length(flow));
        float R=(.10+.20*h2.z*h2.z)*smoothstep(0.,.12,age)*(1.-smoothstep(.85,1.,age/per));
        R*=min(1.,.40/(R*(1.+el*1.1)+.01)); vec2 d=f-c; vec2 fd=normalize(flow+1e-4); float al=dot(d,fd), ac=dot(d,vec2(-fd.y,fd.x));
        ac+=sin(al*9.+h.y*40.)*.022; al*=al<0.?1./(1.+el*1.1):1.; float rr=length(vec2(al,ac))/max(R,1e-3);
        float m=smoothstep(1.,.70,rr); return vec3(d/max(R,1e-3)*m,m);
      }
      void main(){
        if(uClay>.5) discard;
        vec2 q=vQ; vec2 s=gl_FragCoord.xy/uRes; float sd=${side ? 'sideSD(vP.zy)' : 'glassSD(q)'}; if(sd>-.002) discard;
        vec2 flow=${side ? 'vec2(1.,.25)' : 'normalize(vec2(q.x*1.5,.16+q.y*.8))*(.35+1.5*length(vec2(q.x*1.2,q.y)))'};
        vec3 a=drops(q,.038,.34,1.,7.,flow), b=drops(q+.013,.020,.32,2.,5.,flow), c=drops(q*1.03+.007,.0088,.36,3.,3.2,flow), e=drops(q*1.01+.021,.028,.32,4.,9.,flow);
        vec3 D=a; if(e.z>D.z) D=e; if(b.z>D.z) D=b; if(c.z>D.z*1.2) D=c*vec3(1.,1.,.8);
        float sw=${side ? '1e3' : 'since(q)'}, smear=0., film=.0;
        ${side ? '' : `
        vec2 dp=q-vec2(${Glass.pivot[0].toFixed(4)},${Glass.pivot[1].toFixed(4)}); float r=length(dp), an=atan(dp.y,dp.x);
        if(sw<100.){ float n=texture2D(uNoise,vec2(r*3.1,an*.05)).g*.6+texture2D(uNoise,vec2(r*9.7,an*.11+.3)).g*.4;
          smear=smoothstep(.50,.78,n)*exp(-sw*4.5)*.75+.16*smoothstep(.62,.8,n)*exp(-sw*1.3); }
        else film=.05;
        float rim=smoothstep(.0,.012,abs(r-.535))*0.+exp(-pow((r-.537)/.004,2.))*smoothstep(.50,.75,texture2D(uNoise,vec2(an*1.7,.4)).r)*step(.2,an)*step(an,2.94); smear=max(smear,rim*.6);`}
        vec2 n=D.xy; float m=D.z;
        vec3 w=textureLod(uWorld,clamp(vec2(s.x-n.x*.07,s.y+.10-n.y*.26),.003,.997),0.).rgb;
        float spec=pow(sat(1.-length(n-vec2(-.25,.5))*1.7),3.);
        vec3 hz=textureLod(uEnv,vec3(0.,.25,-1.),4.5).rgb; w=mix(w,hz*1.2,.16-.22*n.y);
        vec3 col=w*(1.-.5*smoothstep(.6,1.05,length(n)))*1.06+vec3(.9,.95,1.)*spec*.30*mix(.35,1.,uAir);
        float al=m*mix(.62,.95,smoothstep(.35,.9,length(n))); 
        // faint image of the dash top in the glass
        float ghost=(1.-smoothstep(.0,.004,rr(vec2(q.x-.18-.02*q.y,q.y-.40),vec2(.05,.022),.004)))*.028;
        float veil=smear*.34+film+ghost+.02;
        vec3 outc=mix(hz*.85,col,al/(al+veil*(1.-al)+1e-4)); float alpha=al+veil*(1.-al);
        if(layerOn(1.)>.5){ float k=max(m*(.45+.55*smoothstep(.2,1.,length(n))+spec),smear*.24); outc=vec3(.0015,.006,.011)+vec3(.13,.60,.78)*k*1.15+vec3(.3)*spec*m; vec2 gg=abs(fract(q*10.)-.5); outc+=vec3(.0,.010,.014)*smoothstep(.485,.5,max(gg.x,gg.y)); alpha=1.; }
        gl_FragColor=vec4(pow(max(outc,0.)*.25,vec3(1./3.)),alpha);
      }`;
  const glassMat = side => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...cabU, uWorld: { value: rtWorld.texture } },
    vertexShader: 'varying vec2 vQ; varying vec3 vP; void main(){ vQ=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: glassFrag(side)
  });
  const pane = (pts, uvs) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

  // everything outside the cabin, motion-blurred, drawn only where the windows leave the frame uncovered
  const backMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...blurPass.u, uClay: cabU.uClay, uBlue: cabU.uBlue }, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,.99999,1.); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tC,tD; uniform mat4 uInv,uPrev; uniform float uOn,uClay,uBlue; varying vec2 vUv;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 studio=mix(vec3(.026,.045,.060),vec3(.005,.009,.013),smoothstep(.0,.75,length(vUv-vec2(.5,.6))));
        if(uClay>.5&&uBlue<.01){ gl_FragColor=vec4(pow(studio*.25,vec3(1./3.)),1.); return; }
        float d=texture2D(tD,vUv).r; vec4 w=uInv*vec4(vec3(vUv,d)*2.-1.,1.); w/=w.w; vec4 p=uPrev*w; vec2 v=(vUv-(p.xy/p.w*.5+.5))*uOn; float l=length(v); v*=min(1.,.07/max(l,1e-5));
        vec3 c=vec3(0.); float j=h(gl_FragCoord.xy); for(int i=0;i<7;i++) c+=min(textureLod(tC,clamp(vUv+v*((float(i)+j)/7.-.5),.001,.999),0.).rgb,vec3(3.9));
        c/=7.; if(uClay>.5){ float y=dot(c,vec3(.3,.59,.11)); c=mix(studio,vec3(.012,.026,.034)+vec3(.075,.135,.165)*min(y,1.1),uBlue); }
        gl_FragColor=vec4(pow(c*.25,vec3(1./3.)),1.);
      }`
  });

  const shRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType), magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const shMat = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide, colorWrite: false });
  const shCam = new THREE.OrthographicCamera(-.85, .85, .75, -.75, .1, 3.2);
  let casters;

  function build() {
    Car.build(); const S = Car.cabin; Car.parts.visor.material = visorMat;
    const back = new THREE.Mesh(fsGeo, backMat); back.frustumCulled = false; back.renderOrder = 2; back.name = 'back'; S.add(back); back.matrixAutoUpdate = false;
    const h = Glass.hw0 + .02, L = Glass.len, c = [[-h, -.01], [h, -.01], [h, L + .01], [-h, L + .01]];
    const ws = new THREE.Mesh(pane(c.map(p => Glass.at(p[0], p[1], .001).toArray()), c), glassMat(false)); ws.renderOrder = 3;
    const x = Glass.side, sd = [-1, 1].map(s => { const m = new THREE.Mesh(pane([[s * x, 1, -.56], [s * x, 1, .36], [s * x, 1.4, .36], [s * x, 1.4, -.56]], [[-.56, 1], [.36, 1], [.36, 1.4], [-.56, 1.4]]), glassMat(true)); m.renderOrder = 3; return m; });
    for (const m of [ws, ...sd]) { m.frustumCulled = false; m.userData.shell = true; m.name = 'glass'; S.add(m); m.matrixAutoUpdate = false; }
    S.traverse(o => { if (o.isMesh) { if (o.material.transparent === false && o.renderOrder === 0) o.renderOrder = 0; o.layers.set(0); if (o.userData.cast && o.name !== 'dash') o.layers.enable(3); } });
    shCam.position.set(.10, 1.95, -1.25); shCam.lookAt(-.22, .92, .02); shCam.updateMatrixWorld(); shCam.updateProjectionMatrix(); shCam.layers.set(3); shCam.matrixWorldAutoUpdate = false;
    cabU.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); cabU.uShadow.value = shRT.depthTexture; cabU.uEnv.value = cubeRT.texture;
  }
  function shadows() { const S = Car.cabin; S.overrideMaterial = shMat; renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(S, shCam); S.overrideMaterial = null; }
  function render(t, headYaw) {
    Car.pose(st, t, headYaw); shadows();
    view(st, t, inCam.matrixWorld); inCam.matrixWorldInverse.copy(inCam.matrixWorld).invert();
    renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(Car.cabin, inCam);
  }
  return { build, render, shadows, visorMat };
})();
