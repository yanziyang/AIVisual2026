const river=d=>2.65*sin(.117*d-.85)+1.18*sin(.197*d-.5)
const width=d=>(4.54+.64*cos(.237*d))*(1-.73*step(48,62,d))
const tunnel=d=>river(64)+.78*sin((d-64)*.424)*step(64,68,d)*step(85,81,d)
const route=d=>d<64?mix(river(d),river(64),step(57,64,d)):d<85?tunnel(d):mix(river(64),2.32*sin(.118*(d-87))+.6*sin(.243*d),step(85,99,d))
const ground=d=>d<64?mix(-.42,.61,step(57,64,d)):d<85?.61+step(64,85,d)*5.2:5.81-5.35*step(86,117,d)
const bank=(x,d)=>{
 let m=abs(x-river(d))-width(d),h=-.48+.46*min(4,(m+1.12))+.21*sin(x*1.12+d*.72)*step(-.63,2,m)+.23*cos(.43*d+.13*x)*step(0,3,m)+max(0,m-4)*(.45+.22*sin(d*.29))
 return mix(h,max(h,ground(d)+.035*cos(x*2)),step(57,61,d))
}
function ridge(z,far=1){
 for(let i=0;i<25;i++){
  let x=r(-134,134),h=r(14,56)*far,w=r(8,28),l=r(9,20)
  let p=P(x,0,z+r(-14,14))
  let col=pick([0x477079,0x33646b,0x527981,0x446871])
  for(let j=0;j<4;j++){
   blob(plus(p,v(r(-w*.57,w*.57),0,r(-7,7))),w*r(.4,.86),h*r(.48,1.03),l*r(.52,.95),col,9,.17,0x497366)
  }
 }
 flush()
}
function creek(){
 ridge(219,.68);ridge(246,1.17);ridge(272,1.55)
 for(let side of [-1,1]){
  for(let d=-12;d<222;d+=4){
   let x=d<72?r(22,30):r(56,79),h=d<72?r(9,26):r(14,42)
   blob(P(x*side,0,d),r(7,14),h,r(9,16),0x456163,10,.21,0x5f8059)
  }
  flush()
 }
 const creekStart=scene.children.length;for(let seg=-10;seg<66;seg+=8){
  for(let d=seg;d<seg+8;d+=.5){
   let pt=(x,d)=>P(x+river(d),bank(x+river(d),d),d)
   for(let x=-19;x<19;x+=.5){
    let m=abs(x)-width(d),col=d>=57&&abs(x+river(d)-route(d))<2.3?0xb39e77:m<-.45?0x817b56:m<.65?0xb59e73:m>5?0x758b47:0x9fb550
    quad(pt(x,d),pt(x+.5,d),pt(x+.5,d+.5),pt(x,d+.5),C(col,r(.92,1.065)))
   }
   for(let side of [-1,1]){
    const edge=m=>river(d)+side*(width(d)+m)
    for(let i=0;i<6;i++){
     let x=edge(r(-1.16,1.18)),z=d+r(0,.5),q=r(.045,.33)
     if(d<59||abs(x-route(d))>1.1)rock(P(x,bank(x,z)-q*.24,z),q,q*r(.59,1.1),q*.9)
    }
    if(r()<.52){
     let x=edge(r(-.37,3.17)),q=r(.44,1.51)
     if(d<57||abs(x-route(d))>2.1)rock(P(x,bank(x,d)-q*.21,d),q,q*r(.6,1.4),q*1.14)
    }
    for(let j=0;j<18;j++){
      let x=edge(r(.02,6)),z=d+r(0,.56)
      if(d<57||abs(x-route(z))>.91)tuft(P(x,bank(x,z)-.035,z),r(.47,1.36),r(.27,.98),pick([5,5,5,6,6,8]))
    }
   }
  }
  flush()
 }
 for(let side of [-1,1]){
  for(let d=-5;d<62;d+=r(3.75,5.56)){
   let x=river(d)+side*(width(d)+r(.12,1.54))
   peach(P(x,bank(x,d)-.19,d),r(1.05,1.54),-side)
   for(let i=0;i<3;i++){
    let z=d+r(-2,2),x=river(z)+side*(width(z)+r(3.1,9.2))
    peach(P(x,bank(x,z)-.2,z),r(1.1,1.89),-side,false,true)
   }
   flush()
  }
 }
 // A spray of boughs reaches over the first bend.
 for(let [d,side,s] of [[3.1,-1,1.33],[6.6,1,1.29],[24,-1,1.28],[47,1,1.35]]){
  let x=river(d)+side*width(d)
  peach(P(x,bank(x,d)-.18,d),s,-side)
 }
 for(let i=0;i<2320;i++){
   let d=r(-4,60),x=river(d)+r(-1,1)*width(d),y=max(.013,bank(x,d)+.026),l=r(.012,.049)
   quad(P(x-l,y,d),P(x-l*.18,y,d+l*.6),P(x+l,y,d+l*.21),P(x+.18*l,y,d-.7*l),pick([0xffc4d4,0xff879d,0xfff0e7]),0)
 }
 flush();creekObjects=scene.children.slice(creekStart)
}
const caveR=d=>.87+.12*cos(d*1.5)+.94*step(70,63,d)+1.26*step(78,86,d)
function hill(){
 for(let side of [-1,1]){
  for(let i=0;i<140;i++){
   let x=r(4.5,30),d=r(66,81),q=min(x-3.05,r(2,6)),l=r(3,8)
   let h=r(8,22)+9*step(12,26,x)
   blob(P(tunnel(d)+x*side,0,d),q,h,l,0x666b63,9,.19,0x7d964b)
   if(i%3===0)peach(P(tunnel(d)+x*side,h-.4,d),1,side,true,true)
  }
  flush()
 }
 // A continuous rock shell, with a low lintel and a widening mouth at each end.
 let last,first
 for(let k=0;k<=48;k++){
  let d=64+k*21/48,X=tunnel(d),H=ground(d),R=caveR(d)
  let ring=[]
  for(let j=0;j<=14;j++){
    let a=PI*(j/14*1.34-.17),rad=R*r(.91,1.08)
    ring.push(P(X+cos(a)*rad,H+.85+sin(a)*(1.69+R*.31)*r(.9,1.05),d))
  }
  if(last)for(let j=0;j<14;j++){
   let col=C(pick([0x726456,0x69716b,0x595b53,0x787363]),r(.77,1.08))
   tri(last[j],last[j+1],ring[j],col);tri(ring[j+1],last[j+1],ring[j],C(col,r(.81,1.2)))
  }
  if(!k)first=ring
  last=ring
  if(k){
   let z=d-21/48
   quad(P(X-4,H,d),P(X+4,H,d),P(X+4,ground(z),z),P(X-4,ground(z),z),C(0xa69276,r(.88,1)))
  }
  for(let side of [-1,1]){
    let x=X+side*R*.84
    rock(P(x,H+.05,d),r(.09,.34),r(.12,.45),r(.2,.41))
    if(k<9||k>40)tuft(P(x,H,d),.61,.49,6)
  }
 }
 for(let [d,ring] of [[64,first],[85,last]]){
   let X=tunnel(d),H=ground(d),sign=d===64?-1:1
   for(let j=0;j<14;j++){
    let prev=ring[j],next=ring[j+1]
    for(let k=1;k<=6;k++){
     const outward=i=>P(X+(ring[i].x-X)*(1+k*.75),H+(ring[i].y-H)*(1+k*.86),d-sign*k*.31)
     let a=outward(j),b=outward(j+1)
     quad(prev,next,b,a,C(0x76705f,r(.67,1.08)))
     if(k<=4){
      let m=a.clone().lerp(b,.5)
      rock(m,r(.67,1.38),r(.92,1.54),r(.58,1.62))
      if(r()<.63)card(plus(m,v(0,.62,-sign)),1.6,1.62,10,0xb0bf93,.5)
     }
     prev=a;next=b
    }
   }
   for(let j=0;j<38;j++){
    let x=X+r(-5,5),len=r(.4,3.37),h=H+5.8,z=d+sign*r(.2,1.1)
    if(abs(x-X)<1.9)len*=.74
    stick(P(x,h,z),P(x,h-len,z),.025,.01,0x485434,4)
    for(let i=0;i<len;i+=.27)card(P(x,h-i,z),.58,.57,9,0xa8bf89,.42)
   }
 }
 for(let i=0;i<16;i++)rock(P(tunnel(74)+r(-4,4),16,r(68,80)),6,r(4,7),7)
 flush()
}
let creekObjects;creek()
const caveStart=scene.children.length
hill()
const caveObjects=scene.children.slice(caveStart),villageStart=scene.children.length

