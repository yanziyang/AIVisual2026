// Cutout atlas. Clusters are built from individual five-petalled blossoms.
function atlas(){
 const a=document.createElement('canvas'),n=384
 a.width=a.height=n*4
 let g=a.getContext('2d')
 function oval(x,y,w,h,ang,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,ang,0,tau);g.fill()
 }
 function bloom(x,y,s,c){
   let off=r(0,6)
   for(let j=0;j<5;j++){
    let t=j*1.257+off
    oval(x+cos(t)*s*.54,y+sin(t)*s*.54,s*.52,s*.413,t,c)
   }
   oval(x,y,s*.34,s*.34,0,'#d95673')
   oval(x-.2*s,y-.1*s,s*.14,s*.14,0,'#fff6bc')
 }
 function line(x,y,u,w,c,b){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,w);g.lineWidth=b;g.strokeStyle=c;g.stroke()
 }
 for(let id=1;id<=16;id++){
  g.save();g.translate(((id-1)%4+.5)*n,(floor((id-1)/4)+.5)*n);g.scale(n/400,n/400)
  if(id<=4||id===9||id===10||id===11){
   let pink=id<=4
   for(let i=0;i<(id===4?4:23);i++){
    let t=r(0,tau),rad=r(.15,1),x=cos(t)*rad*138,y=sin(t)*rad*109
    line(1,47,x,y,pink?'#995450':'#475535',r(1.2,3))
    for(let j=0;j<(id===4?7:19);j++){
     let X=x+r(-36,36),Y=y+r(-33,33)
     if(pink&&r()<.84)bloom(X,Y,r(7,id===4?21:16),pick(i<10?['#f598b4','#de678a','#ffc3cb','#f9a7b7']:['#fffaf4','#ffdde1','#fff2ed','#ffb8cb','#ffcdd5']))
     else oval(X,Y,r(8,21),r(3,9),r(-2,2),pick(['#aeba55','#dae392','#80a24e','#4b7e47','#759849']))
    }
   }
  }else if(id===5||id===6||id===7||id===8){
   for(let j=0;j<95;j++){
    let x=r(-110,110),k=r(-74,74),y=r(-148,149),c=pick(['#82ac47','#c1cc5d','#91ac51','#658b44','#cee273'])
    let X=x+k,Y=y+abs(k)*.5
    g.fillStyle=c;g.beginPath();g.moveTo(x-5,190);g.quadraticCurveTo(x,40,X,Y);g.quadraticCurveTo(x+9,56,x+6,190);g.fill()
    if(id===6&&j%3===0)bloom(X,Y,r(6,11),pick(['#fffdeb','#fff6aa','#ffb39e']))
    if(id===7)for(let i=0;i<9;i++)oval(X+i*1.1,Y+i*4,5,8,r(-.3,.7),'#ffdc72')
    if(id===8&&j%4===0)bloom(X,Y,r(8,15),'#ffdc44')
   }
  }else if(id===12){
   for(let j=-5;j<=5;j++){
    let X=j*26,Y=r(-150,0)
    line(0,98,X,Y,'#486c40',3)
    for(let i=1;i<8;i++)for(let k of [-1,1])oval(X*i/7+17*k,98+(Y-98)*i/7-5,32,6,k*.56,'#9abc67')
   }
  }else if(id===13)bloom(0,0,154,'#ffd2d7')
  else if(id===14)oval(0,0,156,93,.3,'#ffcbd2')
  else if(id===15){
   for(let i=0;i<5;i++){line(-140+i*19,0,-94+i*20,66,'#34474d',10);line(-94+i*20,66,-50+i*20,-30,'#34474d',10)}
  }else oval(0,0,140,140,0,'white')
  g.restore()
 }
 let texture=new T.CanvasTexture(a);texture.anisotropy=2;U.chart.value=texture
}
atlas()
const C=(hex,k=1)=>typeof hex==='number'?[(hex>>16)*k/255,((hex>>8)&255)*k/255,(hex&255)*k/255]:hex.map(c=>c*k)
const blend=(a,b,k)=>C(a).map((c,i)=>mix(c,C(b)[i],k))
let xyz=[],rgb=[],styles=[],uvs=[],indices=[]
function point(a,col,type=-1,u=0,w=0,b=0,s=0,t=0){
 xyz.push(a.x,a.y,a.z);rgb.push(...col);styles.push(type,u,w,b);uvs.push(s,t)
}
function tri(a,b,c,col,type=-1){
 let i=xyz.length/3,cl=C(col)
 point(a,cl,type);point(b,cl,type);point(c,cl,type);indices.push(i,i+1,i+2)
}
function quad(a,b,c,d,col,type=-1,top=col){
 let i=xyz.length/3,x=C(col),y=C(top)
 point(a,x,type);point(b,x,type);point(c,y,type);point(d,y,type);indices.push(i,i+1,i+2,i,i+2,i+3)
}
function card(a,w,h,id,col=0xffffff,wind=0,ang=0,base=false){
 let i=xyz.length/3,X=(id-1)%4,Y=3-floor((id-1)/4),cl=C(col)
 for(let j of [0,1,3,2]){
  let x=j%2,y=j>>1,s=(x-.5)*w,t=(y-(base?.138:.5))*h
  point(a,base&&y===0?C(cl,.52):cl,id,s*cos(ang)-t*sin(ang),t*cos(ang)+s*sin(ang),wind*(base?y:1),(X+.012+.976*x)/4,(Y+.012+.976*y)/4)
 }
 indices.push(i,i+1,i+2,i,i+2,i+3)
}
function flush(parent=scene,mat=solid){
 if(!xyz.length)return
 let geom=new T.BufferGeometry()
 for(const [key,data,size] of [['position',xyz,3],['tint',rgb,3],['kind',styles,4],['uv',uvs,2]])geom.setAttribute(key,new T.Float32BufferAttribute(data,size))
 geom.setIndex(indices);geom.computeBoundingSphere();geom.boundingSphere.radius+=2
 const mesh=new T.Mesh(geom,mat);parent.add(mesh)
 xyz=[];rgb=[];styles=[];uvs=[];indices=[]
 return mesh
}
function box(o,w,h,l,col,angle=0,type=-2){
 const offset=(x,y,z)=>v(o.x+w*.5*x*cos(angle)+l*.5*z*sin(angle),o.y+y*h*.5,o.z-x*w*.5*sin(angle)+z*l*.5*cos(angle))
 let a=[],b=[]
 for(let [x,z] of [[1,1],[-1,1],[-1,-1],[1,-1]]){a.push(offset(x,-1,z));b.push(offset(x,1,z))}
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(a[i],a[j],b[j],b[i],C(col,[.8,.64,1,.9][i]),type)}
 quad(...b,C(col,1.1),type);quad(...a,C(col,.56),type)
}
function stick(a,b,R,S,col,N=6,cap=false,type=-2){
 let dir=b.clone().sub(a).normalize(),u=v().crossVectors(dir,abs(dir.y)>.95?v(1,0,0):v(0,1,0)).normalize(),e=v().crossVectors(u,dir)
 let A=[],B=[],L=[]
 for(let j=0;j<N;j++){
   let t=tau*j/N,h=u.clone().multiplyScalar(cos(t)).addScaledVector(e,sin(t))
   A.push(a.clone().addScaledVector(h,R));B.push(b.clone().addScaledVector(h,S));L.push(h.dot(sun))
 }
 for(let j=0;j<N;j++){
   let k=(j+1)%N
   quad(A[j],A[k],B[k],B[j],C(col,.79+.28*(L[j]+L[k])*.5),type)
   if(cap){tri(b,B[j],B[k],C(col,1.1),type);tri(a,A[j],A[k],C(col,.76),type)}
 }
}
function blob(o,w,h,l,col,N=7,rough=.15,moss=0){
 let rings=[],off=r(0,3),top=plus(o,v(0,h,0)),base=plus(o,v(0,-h,0))
 for(let j=0;j<3;j++){
  let ring=[]
  for(let i=0;i<N;i++){
   let t=off+tau*(i+j*.24)/N,m=(j===1?1:.76)*r(1-rough,1+rough)
   ring.push(plus(o,v(w*m*cos(t),h*((j-1)*.69+r(-rough,rough)),l*m*sin(t))))
  }
  rings.push(ring)
 }
 for(let i=0;i<N;i++){
   let k=(i+1)%N
   for(let j=0;j<2;j++){
    let shade=(.72+.17*cos(off+tau*i/N+.9)+j*.18)*r(.87,1.08)
    let a=rings[j],b=rings[j+1],co=C(col,shade)
    quad(a[i],a[k],b[k],b[i],C(co,.88),-1,j&&moss?blend(co,moss,.65):co)
   }
   tri(rings[2][i],rings[2][k],top,C(moss||col,r(.99,1.18)))
   tri(rings[0][i],rings[0][k],base,C(col,.6))
 }
}
function tuft(o,w,h,id=5,col=0xffffff){card(o,w,h,id,col,.45,0,true)}
function rock(o,w,h,l){blob(o,w,h,l,pick([0x66716b,0x82847a,0x787872,0x626663,0x565955]),7,.22,r()<.65?0x8e9e47:0)}
function peach(o,s=1,dir=1,green=false,far=false){
 const bark=green?0x695339:pick([0x694436,0x664137,0x58372f,0x794d3e]),trunk=plus(o,v(r(.05,.6)*s*dir,1.19*s,r(-.38,.38)*s))
 stick(o,trunk,.265*s,.18*s,bark,8)
 if(!far)for(let j=0;j<5;j++)stick(plus(o,v(0,.5*s,0)),plus(o,v(cos(j*1.26)*.72*s,-.12,sin(j*1.26)*.72*s)),.135*s,.052*s,bark)
 let phase=r(0,6)
 for(let j=0;j<(far?5:7);j++){
   let az=j===0?(dir<0?PI:0):phase+j*2.4,d=j===0?r(2,3.1):r(1.15,2.8),h=r(1.5,3.22)+(2.6-d)*.72
   let start=trunk,theta=az
   for(let m=1;m<=3;m++){
     let k=m/3
     let end=plus(trunk,v(d*k*cos(theta),h*(k+(m===2?-.13:.02)),d*k*sin(theta)).multiplyScalar(s))
     stick(start,end,s*[0,.134,.088,.045][m],s*[0,.088,.045,.013][m],bark,far?4:6)
     if(m>=2){
      for(let u=0;u<(far?2:m===2?2:5);u++){
       let ang=r(0,tau),len=r(.37,1.13)*s
       let f=plus(end,v(cos(ang)*len,r(.06,.91)*s,sin(ang)*len))
       if(!far){
        let g=plus(f,v(-cos(ang)*.38*s,-.28*s,-sin(ang)*.38*s))
        stick(end,g,.038*s,.02*s,bark,4);stick(g,f,.021*s,.007*s,bark,4)
        let q=plus(g,v(-sin(ang)*s*.46,.31*s,cos(ang)*s*.46))
        stick(g,q,.018*s,.004*s,bark,4)
        card(q,s*.91,s*.82,green?9:4,C(0xffffff,r(.86,1.06)),.5,r(-2,2))
       }
       let size=s*r(1.01,1.82)*(far?1.62:1),c=green?C(0xffffff,r(.74,1.08)):C(pick([0xffeff3,0xfffafa,0xffccd9,0xffe3e8,0xffffff]),r(.91,1.04))
       card(f,size,size*.94,green?pick([9,10,11]):pick([1,2,3]),c,.64,r(-3,3))
      }
     }
     start=end;theta+=r(-.32,.32)
   }
 }
}
