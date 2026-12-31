// The courier, its wood-and-canvas glider, and shared modeling tools.
const C = {
  orange:'#cb6839', russet:'#96442e', cream:'#ffdbad', pale:'#fcebcf', ink:'#271e2c',
  red:'#bf4738', cloth:'#6f2431', scarf:'#27969b', seam:'#e0ad67', gold:'#ceaa60',
  copper:'#945143', spruce:'#465c49', brass:'#b28b50', rope:'#644b48', teal:'#2d696a',
};
function ell(batch,p,s,c,mat=0,rot=[0,0,0],m=identity,mesh=ball,glow=0) {
  batch.shape(mesh,p,s,c,mat,rot,m,glow);
}
function cub(batch,p,s,c,mat=0,rot=[0,0,0],m=identity) {
  batch.shape(box,p,s,c,mat,rot,m);
}
function cyl(batch,p,s,c,mat=0,rot=[0,0,0],m=identity,mesh=tube,glow=0) {
  batch.shape(mesh,p,s,c,mat,rot,m,glow);
}
function frameEllipse(batch,center,rx,ry,depth,color,m=identity,n=20,mat=0) {
  let p=[center[0]+rx,center[1],center[2]];
  for(let i=1;i<=n;i++){
    const a=i*TAU/n, q=[center[0]+rx*cosine(a),center[1]+ry*sine(a),center[2]];
    batch.rod(p,q,depth,color,m,mat,tube);p=q;
  }
}
function hoopShape(major,minor,segments=48,sides=8) {
  return grid(segments,sides,(u,v)=>{
    const a=u*TAU,b=v*TAU,r=major+minor*cosine(b);
    return [cosine(a)*r,sine(a)*r,sine(b)*minor];
  });
}
const hoop = hoopShape(1,.024), fineHoop = hoopShape(1,.012), heavyHoop = hoopShape(1,.067,32);
const roundel = hoopShape(1,.099,22);
const leafGeo=grid(9,4,(u,v)=>{
  const w=Math.pow(Math.max(0,sine(u*PI)),.78)*(v-.5);
  return [w*1.16,u,u*(1-u)*.49+Math.abs(w)*.15];
});
const earGeo=grid(20,16,(u,v)=>{
  const a=u*TAU,t=v,r=Math.pow(Math.max(0,sine(PI*t)),.72)*(1-t*.50);
  return [cosine(a)*r,t,sine(a)*r*.48+.12*t*t];
});
const tailGeo=grid(30,24,(u,v)=>{
  const a=u*TAU,r=Math.pow(Math.max(0,sine(PI*v)),.78)*(.18+.22*v);
  return [cosine(a)*r+.19*v*v,.43*sine(v*PI*.85)+sine(a)*r,-v*1.11];
},{tint:(_p,i)=>{
  const t=Math.floor(i/31)/24;
  return lerp(rgb('#ab5130'),rgb('#fff0cc'),smooth(.66,.79,t+.021*sine(i*1.11)));
}});
const littleNose=grid(16,9,(u,v)=>{
  const a=u*TAU,b=v*PI, r=sine(b)*(1+cosine(b)*.32);
  return [cosine(a)*r,cosine(b),sine(a)*r];
});
function torso(m,t,stance){
  return mul(m,trs([0,.38,0],[1,1+.015*sine(t*2.85),1],[.06+.15*stance,0,.04*stance]));
}
function pawPosition(side,reach,raise){
  return [side*(.222-.093*reach),-.145+.246*reach+raise,.344+.198*reach];
}
function seed(batch,p,s,m,time,energy=1){
  const turn=[time*.63,.34+time*.45,time*.34];
  const sm=mul(m,trs(p,[s,s,s],turn));
  ell(batch,[0,0,0],[.72,1,.60],'#ffab45',6,[0,0,0],sm,ball, .26+energy*1.5);
  for(let i=0;i<5;i++){
    ell(batch,[0,0,0],[.046,.98,.611],'#ffdf89',9,[0,i*PI/5,0],sm,roundel,energy*.56);
  }
  return Array.from(point(m,p));
}
function fox(batch,m,t,face={}){
  const {blink=0, gaze=.0, lift=.05, ear=.0, pupils=.0, reach=0, raise=0, worry=0, scarf=1, stance=0,tilt=0}=face;
  const bm=torso(m,t,stance);
  ell(batch,[0,0,0],[.30,.37,.249],'#273c48',4,[.07,0,0],bm);
  ell(batch,[0,.15,.162],[.237,.233,.123],'#547476',4,[.12,0,0],bm);
  ell(batch,[0,.245,.017],[.261,.146,.224],C.scarf,2,[0,0,-.17],bm);
  ell(batch,[.142,.223,-.167],[.123,.10,.11],'#63b4ac',2,[.1,.2,0],bm);
  // Straps, buckle and red enamel railway pin.
  for(const d of [-1,1]){
    const a=[d*.18,.249,.111], b=[d*.118,-.22,.171];
    batch.rod(a,b,.031,'#61432c',bm,3);
    ell(batch,[d*.184,.18,.194],[.030,.030,.014],C.gold,6,[0,0,0],bm,berry);
  }
  cub(batch,[0,-.189,.218],[.21,.036,.042],'#8b5639',3,[0,0,-.08],bm);
  cub(batch,[.019,-.188,.25],[.073,.052,.017],C.gold,6,[0,0,-.08],bm);
  ell(batch,[.112,.09,.253],[.042,.043,.015],'#e47048',6,[0,0,0],bm,berry);
  for(const d of [-1,1]){
    const elbow=[d*(.30-.024*reach),-.095+.128*reach+raise*.44,.19+.075*reach];
    const paw=pawPosition(d,reach,raise);
    const shoulder=[d*.236,.144,.027];
    batch.add(ball,mul(bm,rodMatrix(shoulder,elbow,.106)), '#38535c',4);
    batch.add(ball,mul(bm,rodMatrix(elbow,paw,.089)), '#537478',4);
    ell(batch,paw,[.089,.080,.116],d===1?C.russet:C.orange,4,[-.30,0,0],bm);
    ell(batch,add(paw,[0,.018,.065]),[.073,.054,.067],C.cream,4,[.1,0,0],bm,berry);
    const foot=[d*.134,-.30-.09*stance,.127-.07*d*stance];
    ell(batch,[d*.142,-.214-.06*stance,-.023],[.127,.166,.126],'#344956',4,[-.23,0,0],bm);
    ell(batch,foot,[.117,.083,.173],'#613929',3,[.07,d*.15,0],bm);
    ell(batch,add(foot,[0,-.041,.018]),[.115,.045,.158],'#302630',0,[0,d*.15,0],bm,berry);
  }
  ell(batch,[0,.23,-.14],[.99,.83,1.02],'#ffffff',4,[.12,-.24+.23*sine(t*2.2),-.12],m,tailGeo);

  const hm=mul(m,trs([0,.913,.086],[1,1,1],[lift,gaze,.044*sine(t*2)+tilt]));
  ell(batch,[0,0,0],[.375,.345,.325],C.orange,4,[-.06,0,0],hm);
  ell(batch,[0,.132,-.097],[.361,.255,.271],'#b55734',4,[.03,0,0],hm);
  ell(batch,[0,-.156,.172],[.252,.162,.226],C.pale,4,[0,0,0],hm);
  for(const d of [-1,1]){
    ell(batch,[d*.236,-.116,.161],[.155,.138,.220],C.cream,4,[0,d*.22,d*-.08],hm);
    ell(batch,[d*.293,-.079,.040],[.131,.088,.217],C.orange,4,[.05,d*-.17,d*.17],hm);
    for(let i=0;i<3;i++){
      const pos=[d*(.279+i*.031),-.123+i*.040,.014-i*.033];
      ell(batch,pos,[.123-i*.015,.051,.099],i===0?C.cream:C.orange,4,[.1,d*.3,-d*.29],hm,berry);
    }
    const em=mul(hm,trs([d*.243,.226,-.077],[1,1,1],[.09+sine(t*3+d)*.05, d*.28, -d*(.28+ear)]));
    ell(batch,[0,0,0],[.222,.444,.190],C.russet,4,[0,0,0],em,earGeo);
    ell(batch,[0,.037,.056],[.153,.332,.114],'#a65048',4,[0,0,0],em,earGeo);
    ell(batch,[0,.060,.082],[.093,.258,.077],'#f2946f',4,[0,0,0],em,earGeo);
    ell(batch,[0,.043,.087],[.089,.120,.042],C.cream,4,[.1,0,0],em,berry);
    // Eyes sit in a shaped fur patch, with distinct iris and catchlights.
    const open=1-clamp(blink,.0,.995);
    const ep=[d*.146,.011+.015*worry,.282], em2=mul(hm,trs(ep,[1,1,1],[.020,d*.31,d*.045]));
    ell(batch,[0,.025,.003],[.124,.129,.066],'#ec965c',4,[0,0,d*.08],em2);
    ell(batch,[0,.022,.038],[.100,.097*open+.012,.038],C.ink,0,[0,0,0],em2);
    ell(batch,[0,.015,.053],[.088,.085*open+.003,.029],'#f5e4be',0,[0,0,0],em2);
    const x=clamp(pupils,-1,1)*.035-d*.011;
    ell(batch,[x,.015,.074],[.054,.078*open+.001,.021],'#98724a',6,[0,0,0],em2);
    ell(batch,[x,.014,.089],[.036,.063*open+.001,.014],'#211f28',6,[0,0,0],em2);
    ell(batch,[x-.016,.051*open,.100],[.015,.017*open+.001,.005],'#fff1d1',9,[0,0,0],em2,berry, .40);
    ell(batch,[x+.019,-.012*open,.100],[.006,.008*open+.001,.004],'#97c9b0',9,[0,0,0],em2,berry);
    ell(batch,[d*.150,.120+.027*worry,.285],[.085,.023,.034],C.russet,4,[0,d*.22,d*(.14-.5*worry)],hm,berry);
    for(let i=0;i<3;i++){
      ell(batch,[d*(.171+i*.035),-.125+.012*(i%2),.348-i*.013],[.009,.008,.006],'#99553b',4,[0,0,0],hm,berry);
    }
  }
  ell(batch,[0,-.110,.295],[.157,.093,.145],C.cream,4,[-.07,0,0],hm);
  ell(batch,[0,-.084,.419],[.062,.040,.043],C.ink,6,[0,0,0],hm,littleNose);
  ell(batch,[-.021,-.071,.446],[.014,.008,.006],'#bd9282',6,[0,0,0],hm,berry);
  for(const d of [-1,1]){
    batch.rod([0,-.154,.420],[d*.070,-.162-.021*worry,.405],.009,'#724438',hm,4);
  }
  // Flight goggles ride on the forehead, leaving the eye performance visible.
  ell(batch,[0,.183,-.083],[.359,.102,.292],'#60412b',3,[-.23,0,0],hm);
  for(const d of [-1,1]){
    const gm=mul(hm,trs([d*.145,.221,.205],[1,1,1],[-.55,d*.23,d*.11]));
    ell(batch,[0,0,0],[.123,.090,.043],C.brass,6,[0,0,0],gm);
    ell(batch,[0,0,.036],[.100,.070,.022],'#305e66',6,[0,0,0],gm);
    ell(batch,[-.024,.027,.055],[.044,.010,.004],'#a3d3c2',6,[0,0,-.34],gm,berry);
  }
  batch.rod([-.055,.213,.249],[.052,.221,.247],.027,'#6e4c36',hm,3);
  for(let strip=0;strip<2;strip++){
    let p=[.13+strip*.14,.623,-.186];
    for(let i=1;i<=11;i++){
      const u=i/11, sw=strip===0?1:.79;
      const q=[.14+strip*.105+sine(t*4.6-u*6+strip)*u*.17*scarf,
        .61+sine(t*6.9-u*9+strip)*u*.17*scarf-u*u*.21*(1-scarf),
        -.19-u*sw*(.49+.63*scarf)];
      batch.add(ball,mul(m,rodMatrix(p,q,.044+.026*sine(u*PI),.022)), i<9?'#379697':'#79b8a6',2);
      p=q;
    }
  }
  const right=pawPosition(1,reach,raise), left=pawPosition(-1,reach,raise);
  return Array.from(point(bm,add(lerp(right,left,.5),[0,.073,.059])));
}

