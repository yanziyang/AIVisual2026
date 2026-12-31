// Geography, architecture, flora and reusable set dressing.
const grass=['#5c7e44','#9daa5b','#61904b','#a6ad65','#758b42','#729b53','#b2ad67'];
const moss=['#456c54','#607853','#778f5a','#92a064','#4d7c54'];
const stone=['#565d56','#686b59','#64766b','#9f9c77','#a29d87','#778479'];
const basalt=['#435457','#566866','#53626b','#777f82','#766d71'];
const pitch=['#535f53','#647359','#9a956c','#78765e'];
const chalk=['#e2c699','#d0b58d','#dbc49e','#bda882','#eacfa3','#c7b592'];
const petal=['#ffd98e','#ffe9b1','#f8af82','#fff2b3','#e6b4ad','#e9dfac'];
const sea = new Batch();
const seaPlane=grid(1,1,(u,v)=>[(u-.5)*2500,0,(v-.5)*2500],{flip:true});
sea.shape(seaPlane,[0,-.22,470],[1,1,1],'#ffffff',7);
const shoals=new Batch(), swellPlane=grid(128,144,(u,v)=>[(u-.5)*214,0,(v-.5)*279],{flip:true});
shoals.shape(swellPlane,[0,-.218,274],[1,1,1],'#ffffff',12);

