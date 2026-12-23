// Shaders for everything solid, for the ground, and for water.
const Mats = (() => {
  const VCOMMON = GLSL.replace(/uniform sampler2D uNoise[\s\S]*$/, 'uniform sampler2D uNoise; uniform float uTime;');
  // ---- solids: bike, rider, rocks, columns, trunks. Colour and finish come from the vertices
  const solidVert = /* glsl */`
    ${VCOMMON}
    attribute vec4 aCol, aMat; varying vec3 vW, vN, vO; varying vec4 vC, vT; varying vec2 vUv; varying vec4 vI;
    #ifdef SKIN
      attribute vec4 aBone, aWeight; uniform mat4 uBones[16];
    #endif
    #ifdef INST
      attribute vec4 iInfo;
    #endif
    #ifdef DYN
      uniform vec4 uSunVis;
    #endif
    void main(){
      vC=vec4(aCol.rgb*aCol.rgb,aCol.a); vT=aMat; vUv=uv; vO=position; vec4 p=vec4(position,1.); vec3 n=normal; vI=vec4(1.,0.,0.,0.);
      #ifdef SKIN
        mat4 B=uBones[int(aBone.x+.5)]*aWeight.x+uBones[int(aBone.y+.5)]*aWeight.y+uBones[int(aBone.z+.5)]*aWeight.z+uBones[int(aBone.w+.5)]*aWeight.w;
        p=B*p; n=mat3(B)*n;
      #endif
      #ifdef INST
        mat3 im=mat3(instanceMatrix); n/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); n=im*n; p=instanceMatrix*p; vI=iInfo; vO=p.xyz;
      #endif
      p=modelMatrix*p; vW=p.xyz; vN=normalize(mat3(modelMatrix)*n);
      #ifdef DYN
        vI.x=mix(uSunVis.x,uSunVis.y,clamp((vW.y-uSunVis.z)/1.7,0.,1.));
      #endif
      gl_Position=projectionMatrix*viewMatrix*p;
    }`;
  const solidFrag = /* glsl */`
    ${GLSL}
    uniform sampler2D tDecal; uniform float uId, uClipY, uMud; uniform vec3 uGlow; varying vec3 vW, vN, vO; varying vec4 vC, vT; varying vec2 vUv; varying vec4 vI;
    // noise wrapped on by the direction each point faces; the blur level is worked out from distance
    int gAx; float gD; vec4 tx(vec3 p,float s){ return textureLod(uNoise,(gAx==0?p.zy:gAx==1?p.xz+.37:p.xy+.71)*s,log2(max(1.,gD*s*512.))); }
    float nz(vec3 p,float s){ return tx(p,s).r; } float ng(vec3 p,float s){ return tx(p,s).g; }
    void main(){
      if(vW.y<uClipY) discard;
      vec3 n=normalize(vN), v=normalize(cameraPosition-vW), c=vC.rgb; if(!gl_FrontFacing) n=-n; float dist=distance(cameraPosition,vW); vec3 ax=abs(vN); gAx=ax.x>ax.y&&ax.x>ax.z?0:ax.y>ax.z?1:2; gD=dist*uPix*1.3;
      float r=vT.x, m=vT.y, ao=vC.a, sunv=vI.x, wetv=0.; int k=int(vT.z*255./16.+.5); vec3 em=vec3(0.);
      vec3 gn=normalize(cross(dFdx(vO),dFdy(vO))); bool outer=gn.x*sign(vO.x)>-.3; if(k==1){ if(outer){ vec4 t=texture2D(tDecal,vUv); c=mix(c,t.rgb*t.rgb,t.a); } r+=(ng(vO,3.)-.5)*.12; }
      else if(k==2){ if(vUv.x+vUv.y>0.&&outer){ vec4 t=texture2D(tDecal,vUv); c=mix(c,t.rgb*t.rgb,t.a); }
        float w=nz(vO,2.6),w2=nz(vO+vec3(.004,.006,.003),2.6); n=normalize(n+(w-w2)*vec3(1.6,2.,1.4)*1.5); c*=.72+.5*w; c+=c*pow(1.-sat(dot(n,v)),3.)*.9; }
      else if(k==3){ float w=ng(vO,4.); c*=.7+.6*w; r=clamp(r+(w-.5)*.3,.2,1.); }
      else if(k==4){ float w=ng(vO*vec3(1.,1.,.12),5.); r=clamp(r*(.7+.7*w),.08,1.); c*=.88+.24*w; }
      else if(k==5||k==8){                                                   // rock and bark
        vec4 bb=tx(vO,.9); float a=k==5?nz(vO,.23):bb.r,b=bb.g,e=ng(vO+vec3(.03,.02,.03),.9),h=ng(vO,3.3),h2=ng(vO+vec3(.012),3.3); float f=smoothstep(60.,8.,dist);
        n=normalize(n+((b-e)*vec3(1.,.8,-1.)*1.5+(h-h2)*vec3(-1.,1.,1.)*1.2)*f); c*=(.45+.75*a+.45*b)*(.75+.5*vI.z);
        #ifdef COLUMN
          float cr=texture2D(uNoise,vec2(vI.z*7.,vO.y*.13+vI.z)).g; c*=mix(.42,1.,smoothstep(.30,.36,cr)); c=mix(c,vec3(.15,.075,.035),.55*smoothstep(.56,.78,a));   // cooling joints and rust
          ao*=.35+.65*smoothstep(-1.,3.5,vO.y-vI.y); wetv=smoothstep(.45,.75,nz(vO*vec3(1.,.12,1.),.5))*.8;
        #else
          wetv=.35+.4*a; float ms=smoothstep(.35,.8,n.y+(a-.5)*1.1-.1)*vI.y; c=mix(c,vec3(.11,.105,.028)*(.5+b),ms); wetv*=1.-ms;
        #endif
        r=mix(r,.26,wetv); c*=1.-.35*wetv; }
      else if(k==6){ float w=ng(vO,6.); n=normalize(n+(w-.5)*.10); r=clamp(r+(w-.5)*.2,.1,1.); }
      else if(k==7){ em=c*uGlow; }
      else if(k==9){ float w=nz(vO,1.4); vec3 ht=mix(vec3(.62,.50,.36),mix(vec3(.55,.32,.42),vec3(.30,.38,.60),smoothstep(.5,.8,w)),smoothstep(.3,.6,w)); c=mix(vec3(.60,.57,.53),ht,vUv.x+.45); }   // heat-tinted steel
      #ifdef DYN
        if(k>=10){                                                             // painted by position, so the edges stay sharp at any distance
          vec3 CR=vec3(.70,.65,.55),PT=vec3(.012,.062,.064),VR=vec3(.62,.070,.024),IK=vec3(.020,.021,.023); vec3 o=vO; float x=abs(o.x), w=fwidth(o.y)+fwidth(o.x)+fwidth(o.z)+.0004;
          #define CUT(e,v) smoothstep(e-w,e+w,v)
          if(k==10){ float b=o.y-.035-o.z*.20+x*x*1.5; c=mix(CR,PT,CUT(-.045,b)); c=mix(c,VR,CUT(.030,b)); c=mix(c,CR,CUT(.042,b)); float d=abs(x-.022)-.004; c=mix(c,mix(VR,PT,CUT(.018,x)),(1.-CUT(.026,x))*CUT(.036,b)); c=mix(c,IK,CUT(.10,o.z)*(1.-CUT(-.05,o.y))); n=normalize(vN); }
          else if(k==11){ vec3 q=vec3(x,o.yz); float dw=distance(q,vec3(.340,1.248,.166)), ds=distance(q,vec3(.185,1.595,.045)), a=dw/(dw+ds); w=max(fwidth(a),.002); vec3 s=mix(IK,CR,CUT(.13,a)); s=mix(s,VR,CUT(.52,a)); s=mix(s,PT,CUT(.565,a)); w=.0015; float t=dot(o.yz-vec2(1.415,-.150),vec2(.7403,.6723)), h=dot(o.yz-vec2(1.415,-.150),vec2(-.6723,.7403)); vec2 uv=clamp(vec2((h<0.?.5-o.x/.42:.5+o.x/.42),.5-(t-.02)/.60),.01,.99); uv=vec2(mix(h<0.?.254:.504,h<0.?.496:.746,uv.x),mix(.496,.004,uv.y)); vec4 tx=textureLod(tDecal,uv,clamp(log2(length(fwidth(o))*1300.),0.,6.)); c=mix(tx.rgb*tx.rgb,s,CUT(.190,x)); c=mix(c,IK,CUT(1.672,o.y)*CUT(.02,o.z)); }
          else { vec3 q=vec3(x,o.yz); float kn=distance(q,vec3(.176,.905,-.04)); c=mix(PT,CR,CUT(.150,x)*CUT(.965,o.y)*(1.-CUT(1.19,o.y))); c=mix(c,VR,CUT(.150,x)*CUT(1.19,o.y)*(1.-CUT(1.202,o.y))); c=mix(c,IK,1.-CUT(.082,kn)); c=mix(c,IK,CUT(1.30,o.y)); }
          if(k>10){ float w1=nz(vO,2.6),w2=nz(vO+vec3(.004,.006,.003),2.6); n=normalize(n+(w1-w2)*vec3(1.6,2.,1.4)*1.7); c*=.72+.5*w1; c+=c*pow(1.-sat(dot(n,v)),3.)*.9; }
        }
        vec4 t1=tx(vO,2.1),t2=tx(vO,3.4); float mud=vT.w*uMud, q=t1.r*.55+tx(vO,.7).r*.25+t2.g*.30, mk=smoothstep(1.02-mud*.95,1.10-mud*.82,q+.04);
        float q2=smoothstep(.80,.86,ng(vO,5.3)+mud*.22-.12);
        mk=max(mk,q2*step(.05,mud)*.9); vec3 mc=mix(vec3(.115,.074,.046),vec3(.25,.175,.115),smoothstep(.45,.75,t1.r*.6+t2.r*.4)); float mb=t2.r-nz(vO+vec3(.004),3.4);
        c=mix(c,mc,mk*.94); r=mix(r,.42+.4*t1.r,mk); m*=1.-mk; n=normalize(n+mb*mk*1.6);
      #endif
      float nv=sat(dot(n,v)), nl=sat(dot(n,uSun)), sh=sunv;
      #ifdef DYN
        sh*=bikeShadow(vW,n);
      #endif
      vec3 f0=mix(vec3(.04),c,m), dif=c*(1.-m), R=reflect(-v,n);
      vec3 col=dif*(ambient(n)*ao+uSunCol*nl*sh/PI);
      #ifdef DYN
        vec3 env=textureLod(tEnv,R,r*r*3.+r*4.2).rgb; float occ=ao*(.45+.55*smoothstep(-.6,.2,R.y+ao-.6)); if(k==2||k>10) occ*=.3;
      #else
        vec3 env=skyTex(R,1.+r*6.)*smoothstep(-.35,.15,R.y); float occ=ao*(.35+.65*sunv);
      #endif
      col+=env*fres(f0,nv,r)*occ+sunSpec(n,v,r,f0)*sh+em;
      if(uPass>.5&&uPass<1.5) col=env*fres(f0,nv,r)*occ*1.0+sunSpec(n,v,r,f0)*sh;                // reflections only
      #ifndef DYN
        if(uLampOn>0.) col+=dif*lamp(vW,n);
      #endif
      { float mx=max(col.r,max(col.g,col.b)); if(mx>4.) col*=(4.+(mx-4.)/(1.+(mx-4.)*.16))/mx; } gl_FragColor=vec4(fogged(col,vW),uId);
    }`;
  const clip = { value: -1e3 }, mud = { value: .7 }, decal = { value: null }, sunVis = { value: new THREE.Vector4(1, 1, 0, 0) }, glow = { value: V3(1, 1, 1).multiplyScalar(3) };
  const solid = (o = {}) => { const d = {}; for (const k of ['SKIN', 'INST', 'DYN', 'COLUMN']) if (o[k]) d[k] = 1; const m = new THREE.ShaderMaterial({ vertexShader: solidVert, fragmentShader: solidFrag, defines: d, side: o.side || THREE.FrontSide, uniforms: mergeU({ uId: { value: o.id ?? ID.world }, uClipY: clip, uMud: mud, tDecal: decal, uSunVis: sunVis, uGlow: glow, ...(o.SKIN ? { uBones: o.SKIN } : {}) }) });
    if (o.DYN) m.userData.depth = new THREE.ShaderMaterial({ vertexShader: solidVert, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', defines: d, side: THREE.DoubleSide, uniforms: m.uniforms }); return m; };

  // ---- the ground: mud, cinder, basalt and moss blended by weights stored in the mesh
  const ground = new THREE.ShaderMaterial({
    uniforms: mergeU({ uClipY: clip }),
    vertexShader: `attribute vec4 aW; attribute vec2 aL; varying vec3 vW, vN; varying vec4 vM; varying vec2 vL; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; vN=normal; vM=aW; vL=aL; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: /* glsl */`${GLSL}
    uniform float uClipY; varying vec3 vW, vN; varying vec4 vM; varying vec2 vL;
    vec3 bumpH(vec2 p,vec3 w){ vec2 q=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8); vec4 a=texture2D(uNoise,p*.47),b=texture2D(uNoise,q*1.13+.3); return vec3(a.r*.050+b.r*.010+b.g*.013, b.g*.015+b.b*.009+a.r*.030, a.r*.055+a.b*.018+b.r*.022+b.g*.012); }
    void main(){
      if(vW.y<uClipY) discard;
      vec2 p=vW.xz; vec3 v=cameraPosition-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN);
      vec4 A=texture2D(uNoise,p*.047), B=texture2D(uNoise,p*.31+.13), C=texture2D(uNoise,p*1.7);
      float j=(B.r-.5)*.7+(C.r-.5)*.35, rock=smoothstep(.42,.60,vM.y+j*.7), sand=smoothstep(.35,.65,vM.z+j*.6)*(1.-rock), moss=smoothstep(.38,.62,vM.w+j*.8)*(1.-rock*.8);
      rock=max(rock,smoothstep(.88,.74,n.y)*(1.-sand*.6));
      float near=smoothstep(26.,5.,dist); vec3 H=vec3(0.),Hx,Hz; float hs=.5;
      vec3 wt=vec3(1.-sand-rock,sand,rock); if(near>0.){ float e=.005+dist*.0014; H=bumpH(p,wt); Hx=bumpH(p+vec2(e,0.),wt); Hz=bumpH(p+vec2(0.,e),wt); float h=dot(H,wt); vec2 g=vec2(dot(Hx,wt)-h,dot(Hz,wt)-h)/e; hs=h/.05; vec3 nb=normalize(n+vec3(-g.x,0.,-g.y)*near*(.58-.25*moss)); n=nb; }
      float wet=sat(vM.x*(1.-moss*.7)); wet=smoothstep(.10,.95,wet+(A.r-.5)*.25);
      vec3 mud=mix(vec3(.105,.073,.048),vec3(.175,.128,.088),B.r)*(.62+.6*C.g), cin=mix(vec3(.060,.055,.054),vec3(.165,.070,.040),smoothstep(.45,.8,A.r*.55+B.r*.5))*(.55+.8*C.g), roc=vec3(.105,.102,.106)*(.45+.6*B.r+.4*C.g);
      vec3 mos=mix(vec3(.185,.130,.045),vec3(.085,.090,.026),smoothstep(.38,.66,A.r*.6+B.r*.4))*(.5+.75*C.g);
      vec3 c=mix(mix(mud,cin,sand),roc,rock); c=mix(c,mos,moss*.92); c*=mix(1.,.50,wet*(1.-moss*.6));
      float film=smoothstep(.55,.95,wet+(.5-hs)*.55*near)*(1.-moss)*(1.-sand*.7), rough=mix(mix(.92,.42,wet),.10,film); vec3 nf=normalize(mix(n,normalize(vN),film*.8));
      float sh=vL.x*bikeShadow(vW,normalize(vN)), ao=vL.y*underBike(vW)*(.72+.28*smoothstep(.1,.8,hs)), nl=sat(dot(n,uSun)), nv=sat(dot(nf,v));
      vec3 col=c*(ambient(n)*ao+uSunCol*nl*sh/PI); if(uLampOn>0.) col+=c*lamp(vW,n);
      vec3 R=reflect(-v,nf); R.y=abs(R.y)+.02; vec3 f0=vec3(.022), env=skyTex(normalize(R),1.5+rough*6.5); vec3 sp=env*fres(f0,nv,rough)*ao*(.25+.75*vL.x)+sunSpec(nf,v,max(rough,.16),f0)*sh;
      col+=sp*(1.-moss*.8); if(uPass>.5&&uPass<1.5) col=sp;
      gl_FragColor=vec4(fogged(col,vW),1.);
    }` });

  // ---- puddles and the stream: a mirrored picture of the scene, bent by ripples, over murky water
  const refl = { tRefl: { value: null }, uReflVP: { value: new THREE.Matrix4() }, uPlaneY: { value: -1e3 }, uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
  const water = new THREE.ShaderMaterial({
    uniforms: mergeU({ ...refl, uFlow: { value: 0 }, uClipY: clip }), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 aD; varying vec3 vW; varying vec4 vD; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; vD=aD; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: /* glsl */`${GLSL}
    uniform sampler2D tRefl; uniform mat4 uReflVP; uniform float uPlaneY,uClipY; uniform vec4 uRip[8]; varying vec3 vW; varying vec4 vD;   // depth, stream, sun, along
    float wh(vec2 p,float f){ float a=texture2D(uNoise,p*.21+vec2(.021,.013)*uTime).r+texture2D(uNoise,p*.33-vec2(.017,.024)*uTime).r; if(f<.01) return a*.0032;
      vec2 q=vec2(p.x*.76-p.y*.65,p.x*.65+p.y*.76); float s=texture2D(uNoise,q*vec2(.10,.26)+vec2(uTime*.11,0.)).r+texture2D(uNoise,q*vec2(.27,.61)+vec2(uTime*.17,uTime*.01)).r*.6+texture2D(uNoise,q*vec2(.9,1.5)+vec2(uTime*.33,0.)).g*.22; return mix(a*.012,s*.10,f); }
    void main(){
      if(vD.x<-.02||uClipY>-900.) discard; vec2 p=vW.xz; vec3 v=cameraPosition-vW; float dist=length(v); v/=dist;
      float e=.035+dist*.002, h=wh(p,vD.y); vec2 g=vec2(wh(p+vec2(e,0.),vD.y)-h,wh(p+vec2(0.,e),vD.y)-h)/e; float foam=0.;
      for(int i=0;i<8;i++){ float t=uTime-uRip[i].z; if(t<0.||t>4.) continue; vec2 d=p-uRip[i].xy; float l=length(d)+.001,w=l-t*1.5; float a=uRip[i].w*exp(-w*w*5.)*exp(-t*1.1)/(1.+l*.6); g+=d/l*cos(w*22.)*a*.55; foam+=uRip[i].w*exp(-l*l*1.2)*exp(-t*2.2); }
      g*=smoothstep(0.,.05,vD.x+.012); vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=sat(dot(n,v)), F=.02+.98*pow(1.-nv,5.);
      vec3 R=reflect(-v,n); R.y=abs(R.y)+.004; vec3 sky=skyTex(normalize(R),.5)*mix(.55,1.,vD.z), rf=sky;
      if(abs(vW.y-uPlaneY)<.06){ vec4 q=uReflVP*vec4(vW.x,uPlaneY,vW.z,1.); vec2 uv=q.xy/q.w*.5+.5; uv+=vec2(-dot(g,vec2(v.z,-v.x)),-dot(g,v.xz)*.9)*.10*clamp(3./dist,.25,1.); rf=texture2D(tRefl,clamp(uv,.002,.998)).rgb; }
      float k=1.-exp(-max(vD.x,0.)*mix(17.,3.2,vD.y)); vec3 murk=mix(vec3(.050,.036,.025),vec3(.030,.034,.028),vD.y)*(ambient(vec3(0.,1.,0.))+uSunCol*.05*vD.z);
      float cap=vD.y*smoothstep(.62,.80,texture2D(uNoise,vec2(p.x*.76-p.y*.65,p.x*.65+p.y*.76)*vec2(.5,1.1)+vec2(uTime*.24,0.)).r+.2*texture2D(uNoise,p*2.1+uTime*.2).g-.05)*(.4+.6*smoothstep(.22,.05,vD.x)); foam=sat(foam*.55*smoothstep(.35,.7,texture2D(uNoise,p*1.6+uTime*.05).g)+cap*.55);
      float edge=smoothstep(-.004,.018,vD.x); vec3 sp=sunSpec(n,v,.07,vec3(.02))*vD.z*bikeShadow(vW,vec3(0.,1.,0.));
      vec3 col=rf*F+murk*k*(1.-F)+sp+foam*(ambient(vec3(0.,1.,0.))+uSunCol*.22*vD.z)*.7; float a=max(F+(1.-F)*k,foam);
      if(uPass>.5&&uPass<1.5){ col=rf*F+sp; a=1.; }
      vec3 o=fogged(col/max(a,.02),vW)*a; gl_FragColor=vec4(o*edge,a*edge);
    }` });
  return { solid, ground, water, clip, mud, decal, sunVis, glow, refl };
})();