function wingPoint(d,u,v){
  const span=.013+u*4.49, chord=mix(2.68,.43,Math.pow(u,1.55));
  const front=1.46-u*.91-Math.pow(u,3)*.99;
  const lift=1.28+u*.16+u*u*u*.52;
  return [d*span,lift+sine(v*PI)*chord*.128+sine(v*PI*3)*sine(u*9*PI)*.016,front-chord*v];
}
function wingPanel(d){
  return grid(60,27,(u,v)=>wingPoint(d,u,v),{
    flip:d<0,
    tint:(_p,i)=>{
      const u=(i%61)/60,v=Math.floor(i/61)/27;
      const band=smooth(.011,.021,v)*smooth(.011,.027,1-v);
      const tip=smooth(.91,.962,u);
      const stripe=(smooth(.64,.654,u)-smooth(.728,.742,u))*.94;
      const t=mix(1,0,band*(1-tip));
      let col=lerp(rgb('#c44a39'),rgb('#e7984e'),t*.88);
      col=lerp(col,rgb('#f7c980'),stripe);
      const mark=Math.hypot((u-.43)*3.8,(v-.49)*2.12);
      const ring=smooth(.36,.41,mark)-smooth(.49,.54,mark);
      col=lerp(col,rgb('#ffdea0'),ring*.91);
      return scale(col,.905+.095*clamp(sine(u*10*PI)*2+.7)+.045*cosine(v*19+u*8));
    },
  });
}
const wings=[wingPanel(-1),wingPanel(1)];
const hull=grid(36,25,(u,v)=>{
  const z=mix(-1.98,2.12,v), a=u*TAU;
  const s=Math.pow(Math.max(.0001,sine(v*PI)),.71);
  return [cosine(a)*(.53*s+.015),sine(a)*(.46*s+.013)-.40+.24*(v-.27)**2,z];
},{tint:(_p,i)=>{
  const u=(i%37)/36,v=Math.floor(i/37)/25;
  return lerp(rgb('#805237'),rgb('#f0ae69'),smooth(-.69,-.17,sine(u*TAU))*.81+.09*sine(v*11));
}});
const fin=grid(18,12,(u,v)=>{
  const x=(u-.5)*.14*sine(v*PI);
  return [x,.04+sine(u*PI)*v*.70,-2+u*1.33-v*.61];
});
const tailPlane=grid(30,14,(u,v)=>{
  const x=(u-.5)*2.66;
  return [x,.03+sine(v*PI)*.07,-1.04-v*1.04-Math.abs(x)*.45];
});
function glider(b,m,fold=0){
  ell(b,[0,0,0],[1,1,1],'#ffffff',3,[0,0,0],m,hull);
  ell(b,[0,-.16,2.08],[.082,.100,.150],C.brass,6,[0,0,0],m);
  ell(b,[0,-.31,1.03],[.411,.305,.820],'#b37047',3,[0,0,0],m);
  ell(b,[0,-.015,.03],[.415,.110,.506],'#69382c',3,[0,0,0],m);
  ell(b,[0,.059,.052],[.354,.072,.443],'#46312d',4,[0,0,0],m);
  cub(b,[0,.06,-.27],[.626,.12,.12],'#d18d53',3,[.02,0,0],m);
  cub(b,[0,.045,.64],[.665,.122,.31],'#794125',3,[0,0,0],m);
  cub(b,[0,.112,.67],[.579,.061,.20],'#c18a53',3,[0,0,0],m);
  b.rod([-.541,1.298,1.397],[.541,1.298,1.397],.037,'#e3af77',m,3,tube);
  b.rod([-.551,1.310,-1.249],[.551,1.310,-1.249],.021,'#e6a869',m,3,tube);
  b.rod([0,1.30,1.47],[0,1.30,-1.24],.029,'#ad6548',m,3,tube);
  frameEllipse(b,[0,-.22,2.13],.073,.096,.015,C.gold,m,16,6);
  for(let i=0;i<3;i++){
    ell(b,[(i-1)*.16,.152,.65],[.048,.019,.045],C.brass,6,[0,0,0],m,berry);
  }
  b.rod([0,.23,.57],[0,.11,.19],.035,C.gold,m,6);
  b.rod([-.238,.237,.50],[.238,.237,.50],.035,C.rope,m,3);
  for(let i=0;i<2;i++){
    const d=i===0?-1:1;
    const w=mul(m,trs([0,0,0],[1,1,1],[0,0,d*fold]));
    b.shape(wings[i],[0,0,0],[1,1,1],'#ffffff',2,[0,0,0],w);
    for(let j=0;j<11;j++){
      let u=j/11;
      b.rod(wingPoint(d,u,0),wingPoint(d,(j+1)/11,0),.035-j*.0018,'#e4a266',w,3);
      b.rod(wingPoint(d,u,1),wingPoint(d,(j+1)/11,1),.018,'#e4a266',w,3);
      let p=wingPoint(d,u,0);
      for(let k=1;k<=5;k++){
        const q=wingPoint(d,u,k/5);q[1]+=.008;
        b.rod(p,q,.009+j*.0003,'#ad593b',w,3);p=q;
      }
    }
    for(let j=1;j<16;j++){
      const u=j/16, q=wingPoint(d,u,.018);
      ell(b,add(q,[0,.014,-.006]),[.024,.014,.019],'#f6cc89',6,[0,0,0],w,berry);
    }
    b.rod([d*.42,-.21,.78],wingPoint(d,.67,.20),.023,C.rope,m,3);
    b.rod([d*.43,-.29,-.60],wingPoint(d,.47,.77),.013,C.seam,m,3);
    b.rod([d*.344,-.31,.58],wingPoint(d,.19,.06),.044,C.copper,m,3);
    b.rod([d*.293,-.34,-.64],wingPoint(d,.24,.75),.044,C.copper,m,3);
    b.rod([d*.25,-.43,.61],[d*.64,-.78,.65],.049,C.copper,m,3);
    cyl(b,[d*.64,-.78,.65],[.175,.102,.175],'#352a2c',4,[0,0,PI/2],m);
    cyl(b,[d*.701,-.78,.65],[.092,.029,.092],C.brass,6,[0,0,PI/2],m);
    for(let j=0;j<11;j++){
      const z=mix(-1.51,1.78,j/10), bulge=sine((z+1.98)/4.1*PI);
      ell(b,[d*(.53*bulge**.71+.017),-.34,z],[.017,.022,.033],C.gold,6,[0,0,0],m,berry);
    }
  }
  b.shape(tailPlane,[0,0,-.49],[1,1,1],C.red,2,[.05,0,0],m);
  b.shape(fin,[0,0,-.49],[1,1,1],'#eea552',2,[0,0,0],m);
  for(const d of [-1,1]){
    b.rod([0,.04,-1.6],[d*1.33,.04,-2.25],.029,C.gold,m,3);
    b.rod([d*1.33,.04,-2.25],[0,.04,-2.58],.016,C.gold,m,3);
  }
}
