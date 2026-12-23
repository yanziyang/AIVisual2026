const dark=0x573a29,timber=0x975934,straw=0xd19b51,smokes=[]
function house(x,d,s=1,rot=0,detail=true){
 const grp=new T.Group();grp.position.copy(P(x,.43,d));grp.rotation.y=rot;grp.scale.setScalar(s);scene.add(grp)
 const plaster=pick([0xe5cc9c,0xe9d8ae,0xdcb77e,0xf8e5c1]),roof=pick([0x484844,0x484240,0x526063,0x827055,0x716048]),tiles=roof!==0x827055&&roof!==0x716048
 box(v(0,.12,0),6.43,.33,4.53,0x797668)
 box(v(0,1.62,0),6,2.72,4,plaster,0,-1)
 for(let side of [-1,1]){
   box(v(0,2.91,2*side),6.62,.24,.25,dark)
   for(let j of [-3,-.96,.96,3])box(v(j,1.59,side*2),.18,2.95,.21,timber)
   tri(v(side*3,2.94,-2),v(side*3,2.94,2),v(side*3,4.32,0),plaster)
   box(v(side*3,2.78,0),.2,.17,4.7,dark)
   for(let i of [-2,2]){
    box(v(i,1.79,side*2.05),1.24,1.11,.08,dark)
    box(v(i,1.79,side*2.104),1.08,.92,.04,0x342821)
    if(detail){
     for(let j=-3;j<=3;j++)box(v(i+j*.142,1.79,side*2.14),.046,.98,.045,timber)
     for(let j of [-1,1])box(v(i,1.79+j*.24,side*2.14),1.16,.056,.05,timber)
    }
   }
   box(v(0,1.37,side*2.04),1.7,2.21,.1,0x38281e)
   for(let i of [-1,1]){
    box(v(i*.54,1.34,side*2.14),.57,2.14,.09,0x895033)
    if(detail)for(let j of [.54,1.52,2.17])box(v(i*.54,j,side*2.21),.59,.082,.06,dark)
   }
   box(v(0,.2,side*2.36),2.14,.29,.72,0x978775)
   const tile=(x,k)=>v(x,4.49-2.55*k+.83*k*k+.16*pow(abs(x)/3.56,6)*k,side*k*2.91)
   let count=detail?42:12
   for(let i=0;i<count;i++){
     let x=-3.6+7.2*i/count,u=x+7.21/count,col=C(roof,r(.87,1.15))
     for(let j=0;j<4;j++){
       let a=tile(x,j/4),b=tile(x,(j+1)/4)
       quad(a,b,tile(u,(j+1)/4),tile(u,j/4),col,-1)
       if(detail&&tiles)stick(a,b,.04,.051,C(col,1.24),4)
     }
     stick(tile(x,1),tile(u,1),.096,.096,col,5)
   }
   for(let x of [-3.6,3.6])for(let j=0;j<4;j++)stick(tile(x,j/4),tile(x,(j+1)/4),.12,.12,dark)
   if(detail)for(let i=-3;i<=3;i++)stick(v(i,2.76,side*1.87),v(i,2.63,side*2.81),.075,.072,timber,6,true)
 }
 stick(v(-3.74,4.51,0),v(3.74,4.51,0),.155,.155,roof,8,true)
 if(r()<.54){
  box(v(2.16,4,-1),.52,1.85,.52,0x846d59)
  smokes.push(grp.localToWorld(v(2.16,4.88,-1)))
 }
 flush(grp)
}
function bamboo(x,d){
 for(let j=0;j<13;j++){
  let a=P(x+r(-1.1,1.1),.2,d+r(-1,1)),h=r(3.6,8.1),b=plus(a,v(r(-.91,.91),h,r(-.9,.9)))
  stick(a,b,.077,.034,0x81893e)
  for(let k=.12;k<1;k+=.12){
    let p=a.clone().lerp(b,k)
    stick(p,plus(p,v(0,.046,0)),.078,.079,0x596437,5)
    if(k>.5)card(p,r(1.4,2.63),1.54,12,pick([0xbed19c,0xaac882,0xe6f4a3]),1,r(-1,1))
  }
 }
}
function fence(x,d,n,dx,dz){
 let last
 for(let i=0;i<n;i++){
  let a=P(x+i*dx,.37,d+i*dz),b=plus(a,v(.053,1+r(-.16,.11),.02))
  stick(a,b,.071,.062,timber,7,true)
  if(last)for(let y of [.36,.78])stick(plus(a,v(0,y,0)),plus(last,v(0,y,0)),.042,.041,0xad7445)
  last=a
 }
}
function pot(o,s){
 const c=pick([0x985535,0x73503c,0x5f4938]),pos=y=>plus(o,v(0,s*y,0))
 stick(pos(0),pos(.52),s*.26,s*.43,c,11)
 stick(pos(.52),pos(.8),s*.43,s*.22,c,11)
 stick(pos(.8),pos(.93),s*.21,s*.26,c,11,true)
 stick(pos(.934),pos(.94),s*.205,s*.205,0x281e19,11,true)
}
function fields(){
 // Terraces, pond, curving lane
 box(P(0,-.09,101),114,1,36,0x95ad53,0,-1)
 box(P(0,-.09,170),121,1,86,0xa6ac54,0,-1)
 for(let side of [1,-1])box(P(41*side,-.12,123),46,1,11,0x819b4d)
 for(let d=85;d<191;d+=.5){
   let X=route(d),h=ground(d),X1=route(d+.5),h1=ground(d+.5)
   let edge=(m,n)=>P((n?X1:X)+m,n?h1:h,d+n*.5)
   if(d<119||d>=127){
    let w=1.1+.21*sin(d*.6)+r(-.081,.081)
    quad(edge(-w,0),edge(w,0),edge(w,1),edge(-w,1),C(0xd2ae77,r(.953,1.052)))
    for(let side of [-1,1]){
      for(let [l,u] of [[w,1.9],[1.9,3.9],[3.9,6.2]]){
       const pt=(m,n)=>{let a=edge(m*side,n);a.y=m>4?.404:mix(a.y,.42,step(1.9,6.2,m));return a}
       quad(pt(l,0),pt(u,0),pt(u,1),pt(l,1),C(l===w?0xb9ad65:0x92a844,r(.91,1.01)))
      }
      for(let j=0;j<7;j++){
       let m=r(w-.14,3.5),a=edge(m*side,0);a.z-=r(0,.5)
       a.y=mix(h,.42,step(1.9,6.2,m))-.084
       tuft(a,r(.45,1.19),r(.26,.91),pick([5,6,5,8]))
      }
      if(r()<.45)rock(edge(side*(w+.16),0),.28,.2,.22)
    }
    for(let j=0;j<5;j++){
     let a=edge(r(-1,1),0);a.y+=.017
     tri(a,plus(a,v(.055,0,.026)),plus(a,v(.061,0,-.024)),0xa98d63)
    }
   }
   if(d%10===0)flush()
 }
 for(let side of [-1,1]){
  for(let i=0;i<6;i++)for(let j=0;j<9;j++){
   const x=side*(8.5+i*7.7),d=89+j*6.35
   if(j>=5&&j<=6&&i<=2)continue
   let gold=r()<.49
   box(P(x,.484,d),7.39,.13,6.09,gold?0xe4c74c:0x869c38,0,-1)
   for(let k=0;k<110;k++)tuft(P(x+r(-3.6,3.6),.52,d+r(-3,3)),1.35,r(.56,.97),gold?pick([7,8,8]):5)
  }
  for(let i=0;i<76;i++){
   let d=r(118.7,127.4),x=r(2.7,18)*side
   if(i<41){
    d=pick([118.9,127.1])+r(-.52,.52)
    rock(P(x,.083,d),r(.38,.98),r(.44,.81),.69)
    tuft(P(x,.22,d),1,1,5)
   }else{
    stick(P(x,.012,d),P(x,.023,d),.27,.27,0x688849,9,true)
    if(i%3===0)card(P(x,.14,d),.38,.35,13)
   }
  }
  for(let i=0;i<=8;i++){
   let d=119+i,y=.54+.39*sin(PI*i/8),p=P(route(d)+side*1.34,y,d)
   stick(plus(p,v(0,-1,0)),plus(p,v(0,.74,0)),.092,.082,dark,7,true)
   if(i<8)for(let j of [.28,.59])stick(plus(p,v(0,j,0)),P(route(d+1)+side*1.34,.54+.39*sin(PI*(i+1)/8)+j,d+1),.058,.06,timber)
  }
  flush()
 }
 for(let i=0;i<=32;i++){
  let d=119+i/4
  box(P(route(d),.471+.39*sin(PI*i/32),d),2.76,.138,.24,C(0x9c6d47,r(.85,1.06)))
 }
 flush()
 for(let side of [1,-1]){
  for(let i=0;i<9;i++){
   let d=103+i*9
   house(r(29,45)*side,d,r(.74,1.33),r(-.74,.74),false)
   if(i>1)house(r(16,25)*side,d,r(.82,1.2),r(-1,1),false)
  }
  for(let i=0;i<48;i++){
   let x=r(19,52)*side,d=r(92,185)
   peach(P(x,.22,d),r(1,2.36),-side,i%6!==0,true)
   if(i%6===0)flush()
  }
  for(let i=0;i<6;i++){
   let d=133+10*i
   house(route(d)+side*r(6.5,9.25),d,r(.87,1.12),-side*r(.53,1.57),true)
   peach(P(route(d)+side*r(3.1,5),.29,d+4.4),r(.88,1.46),-side,i%2===0)
   for(let k=0;k<4;k++)pot(P(route(d)+side*r(2.77,3.9),.45,d+r(-2,2)),r(.39,.98))
   fence(route(d)+side*2.4,d+2,6,side*.25,.88)
   flush()
  }
  for(let i=0;i<6;i++){
    let d=[89,116,115,129,143,161][i]
    bamboo(side*r(5.9,8.7)+route(d),d)
  }
  for(let i=0;i<8;i++){
   let d=87+i*4.27,x=route(d)+side*r(3.15,4.65)
   if(i>0&&i<6)continue
   if(i===0||i===6)x+=side*2.37
   peach(P(x,ground(d)-.39,d),r(.94,1.27),-side,i>1&&i!==6)
  }
  flush()
 }
 for(let i=0;i<6;i++)house(-30+i*11.5,183+sin(i)*3,1.32,.18,false)
}
fields()
