// Interior shading. The cabin is treated as a dark room with three openings: windscreen and two side windows.
//  - soft light: exact form factor of each opening, coloured by what is outside it right now
//  - reflections: each reflected ray is tested against the openings. If it leaves through one, it samples the live
//    surroundings, otherwise it sees dark cabin. That is what makes the bright patch on the visor change shape
//    and slide as the head turns.
const Glass = (() => {
  const B = V3(0, 1.062, -.60), T = V3(0, 1.452, -.175), up = T.clone().sub(B), len = up.length(); up.normalize();
  const nrm = V3(1, 0, 0).cross(up).normalize();   // points into the cabin
  return { B, up, len, nrm, hw0: .665, hw1: .565, rad: .05, at: (u, v, off = 0) => V3(u, 0, 0).add(B).addScaledVector(up, v).addScaledVector(nrm, off), pivot: [.085, -.022], side: .705 };
})();
const f3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
const GLSL_ROOM = /* glsl */`
uniform samplerCube uEnv;
const vec3 GB=${f3(Glass.B)}, GU=${f3(Glass.up)}, GN=${f3(Glass.nrm)};
float rr(vec2 p,vec2 h,float r){ vec2 a=abs(p)-h+r; return length(max(a,0.))+min(max(a.x,a.y),0.)-r; }
float glassSD(vec2 q){ return rr(vec2(q.x,q.y-${(Glass.len / 2).toFixed(4)}),vec2(mix(${Glass.hw0.toFixed(3)},${Glass.hw1.toFixed(3)},q.y/${Glass.len.toFixed(4)}),${(Glass.len / 2).toFixed(4)}),${Glass.rad.toFixed(3)}); }
float sideSD(vec2 q){ float zf=mix(-.54,-.12,(q.y-1.02)/.36); return max(max(rr(vec2(q.x-.0,q.y-1.205),vec2(.52,.185),.05),(zf-q.x)*.7),q.x-.34); }
// how much of a reflected ray leaves through a window; blur widens the edge for rough surfaces
float throughGlass(vec3 p,vec3 r,float blur){
  float w=0., dn=dot(r,GN);
  if(dn<-1e-3){ float t=dot(GB-p,GN)/dn; if(t>0.){ vec3 q=p+r*t-GB; w=1.-smoothstep(-blur,blur,glassSD(vec2(q.x,dot(q,GU)))); } }
  if(abs(r.x)>1e-3){ float t=(sign(r.x)*${Glass.side.toFixed(3)}-p.x)/r.x; vec3 q=p+r*t; w=max(w,1.-smoothstep(-blur,blur,sideSD(q.zy))); }
  return w;
}
vec3 roomTrace(vec3 p,vec3 r,float rough,float open){
  float blur=.004+rough*rough*.55, w=max(throughGlass(p,r,blur),open);
  vec3 o=textureLod(uEnv,r,rough*5.5).rgb;
  float roof=smoothstep(.1,.9,r.y);
  vec3 inside=textureLod(uEnv,vec3(0.,.25,-1.),6.).rgb*mix(.020,.008,roof);
  return mix(inside,o,w);
}
`;
const cabU = { uEnv: { value: null }, uShadow: { value: null }, uShM: { value: new THREE.Matrix4() }, uClay: { value: 0 }, uWire: { value: 0 }, uGain: { value: 1.32 }, uBlue: { value: 0 } };
function cabMat(col, rough, o = {}) {
  const c = o.clay || [.10, .155, .19];
  return new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: !o.transparent, defines: o.defines || {},
    uniforms: {
      ...U, ...cabU, uCol: { value: new THREE.Color(...col) }, uP: { value: new THREE.Vector4(rough, o.metal || 0, o.bump || 0, o.bscale || 8) }, uKind: { value: o.kind || 0 },
      uMap: { value: o.map || null }, uEmis: { value: o.emis || 0 }, uClayCol: { value: new THREE.Color(...c) }, uCoat: { value: o.coat || 0 }, uOpen: { value: o.open || 0 }
    },
    vertexShader: /* glsl */`
      uniform samplerCube uEnv; uniform mat4 uShM; uniform float uClay; varying vec3 vP,vN,vO,vF,vL; varying vec2 vUv; varying vec4 vS;
      vec3 edge(vec3 a,vec3 b){ vec3 c=cross(a,b); float l=length(c); return l<1e-6?vec3(0.):c/l*acos(clamp(dot(a,b),-.99999,.99999)); }
      vec3 quadF(vec3 p,vec3 a,vec3 b,vec3 c,vec3 d){ a=normalize(a-p);b=normalize(b-p);c=normalize(c-p);d=normalize(d-p); return (edge(a,b)+edge(b,c)+edge(c,d)+edge(d,a))/6.28318; }
      void main(){
        vO=position; vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vS=uShM*w;
        if(uClay<.5){
          vec3 G=quadF(vP,${f3(Glass.at(-Glass.hw0, 0))},${f3(Glass.at(-Glass.hw1, Glass.len))},${f3(Glass.at(Glass.hw1, Glass.len))},${f3(Glass.at(Glass.hw0, 0))});
          if(dot(G,${f3(Glass.nrm)})>0.) G=-G;
          float x=${Glass.side.toFixed(3)};
          vec3 A=quadF(vP,vec3(-x,1.02,-.5),vec3(-x,1.38,-.1),vec3(-x,1.38,.34),vec3(-x,1.02,.34)), C=quadF(vP,vec3(x,1.02,-.5),vec3(x,1.38,-.1),vec3(x,1.38,.34),vec3(x,1.02,.34));
          if(A.x>0.)A=-A; if(C.x<0.)C=-C;
          vF=G; vL=A*.8+C*.5;                         // light vectors: windscreen, sides
        } else { vF=vec3(0.); vL=vec3(0.); }
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_ROOM + /* glsl */`
      uniform sampler2D uMap; uniform sampler2D uShadow; uniform vec3 uCol,uClayCol; uniform vec4 uP; uniform float uKind,uEmis,uClay,uCoat,uOpen,uGain,uWire;
      varying vec3 vP,vN,vO,vF,vL; varying vec2 vUv; varying vec4 vS;
      vec4 tri(vec3 p,vec3 n){ vec3 a=abs(n); vec2 q=a.x>a.y&&a.x>a.z?p.zy:a.y>a.z?p.xz:p.xy; return texture2D(uNoise,q); }
      vec3 bump(vec3 n,float h,float k){ vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k/max(abs(d),1e-12); float l=length(g); g*=min(1.,.55/max(l,1e-4)); return normalize(n-g); }
      float shadow(){ vec3 s=vS.xyz*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.; float a=0., j=hash21(gl_FragCoord.xy)*6.283; mat2 R=mat2(cos(j),sin(j),-sin(j),cos(j));
        for(int i=0;i<8;i++){ float f=(float(i)+.5)/8., t=float(i)*2.4; vec2 o=R*vec2(cos(t),sin(t))*sqrt(f)*.016; a+=step(s.z-.022-f*.008,textureLod(uShadow,s.xy+o,0.).r); } return a/8.; }
      vec3 helmetPaint(vec3 p,out float gl){
        gl=1.; float s=abs(p.x), a=p.y+p.z*.30; vec3 petrol=vec3(.008,.075,.088), cream=vec3(.62,.57,.44), ochre=vec3(.62,.24,.018), ink=vec3(.007,.009,.011);
        vec3 c=ink; float w=fwidth(a)*.8+1e-5, fw=smoothstep(-.10,.13,p.z);
        c=mix(c,petrol,smoothstep(-w,w,.012-a));
        float b1=a+.018+.045*fw; c=mix(c,cream,smoothstep(-w,w,.011*(.4+fw)-abs(b1)));
        float b2=a+.058+.062*fw; c=mix(c,ochre,smoothstep(-w,w,.017*(.35+fw)-abs(b2)));
        float top=abs(p.x)-.022; c=mix(c,cream,smoothstep(w,-w,abs(top)-.004)*step(.05,p.y)); c=mix(c,ochre,smoothstep(w,-w,top+.007)*step(.05,p.y));
        if(p.y<-.118) {c=ink; gl=.3;} return c; }
      void main(){
        vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(!gl_FrontFacing) N=-N;
        float rough=uP.x, metal=uP.y, coat=uCoat; vec3 alb=uCol; float occ=1.;
        vec4 nz=tri(vO*uP.w,normalize(vN)), nf=tri(vO*uP.w*3.7+.3,normalize(vN));
        if(uP.z>0.){
          float h;
          if(uKind<1.5&&uKind>.5) h=-nz.b*.35+nf.g*.35;                  // leather
          else if(uKind<2.5&&uKind>1.5){ vec4 fold=tri(vO*vec3(2.6,1.5,2.6),normalize(vN)); h=fold.r*9.+nf.g*.20+nz.r*1.6; } // cloth
          else if(uKind<3.5&&uKind>2.5){ vec4 fold=tri(vO*6.,normalize(vN)); h=fold.r*4.5-nz.b*.35+nf.g*.15+nz.r*1.; }              // glove leather
          else h=nf.g*.5+nz.g*.5;
          N=bump(N,h,uP.z);
        }
        #ifdef PAINT
          float g_; alb=helmetPaint(vO,g_); coat*=g_; rough=mix(.75,rough,g_);
        #endif
        #ifdef MAPPED
          vec4 mp=texture2D(uMap,vUv); if(mp.a<.35) discard; alb=mp.rgb*mp.rgb*uCol;
        #endif
        if(uClay>.5){
          vec3 L=normalize(vec3(-.45,.85,.35)), L2=normalize(vec3(.8,.15,-.6)); vec3 cc=uClayCol;
          #ifdef MAPPED
            cc=mix(cc,mp.rgb,.8);
          #endif
          float d=pow(dot(N,L)*.5+.5,2.), r=pow(1.-max(dot(N,V),0.),3.); vec3 H=normalize(L+V);
          vec3 c=cc*(.10+1.25*d+.35*max(dot(N,L2),0.))+vec3(.20,.32,.40)*r*.35+pow(max(dot(N,H),0.),36.)*vec3(.22)*(1.-rough*.7)+cc*uEmis*.4;
          c*=mix(.62,1.,smoothstep(.0,.9,vP.y));
          if(uWire>.01){ vec3 g=abs(fract(vO*70.)-.5)/max(fwidth(vO*70.),vec3(1e-4)); vec3 an=abs(normalize(vN)); g+=smoothstep(.75,.95,an)*50.; float ln=1.-smoothstep(.0,1.1,min(g.x,min(g.y,g.z))); float den=max(fwidth(vO.x*70.),max(fwidth(vO.y*70.),fwidth(vO.z*70.))); ln*=1.-smoothstep(.25,.6,den);
            c=mix(c,c*.35,uWire*.7)+cc*ln*uWire*1.1; }
          gl_FragColor=vec4(pow(c*.25,vec3(1./3.)),1.); return;
        }
        float dust=smoothstep(.45,.8,nz.r)*smoothstep(.2,1.,N.y); alb=mix(alb,vec3(.10,.09,.075),dust*.10*(1.-metal)*(1.-coat));
        vec3 sky=textureLod(uEnv,vec3(0.,.32,-1.),5.).rgb, sideL=textureLod(uEnv,vec3(-1.,.25,-.1),5.).rgb*.55+textureLod(uEnv,vec3(1.,.25,-.1),5.).rgb*.45;
        float sh=dot(vF,vF)>4e-4?mix(.22,1.,shadow()):.6;
        float eF=max(dot(vF,N)*.86+length(vF)*.14,0.)*sh, eL=max(dot(vL,N)*.85+length(vL)*.15,0.);
        vec3 E=sky*eF*3.2+sideL*eL*3.*mix(.6,1.,sh)+(sky*.6+sideL*.4)*.045*(.7+.3*N.y);
        E=mix(E,textureLod(uEnv,vec3(0.,1.,0.),4.).rgb*.55*(.5+.5*N.y),uOpen);
        float nv=max(dot(N,V),0.), fr=pow(1.-nv,5.); vec3 R=reflect(-V,N);
        vec3 F0=mix(vec3(.04),alb,metal), F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
        vec3 spec=roomTrace(vP,R,rough,uOpen)*F*mix(1.,.45,rough)*mix(.35,1.,sh);
        vec3 c=alb*(1.-metal)*E+spec;
        if(coat>0.){ vec3 Rc=reflect(-V,normalize(vN)); float n2=max(dot(normalize(vN),V),0.); c+=roomTrace(vP,Rc,.10,uOpen)*(.04+.7*pow(1.-n2,5.))*coat; }
        #ifdef MAPPED
          c+=mp.rgb*mp.rgb*uEmis;
        #else
          c+=uCol*uEmis;
        #endif
        gl_FragColor=vec4(pow(max(c*uGain,0.)*.25,vec3(1./3.)),1.);
      }`
  });
}