function fieldNoise(x,z){
  return sine(x*1.27+z*.54)*cosine(z*.77-x*.43)*.39+
    sine(x*.27-z*.24)*cosine(z*.36+x*.09)*.72+
    sine(x*.071+z*.12)*sine(z*.17-x*.17)*1.11;
}
function landForm(b, spec){
  const {x=0,z,rx,rz,y,base=-6,seed:family=1,relief=1.5, ridge=0, palette=grass, walls=stone}=spec;
  function outline(theta){
    return 1+.071*sine(theta*3+family)+.067*cosine(theta*5-family*1.71)+.032*sine(theta*11+family*.22);
  }
  function surface(px,pz,r){
    const u=(px-x)/rx,v=(pz-z)/rz;
    return y+fieldNoise(px*.69+family,pz*.57)*relief*(.45+r*.55)+
      (1-r*r)*ridge*(.64+.36*sine(v*4-u*2.2+family))-.83*smooth(.65,1,r);
  }
  const top=(u,v)=>{
    const a=u*TAU, r=v, h=outline(a);
    const px=x+cosine(a)*rx*r*h,pz=z+sine(a)*rz*r*h;
    return [px,surface(px,pz,r),pz];
  };
  const cliff=(u,v)=>{
    const a=u*TAU, [px,py,pz]=top(u,1);
    const crags=1+.081*sine(a*29+family)+.048*cosine(a*47-family);
    const bulge=mix(1.05,.79,v)+.078*sine(v*PI*4+a*7);
    const slant=lerp([x-2,base,z+1],[x,y,z],v);
    const k=mix(1,crags,sine(v*PI*.92))*(mix(bulge,1,smooth(.65,1,v)));
    return [slant[0]+(px-x)*k,mix(base,py,v)+sine(v*TAU)*cosine(a*13)*relief,slant[2]+(pz-z)*k];
  };
  function tints(p, rockFace=false){
    const [px,py,pz]=p;
    const f=clamp(.44+fieldNoise(px*.24,pz*.26)*.32), speckle=.90+.10*cosine(px*8.4+pz*9.22);
    if(rockFace){
      const folded=sine(py*1.83+px*.23+pz*.072)+.62*sine(py*.84-pz*.3)+fieldNoise(px*.23,pz*.27);
      const idx=Math.round(clamp(.51+folded*.17)*(walls.length-1));
      return scale(lerp(rgb(walls[0]),rgb(walls[idx]),.88),.75+.34*speckle+.24*smooth(base,y,py));
    }
    const k=Math.min(palette.length-2,Math.floor(f*(palette.length-1)));
    return scale(lerp(rgb(palette[k]),rgb(palette[k+1]),f*(palette.length-1)-k),speckle+.07);
  }
  b.shape(grid(127,31,top,{tint:p=>tints(p)}),[0,0,0],[1,1,1],'#ffffff',10);
  b.shape(grid(127,25,cliff,{flip:true,tint:p=>tints(p,true)}),[0,0,0],[1,1,1],'#ffffff',1);
  if(base<-.24){
    const beach=(u,v)=>{
      const a=u*TAU, [,topY]=top(u,1), h=clamp((-.22-base)/(topY-base),0,1);
      const q=cliff(u,h), d=mix(-1.5,2.9+.44*relief,v);
      return [q[0]+cosine(a)*d,-.197,q[2]+sine(a)*d];
    };
    const foam=grid(126,6,beach,{tint:(_p,i)=>[1-Math.floor(i/127)/6,1,1]});
    b.shape(foam,[0,0,0],[1,1,1],'#ffffff',11);
  }
  return {
    at:(px,pz)=>{const a=Math.atan2((pz-z)/rz,(px-x)/rx);const r=Math.hypot((px-x)/rx,(pz-z)/rz)/outline(a);return r<.997?surface(px,pz,r):NaN;},
    spec,
  };
}
function firShape(flavor){
  const random=rng(33+flavor), batch=[];
  for(let k=0;k<6;k++){
    const y=.24+k*.124, wide=(1-y)*(.46+.14*random());
    const form=(u,v)=>{
      const a=u*TAU+randomJitter(k), wing=1+.16*sine(a*5+k)+.137*cosine(a*8-k);
      const radius=wide*(1-.93*v)*wing*(.7+.3*sine(clamp(v+.14)*PI));
      return [cosine(a)*radius,y+v*.28-.046*cosine(a*5+k)*(1-v),sine(a)*radius];
    };
    const tint=p=>lerp(rgb('#213f39'),rgb(flavor%2?'#81a269':'#7b9262'),clamp((p[1]-.19)*.98+.17*sine(p[0]*55+p[2]*37)));
    batch.push(grid(21,5,form,{flip:true,tint}));
  }
  return mergeMeshes(batch);
}
const randomJitter=n=>n*1.81;
const firs=[firShape(0),firShape(1),firShape(2)];
function pine(b, x,y,z,h, r){
  const lean=range(r,-.12,.12), yaw=r()*TAU;
  b.rod([x,y,z],[x+lean*h,y+.69*h,z],.026*h,'#634d3a',identity,3);
  const shift=range(r,.78,1.22);
  ell(b,[x,y,z],[h*shift,h,h*shift],choose(r,['#e0ecb1','#a2be9b','#b2ceae','#c8d7a0','#afd0b4']),0,[0,yaw,lean],identity,choose(r,firs));
}
function broadleaf(b,p,h,r,style=0){
  const [x,y,z]=p,m=trs(p,[h,h,h],[0,r()*TAU,0]);
  const twigColor=style?'#79604a':'#624638';
  const foliage=style?['#bec77b','#afbb66','#d2cb7b','#d7b08c','#8ca461']:['#789653','#8b9f51','#a5ac69','#8d984b','#68925d'];
  const k=range(r,-.16,.16);
  b.rod([0,0,0],[k,.80,.007],.050,twigColor,m,3);
  for(let i=0;i<9;i++){
    const a=i*2.399,y=range(r,.53,1.04), l=range(r,.13,.37)*sine(PI*(y-.27));
    const q=[sine(a)*l+k,y,cosine(a)*l];
    b.rod([k*.5,.23+y*.34,0],q,range(r,.016,.028),twigColor,m,3);
    const w=range(r,.16,.253);
    ell(b,q,[w,w*.66,w],choose(r,foliage),10,[0,a,.12],m,rock);
    for(let j=0;j<7;j++){
      const u=a+j*1.74, d=w*range(r,.38,.89), l=range(r,.52,.88);
      ell(b,add(q,[cosine(u)*d,range(r,.034,.17),sine(u)*d]),[w*l,w*range(r,.40,.62),w*l*.84],choose(r,foliage),10,[.12,u,.08],m,berry);
    }
  }
}
const blade=grid(3,8,(u,v)=>[(u-.5)*(.11*(1-v)+.005),v,.58*(v*v)],{flip:true});
function blades(b,x,y,z,r,s=1,col=grass,n=5){
  for(let j=0;j<n;j++){
    const a=r()*TAU,h=range(r,.24,.64)*s, w=range(r,.8,1.5);
    b.shape(blade,[x+range(r,-.15,.15)*s,y-.03,z+range(r,-.15,.15)*s],[h*w,h,h],choose(r,col),13,[range(r,-.25,.3),a,range(r,-.19,.18)]);
  }
}
function bloom(b,p,s,yaw,pigment,state=1,glow=0){
  const m=trs(p,[s,s,s],[.15*sine(yaw*3),yaw,.10*cosine(yaw)]);
  const h=state*.49+.18;
  b.rod([0,0,0],[.055,h,.06],.022,'#729d53',m,0);
  for(let i=0;i<3;i++){
    b.shape(leafGeo,[.03,.11+i*.07,.016],[.34,.25,.28],i===1?'#9eae5f':'#6a9347',0,[.3,2.18*i, i%2?-1.17:1.11],m);
  }
  const core=[.055,h,.06];
  ell(b,core,[.094,.084,.089],'#ffae45',0,[0,0,0],m,berry,glow*.44);
  for(let i=0;i<6;i++){
    const a=i*TAU/6,d=.14*state+.026;
    const pm=mul(m,trs(core,[1,1,1],[0,a,0]));
    ell(b,[0,.032+.09*(1-state),d],[.089,.032+.021*(1-state),.155*state+.022],pigment,0,[.27+(1-state),0,0],pm,berry,glow);
    if(state>.8){
      ell(b,[0,.048,.142],[.028,.012,.090],'#ffb955',0,[.18,0,0],pm,berry,glow*.3);
    }
  }
}
function paths(b,ribbon,width,tint,surface){
  const side=u=>{
    const a=ribbon(clamp(u-.0001)),c=ribbon(clamp(u+.0001));
    return unit([c[2]-a[2],0,-c[0]+a[0]]);
  };
  const p=(u,v)=>{
    const q=add(ribbon(u),scale(side(u),(v-.5)*width*(.96+.11*sine(u*91))));
    const y=surface(q[0],q[2]);
    q[1]=Number.isFinite(y)?y+.115:q[1];return q;
  };
  b.shape(grid(144,7,p,{flip:true,
    tint:(p,i)=>{
      const e=Math.floor(i/145)/7;
      return scale([1,1,1],.85+.15*sine(e*PI)+.08*fieldNoise(p[0],p[2]));
    },
  }),[0,0,0],[1,1,1],tint,1);
}
const roofSlope=grid(20,10,(u,v)=>[u-.5,.59*(1-v)-.066*v*v,v],{flip:true});
const gable=faces([[[-.5,.792,.5],[.5,.792,.5],[0,1.24,.5]],[[.5,.792,-.5],[-.5,.792,-.5],[0,1.24,-.5]]]);
function cottage(b,p,w,h,d,yaw,r,style=0) {
  const [x,y,z]=p, m=trs([x,y,z],[w,h,d],[0,yaw,0]);
  const wall=choose(r,chalk), roof=choose(r,['#995a44','#b36247','#c07650','#965249','#5b6860','#627564']);
  const trim=style===1?'#336060':'#6a4940';
  cub(b,[0,.39,0],[1,.81,1],wall,1,[0,0,0],m);
  cub(b,[0,-.115,0],[1.05,.42,1.06],'#898372',1,[0,0,0],m);
  b.shape(gable,[0,0,0],[1,1,1],wall,1,[0,0,0],m);
  for(const side of [-1,1]){
    const rm=mul(m,trs([0,.735,0],[1,1,1],[0,side*PI*.5,0]));
    b.shape(roofSlope,[0,.06,0],[1.2,.83,.61],roof,1,[0,0,0],rm);
    for(let row=0;row<5;row++){
      const v=(row+.45)/5;
      const fy=.795+.83*(.59*(1-v)-.066*v*v);
      for(let col=0;col<12;col++){
        const za=-.565+(col+(row%2)*.44)*.097;
        const shade=scale(rgb(roof),range(r,.76,1.24));
        cub(b,[side*.61*v,fy+.010,za],[.139,.019,.086],shade,1,[0,0,-side*.77],m);
      }
    }
    b.rod([side*.604,.737,-.616],[side*.604,.737,.616],.025,trim,m,3);
    const windowX=side*.508;
    for(let j=0;j<2;j++){
      const z0=(j-.5)*.46;
      cub(b,[windowX,.49,z0],[.044,.27,.29],trim,3,[0,0,0],m);
      cub(b,[windowX+side*.027,.50,z0],[.017,.191,.198],'#39474b',0,[0,0,0],m);
      cub(b,[windowX+side*.039,.528,z0],[.012,.147,.169],style?'#dcaa64':'#80918c',0,[0,0,0],m);
      cub(b,[windowX+side*.042,.50,z0],[.014,.23,.026],trim,3,[0,0,0],m);
      cub(b,[windowX+side*.042,.50,z0],[.014,.019,.20],trim,3,[0,0,0],m);
      cub(b,[windowX+side*.024,.36,z0],[.086,.037,.34],'#bb9f76',1,[0,0,0],m);
    }
  }
  b.rod([0,1.291,-.637],[0,1.291,.637],.033,roof,m,1);
  cub(b,[.123,1.114,-.22],[.13,.37,.174],'#a0826b',1,[0,0,0],m);
  cub(b,[.123,1.305,-.22],[.177,.06,.217],'#bf9a72',1,[0,0,0],m);
  cub(b,[-.045,.243,.518],[.273,.47,.056],trim,3,[0,0,0],m);
  cub(b,[-.040,.224,.549],[.217,.418,.034],style===1?'#6a8971':'#8d6550',3,[0,0,0],m);
  cub(b,[.031,.23,.575],[.021,.029,.020],C.gold,6,[0,0,0],m);
  cub(b,[-.05,.021,.596],[.342,.064,.247],'#a99679',1,[0,0,0],m);
  for(const xx of [-.339,.306]){
    cub(b,[xx,.526,.511],[.214,.223,.052],trim,3,[0,0,0],m);
    cub(b,[xx,.527,.542],[.150,.174,.018],'#aeb5a1',0,[0,0,0],m);
    cub(b,[xx,.536,.554],[.026,.180,.023],trim,3,[0,0,0],m);
    cub(b,[xx,.535,.554],[.155,.018,.023],trim,3,[0,0,0],m);
  }
  for(const dz of [-.509,.509]){
    cub(b,[0,.743,dz],[1.03,.039,.047],trim,3,[0,0,0],m);
    for(const dx of [-.463,.463]){
      cub(b,[dx,.407,dz],[.053,.79,.049],trim,3,[0,0,0],m);
      b.rod([dx,.474,dz],[dx*.49,.729,dz],.018,trim,m,3);
    }
  }
  if(style===1){
    // Open awning, canvas, crates and workshop hardware surround the launch yard.
    const shade=grid(12,8,(u,v)=>[mix(-.52,.52,u),.60-.15*v+.025*sine(u*TAU*5),.51+v*.48],{flip:true});
    b.shape(shade,[0,0,0],[1,1,1],'#9e5350',2,[0,0,0],m);
    for(const dx of [-.477,.477]){
      b.rod([dx,.02,.976],[dx,.489,.976],.023,trim,m,3);
      b.rod([dx,.489,.976],[dx,.62,.51],.017,trim,m,3);
    }
    for(let i=0;i<5;i++){
      const k=trs([range(r,-.32,.33),.07+.04*(i%2),range(r,.64,.85)],[.134,.14,.161],[0,r()*.7,0]);
      cub(b,[0,0,0],[1,1,1],'#9c6944',3,[0,0,0],mul(m,k));
      cub(b,[0,0,.505],[.78,.09,.035],'#c79460',3,[0,0,.48],mul(m,k));
    }
  }
}
function stoneFence(b,p,q,r){
  const length=Math.hypot(...sub(p,q)), n=Math.max(1,Math.floor(length/.64));
  for(let i=0;i<n;i++){
    for(let j=0;j<2;j++){
      const k=(i+.19+j*.37)/n, a=lerp(p,q,k);
      ell(b,add(a,[range(r,-.07,.07),.11+j*.25,range(r,-.07,.07)]),[.41,.183,.34],choose(r,stone),1,[r(),r(),r()],identity,rock);
    }
  }
}
function spruceScatter(b,terrain,n,r,mask=()=>true,height=[1.2,6]){
  const {x=0,z,rx,rz}=terrain.spec;
  for(let i=0;i<n;i++){
    const a=r()*TAU,rad=Math.sqrt(r())*.98;
    const xx=x+cosine(a)*rx*rad, zz=z+sine(a)*rz*rad, yy=terrain.at(xx,zz);
    if(Number.isFinite(yy)&&mask(xx,zz,yy)) pine(b,xx,yy,zz,range(r,...height),r);
  }
}
const ambient = new Batch(), ground = new Batch(), village = new Batch(), reef = new Batch(),
  stormSet = new Batch(), finale = new Batch(), showFlowers = new Batch(), horizonMountains = new Batch(), mist = new Batch();
