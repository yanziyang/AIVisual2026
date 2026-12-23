// North is -Z. One world unit is a metre. Top half of the atlas holds the facades.
const ST={},S2=[-1,1],gold=[1,.65,.31],ice=[.53,.78,1],marine=[.025,.20,1],signal=[.012,1,.34];
const dark=m=>m.mat(POLY,.15,.18,.20,.52,.36,12), iron=m=>m.mat(PAINT,.24,.27,.29,.62,.7), lit=(m,c,f=1)=>m.mat(POLY,...mul(c,f),.5,0,K_EMIT);
function atlasPanel(m,k,U,V,W,H,x,y,z,w,h,tint=[.62,.62,.62]){
 m.mat(CONC,...tint,.5,0,k);
 const j=m.n;
 for(const [u,v] of [[0,1],[1,1],[1,0],[0,0]])m.v([x+w*(u-.5),y+h*(.5-v),z],[0,0,1],(U+1+(W-2)*u)/2048,(V+1+(H-2)*v)/2048);
 m.idx.push(j,j+1,j+2,j,j+2,j+3);return m;
}
const label=(m,i,x,y,z,w,h,b=false)=>atlasPanel(m,b?10:9,0,1024+i*128,1024,128,x,y,z,w,h);
async function atlas(){
 const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d');
 for(const [i,f] of ['facade','shops'].entries()){let a=new Image();a.src='/'+f+'.webp';await a.decode();g.drawImage(a,i*1024,0,1024,1024)}
 const print=(s,x,y,size,col='#fff',mx=960)=>{g.font='bold '+size+'px Bahnschrift, Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(s,x,y,mx)};
 for(const [i,[s,b,f]] of [
 ['A M B U L A N C E','#e7e9df','#132d64'],['S A M U    •    1 2','#1540a0','#f8ffe5'],['  1 2    |    PARIS   ','#f0f2e9','#153367'],['H   URGENCES     ➜','#183c77','#fff'],['G R E F F O N','#eff0e3','#a61308'],['TRANSPORT  MÉDICAL','#970c0c','#fff'],['PONT  DE  LA  LUNE','#1e473c','#eae9d3'],['   HX – 312 – PL   ','#e7e6dc','#0c1722']].entries()){
  g.fillStyle=b;g.fillRect(0,1024+i*128,1024,128);print(s,512,1094+i*128,101,f)
 }
 g.fillStyle='#09171a';g.fillRect(1024,1024,1024,1024);
 g.fillStyle='#133235';for(let i=0;i<1024;i+=32){g.fillRect(1024+i,1024,1,1024);g.fillRect(1024,1024+i,1024,1)}
 print('TRANSPORT     /     UNITÉ   12',1536,1102,45,'#9ebcbd');
 print('04.2°',1536,1422,350,'#73ffbc');print('TEMP.   °C                       STABLE',1536,1690,65,'#96dac5');
 print('✚     GREFFE CARDIAQUE',1536,1914,70,'#efce88');
 texDecal=tex2(2048,2048,gl.RGBA8,{levels:12,min:gl.LINEAR_MIPMAP_LINEAR});
 gl.bindTexture(gl.TEXTURE_2D,texDecal);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
 if(ANISO)gl.texParameterf(gl.TEXTURE_2D,ANISO.TEXTURE_MAX_ANISOTROPY_EXT,8);
}
function buildings(){
 const m=new Mesh(),R=Rng(739),stone=()=>m.mat(CONC,.75,.67,.57);
 for(const s of S2)for(let i=-10;i<10;i++){
  if(i%5===2||i%5===-3)continue;
  const x=R.r(12.5,13.6),H=R.r(13.5,17.8),top=4.6+H,store=R()*4|0;
  m.push(x*s,0,i*16+8,-s*PI/2);
  stone().box(0,top/2,-8.07,16,top,16,0);
  atlasPanel(m,7,0,0,1024,1024,0,4.6+H/2,0,16,H,[R.r(.48,.77),R.r(.46,.64),R.r(.4,.65)]);
  atlasPanel(m,8,1024,store*256,1024,256,0,2.35,0,16,4.5);
  for(let j=0;j<=4;j++){
   let y=4.6+j*H/4;stone().box(0,y,.09,16,.14,.28,0);
   if(j%2===0){
    stone().box(0,y-.12,.36,16,.15,.91,0);
    dark(m).box(0,y+.87,.77,16,.052,.057,0).box(0,y+.17,.77,16,.043,.041,0);
    for(let b=-7.96;b<8;b+=.235)m.box(b,y+.4,.77,.027,.9,.028,0);
   }
  }
  for(let a of S2){stone().box(a*7.82,top/2,.06,.32,top,.24,0);dark(m).cyl(a*7.53,0,.17,top,.07,.07,6)}
  const roof=R.r(2.1,4);m.mat(PAINT,.15,.19,.25,.68).push(0,top+roof*.44,-1.5,0,-.52).box(0,0,0,16,roof*1.18,2.1,0).pop().box(0,top+roof/2,-9.15,16,roof,13.6,0);
  for(let j=-2;j<=2;j++){
    const u=j*3.1;iron(m).box(u,top+1.15,-.72,1.55,2,1.25,.075);
    m.mat(POLY,.07).box(u,top+1.1,-.073,1.21,1.57,.04,0);
    stone().box(u,top+2.2,-.72,1.72,.19,1.66,0).box(u,top+1.1,-.045,.061,1.61,.035,0);
  }
  for(let a of S2){let h=R.r(1.25,3.7),u=a*R.r(5,7.4);stone().box(u,top+roof+h/2,-4,1.8,h,.68,0);for(let j=-2;j<=2;j++)m.mat(RUST).cyl(u+j*.34,top+roof+h,-4,top+roof+h+R.r(.3,1.2),.139,.124,6)}
  if(R()<.78){let v=top+roof;dark(m).cyl(2,v,-7,v+4,.029,.029,5);for(let j=0;j<7;j++)m.box(2,v+3+j*.125,-7,1.65-.08*j,.024,.026,0)}
  if(store<2){
   m.mat(CLOTH,...(store?[.09,.27,.22]:[.6,.045,.025])).push(0,3.36,1,0,.31).box(0,0,0,13.6,.12,2.45,0).pop().box(0,2.83,2.16,13.6,.37,.09,0);
   for(let j=-5;j<=5;j+=2)lit(m,gold,.42).box(j,2.9,1.35,.16,.19,.16);
  }
  m.pop();
 }
 ST.block=m.upload();
 const far=new Mesh();
 for(let i=0;i<960;i++){
  let x=R.r(-330,330),z=R.r(-295,295),h=R.r(14,29);if(abs(x)<34&&abs(z)<180)continue;
  let w=R.r(12,26),d=R.r(12,27);far.mat(CONC,.32,.33,.35).box(x,h/2,z,w,h,d,0);
  far.mat(PAINT,.17,.2,.24).box(x,h+1.35,z,w-2,2.7,d-2,0);
  for(let j=0;j<4;j++)far.box(x+R.r(-5,5),h+3,z+R.r(-6,6),.81,R.r(1,5),.86,0);
  if(R()<.28)lit(far,gold,.34).box(x,h-1.8,z+d/2,.9,1.42,.06,0);
 }
 ST.far=far.upload();
}
function street(){
 ST.ground=new Mesh().mat(MUD,.36,.45,.58,.5,0,K_GROUND).box(0,-.15,0,650,.3,650,0).upload();
 const m=new Mesh(),R=Rng(811);
 for(const s of S2){
  m.push(s*10.8,0,0);
  m.mat(CONC,.42,.51,.58).box(0,.031,0,5.6,.195,335,0);
  for(let i=-160;i<160;i+=1.2){
   m.mat(CONC,.49,.55,.59).box(-2.71*s,.09,i,.28,.18,1.188,.012);
   if(abs(i%8)<1)dark(m).cyl(-2.41*s,.09,i,.86,.052,.043,6).cyl(-2.41*s,.82,i,.95,.064,.055,6);
  }
  m.pop();
  for(let i=-10;i<=9;i++){
   const z=i*16+7;m.push(8.6*s,0,z);
   dark(m).cyl(0,0,0,.45,.21,.17).cyl(0,.4,0,1.5,.14,.095).cyl(0,1.3,0,6.92,.087,.058);
   for(let y of [.44,1.4,5.83,6.89])m.cyl(0,y,0,y+.085,.13,.13);
   m.rod([0,6.75,0],[-1.1*s,6.75,0],.056).rod([0,6,0],[-.87*s,6.75,0],.037).cyl(-1.1*s,6.6,0,6.75,.4,.17).cyl(-1.1*s,6.23,0,6.29,.21,.22);
   lit(m,gold,.93).cyl(-1.1*s,6.29,0,6.6,.17,.278,10);
   for(let a of S2)dark(m).rod([-1.1*s+a*.19,6.24,0],[-1.1*s+a*.29,6.65,0],.018);
   m.pop();
   if(i%3===0){
    m.push(s*9.25,0,z+5,s>0?-.3:.3);
    dark(m).box(0,.71,0,1.5,1.3,.9,.09).box(0,1.45,0,1.62,.2,1.05);
    for(let j=-1;j<=1;j+=.19)m.box(j*.64,.74,.46,.069,1.17,.056);m.pop()
   }
  }
  for(let i=-3;i<=3;i++){
   m.push(8.25*s,0,i*48-2.8);
   dark(m).cyl(0,0,0,4.3,.088,.055).box(-.31*s,3.57,0,.53,1.46,.33,.07);
   if(i===-1&&s>0){dark(m).box(-1.11,4.57,0,3.25,.56,.12,.04);label(m,6,-1.11,4.57,.077,3.12,.427)}
   for(let j of [-1,0,1]){
    let y=3.57+j*.43;dark(m).rod([-.31*s,y,.16],[-.31*s,y,.205],.197,20);
    m.mat(POLY,.025).rod([-.31*s,y,.205],[-.31*s,y,.215],.156,24);
    dark(m).sheet(16,1,(u,v)=>[-.31*s+.186*cos(u*PI),y+.186*sin(u*PI),.16+.265*v]);
   }
   m.pop();
  }
 }
 for(let i=0;i<1800;i++){
  const x=R.pick(S2)*R.r(5.7,8),z=R.r(-85,85);
  m.mat(CONC,R.r(.18,.68),.28,.12).push(x,.01,z,R()*6,R()*.16).box(0,0,0,.068,.008,R.r(.05,.21),0).pop()
 }
 ST.street=m.upload();
 for(const [id,c] of [['red',[1,.055,.025]],['green',signal]]){let a=new Mesh();lit(a,c,.82).rod([0,0,0],[0,0,.02],.149,30);ST[id]=a.upload()}
}
function ironLady(){
 const m=new Mesh(),R=Rng(6),span=y=>2.7+56*pow(max(0,1-y/285),3.25);
 for(let k=0;k<4;k++){
  m.push(0,0,0,k*PI/2);
  for(let i=0;i<41;i++){
   const y=i*7,h=y+7,a=span(y),b=span(h),A=a*(.72-.63*smooth(62,151,y)),B=b*(.72-.63*smooth(62,151,h)),r=lerp(.58,.15,y/287);
   iron(m);for(let u of S2){
    const l=[u*a,y,a],v=[u*b,h,b],n=[u*A,y,a],p=[u*B,h,b];
    m.rod(l,v,r*1.6,5).rod(n,p,r,5).rod(l,p,r*.58,4).rod(n,v,r*.58,4).rod(l,n,r*.6,4);
    if(i>=16)m.rod(n,[-p[0],h,b],r*.61,4);
    if(R()>.28)lit(m,gold,.35).box(l[0],y,a+.68,.72,.67,.58,0);iron(m)
   }
  }
  for(let i=0;i<=31;i++){
    let x=(i/32-.5)*94,x2=x+94/32;
    const pt=x=>[x,12+42*sqrt(clamp(1-sq(x/48))),span(12+42*sqrt(clamp(1-sq(x/48))))];
    iron(m).rod(pt(x),pt(x2),.9,5);if(abs(x)<29)m.rod(pt(x),[x,57,span(57)],.42,4)
  }
  m.pop()
 }
 for(let [y,x] of [[57,71],[116,43],[276,17]]){
  iron(m).box(0,y,0,x,5,x,0);lit(m,gold,.37).box(0,y+1.8,0,x+.25,.55,x+.25,0)
 }
 iron(m).cyl(0,280,0,300,4,2).cyl(0,300,0,324,1.1,.5);lit(m,[1,.03,.01]).box(0,324,0,1.65,1.65,1.65);
 ST.tower=m.upload()
}
async function makeWorld(){await atlas();buildings();street();ironLady();makeVehicles();makeRoof();makeInterior();kit()}
