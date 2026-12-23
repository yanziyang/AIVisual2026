// The sawn end of the trunk, from three metres across down to the texture of one cell wall.
// The same shader draws it at every scale: rings and cells are looked up as exact shapes, so nothing is swapped on the way in.
const FACE = (() => {
  const tCells = texture(CELLS.W, CELLS.rows, gl.RGBA32F, { data: CELLS.data, filter: gl.NEAREST }), tMap = texture(CELLS.mw, CELLS.mh, gl.R16UI, { data: CELLS.map, filter: gl.NEAREST });
  const tRing = texture(2048, 1, gl.RGBA32F, { data: RINGS.data, filter: gl.NEAREST }), tIdx = texture(8192, 1, gl.R32F, { data: RINGS.idx, filter: gl.NEAREST }), tTone = texture(16384, 1, gl.R8, { data: RINGS.tone, mips: true });
  const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };
  const vs = `layout(location=0) in vec2 p;uniform mat4 uVP;uniform float uMul;out vec2 vP;void main(){vP=p*uMul;gl_Position=uVP*vec4(vP,0.,1.);}`;
  const fs = GLSL + WOBBLE_GLSL + `
in vec2 vP;layout(location=0) out vec4 o;
uniform vec3 uDir;uniform float uD,uPix,uFib,uFibR,uShadowOn,uNano;uniform mat4 uVP;uniform sampler2D tRing,tIdx,tTone,tCells,tFibN,tFibC;uniform usampler2D tMap;uniform vec4 uChecks[9];
uniform sampler2DShadow tShadow2;uniform mat4 uSh2;
const vec2 U=vec2(${f(Math.cos(WOOD.angle))},${f(Math.sin(WOOD.angle))}),Q=vec2(-U.y,U.x);
const float R0=${f(WOOD.R0)},TX=${f(CELLS.tx)},TY=${f(CELLS.ty)},PER=${f(CELLS.period)},RWOOD=${f(WOOD.R)};
const vec3 LV=vec3(${CELLS.variants.map(f).join(',')});const int VARH=${CELLS.mh / 3},TARGET=${RINGS.targetRing};
const vec3 EARLY=vec3(.440,.150,.070),LATE=vec3(.140,.038,.020);
vec4 E[10];
float lateness(float p){return smoothstep(.5,.92,p);}
// distance to the middle line between cells, rounded in the corners. g = direction towards the nearest wall
float wall(vec2 p,float k,out vec2 g){
  float d[10];float m=1e6;for(int i=0;i<10;i++){d[i]=E[i].z-dot(E[i].xy,p);m=min(m,d[i]);}
  float s=0.;g=vec2(0.);for(int i=0;i<10;i++){float w=exp((m-d[i])/k);s+=w;g+=w*E[i].xy;}
  g=normalize(g+1e-6);return m-k*log(s);
}
float shadowAt(vec3 m){if(uShadowOn<.5)return 1.;vec4 s=uSh2*vec4(m,1.);vec3 c=s.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.01)))||any(greaterThan(c.xy,vec2(.99))))return 1.;float a=6.2832*ign(gl_FragCoord.xy),r=0.;for(int i=0;i<4;i++){float t=a+float(i)*1.571;r+=texture(tShadow2,vec3(c.xy+vec2(cos(t),sin(t))*(.4+.4*float(i))*.0011,c.z-.0016));}return r*.25;}

void main(){
  // the fibril geometry takes over from the drawn texture around the target
  if(uFib>0.&&length(vP*uD*1e9)<uFibR&&ign(gl_FragCoord.xy)<uFib)discard;
  vec3 toP=vec3(vP,0.)-uDir;float t=length(toP);vec3 ray=toP/t,v=-ray;float cv=max(-ray.z,.05),fp=uPix*t/sqrt(cv);
  float um=uD*1e6,fum=fp*um,fmm=fum*1e-3;vec2 mm=vP*uD*1e3;
  // --- where are we on the disc
  vec2 P=U*R0,q=mm;float rr=length(P+q),aEx=(2.*dot(q,P)+dot(q,q))/(rr+R0),near=smoothstep(4.,120.,length(q));
  float th=atan(P.y+q.y,P.x+q.x),a=aEx+rr*wobble(th)*near,b=dot(q,Q)*R0/max(R0+a,1.);
  float r=R0+a;
  vec3 n=vec3(0.,0.,1.),alb;float ao=1.,gloss=.12,zhit=0.;
  float barkT=${f(WOOD.bark)}+22.*sin(7.*th+1.3)+14.*sin(13.*th+.4);
  if(r>RWOOD+barkT+30.*(nz(vec2(th*3.,.3)).r-.5))discard;
  // --- rings, filtered: this is what the wood looks like from any distance at which cells are too small to see
  float lod=log2(max(fmm/(1500./16384.),1e-3)),tone=textureLod(tTone,vec2(r/1500.,.5),lod).r;
  int ri=int(texelFetch(tIdx,ivec2(clamp(r/1500.*8192.,0.,8191.),0),0).r);vec4 ring=texelFetch(tRing,ivec2(ri,0),0);
  if(a<ring.x&&ri>0){ri--;ring=texelFetch(tRing,ivec2(ri,0),0);}else if(a>=ring.x+ring.y){ri++;ring=texelFetch(tRing,ivec2(ri,0),0);}
  float ph=sat((a-ring.x)/ring.y),hr=hash1(uint(ri)+7u);
  tone=mix(lateness(ph)*mix(.8,1.,hr*near+1.-near),tone,smoothstep(.02,.09,fmm));
  float strip=1.,sun=1.;vec3 pm=vec3(mm*1e-3,0.);
  alb=mix(EARLY,LATE,tone);
  vec3 grain=vec3(0.);
  if(uD>2e-3){  // everything here is zero close to the target, so leaving it out below 2 mm changes nothing
    vec2 pr=q+P;float bw=dot(pr,Q),aw=dot(pr,U);
    vec4 n1=nz(mm*.0011),n2=mix(nz(mat2(.8,.6,-.6,.8)*mm*.0063+.3),nz(mat2(.5,-.87,.87,.5)*mm*.0041+.7),.5),n3=nz(vec2(aw*.0009,bw*.05)),n4=mix(nz(mat2(.6,.8,-.8,.6)*mm*.041),nz(mat2(.9,-.44,.44,.9)*mm*.027+.1),.5);
    strip=smoothstep(-1.,1.,(43.+3.*(n1.r-.5)-abs(bw))/max(fmm,.4))*smoothstep(-60.,-40.,aw);
    float far=near*(1.-strip*.75);
    alb*=mix(1.,.72+.56*n1.r,near);alb=mix(alb,alb*vec3(1.16,.92,.8),near*sat(n1.g*2.-.8));
    // rough saw cut outside the planed strip: shallow arcs, torn fibres, a little grey from weather
    float rough=1.-strip;vec2 sw=pr-vec2(-2600.,900.);float arc=length(sw)/13.+n1.r*1.5,fa=1.-smoothstep(.10,.35,fmm/13.);
    float saw=sin(arc*6.2832)*fa,deep=smoothstep(.55,.9,nz(vec2(arc*.021,.5)).r);
    grain.xy+=rough*normalize(sw)*cos(arc*6.2832)*(.03+.13*deep)*fa;grain.xy+=rough*(vec2(n4.r,n4.g)-.5)*.9*(1.-smoothstep(.5,3.,fmm));grain.xy+=rough*(n2.rg-.5)*.5;
    alb=mix(alb,mix(dot(alb,vec3(.5,.4,.1))*vec3(1.32,.92,.70),alb,.62)*(.52+.86*n2.r+.03*saw)*(.80+.55*nz(vec2(r*.0031,.7)).r+.30*(nz(vec2(r*.021,.2)).r-.5)),rough*.85);
    // sapwood: a pale band under the bark
    float sap=smoothstep(RWOOD-46.,RWOOD-40.,r+10.*(n1.g-.5));alb=mix(alb,vec3(.52,.36,.205)*(.75+.5*n2.r)*(1.-.35*tone),sap*.85);
    // pith and drying cracks, which follow the radius
    float ck=0.;for(int i=0;i<9;i++){vec2 d=vec2(cos(uChecks[i].x),sin(uChecks[i].x));float along=dot(pr,d),ac=dot(pr,vec2(-d.y,d.x))+(nz(vec2(along*.0021,uChecks[i].x)).r-.5)*22.*smoothstep(0.,200.,along);float w=uChecks[i].w*smoothstep(uChecks[i].y,uChecks[i].y+120.,along)*(1.-smoothstep(uChecks[i].z-300.,uChecks[i].z,along));if(along>0.)ck=max(ck,sat((w-abs(ac))/max(fmm,.6)+.5)*step(.05,w));}
    ck=max(ck,smoothstep(9.,4.,length(pr)));alb*=1.-.88*ck;ao*=1.-.6*ck;
    alb*=1.-.30*rough*smoothstep(.5,.8,nz(vec2(mm.x*.0022,mm.y*.00022)).r);           // rain streaks
    float edge=smoothstep(0.,1.,strip)*(1.-strip)*4.;alb*=1.-.35*edge*(1.-smoothstep(1.,6.,fmm));gloss=mix(.03,.16,strip);
    // bark, seen end-on: layered fibres, cracked from outside
    float bk=smoothstep(-1.,1.,(r-RWOOD)/max(fmm,1.2));if(bk>0.){float dep=(r-RWOOD)/barkT;vec4 b1=nz(vec2(th*5.,dep*.55+.1)),b2=nz(vec2(th*22.,dep*1.7));vec3 bc=mix(vec3(.12,.052,.030),vec3(.27,.135,.080),b1.r)*(.6+.8*b2.b);bc*=.5+.5*smoothstep(0.,.08,dep);float cr=smoothstep(.56,.70,b1.g+dep*.16);bc*=1.-.75*cr;bc=mix(bc,vec3(.060,.080,.022)*(.6+b2.r),smoothstep(.72,1.1,dep+.4*(b1.r-.5))*smoothstep(-.2,.9,sin(th))*.8);alb=mix(alb,bc,bk);grain.xy=mix(grain.xy,(b2.rg-.5)*1.6,bk);gloss*=1.-bk;}
    // moss and damp at the rim
    float ms=.75*smoothstep(.56,.86,n2.g+.35*smoothstep(1150.,1500.,r)*(.5+.5*sin(th*1.+.4))-.12)*near*rough*smoothstep(900.,1450.,r);alb=mix(alb,vec3(.062,.088,.024)*(.5+n4.r),ms);gloss*=1.-ms;
    ao*=mix(1.,.55+.45*smoothstep(-1.35,-.6,pm.y),near);
    sun=shadowAt(pm);n=normalize(vec3(grain.xy,1.));
  }
  vec3 colR=litWood(alb,n,v,ao,sun,gloss,0.),col=colR;
  // --- the cells
  float wc=1.-smoothstep(4.,15.,fum);
  if(wc>0.){
    vec2 am=vec2(dot(vP,Q),dot(vP,U))*um;  // (along the ring, outwards) in micrometres from the target
    int va=int(ring.z);bool home=ri==TARGET;float L=va==0?LV.x:va==1?LV.y:LV.z,k=home?1.:L/(ring.y*1e3);
    vec2 pc=home?am:vec2(b*1e3+ring.w,(a-ring.x)*1e3*k);if(!home&&va==0)pc-=vec2(TX,TY);
    vec2 off=va==0?vec2(TX,TY):vec2(0.),tl=pc+off;
    ivec2 mp=ivec2(floor(fract(tl.x/PER)*float(${CELLS.mw})),clamp(int(tl.y/L*float(VARH)),0,VARH-1)+va*VARH);
    int row=int(texelFetch(tMap,mp,0).r);vec4 h0;vec2 rel;float best=0.;
    for(int hop=0;hop<3;hop++){
      h0=texelFetch(tCells,ivec2(0,row),0);rel=pc-h0.xy;rel.x-=PER*floor(rel.x/PER+.5);
      float m=0.;int nx=-1;for(int i=0;i<10;i++){vec4 e=texelFetch(tCells,ivec2(2+i,row),0);E[i]=e;float d=dot(e.xy,rel)-e.z;if(d>m&&e.w>=0.){m=d;nx=int(e.w);}}
      if(nx<0)break;row=nx;
    }
    vec4 h1=texelFetch(tCells,ivec2(1,row),0);float tw=h1.x,late=lateness(home?(am.y+TY)/L:ph),kr=mix(2.6,1.4,late);vec2 g;float e=wall(rel,kr,g);
    // moving the eye into the hole: find the lumen wall along the ray
    vec3 rd=vec3(dot(ray.xy,Q),dot(ray.xy,U),ray.z);float edge=smoothstep(-.5,.5,(e-tw)/max(fum*.9,.02)),z=0.;
    vec3 cw=vec3(0.),cl=vec3(0.),wallA=mix(vec3(.56,.245,.118),vec3(.165,.047,.024),late*.95);
    if(edge>0.){
      float lat=max(length(rd.xy),1e-3),far=1e6;vec2 p2=rel;for(int i=0;i<10;i++){float dn=dot(E[i].xy,rd.xy);if(dn>1e-4)far=min(far,(E[i].z-tw-dot(E[i].xy,rel))/dn);}
      float s=0.;vec2 gg=g;float ee=e;for(int i=0;i<6;i++){float st=ee-tw;if(st<.05)break;s=min(s+st/lat,max(far,0.));ee=wall(rel+rd.xy*s,kr,gg);}
      vec2 hp=rel+rd.xy*s;z=rd.z*s;float w0=mix(26.,8.,late)*(h0.z>1.5?.35:1.);
      float floorZ=h0.z>1.5?-13.-6.*h0.w:h0.z>.5?-6.-22.*h0.w:-1e5;vec3 nn=vec3(-gg,0.);vec3 aL=wallA*vec3(1.,.86,.76);float pit=0.;bool filled=false;
      if(z<floorZ){filled=true;s=floorZ/rd.z;hp=rel+rd.xy*s;z=floorZ;ee=wall(hp,kr,gg);vec2 nn2=(nz(hp*.02+h0.w).rg-.5);float men=smoothstep(7.,0.,ee-tw);nn=normalize(vec3(-gg*men*1.2+nn2*.5,1.));aL=h0.z>1.5?vec3(.34,.13,.06):vec3(.15,.036,.016);}
      else if(abs(gg.x)>.72&&late<.9&&h0.z<.5){ // bordered pits on the walls that face along the ring
        float rows=h1.z>50.?2.:1.,sp=mix(20.,17.,rows-1.),y=hp.y,cx=rows>1.5?(abs(y)-9.5)*sign(y+1e-3):y;float zi=floor(z/sp),zc=(zi+.5)*sp;float pr=hash1(uint(int(zi)+9000)*31u+uint(row)*977u+uint(y>0.?1:0));
        vec2 pp=vec2(cx,z-zc);float R=length(pp),Rp=mix(8.2,6.2,late);if(pr<.74&&length(vec2(rows>1.5?9.5:0.,0.))<30.){float dome=smoothstep(Rp,Rp-1.2,R),hole=smoothstep(2.4,1.8,R);vec2 dr=pp/max(R,.01);float sl=(smoothstep(Rp+.6,Rp-.8,R)-smoothstep(Rp-1.6,Rp-3.,R))*1.3-.25*dome*(1.-hole);
          nn=normalize(nn+vec3(0.,dr.x,dr.y)*sl*(1.-smoothstep(.8,3.,fum)));pit=hole;aL*=1.-.8*hole;aL*=1.+.12*dome;}
      }
      vec4 nzl=nz(vec2(dot(hp,vec2(-gg.y,gg.x))*.031+h0.w,z*.013));aL*=.82+.36*nzl.r;if(!filled)nn=normalize(nn+vec3(-gg.y,gg.x,0.)*(nzl.g-.5)*.35);
      float dz=-z,open=1./(1.+pow(dz/(w0*1.25),1.7)),glow=exp(-dz/(w0*2.6));
      vec3 sunL=vec3(dot(uSun.xy,Q),dot(uSun.xy,U),uSun.z);vec2 gs;float up=dz/sunL.z,es=wall(hp+sunL.xy*up,kr,gs),lit=smoothstep(-.6,.6,(es-tw)/(.35+dz*.05));
      if(dz>w0*3.)lit=0.;
      vec3 A=aL*(vec3(.50,.52,.46)*open*(.55+.45*sat(nn.z+.6))+SUNC*lit*sat(dot(nn,sunL))*.85);
      A+=aL*aL*vec3(2.6,1.25,.62)*glow*(filled?.12:.62)*(1.-pit);      // sunlight that has passed through the walls
      if(filled)A+=vec3(1.,.8,.6)*pow(sat(dot(nn,normalize(sunL+vec3(-rd.xy,-rd.z)))),40.)*lit*1.2;
      A=mix(A,vec3(.030,.011,.006),smoothstep(w0*2.5,w0*11.,dz));
      cl=mix(A,(EARLY*.97+.012)*(SUNC*.36+vec3(.42,.42,.38)),smoothstep(.8,7.,fum)*(h0.z>.5?.25:.8)*(1.-.75*late));
    }
    if(edge<1.){ // the cut wall and its layers
      float fw=max(fum,.012),lay=1.-smoothstep(.10,.5,fum);
      float cml=1.-smoothstep(.20-fw,.20+fw,e),s1=smoothstep(.20-fw,.20+fw,e)*(1.-smoothstep(.45-fw,.45+fw,e)),s3=smoothstep(tw-.14-fw,tw-.14+fw,e);if(h0.z>1.5){s1=0.;s3=0.;}
      vec3 A=wallA;A=mix(A,vec3(.36,.115,.05),cml*mix(.55,.85,lay));A=mix(A,vec3(.62,.31,.165),s1*.7*lay);A=mix(A,vec3(.66,.34,.18),s3*.7*lay);
      vec3 nn=vec3(0.,0.,1.);vec2 tg=vec2(-g.y,g.x);float al=dot(rel,tg);
      vec4 k1=nz(am*.045),k2=nz(am*.33+.4),k3=nz(vec2(al*1.6,e*16.)),k4=nz(am*2.1);
      A*=mix(1.,.86+.28*k1.r,.9);A*=1.+(k2.r-.5)*.30*(1.-smoothstep(.2,1.4,fum));
      float fine=1.-smoothstep(.01,.05,fum),s2=1.-max(cml,max(s1,s3));
      nn.xy+=(k2.rg-.5)*.34*(1.-smoothstep(.15,.9,fum));nn.xy+=(k4.rg-.5)*.45*(1.-smoothstep(.02,.12,fum));
      A*=1.+(k3.r-.5)*1.1*(s1+s3)*(1.-smoothstep(.015,.06,fum));nn.xy+=g*(k3.g-.5)*1.3*(s1+s3)*(1.-smoothstep(.015,.06,fum));
      A*=1.+(k4.b-.55)*.8*cml*(1.-smoothstep(.02,.1,fum));
      nn.xy+=g*.9*smoothstep(tw-.38,tw,e)*(1.-smoothstep(.1,.6,fum));   // rounded lip towards the hole
      float aoW=1.;
      if(fine>0.&&s2>0.){ // ends of the cellulose bundles, drawn beforehand from the same fibrils that take over further in
        vec2 uvF=vP*uD*1e9/${'512.'}+.5;vec4 fn=texture(tFibN,uvF),fc=texture(tFibC,uvF);nn=normalize(mix(nn,vec3(fn.xy*2.-1.,.55+.45*(fn.z*2.-1.)),s2*fine));A=mix(A,fc.rgb*fc.rgb*1.6,s2*fine*.96);aoW=mix(1.,fn.a,s2*fine);
      }
      A*=1.+(nz(vec2(e*1.15+.2,al*.012)).r-.5)*.42*s2*(1.-smoothstep(.05,.25,fum))*smoothstep(.0015,.006,fum);   // faint layers within S2
      nn=normalize(nn);vec3 nw=vec3(Q*nn.x+U*nn.y,nn.z);if(fine>0.)nw=normalize(mix(nw,vec3(nn),s2*fine));
      cw=litWood(A,nw,v,aoW,1.,.10,uNano);cw+=A*A*vec3(.8,.38,.2)*(1.-uNano);  // light inside the wall
    }
    vec3 cc=mix(cw,cl,edge);zhit=z*edge/um;
    col=mix(colR,cc,wc);
  }
  float s=zhit<0.?zhit/ray.z:0.;vec4 cp=uVP*vec4(vec3(vP,0.)+ray*s,1.);gl_FragDepth=cp.z/cp.w*.5+.5;
  o=vec4(col,1.);
}`;
  const P = prog('face', vs, fs);
  // a disc that ends in the bark, and a plain square for when the disc is larger than the picture
  const N = 128, dv = [0, 0], di = []; dv[0] = WOOD.pith[0]; dv[1] = WOOD.pith[1]; for (let i = 0; i < N; i++) { const a = i / N * TAU; dv.push(WOOD.pith[0] + Math.cos(a) * 1.76, WOOD.pith[1] + Math.sin(a) * 1.76); di.push(0, i + 1, (i + 1) % N + 1); }
  const disc = mesh([[0, 2, new Float32Array(dv)]], new Uint16Array(di)), quad = mesh([[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]], null, 4, gl.TRIANGLE_STRIP);
  const checks = new Float32Array([-2.5, 20, 1300, 5, 2.35, 60, 1050, 4, 3.3, 30, 1420, 6, -1.05, 40, 900, 3.5, 1.72, 120, 1250, 3.5, -.45, 90, 1430, 5, 4.35 - TAU, 250, 1440, 3, 1.25, 500, 1440, 2.5, .18, 700, 1450, 3]);
  return { P, draw(cam, U0, extra) {
    P.use({ ...U0, ...extra, uDir: cam.dir, uD: cam.d, uMul: cam.d > .5 ? 1 / cam.d : 5, tRing, tIdx, tTone, tCells, tMap, uChecks: checks, uShadowOn: cam.d > .05 ? 1 : 0 });
    (cam.d > .5 ? disc : quad).draw();
  } };
})();