const finaleLocations = [];

function buildHeadland(){
  const r=rng(316);
  const main=landForm(ground,{z:-11,rx:35,rz:37,y:7.1,relief:.55,ridge:1,seed:2});
  const ridge=landForm(ground,{x:-54,z:-11,rx:36,rz:61,y:10.9,relief:1.8,ridge:15,seed:3,palette:moss});
  const trail=(u)=>{const z=mix(-29,23,u),x=-.6+1.61*sine(u*PI+.17);return [x,main.at(x,z)+.045,z];};
  paths(ground,trail,2.49,'#c1a278',main.at);
  for(let i=0;i<10;i++){
    const x=i<5?-12-(i%3)*2.4:11+(i%3)*4,z=-9+(i%5)*8.1;
    const yy=main.at(x,z);
    if(Number.isFinite(yy)){
      cottage(ground,[x,yy,z],i===0?7.3:range(r,3.6,5.5),range(r,2.4,3.6),range(r,3.5,5.1),i===0?-.29:range(r,-1.2,1.2),r,i===0?1:0);
    }
  }
  for(const [x,z] of [[-5.4,-8.8],[6.7,-4],[11.5,1],[-7,-25],[18,-16],[-22,-11],[14,17],[-21,14],[22,4],[-12,-18],[-4,12]]){
    const y=main.at(x,z);
    if(Number.isFinite(y)) broadleaf(ground,[x,y,z],range(r,2,4.8),r);
  }
  spruceScatter(ground,ridge,115,r,()=>true,[3.0,8.7]);
  spruceScatter(ground,main,45,r,(x,z)=>Math.abs(x)>13&&z<-7,[2.4,5.4]);
  for(let i=0;i<2900;i++){
    const x=range(r,-29,29), z=range(r,-35,27), y=main.at(x,z);
    if(!Number.isFinite(y)||Math.abs(x-1.0)<1.55) continue;
    const near=Math.abs(x)<8;
    if(!near&&r()<.32) continue;
    blades(ground,x,y,z,r,range(r,.5,near?1.34:2.2),grass,near?3:5);
    if(r()<(near?.28:.10)) bloom(ground,[x,y,z],range(r,.21,.64),r()*TAU,choose(r,petal));
  }
  for(let i=0;i<1050;i++){
    const x=range(r,-9.0,7.4),z=range(r,-13,-1.8),y=main.at(x,z);
    if(Math.abs(x-.4)<1.60) continue;
    blades(ground,x,y,z,r,range(r,.49,1.16),grass,3);
    if(i%12===0)bloom(ground,[x,y,z],range(r,.32,.94),r()*TAU,choose(r,petal));
  }
  for(let i=0;i<62;i++){
    const z=range(r,-25,24),x=range(r,-23,24),y=main.at(x,z);
    if(Number.isFinite(y)&&Math.abs(x)>2.8){
      ell(ground,[x,y,z],[range(r,.28,1.05),range(r,.15,.32),range(r,.26,.88)],choose(r,stone),1,[0,r()*TAU,0],identity,rock);
    }
  }
  for(const d of [-1,1]){
    const z=3.6, x=d*4.2;
    stoneFence(ground,[x,main.at(x,z),z],[d*16,main.at(d*16,z+2),z+2],r);
  }
  // Cloth wind indicator and a workshop noticeboard.
  const pole=[-5.9,main.at(-5.9,2),2];
  ground.rod(pole,add(pole,[0,4.24,0]),.052,'#87634c',identity,3,tube);
  const board=[-3.8,main.at(-3.8,-7.0)+.98,-7.0], bm=trs(board,[1,1,1],[0,.15,0]);
  cub(ground,[0,-.49,0],[.095,1.15,.102],'#644936',3,[0,0,0],bm);
  cub(ground,[0,.02,.015],[.82,.34,.102],'#b9905a',3,[0,0,.034],bm);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    ell(ground,[.15*cosine(a),.03+.103*sine(a),.077],[.012,.012,.01],'#ead5a0',0,[0,0,0],bm,berry);
  }
  return {main,pole};
}

