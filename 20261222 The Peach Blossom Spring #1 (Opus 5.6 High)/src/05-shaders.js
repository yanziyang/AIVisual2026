// One small lighting model shared by everything: sun with shadow map, sky and ground light, mist, dithering.
const GL_COMMON = `
precision highp float; precision highp sampler2DShadow;
uniform float uT,uShR,uNight,uWind; uniform vec3 uCam,uSun,uSunC,uAmbT,uAmbB,uFogC,uFogS; uniform vec4 uFog,uLamp; uniform mat4 uShM; uniform sampler2D uNz,uNn;
`;
const GL_LIGHT = `
uniform sampler2DShadow uSh;
float shadow(vec3 w, vec3 n){
  vec3 p=(uShM*vec4(w+n*.06,1.)).xyz; vec2 e=abs(p.xy-.5)*2.; float f=smoothstep(.82,1.,max(e.x,e.y)), fb=w.z>-14.?mix(1.,smoothstep(34.,58.,w.y+(w.z+18.)*uSun.y/max(.05,-uSun.z)),step(uSun.z,-.05)):1.; if(f>=1.||p.z>=1.) return fb;
#ifdef ONETAP
  return mix(texture(uSh,p),fb,f);
#endif
  float r=.75/2048., s=texture(uSh,vec3(p.xy+vec2(-r,-r*.4),p.z))+texture(uSh,vec3(p.xy+vec2(r*.4,-r),p.z))+texture(uSh,vec3(p.xy+vec2(r,r*.4),p.z))+texture(uSh,vec3(p.xy+vec2(-r*.4,r),p.z));
  return mix(s*.25,fb,f);
}
vec3 fogOf(vec3 c, vec3 w){
  vec3 d=w-uCam; float l=length(d); d/=l; float hm=exp(-max(0.,(w.y+uCam.y)*.5-uFog.z)*uFog.y);
  float a=1.-exp(-l*uFog.x*mix(.55,1.,hm)); a=min(a,uFog.w); float s=pow(max(0.,dot(d,uSun)),7.);
  return mix(c,uFogC+uFogS*s,a);
}
vec3 lamp(vec3 w, vec3 n){ vec3 d=uLamp.xyz-w; float r=dot(d,d); return vec3(1.,.55,.22)*uLamp.w*max(0.,dot(n,d)/sqrt(r)*.6+.4)/(r+.25); }
vec3 lit(vec3 alb, vec3 n, vec3 w, float ao, float tr, float sh){
  float nl=dot(n,uSun); vec3 amb=mix(uAmbB,uAmbT,n.y*.5+.5)*ao; float d=max(0.,nl)*(1.-tr*.35)+tr*max(0.,-nl*.75+.25)*.75;
  return alb*(amb+uSunC*d*sh*mix(1.,ao,.35)+lamp(w,n));
}
float gn(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec4 outc(vec3 c,float a){ return vec4(max(vec3(0.),c*(1.+(gn(gl_FragCoord.xy)-.5)*.02)),a); }
`;
// mat({vert, frag, ...}) returns a material whose .depth twin draws the shadow map.
// The vertex code sets: vec3 w (world position), vec3 n (world normal). The fragment code sets: vec4 o.
function mat(o) {
  const uni = Object.assign({}, U, o.uniforms || {});
  const make = depth => {
    const head = (depth ? '#define DEPTH\n' : '') + (o.defines || '');
    const m = new THREE.ShaderMaterial({
      uniforms: uni, side: o.side ?? THREE.FrontSide,
      vertexShader: head + GL_COMMON + `varying vec3 vW,vN; ${o.vhead || ''}\nvoid main(){ vec3 w,n=vec3(0.,1.,0.); ${o.vert} vW=w; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); ${o.vtail || ''} }`,
      fragmentShader: head + GL_COMMON + GL_LIGHT + `varying vec3 vW,vN; ${o.fhead || ''}\nvoid main(){ vec4 o=vec4(1.); ${depth ? (o.dfrag || '') + ' gl_FragColor=vec4(1.);' : o.frag + ' gl_FragColor=o;'} }`,
    });
    if (!depth) { m.alphaToCoverage = !!o.a2c; if (o.blend) { m.transparent = true; m.depthWrite = !!o.depthWrite; m.blending = o.blend; } if (o.noDepthTest) m.depthTest = false; }
    return m;
  };
  const m = make(false); if (o.shadow !== false) { m.depth = make(true); } return m;
}
const Mats = {};
function buildMats() {
  const inst = `attribute vec4 iP; attribute vec4 iR;`; // xyz scale | yaw seed tint lean
  const rot = `float cy=cos(iR.x),sy=sin(iR.x); mat3 R=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);`;
  // trees: every vertex is a centre plus an offset, so branches and leaf cards can shrink away smoothly with distance
  const leafFrag = `vec4 tx=vec4(1.); if(vKind>.5){ tx=texture2D(uAtlas,vUv); vec2 dx=dFdx(vUv*vec2(2048.,1024.)),dy=dFdy(vUv*vec2(2048.,1024.)); float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); tx.a*=1.+mip*.22; tx.a=clamp((tx.a-.5)/max(fwidth(tx.a),.0001)+.5,0.,1.); if(tx.a<.05) discard; }`;
  Mats.tree = mat({ defines: '#define ONETAP\n',
    a2c: true, side: THREE.DoubleSide, uniforms: { uKeep: { value: 1 } },
    vhead: `${inst} attribute vec3 aO; attribute vec3 aN; attribute vec4 aM; varying vec2 vUv; varying float vKind,vAo,vTint,vSeed; uniform float uKeep; attribute vec2 aUv;`,
    vert: `${rot} float dist=distance(uCam.xz,iP.xz); float keep=clamp(9./max(dist,1.)*iP.w,.03,1.)*uKeep; float k=smoothstep(keep*1.0001,keep*.8,aM.x);
      vec3 p=position; float big=aM.z>.5?pow(keep,-.44):max(1.,.5+dist*.012); vec3 q=(p+aO*k*big)*iP.w; q=R*q;
      float sw=aM.w; vec3 b=iP.xyz; q.x+=sw*uWind*(sin(uT*.9+b.x*.3+b.z*.21)*.5+sin(uT*2.1+p.y*1.7+iR.y*30.)*.28)*.16; q.z+=sw*uWind*(cos(uT*.8+b.z*.3)*.5+sin(uT*1.7+p.x*2.+iR.y*20.)*.3)*.13; q.y+=sw*uWind*sin(uT*2.6+p.x*3.+p.z*2.+iR.y*9.)*.025;
      w=b+q; n=normalize(R*aN); vUv=aUv; vKind=aM.z; vAo=aM.y; vTint=iR.z; vSeed=iR.y;`,
    fhead: `uniform sampler2D uAtlas; varying vec2 vUv; varying float vKind,vAo,vTint,vSeed;`,
    dfrag: `if(vKind>.5&&texture2D(uAtlas,vUv).a<.4) discard;`,
    frag: `${leafFrag} vec3 n=normalize(vN); vec3 a; float tr=0.; 
      if(vKind>.5){ a=tx.rgb; if(vKind>1.5){ a=mix(a,a*vec3(1.06,.74,.84),vTint)*1.08; a=mix(a,vec3(dot(a,vec3(.33)))*vec3(1.08,1.,1.02),max(0.,vSeed-.82)*3.); } else a*=mix(vec3(.82,.92,.86),vec3(1.12,1.05,.86),vTint)*.92; tr=.85; if(vKind>1.5) a*=vec3(1.05,.98,.93); }
      else { float s=texture2D(uNz,vUv*vec2(1.,.22)).a, g=texture2D(uNz,vUv*vec2(.6,.5)).r; if(vKind<-.5){ a=mix(vec3(.17,.23,.07),vec3(.30,.36,.12),g)*(.85+.3*vTint); float ring=abs(fract(vUv.y)-.5); a*=1.-.45*smoothstep(.44,.5,ring); } else a=mix(vec3(.052,.040,.034),vec3(.20,.165,.145),s*.6+g*.4); if(vN.y>.2) a=mix(a,vec3(.10,.13,.045),smoothstep(.5,.75,g)*.6); if(!gl_FrontFacing) n=-n; }
      float sh=shadow(vW,n); vec3 c=lit(a,n,vW,vAo,tr,sh); 
      if(vKind>.5){ vec3 v=normalize(vW-uCam); c+=a*uSunC*pow(max(0.,dot(v,uSun)),3.)*.42*sh*vAo; }
      o=outc(fogOf(c,vW),tx.a);`,
  });
  // grass, reeds, rice: real blades, no transparency
  Mats.blade = mat({ defines: '#define ONETAP\n',
    side: THREE.DoubleSide, shadow: false,
    vhead: `${inst} attribute vec4 aB; attribute vec3 aC; attribute vec2 aW2; varying vec3 vC; varying float vH;`, // aB: height fraction, rank, bend, flower
    vert: `${rot} float dist=distance(uCam.xz,iP.xz), far=iR.w; float keep=clamp(6./max(dist,1.),.10,1.); float k=smoothstep(far,far*.62,dist+aB.y*far*.2)*smoothstep(keep*1.0001,keep*.8,aB.y); vec3 q=position*iP.w; q.y*=k; q.xz*=mix(1.,1.25,smoothstep(8.,40.,dist)); q=R*q; float g=aB.x*aB.x*q.y; q.xz+=g*uWind*vec2(sin(uT*1.6+iP.x*.35+iP.z*.5)+.5*sin(uT*3.7+iR.y*40.+aB.y*9.),cos(uT*1.3+iP.z*.4))*.16; q.xz+=(R*vec3(aW2.x,0.,aW2.y)).xz*iP.w*k*(pow(keep,-.75)-1.); w=iP.xyz+q; vC=mix(aC,aC*vec3(1.25,1.08,.7),iR.z*(1.-aB.w)); vH=aB.x; n=normalize(vec3(0.,1.,0.)+R*vec3(normal.x,0.,normal.z)*.55);`,
    fhead: `varying vec3 vC; varying float vH;`,
    frag: `vec3 n=normalize(vN); float sh=shadow(vW,n); vec3 c=lit(vC*vec3(.98,.88,.95)*mix(.42,1.05,vH),n,vW,mix(.45,1.,vH),.7,sh); vec3 v=normalize(vW-uCam); c+=vC*uSunC*pow(max(0.,dot(v,uSun)),4.)*.2*sh*vH; o=outc(fogOf(c,vW),1.);`,
  });
  // everything carpentered, built or carved. aS: streaks along v, grain
  Mats.solid = mat({
    side: THREE.DoubleSide, vhead: `attribute vec3 aC; attribute vec2 aS; attribute vec2 aUv; varying vec3 vC; varying vec2 vS,vUv;`,
    vert: `w=(modelMatrix*vec4(position,1.)).xyz; n=normalize(mat3(modelMatrix)*normal); vC=aC; vS=aS; vUv=aUv;`,
    fhead: `varying vec3 vC; varying vec2 vS,vUv;`,
    frag: `vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float s=texture2D(uNz,vec2(vUv.x*.9,vUv.y*.055)).a*.6+texture2D(uNz,vec2(vUv.x*.31,vUv.y*.03)).a*.4; vec4 g=texture2D(uNz,vUv*.23); float f=texture2D(uNz,vUv*1.3).g;
      vec3 a=vC*(1.+vS.x*(s-.5)*2.4)*(1.+vS.y*((g.r-.5)*1.3+(f-.5)*.7)); n=normalize(n+(texture2D(uNn,vUv*.7).xyz-.5)*vS.y*.5);
      float sh=shadow(vW,n); vec3 c=lit(a,n,vW,1.,0.,sh); o=outc(fogOf(c,vW),1.);`,
  });
  const tri = `vec3 triW(vec3 n){ vec3 b=pow(abs(n),vec3(6.)); b/=b.x+b.y+b.z; b=max(vec3(0.),b-.06); return b/(b.x+b.y+b.z); }
    vec4 triN(sampler2D t,vec3 p,vec3 b){ vec3 x=dFdx(p),y=dFdy(p); vec4 c=vec4(0.); if(b.x>0.) c+=textureGrad(t,p.zy,x.zy,y.zy)*b.x; if(b.y>0.) c+=textureGrad(t,p.xz,x.xz,y.xz)*b.y; if(b.z>0.) c+=textureGrad(t,p.xy,x.xy,y.xy)*b.z; return c; } vec3 triB(vec3 p,vec3 n,vec3 b,float k){ vec3 dx=dFdx(p),dy=dFdy(p); vec2 x=vec2(0.),y=x,z=x; if(b.x>0.) x=textureGrad(uNn,p.zy,dx.zy,dy.zy).xy-.5; if(b.y>0.) y=textureGrad(uNn,p.xz,dx.xz,dy.xz).xy-.5; if(b.z>0.) z=textureGrad(uNn,p.xy,dx.xy,dy.xy).xy-.5; return normalize(n-k*(vec3(0.,x.y,x.x)*b.x+vec3(y.x,0.,y.y)*b.y+vec3(z.xy,0.)*b.z)); }`;
  const rock = `vec3 rockC(vec3 p,vec3 n,vec3 b){ vec4 a=triN(uNz,p*.09,b),d=triN(uNz,p*.55,b); float str=texture2D(uNz,vec2((p.x+p.z)*.012,p.y*.16+a.r*.25)).r; vec3 c=mix(vec3(.13,.135,.125),vec3(.40,.39,.355),smoothstep(.25,.8,a.r*.5+str*.5)); c*=.62+.62*d.g; float ck=abs(triN(uNz,p*.21+3.,b).r-.5); c*=mix(.5,1.,smoothstep(.0,.035,ck+d.r*.012)); return c; }`;
  Mats.land = mat({
    vhead: `attribute vec4 aM; varying vec4 vM;`, vert: `w=position; n=normal; vM=aM;`, shadow: true,
    fhead: `varying vec4 vM; uniform float uPetal; ${tri}${rock} float hh(vec2 p){ uvec2 q=uvec2(ivec2(p)+200000); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13))*1274126177u; return (float((h^(h>>16))&0xfffffu)+1.)/1048577.; }`,
    frag: `vec3 n=normalize(vN), b=triW(n); float d=distance(vW,uCam); vec4 z=texture2D(uNz,vW.xz*.043), f=texture2D(uNz,vW.xz*.6);
      vec3 grass=mix(vec3(.060,.105,.022),vec3(.150,.205,.050),z.r*.75+f.g*.35)*(.75+.5*texture2D(uNz,vW.xz*.011).r); 
      vec3 dirt=mix(vec3(.17,.125,.08),vec3(.34,.265,.18),f.r*.6+f.g*.4); vec3 rk=rockC(vW,n,b); rk=mix(rk,vec3(.075,.105,.035),smoothstep(.25,.75,n.y+z.r*.7-.35)*.75);
      float r=clamp(vM.z+smoothstep(.78,.55,n.y),0.,1.); vec3 a=mix(grass,dirt,smoothstep(.25,.75,vM.x+(f.g-.5)*.6)); a=mix(a,rk,smoothstep(.35,.65,r+(f.r-.5)*.35));
      if(r>.55&&d>22.){ float cn=texture2D(uNz,vW.xz*.09+vW.y*.05).g; vec3 wood=mix(vec3(.030,.055,.020),vec3(.10,.145,.045),cn*cn*1.4); a=mix(a,wood,smoothstep(22.,55.,d)*smoothstep(.22,.5,n.y+.2)*.95); }
      vec2 pc=vW.xz*15.; vec2 id=floor(pc); float h=hh(id); vec2 q=fract(pc)-.5-(vec2(hh(id+7.),hh(id+13.))-.5)*.45; float an=h*40.; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float aa=fwidth(pc.x)*1.2; float dens=vM.y*uPetal*(.10+.75*smoothstep(.30,.8,z.g*.6+f.r*.5)); float pt=smoothstep(.27+aa,.27-aa,length(q*vec2(1.,1.6)))*step(hh(id+3.),dens); pt=mix(pt,dens*.28,smoothstep(.25,.7,aa));
      a=mix(a,mix(vec3(.72,.33,.44),vec3(.86,.58,.64),h),pt*.92);
      a*=mix(1.,.42,vM.w); n=triB(vW*.45,n,b,mix(.45,1.5,r)); float sh=shadow(vW,n); vec3 c=lit(a,n,vW,mix(1.,.72,r*(1.-n.y)),0.,sh); o=outc(fogOf(c,vW),1.);`,
  });
  Mats.rock = mat({ // boulders and cliffs
    side: THREE.DoubleSide, vhead: `attribute vec2 aL; varying vec2 vL;`, vert: `w=position; n=normal; vL=aL;`, fhead: `varying vec2 vL; ${tri}${rock}`,
    frag: `vec3 n=normalize(vN), b=triW(n); float d=distance(vW,uCam); vec4 m=triN(uNz,vW*.16,b); vec3 a=rockC(vW,n,b); a=mix(a,vec3(.06,.095,.026)*(.7+m.g),smoothstep(.30,.72,n.y*.8+m.r*.75-.18)*.9); a*=mix(1.,.5,vL.y); n=triB(vW*.35,n,b,1.5); n=triB(vW*1.7,n,b,.5*smoothstep(26.,6.,d));
      float sh=shadow(vW,n); vec3 c=lit(a,n,vW,vL.x,0.,sh); o=outc(fogOf(c,vW),1.);`,
  });
  // tunnel walls: light from each mouth was traced per vertex (aE from the stream side, aX from the valley side)
  Mats.cave = mat({
    side: THREE.DoubleSide, shadow: false, uniforms: { uGlow: { value: 0 } }, vhead: `attribute vec4 aE; attribute vec4 aX; varying vec4 vE,vX;`, vert: `w=position; n=normal; vE=aE; vX=aX;`, fhead: `varying vec4 vE,vX; uniform vec2 uCaveL; uniform float uGlow; uniform vec3 uHor; ${tri}${rock}`,
    frag: `vec3 n=normalize(vN), b=triW(n); vec3 a=rockC(vW,n,b); vec4 m=triN(uNz,vW*.9,b); vec3 n2=triB(vW*.55,n,b,1.6); n2=triB(vW*2.6,n2,b,.75);
      vec3 le=vE.xyz, lx=vX.xyz; float e=vE.w*max(0.,.35+.65*dot(n2,le)/max(.2,dot(n,le)+.15)), x=vX.w*max(0.,.3+.7*dot(n2,lx)/max(.2,dot(n,lx)+.15)); e=max(e,vE.w*.18); x=max(x,vX.w*.18);
      vec3 cold=uHor*uCaveL.x*vec3(.92,1.,1.04), warm=(uHor*.75+uSunC*.32)*uCaveL.y; float moist=smoothstep(.55,.8,m.r); a*=mix(1.,.62,moist);
      vec3 c=a*(cold*e*.95*(1.-.5*smoothstep(-8.5,-3.,vW.z))+warm*x*1.6); vec3 v=normalize(uCam-vW); float dk=smoothstep(-4.,-11.,uCam.z)*smoothstep(-47.,-36.,uCam.z), di=distance(uCam,vW); c+=a*vec3(.150,.168,.182)*(.03+dk*(.25+.95*pow(max(0.,dot(n2,normalize(v+vec3(0.,.5,-.25)))),1.4))*(.35+.65*exp(-di*.16))); vec3 hx=normalize(v+lx); c+=warm*vX.w*pow(max(0.,dot(n2,hx)),42.)*.55*moist; vec3 he=normalize(v+le); c+=cold*vE.w*pow(max(0.,dot(n2,he)),36.)*.35*moist;
      c+=vec3(1.,.74,.42)*uGlow*exp(-pow((vW.z+9.5)/3.4,2.))*(.15+a.g*2.6)*pow(max(0.,dot(n2,vec3(.84,.12,-.53))),1.5)*2.;
      float outw=max(max(smoothstep(-5.,-1.6,vW.z),smoothstep(-58.,-62.,vW.z)),max(smoothstep(-6.,1.,uCam.z),smoothstep(-57.,-63.,uCam.z))); float od=max(smoothstep(-3.4,-1.6,vW.z),smoothstep(-59.5,-62.,vW.z)); a=mix(a,vec3(.06,.095,.026)*(.7+m.g),smoothstep(.30,.72,n.y*.8+m.r*.75-.18)*.8*od); float sh=vW.z<-46.||vW.z>-6.?shadow(vW,n):0.; c+=a*uSunC*max(0.,dot(n2,uSun))*sh; c=mix(c,lit(a,n2,vW,.4,0.,sh),od); vec3 fo=fogOf(c,vW); o=outc(mix(c,fo,outw),1.);`,
  });
  Mats.water = mat({
    shadow: false, blend: THREE.NormalBlending, depthWrite: true, vhead: `attribute vec4 aW; varying vec4 vF; varying vec4 vR; uniform mat4 uReflM;`, vert: `w=position; vF=aW; vR=uReflM*vec4(w,1.);`,
    fhead: `varying vec4 vF,vR; uniform sampler2D uRefl; uniform float uPetal; uniform vec4 uPole,uBoat; uniform vec3 uHor; float hh(vec2 p){ uvec2 q=uvec2(ivec2(p)+200000); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13))*1274126177u; return (float((h^(h>>16))&0xfffffu)+1.)/1048577.; }
      vec2 petals(vec2 p,float dens,float sc){ p*=sc; vec2 id=floor(p); float aa=fwidth(p.x)+fwidth(p.y), h=hh(id); vec2 q=fract(p)-.5-(vec2(hh(id+5.),hh(id+9.))-.5)*.5; float an=h*50.+uT*.12*(h-.5); q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float s=smoothstep(.17+aa*.5,.17-aa*.5,length(q*vec2(1.,1.7+h)))*step(hh(id+2.),dens); return vec2(mix(s,dens*.055,smoothstep(.35,.9,aa)),h); }`,
    frag: `vec3 v=uCam-vW; float d=length(v); v/=d; float fl=vF.w; vec2 u=vec2(vF.y,vF.z+uT*.42); // lateral, downstream
      vec4 a=texture2D(uNn,u*vec2(.16,.10)+uT*.006), b=texture2D(uNn,u.yx*.37+vec2(uT*.02,-uT*.017)), c4=texture2D(uNn,vW.xz*.9+vec2(-uT*.03,uT*.045)); float near=1./(1.+d*.05);
      vec2 nn=((a.xy-.5)*.55+(b.zw-.5)*.42*near+(c4.zw-.5)*.30*near*near)*(.22+.5*fl);
      if(uPole.w>0.){ vec2 q=vW.xz-uPole.xy; float r=length(q)+.001, ag=uPole.z; nn+=q/r*sin(r*13.-ag*10.)*exp(-r*1.0)*.30*uPole.w*smoothstep(ag*1.5+.25,ag*1.5-.1,r); }
      { vec2 q=vW.xz-uBoat.xy; float cs=cos(uBoat.z),sn=sin(uBoat.z); q=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y); float beh=q.y+2.6; float wd=abs(abs(q.x)-(.35+max(0.,beh)*.30)); nn+=vec2(sign(q.x)*cs,-sign(q.x)*sn)*sin(wd*11.)*exp(-wd*2.4-max(0.,beh)*.13)*smoothstep(-.4,.6,beh)*uBoat.w*.22; }
      vec3 n=normalize(vec3(nn.x,1.,nn.y)); vec2 s=vR.xy/vR.w+nn*vec2(.12,.20)*(.35+.65*near); vec3 rf=texture2D(uRefl,clamp(s,.002,.998)).rgb;
      float fr=.03+.97*pow(1.-max(0.,dot(n,v)),4.2); fr=clamp(fr*1.1+.05,0.,1.); float dep=vF.x; vec3 body=mix(vec3(.080,.105,.050),vec3(.018,.052,.042),smoothstep(.1,1.,dep)); float sh=shadow(vW,vec3(0.,1.,0.)); vec3 lb=body*(uAmbT*1.1+uSunC*.45*sh*max(0.,uSun.y));
      vec3 c=mix(lb,rf,fr); vec3 h=normalize(v+uSun); c+=uSunC*pow(max(0.,dot(normalize(vec3(nn.x*1.6,1.,nn.y*1.6)),h)),420.)*2.2*sh;
      float al=mix(clamp(dep*1.5+.28,0.,.96),1.,fr); al*=smoothstep(-.03,.05,dep);
      float pm=vF.w*smoothstep(125.,108.,vW.z)*uPetal+uPetal*.0; if(pm>.001){ vec4 z=texture2D(uNz,u*vec2(.06,.028)); float ed=smoothstep(.9,.25,dep), den=pm*clamp(.10+1.5*smoothstep(.45,.72,z.r)*smoothstep(.3,.6,z.g+.1)+ed*.55,0.,1.); vec2 p1=petals(u,den,8.5), p2=petals(u+3.7,den*.8,5.6); float p=max(p1.x,p2.x); vec3 pc=mix(vec3(.80,.40,.52),vec3(.93,.72,.77),p1.x>p2.x?p1.y:p2.y); c=mix(c,pc*(uAmbT*1.0+uSunC*.62*sh*uSun.y),p); al=max(al,p); }
      o=outc(fogOf(c,vW),al);`,
  });
  Mats.sky = mat({
    shadow: false, side: THREE.BackSide, vert: `w=position*900.+uCam; `, vtail: `gl_Position.z=gl_Position.w*.999999;`,
    fhead: `uniform vec3 uZen,uHor,uSunDisc,uMoon; uniform float uCloud,uSkyT; float hs(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }`,
    frag: `vec3 d=normalize(vW-uCam); float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-pow(1.-y,2.6)); float sd=max(0.,dot(d,uSunDisc)); float day=1.-uNight; c+=uFogS*(pow(sd,7.)*.55+pow(sd,60.)*.8); c+=uSunC*(smoothstep(.99955,.99985,sd)*14.+pow(sd,900.)*1.5)*day*smoothstep(-.03,.03,uSunDisc.y);
      vec2 p=d.xz/(d.y*1.0+.16); float q=uSkyT*.004; vec4 a=texture2D(uNz,p*.055+vec2(q,q*.3)), b=texture2D(uNz,p*.17+vec2(q*1.6,-q*.4)); float dn=a.r*.72+b.r*.38; float cl=smoothstep(1.02-uCloud*.78,1.32-uCloud*.62,dn+.22)*smoothstep(.0,.16,d.y); float ed=texture2D(uNz,p*.055+vec2(q,q*.3)+uSunDisc.xz*.02).r; vec3 cc=mix(uHor*1.12,uHor*.82+.0,smoothstep(.45,.95,dn))+uSunC*.10*clamp((a.r-ed)*3.+.5,0.,1.)*day+uFogS*pow(sd,5.)*.5; c=mix(c,cc,cl*.82);
      if(uNight>.01){ float an=uSkyT*.004; vec3 e=vec3(d.x,cos(an)*d.y-sin(an)*d.z,sin(an)*d.y+cos(an)*d.z)*150.; vec3 id=floor(e); float h=hs(id); vec3 f=fract(e)-.5; float st=step(.9935,h)*smoothstep(.42,.05,length(f))*(.35+.65*fract(h*913.)); c+=vec3(.85,.92,1.)*st*uNight*(1.-cl)*1.1*smoothstep(0.,.2,d.y); float m=dot(d,uMoon); c+=uNight*(vec3(.95,.95,.86)*smoothstep(.99976,.99984,m)*2.6*(.75+.5*texture2D(uNz,d.xy*9.).r)+vec3(.35,.42,.55)*pow(max(0.,m),400.)*.6)*(1.-cl*.7); }
      o=outc(mix(c,uFogC+uFogS*pow(sd,7.),clamp(smoothstep(.22,-.02,d.y)*min(1.,uFog.x*60.+.25)+smoothstep(.02,.14,uFog.x)*.92,0.,1.)),1.);`,
  });
  Mats.far = mat({ // ridges beyond ridges, thinning into mist at their feet like a wash of ink
    shadow: false, side: THREE.DoubleSide, vhead: `attribute vec3 aF; varying vec3 vF;`, vert: `w=position; vF=aF;`, fhead: `varying vec3 vF; uniform vec3 uZen,uHor;`,
    frag: `float g=texture2D(uNz,vec2(vF.x*14.,vF.y*.9)).r, g2=texture2D(uNz,vec2(vF.x*55.,vF.y*3.)).g; vec3 d=normalize(vW-uCam); float s=pow(max(0.,dot(d,uSun)),6.); vec3 ink=mix(vec3(.105,.20,.19),vec3(.20,.30,.30),vF.z)*(.72+.55*g+.25*g2); vec3 c=ink*(uAmbT*.9+uSunC*.14); float m=clamp(vF.z*.52+.20+(1.-smoothstep(.0,.75,vF.y+(g-.5)*.35))*.75,0.,1.); m=max(m,1.-exp(-uFog.x*mix(70.,230.,vF.z))); o=outc(mix(c,mix(uFogC,uHor,.35)+uFogS*s,m),1.);`,
  });
  Mats.petal = mat({
    side: THREE.DoubleSide, shadow: false, uniforms: { uBox: { value: V3(34, 13, 34) } }, vhead: `attribute vec4 iP; varying float vH; varying float vK; uniform vec3 uBox; uniform float uPetal;`,
    vert: `float sp=.55+iP.w*.5; vec3 b=uBox; vec3 q=iP.xyz*b+vec3(uT*.42+sin(uT*.5+iP.w*20.)*.7,-uT*sp,uT*.16+cos(uT*.43+iP.x*31.)*.7); vec3 r=mod(q-uCam+b*.5,b)-b*.5; vec3 c=uCam+r; float mk=smoothstep(124.,110.,c.z)*smoothstep(-7.,1.,c.z)+smoothstep(-62.,-70.,c.z)*.10; mk*=uPetal; float e=max(abs(r.x)/b.x,abs(r.z)/b.z)*2.; float k=step(fract(iP.w*7.31),mk)*smoothstep(1.,.8,e)*smoothstep(.7,1.7,length(r)); k*=step(.02,c.y)*smoothstep(1.,.86,abs(r.y)/b.y*2.);
      float a=uT*(1.2+iP.w*2.)+iP.x*40., f=uT*(1.7+iP.z*1.8)+iP.y*30.; vec3 l=position*k*(.026+.012*iP.w); l=vec3(l.x,l.y*cos(f)-l.z*sin(f),l.y*sin(f)+l.z*cos(f)); l=vec3(cos(a)*l.x+sin(a)*l.z,l.y,-sin(a)*l.x+cos(a)*l.z); w=c+l; vec3 m=vec3(0.,cos(f),sin(f)); n=vec3(cos(a)*m.x+sin(a)*m.z,m.y,-sin(a)*m.x+cos(a)*m.z); vH=iP.w; vK=position.x;`,
    fhead: `varying float vH,vK;`, frag: `vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 a=mix(vec3(.84,.42,.55),vec3(.96,.76,.81),vH*.7+vK*.3); o=outc(fogOf(lit(a,vec3(n.x*.3,.8,n.z*.3),vW,1.,1.,shadow(vW,n)),vW),1.);`,
  });
  Mats.fall = mat({ // the spring where it breaks out of the rock
    shadow: false, side: THREE.DoubleSide, blend: THREE.NormalBlending, vhead: `attribute vec2 aUv; varying vec2 vUv;`, vert: `w=position; n=normal; vUv=aUv;`, fhead: `varying vec2 vUv;`,
    frag: `float s=texture2D(uNz,vec2(vUv.x*.8,vUv.y*.12-uT*.55)).a, g=texture2D(uNz,vec2(vUv.x*.35,vUv.y*.2-uT*.34)).r; float a=smoothstep(.35,.8,s*.55+g*.6)*smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x); vec3 c=(uAmbT*1.0+uSunC*.18)*vec3(.80,.88,.88); o=outc(fogOf(c,vW),a*.75+.12*step(0.,a));`,
  });
  Mats.smoke = mat({
    shadow: false, side: THREE.DoubleSide, blend: THREE.NormalBlending, vhead: `attribute vec4 iP; attribute vec2 iQ; varying vec2 vUv; varying float vA;`,
    vert: `float a=fract(uT*.028+iQ.x); vec3 c=iP.xyz+vec3(a*a*7.+sin(uT*.3+iQ.x*20.)*.3*a,a*11.,a*2.); float s=(.35+a*2.6)*iP.w; vec3 f=normalize(uCam-c), r=normalize(cross(vec3(0.,1.,0.),f)), u=cross(f,r); w=c+(r*position.x+u*position.y)*s; vUv=position.xy; vA=smoothstep(0.,.08,a)*pow(1.-a,1.5);`,
    fhead: `varying vec2 vUv; varying float vA;`, frag: `float r=dot(vUv,vUv); float n=texture2D(uNz,vUv*.22+vW.xy*.05).r; float a=smoothstep(1.,.1,r)*vA*.34*n; o=outc(fogOf((uAmbT*.9+uSunC*.22)*vec3(.72,.74,.76),vW),a);`,
  });
}