function buildVillage(){
  const r=rng(426);
  const coast=landForm(village,{x:-30,z:111,rx:49,rz:71,y:8.1,relief:1.73,ridge:8.2,seed:13});
  const farther=landForm(village,{x:-91,z:131,rx:64,rz:71,y:11.2,relief:2.4,ridge:34,seed:4,palette:moss,walls:basalt});
  const pasture=landForm(village,{x:40,z:137,rx:24,rz:35,y:6.1,relief:.9,ridge:5.0,seed:27});
  for(const t of [coast,pasture]){
    const s=t.spec;
    for(let i=0;i<31;i++){
      const x=range(r,s.x-s.rx*.71,s.x+s.rx*.72),z=range(r,s.z-s.rz*.71,s.z+s.rz*.74);
      const y=t.at(x,z);
      if(Number.isFinite(y)&&Math.abs(x)>5){
        cottage(village,[x,y-.28,z],range(r,3.0,5.1),range(r,2.3,3.9),range(r,3.4,6.2),range(r,-.42,.82),r,i%13===0?1:0);
        if(i%2===0) broadleaf(village,[x+3.3,y,z+1.2],range(r,2.2,4.6),r,1);
      }
    }
    for(let i=0;i<460;i++){
      const x=range(r,s.x-s.rx,s.x+s.rx),z=range(r,s.z-s.rz,s.z+s.rz), y=t.at(x,z);
      if(Number.isFinite(y)) blades(village,x,y,z,r,range(r,1.0,2.5),grass,4);
    }
  }
  spruceScatter(village,farther,164,r,()=>true,[4,12]);
  spruceScatter(village,coast,76,r,(x,z)=>x<-45||z>144,[3.3,6.9]);
  spruceScatter(village,pasture,63,r,(x,z)=>x>52||z>153,[2.1,5.9]);
  const m=trs([13,coast.at(13,114),114],[1,1,1],[0,-.29,0]);
  if(Number.isFinite(m[13])){
    cyl(village,[0,2.9,0],[2.37,6.35,2.37],'#d1bf98',1,[0,0,0],m,twig);
    cyl(village,[0,6.44,0],[2.35,2.77,2.35],'#915b48',1,[0,0,0],m,cone);
    cub(village,[0,.99,2.19],[.86,1.9,.133],'#775641',3,[0,0,0],m);
    cyl(village,[0,5.72,2.36],[.268,.61,.268],'#735344',3,[PI/2,0,0],m);
  }
  return m;
}
function windmill(b,m,t){
  if(!Number.isFinite(m[13]))return;
  const center=mul(m,trs([0,5.72,2.44],[1,1,1],[0,0,t*.49]));
  for(let i=0;i<4;i++){
    const blade=mul(center,trs([0,0,0],[1,1,1],[0,0,i*PI*.5]));
    b.rod([0,.08,0],[0,4.1,0],.099,'#754c38',blade,3);
    cub(b,[.41,2.60,0],[.82,2.54,.058],'#e7d2a5',2,[0,0,0],blade);
    for(let j=0;j<7;j++)b.rod([.012,1.3+j*.41,.06],[.837,1.3+j*.41,.06],.028,'#9e704f',blade,3);
    b.rod([.82,1.29,.023],[.82,3.90,.023],.035,'#79573f',blade,3);
  }
}

const crag=grid(23,26,(u,v)=>{
  const a=u*TAU, h=v, b=(1.05-.77*h)*(.9+.13*cosine(a*3+2.7*h)+.11*sine(a*7-h*9)+.08*cosine(a*11));
  return [b*cosine(a)+h*h*.38,h,b*sine(a)-.35*h*h+.022*sine(TAU*h*6+a*6)];
},{flip:true,tint:p=>scale(lerp(rgb('#6d706a'),rgb('#bec0a2'),clamp(.46+fieldNoise(p[0]*17,p[1]*9+p[2]*17)*.26)),.79+.21*p[1])});
function spire(b,x,z,height,width,zwidth,r,base=-1,pigment='#9fa99a'){
  const yaw=r()*TAU, m=trs([x,base,z],[width,height,zwidth],[range(r,-.19,.19),yaw,range(r,-.18,.18)]);
  b.shape(crag,[0,0,0],[1,1,1],pigment,1,[0,0,0],m);
  for(let j=0;j<6;j++){
    const a=r()*TAU,d=range(r,.55,1.0);
    ell(b,[cosine(a)*d,range(r,.035,.27),sine(a)*d],[range(r,.19,.45),range(r,.10,.26),range(r,.19,.44)],choose(r,basalt),1,[r()*.30,r()*TAU,r()*.3],m,rock);
  }
}
function arch(b,p,rx,ry,thick,depth,yaw,r,col='#9ba28e'){
  const m=trs(p,[1,1,1],[0,yaw,0]);
  const archRock=grid(88,28,(u,v)=>{
    const a=mix(-.16,PI+.15,u),b=v*TAU;
    const w=1+.15*sine(a*16+b*3)+.13*cosine(a*23+b*5)+.09*sine(b*7);
    return [
      cos(a)*(rx+thick*cosine(b)*w)+.32*sine(a*12),
      sine(a)*(ry+thick*cosine(b)*w)+.39*sine(a*11),
      sine(b)*depth*w+.70*sine(a*4),
    ];
  },{tint:p=>scale(lerp(rgb('#526762'),rgb('#b0b19a'),clamp(.58+.27*fieldNoise(p[0]*.42,p[1]*.84+p[2]*.58))),.82+.18*sine(p[1]*2.12+p[2]*.46))});
  b.shape(archRock,[0,0,0],[1,1,1],col,1,[0,0,0],m);
  for(const d of [-1,1]){
    for(let i=0;i<12;i++){
      ell(b,[d*(rx+range(r,-thick*.65,thick*.7)),range(r,-1.1,ry*.15),range(r,-depth*.86,depth*.86)],
        [range(r,.5,2.9),range(r,.75,3.4),range(r,.60,3.1)],choose(r,basalt),1,[0,r()*TAU,r()],m,rock);
    }
  }
}
const cos=cosine;
function buildReef(){
  const r=rng(52);
  for(const [x,z,rx,rz,y] of [[-77,238,38,54,10],[53,253,29,32,6],[-35,310,20,32,17],[40,349,21,33,12],[-66,416,33,66,15],[45,451,19,38,11]]){
    const island=landForm(reef,{x,z,rx,rz,y,relief:1.5,ridge:6.2,seed:r()*22,palette:moss,walls:basalt});
    spruceScatter(reef,island,37,r,()=>true,[2.5,8.0]);
  }
  for(let i=0;i<38;i++){
    const d=i%2?-1:1,z=range(r,230,485),x=d*range(r,15,71);
    spire(reef,x,z,range(r,2,12),range(r,1.7,6.6),range(r,2.4,6.8),r);
  }
  arch(reef,[10,1.1,334],13.7,16.6,2.1,3.15,-.29,r);
  arch(reef,[-2,1,401],21.6,24.3,2.89,4.1,.15,r,'#a3b2a2');
  arch(reef,[7.7,1,445],20.4,25.0,3.07,4.04,-.30,r);
  for(let i=0;i<50;i++){
    const z=range(r,232,485),x=range(r,-76,76);
    if(Math.abs(x)>8) ell(reef,[x,-.075,z],[range(r,.4,1.2),.05,range(r,.7,2.6)],'#6caaa1',9,[0,r()*TAU,0],identity,berry);
  }
}
function buildStorm(){
  const r=rng(662);
  for(let i=0;i<11;i++){
    const z=488+i*23.7;
    const bend=4.2*sine(i*.76);
    for(const d of [-1,1]){
      // Reserve space for the wings, the travelling cameras and the approach to each arch.
      const x=bend+d*(32.0+3.5*sine(i*1.52+d)+range(r,0,7.3));
      spire(stormSet,x,z,range(r,33,74),range(r,8.4,12.2),range(r,13,24),r,-3,'#8ca1ab');
      spire(stormSet,x+d*range(r,19,44),z+range(r,-8,13),range(r,42,94),range(r,14,26),range(r,19,34),r,-4,'#7895a4');
      spire(stormSet,bend+d*range(r,13.8,22.2),z+range(r,-6,14),range(r,3,9.2),range(r,1.4,4.2),range(r,2.5,6.8),r,-1,'#7d9b9f');
    }
  }
  arch(stormSet,[1,2,610],22.9,38.7,4.7,8.7,.12,r,'#89969e');
  arch(stormSet,[-6,2,655],23.9,46.4,4.0,6.5,-.14,r,'#8da7aa');
}

const pedestal=[.95,38.33,890.0];
const finalMeadowY=37.77;
const towerCenter=[-10.5,36.71,905.5];
function tower(b,p,r){
  const m=trs(p,[1,1,1],[0,.23,0]);
  cyl(b,[0,.25,0],[4.10,.49,4.10],'#777667',1,[0,0,0],m,twig);
  cyl(b,[0,.70,0],[3.72,.53,3.72],'#ae9d7a',1,[0,0,0],m,twig);
  cyl(b,[0,7.18,0],[2.83,13.4,2.83],'#c9b799',1,[0,0,0],m,twig);
  for(let row=0;row<14;row++){
    const y=1.15+row*.865, rad=mix(2.79,2.11,row/15);
    for(let i=0;i<18;i++){
      const a=(i+(row%2)*.47)*TAU/18;
      if(i%6===2&&row>2&&row%5<3) continue;
      cub(b,[sine(a)*rad,y,cosine(a)*rad],[rad*.31,.79,.235],choose(r,chalk),1,[0,a,0],m);
    }
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8, sm=mul(m,trs([0,0,0],[1,1,1],[0,a,0]));
    b.rod([0,1.2,2.80],[0,13.04,2.075],.069,'#e1c598',sm,1);
    if(i%2===0){
      for(const y of [4.45,9.28]){
        const z=2.78-y*.041;
        cub(b,[0,y,z],[.696,1.34,.215],'#9f825a',1,[0,0,0],sm);
        cub(b,[0,y,z+.12],[.476,1.15,.11],'#494d4c',0,[0,0,0],sm);
        ell(b,[0,y+.53,z+.137],[.237,.239,.06],'#494d4c',0,[0,0,0],sm);
        for(const dx of [-.114,.113]) cub(b,[dx,y,z+.196],[.032,1.12,.022],'#bc9862',6,[0,0,0],sm);
      }
    }
  }
  const y=13.22;
  for(const [offset,rx,hh,c] of [[-.9,2.72,.36,'#9e8364'],[-.48,3.26,.38,'#dbc190'],[0,3.21,.40,'#e2c49a'],[2.85,2.63,.25,'#a3865e'],[3.09,2.59,.20,'#cba971']]){
    cyl(b,[0,y+offset,0],[rx,hh,rx],c,1,[0,0,0],m);
  }
  cyl(b,[0,y+4.1,0],[2.84,2.20,2.84],'#946754',1,[0,0,0],m,cone);
  cyl(b,[0,y+4.9,0],[.22,1.4,.22],'#bf9b59',6,[0,0,0],m,twig);
  ell(b,[0,y+5.62,0],[.26,.29,.26],C.brass,6,[0,0,0],m);
  for(let i=0;i<14;i++){
    const a=i*TAU/14, x=cosine(a)*2.29,z=sine(a)*2.29;
    b.rod([x,y+.2,z],[x,y+2.78,z],.074,'#b79162',m,6,tube);
    const q=[cosine(a+TAU/14)*3.0,sine(a+TAU/14)*3.0];
    b.rod([cosine(a)*3.0,y+1.19,sine(a)*3.0],[q[0],y+1.19,q[1]],.062,'#956d50',m,6);
    b.rod([cosine(a)*3.0,y+.18,sine(a)*3.0],[cosine(a)*3.0,y+1.19,sine(a)*3.0],.043,'#b58d60',m,6);
  }
  cyl(b,[0,y+.49,0],[.71,.91,.71],'#96764d',6,[0,0,0],m,twig);
  for(const shift of [-1,1]){
    const wm=mul(m,trs([shift*2.08,y+.95,2.03],[1,1,1],[0,shift*.53,0]));
    b.shape(hoop,[0,0,0],[1.18,1.18,1.18],'#c5a56c',6,[0,0,0],wm);
    b.shape(fineHoop,[0,0,0],[1.12,1.12,1.12],'#ac7958',6,[.7,0,0],wm);
  }
}
function buildFinale(){
  const r=rng(5288);
  const f=landForm(finale,{x:-5,z:892,rx:38,rz:49,y:finalMeadowY,base:2,seed:6,relief:.58,ridge:0,palette:['#687c57','#57735f','#8c9860','#537960','#6e895f'],walls:['#5b5659','#625b5d','#776e66','#8d7d6d','#a0927d']});
  tower(finale,towerCenter,r);
  for(const [x,z] of [[-18,882],[18,897],[13,918],[-29,906],[-16,868],[15,884],[-27,878],[4,920],[-20,919],[24,874]]){
    const y=f.at(x,z);
    if(Number.isFinite(y)) broadleaf(finale,[x,y,z],range(r,3.04,6.65),r,1);
  }
  for(const [x,z,rx,rz,y,family] of [
    [-64,920,20,29,23,11],[58,921,27,39,27,16],[-85,974,29,47,38,41],
    [86,993,37,38,37,24],[7,1000,25,29,16,4],[-39,829,16,23,20,22],[48,855,17,26,17,31],
  ]){
    const islet=landForm(finale,{x,z,rx,rz,y,base:-3,seed:family,ridge:3.1,palette:moss,walls:basalt});
    spruceScatter(finale,islet,44,r,()=>true,[2.5,8.2]);
  }
  const pathCenter=u=>{const z=mix(864,923,u),x=-1.7+2.11*sine(u*4.1);return [x,f.at(x,z)+.059,z];};
  paths(finale,pathCenter,1.77,'#b09a74',f.at);
  const [x,y,z]=pedestal, pm=trs([x,y,z],[1,1,1],[0,-.2,0]);
  cyl(finale,[0,-.39,0],[.54,.40,.54],'#938465',1,[0,0,0],pm,twig);
  cyl(finale,[0,-.19,0],[.458,.25,.458],'#beaa7d',1,[0,0,0],pm);
  cyl(finale,[0,.08,0],[.351,.577,.351],'#687873',1,[0,0,0],pm,twig);
  cyl(finale,[0,.39,0],[.442,.107,.442],'#ba9b63',6,[0,0,0],pm);
  cyl(finale,[0,.458,0],[.53,.080,.53],'#837353',6,[0,0,0],pm);
  bShapeRing(finale,[0,.501,0],.389,C.brass,pm);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    cyl(finale,[cosine(a)*.429,.509,sine(a)*.429],[.032,.046,.032],'#dec281',6,[0,0,0],pm);
  }
  for(let i=0;i<2850;i++){
    const x=range(r,-40,32),z=range(r,851,930),y=f.at(x,z);
    const path=pathCenter(clamp((z-864)/59))[0];
    if(!Number.isFinite(y)||Math.abs(x-path)<1.25||Math.hypot(x-pedestal[0],z-pedestal[2])<.87) continue;
    blades(finale,x,y,z,r,range(r,.7,1.9),moss,3);
    if(r()<.32){
      const s=range(r,.34,1.21),a=r()*TAU;
      finaleLocations.push({p:[x,y,z],s,a,c:choose(r,petal),range:Math.hypot(x-pedestal[0],z-pedestal[2])});
    }
  }
  for(let i=0;i<125;i++){
    const a=r()*TAU,rr=range(r,1.17,10.35),x=pedestal[0]+cosine(a)*rr,z=pedestal[2]+sine(a)*rr,y=f.at(x,z);
    if(Number.isFinite(y)&&Math.abs(x+.31)>.82){
      finaleLocations.push({p:[x,y,z],s:range(r,.35,.79),a:r()*TAU,c:choose(r,petal),range:rr});
    }
  }
  for(const f of finaleLocations){
    bloom(showFlowers,f.p,f.s,f.a,f.c,1,.61);
    if(f.range>1.8&&f.range<13.5&&f.a<3.4) bloom(finale,f.p,f.s*.79,f.a,scale(rgb(f.c),.56),.17,0);
  }
  for(let i=0;i<18;i++){
    const x=(i%2?-1:1)*range(r,47,142),z=range(r,901,1080),y=range(r,11,38);
    for(let j=0;j<7;j++){
      const w=range(r,7,22), d=range(r,9,52), a=j*2.399;
      ell(mist,[x+cosine(a)*d,y+range(r,-3,3),z+sine(a)*d*.56],
        [w*1.44,w*.28,w*.78],scale(rgb('#e0bec2'),range(r,.70,.97)),8,[0,a,0],identity,rock);
    }
  }
  return f;
}
function bShapeRing(b,p,r,c,m){
  b.shape(heavyHoop,p,[r,r,r],c,6,[PI*.5,0,0],m);
}
function buildDistance(){
  const r=rng(671);
  for(let i=0;i<29;i++){
    const z=range(r,4,494), x=(i%2?-1:1)*range(r,105,455);
    const w=range(r,20,63), h=range(r,18,88);
    spire(horizonMountains,x,z,h,w,range(r,19,62),r,-10,'#a5bcb3');
  }
  for(let i=0;i<21;i++){
    const z=range(r,788,1107),x=(i%2?-1:1)*range(r,105,316);
    spire(horizonMountains,x,z,range(r,19,68),range(r,14,32),range(r,20,67),r,-3,'#b2a8be');
  }
  // Rounded, dimensional cloud banks with a narrower undershadow.
  for(let i=0;i<19;i++){
    const z=range(r,32,770), x=(i%2?-1:1)*range(r,54,250), y=range(r,53,107);
    const w=range(r,7,22);
    for(let j=0;j<9;j++){
      const a=j*2.339,k=range(r,.35,.7)*w;
      const alpha=range(r,.83,1);
      ell(ambient,[x+cosine(a)*w*.96,y+range(r,-.33,.47)*w,z+sine(a)*w*.70],
        [k*1.48,k*.76,k],scale(rgb('#f7e6d6'),alpha),8,[.1,a,.06],identity,rock);
    }
  }
}
const launch=buildHeadland(), mill=buildVillage();
buildReef();
buildStorm();
const meadow=buildFinale();
buildDistance();
