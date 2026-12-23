// RIFT 450. Local units in metres. Forward -Z, up +Y.
const rig=group(car),bike=group(rig),fork=group(bike,0,1,-.453)
const iron=mat(0x252730,57),black=mat(0x0c1116,55),rubber=mat(0x19181a,13,0x0b0a09),alloy=mat(0xadb2b4,83,0xaaa8a4),steel=mat(0x625e58,45,0x868a91),gold=mat(0xc17a28,61,0xffe8b4),red=mat(0xf32c08,80,0x665953),white=mat(0xf1ede1,55),lime=mat(0xd6fd21,33),deep=mat(0x1a2230,42),mud=mat(0x483729,22,0x100f0e),tail=basic(0xff3011)
const both=[-1,1], atX=(p,m,x,y,z,w,r,n=32)=>rod(p,m,V(x-w/2,y,z),V(x+w/2,y,z),r,r,n)
function mark(word,bg,fg,size=.76,skew=.20,style='900'){
 let c=surface(1024,512)
 if(bg){c.fillStyle=bg;c.fillRect(0,0,1024,512)}
 c.setTransform(1,0,-skew,1,skew*256,0)
 c.font=style+' '+Math.round(512*size)+'px Arial Black, Arial, sans-serif';c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle'
 c.fillText(word,512,280,951)
 let m=mat(0xffffff,35,0x141414,{map:tex(c),alphaTest:.42,side:T.DoubleSide});return m
}
let num=mark('27',null,'#141923',1.27),brand=mark('RIFT',null,'#fffbe9',.93),numberW=mark('27',null,'#fefff3',1.26),racing=mark('ENDURO',null,'#151a20',.53)
function label(p,m,x,y,z,w,h,ry=0,rx=0,rz=0){
 let o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.set(rx,ry,rz,'YXZ');return o
}
function side(p,m,s,x,pts,d=.009,b=.003){
 let o=panel(p,m,pts.map(([z,y])=>[-s*z,y]),d,b);o.position.x=s*x;o.rotation.y=s*PI/2;return o
}
// Batch rigid parts by material, retaining per-joint transforms.
function weld(p){
 p.updateWorldMatrix(true,true)
 let inv=p.matrixWorld.clone().invert(),bins=new Map()
 p.traverse(o=>{if(!o.isMesh)return
 let a=bins.get(o.material)||{v:[],n:[],u:[],i:[]};bins.set(o.material,a)
 let m=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(m),g=o.geometry,b=g.attributes,pos=b.position,n=a.v.length/3,v=V()
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(m);a.v.push(v.x,v.y,v.z)
  v.fromBufferAttribute(b.normal,i).applyNormalMatrix(nm);a.n.push(v.x,v.y,v.z)
  a.u.push(b.uv?.getX(i)||0,b.uv?.getY(i)||0)
 }
 if(g.index)for(let i of g.index.array)a.i.push(i+n);else for(let i=0;i<pos.count;i++)a.i.push(n+i)
 o.geometry.dispose()
 })
 p.clear()
 for(let [m,a] of bins){let g=geometry(a.v,a.u,a.i);g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));mesh(p,g,m)}
 return p
}
const frameBody=group(bike),steer=group(fork,0,-1,.453),fslide=group(steer),rear=group(bike),wheels=[]
function wheel(p,z,R,w,front){
 const h=group(p,0,R,z),r=R-w-.015
 wheels.push(h)
 let tor=(m,a,b,x=0)=>{let o=ring(h,m,x,0,0,a,b,72);o.rotation.y=PI/2;return o}
 tor(rubber,r,w)
 for(let s of both){
  tor(black,r-.029,.008,s*w*.77);tor(rubber,r-.011,.003,s*w*.975)
  tor(iron,r-w+.003,.015,s*.016);tor(red,r-w+.013,.003,s*.028)
  tor(alloy,r-w-.009,.002,s*.022)
  atX(h,steel,s*.046,0,0,.013,.047)
  for(let j=0;j<18;j++){
   let a=TAU*(j+(s+1)*.25)/18,b=a+(.32*(j%2?1:-1))
   let u=V(s*.047,.04*sin(a),.04*cos(a)),v=V(s*.012,(r-w)*sin(b),(r-w)*cos(b))
   rod(h,alloy,u,v,.00175,.00175,6);rod(h,steel,v,v.clone().lerp(u,.08),.003,.003,6)
  }
 }
 for(let j=0;j<40;j++){
  let a=TAU*j/40
  for(let k=-2;k<=2;k++){
   if(!k&&j%2||abs(k)==1&&j%2==0)continue
   let b=k*.57,t=a+(abs(k)==2?.043:0),rad=r+(w+.005)*cos(b)
   let o=box(h,(j*17+k*9)%11===0?mud:rubber,(w+.005)*sin(b),rad*cos(t),rad*sin(t),w*(k?.56:1.12),.026,k?.029:.033)
   o.rotation.set(t,.09*k,-b,'XZY')
  }
 }
 atX(h,iron,0,0,0,.123,.037)
 let sx=front?-.063:.066,rad=front?.121:.103
 tor(steel,rad,.011,sx).scale.z=.22
 tor(alloy,rad+.008,.002,sx)
 for(let i=0;i<10;i++){
  let a=i*TAU/10
  rod(h,steel,V(sx,.035*cos(a),.035*sin(a)),V(sx,rad*cos(a+.32),rad*sin(a+.32)),.009)
  for(let j=0;j<4;j++)atX(h,black,sx,rad*cos(a+j*.157),rad*sin(a+j*.157),.005,.0039,7)
 }
 if(!front){
  tor(gold,.124,.006,-.078);tor(black,.129,.007,-.078)
  for(let i=0;i<12;i++){let a=i*TAU/12;rod(h,iron,V(-.078,0,0),V(-.078,.121*cos(a),.121*sin(a)),.008)}
 }
 weld(h);return h
}
const fWheel=wheel(fslide,-.72,.352,.049,true),rWheel=wheel(rear,.72,.338,.065,false)
const chassis=frameBody
for(let s of both){
 let x=s*.087
 const a=V(x,.354,-.72),b=V(x,1.087,-.418),f=u=>a.clone().lerp(b,u)
 rod(fslide,alloy,a,f(.65),.024);rod(steer,gold,f(.38),b,.031,.029,24)
 for(let t of [.38,.4,.43,.73,.79,.9,.98])rod(steer,t===.4?red:iron,f(t),f(t+.023),.033)
 rod(fslide,iron,f(-.02),f(.079),.033)
 atX(fslide,steel,x,.352,-.72,.06,.024);atX(fslide,alloy,x*1.38,.352,-.72,.015,.013,6)
 let shield=rounded(fslide,white,x,.54,-.68,.072,.31,.047,.02);shield.rotation.x=.39
 let deco=rounded(fslide,red,x,.599,-.658,.074,.165,.049,.009);deco.rotation.x=.39
 label(fslide,brand,x*1.45,.602,-.658,.149,.044,s*PI/2,0,s*1.19)
 let arm=group(chassis,x*1.16,.39,.372);arm.rotation.x=.153
 rounded(arm,steel,0,0,0,.049,.081,.758,.012);rounded(arm,iron,0,.008,.073,.054,.052,.507,.01)
 atX(chassis,alloy,x*1.5,.338,.72,.02,.02,6)
 tube(chassis,steel,[V(x,.53,.09),V(x,.317,.01),V(x,.31,-.231),V(x,.39,-.297),V(x,.93,-.392)],.022)
 tube(chassis,iron,[V(x,.46,.13),V(x,.76,.44),V(x,.841,.704)],.016)
 rod(chassis,steel,V(x,.452,.113),V(x,.947,-.395),.043,.038)
 rod(chassis,red,V(x,.54,.19),V(x,.841,.036),.026)
 rounded(chassis,iron,x*1.6,.415,.086,.143,.029,.063)
 // layered radiator scoops and race boards
 side(chassis,red,s,.135,[[-.427,.877],[-.229,.981],[.052,.89],[-.05,.78],[-.338,.626],[-.284,.756]])
 side(chassis,deep,s,.148,[[-.418,.871],[-.224,.924],[.017,.84],[-.299,.74]])
 side(chassis,lime,s,.153,[[-.375,.79],[-.069,.853],[-.27,.777]],.005,.0006)
 label(chassis,brand,s*.165,.855,-.207,.29,.083,s*PI/2,0,s*.10)
 side(chassis,white,s,.118,[[.004,.817],[.638,.903],[.456,.741],[.124,.66]])
 side(chassis,black,s,.131,[[.327,.848],[.595,.89],[.42,.774],[.277,.74]])
 label(chassis,num,s*.137,.762,.2,.206,.113,s*PI/2,0,-s*.125)
 for(let [z,y] of [[-.365,.86],[-.064,.816],[.045,.79],[.408,.81]])atX(chassis,steel,s*(z>0?.145:.166),y,z,.009,.006,6)
}
for(let dy of [-1,1])rod(chassis,black,V(-.077,.34+dy*.127,.72),V(-.077,.478+dy*.042,.043),.009)
for(let i=0;i<34;i++)atX(chassis,steel,-.085,.469-.0029*i,.046+.02*i,.003,.004,6)
rounded(fslide,iron,-.072,.42,-.607,.056,.092,.047)
rounded(chassis,iron,0,.52,-.038,.233,.257,.338,.083)
for(let i=0;i<11;i++)rounded(chassis,i===10?alloy:steel,0,.53+i*.019,-.15,.212,.012,.18,.006)
for(let s of both){
 for(let [z,y,r] of [[.01,.459,.104],[-.135,.438,.064]]){
  atX(chassis,steel,s*.106,y,z,.048,r);atX(chassis,iron,s*.133,y,z,.015,r*.83)
  atX(chassis,steel,s*.14,y,z,.009,r*.56)
  for(let j=0;j<8;j++)atX(chassis,alloy,s*.133,y+sin(j*.785)*r*.91,z+cos(j*.785)*r*.91,.018,.006,6)
 }
 for(let i=0;i<14;i++)box(chassis,iron,s*.094,.65+i*.013,-.321,.072,.008,.089)
}
tube(chassis,steel,[V(0,.643,-.21),V(.065,.513,-.321),V(.152,.373,-.212),V(.162,.36,.018),V(.147,.62,.24),V(.14,.738,.49)],.028,18,42)
const muff=u=>V(.146,.684+.171*u,.324+.499*u)
for(let [a,b,r,m] of [[0,.25,.04,steel],[.23,.91,.066,alloy],[.34,.41,.069,iron],[.8,.83,.069,iron],[.91,1,.048,steel],[1,1.012,.036,black]])rod(chassis,m,muff(a),muff(b),r,r,24)
label(chassis,racing,.215,.782,.632,.19,.073,PI/2,0,-.33)
rounded(chassis,iron,0,.317,-.094,.238,.084,.356,.04)
let coil=[];for(let i=0;i<=96;i++)coil.push(V(.044*cos(i*.61),.488+i*.003,.21-i*.0018+.044*sin(i*.61)))
tube(chassis,red,coil,.009)
function hull(p,m,rows,n=24,shape=1){
 let g=sheet(n,rows.length-1,(u,v)=>{
 let [y,x,z,w,d]=rows[Math.round(v*(rows.length-1))],a=u*TAU
 let curve=t=>Math.sign(t)*pow(abs(t),shape)
 return V(x+w*curve(sin(a)),y,z+d*curve(cos(a)))
 })
 m.side=T.DoubleSide;return mesh(p,g,m)
}
hull(chassis,red,[[.68,0,-.1,.08,.14],[.811,0,-.04,.138,.365],[.928,0,-.19,.129,.17],[.979,0,-.238,.087,.062]],24,.7)
rod(chassis,black,V(0,.976,-.238),V(0,1,-.238),.052)
function fender(p,m,rows){
 for(let s of both){let g=sheet(10,rows.length-1,(u,v)=>{
 let [z,y,w]=rows[Math.round(v*(rows.length-1))]
 return V((2*u-1)*w,y-.034*(2*u-1)**2+s*.009,z)
 },s<0);m.side=T.DoubleSide;mesh(p,g,m)}
 for(let s of both)tube(p,m,rows.map(([z,y,w])=>V(s*w,y-.034,z)),.009)
}
fender(chassis,red,[[.22,.831,.12],[.55,.902,.126],[.791,.94,.1],[.93,.958,.075]])
rounded(chassis,tail,0,.915,.875,.147,.027,.05)
fender(steer,red,[[-1.076,.918,.063],[-.98,.895,.093],[-.79,.882,.094],[-.614,.894,.096],[-.485,.863,.107],[-.383,.798,.091]])
for(let s of both)tube(steer,white,[V(s*.046,.918,-1.07),V(s*.058,.892,-.947),V(s*.067,.875,-.767)],.006)
for(let [z,y,w,d,a] of [[.184,.856,.25,.707,-.113],[-.176,.923,.224,.28,.386]]){
 rounded(chassis,black,0,y,z,w,.092,d,.043).rotation.x=a
}
for(let y of [.909,1.04])rounded(steer,iron,0,y,-.463+(y-.97)*.416,.244,.038,.091)
const plate=group(steer,0,1.013,-.574);plate.rotation.x=.29
panel(plate,white,[[-.123,.115],[.123,.115],[.136,.009],[.093,-.121],[-.093,-.121],[-.136,.009]],.038,.012)
label(plate,num,0,.043,-.014,.196,.128,PI)
rounded(plate,black,0,-.07,-.016,.174,.079,.042,.021)
const led=basic(0xfff9e5)
for(let y of [-.084,-.059])rounded(plate,led,0,y,-.04,.132,.012,.01,.004)
for(let s of both){
 tube(steer,steel,[V(0,1.11,-.403),V(.121*s,1.11,-.403),V(s*.201,1.167,-.376),V(s*.4,1.173,-.319)],.014)
 atX(steer,black,s*.346,1.171,-.335,.151,.021)
 rounded(steer,black,s*.26,1.18,-.354,.048,.065,.061)
 tube(steer,alloy,[V(s*.237,1.169,-.38),V(s*.296,1.145,-.417),V(s*.402,1.143,-.392)],.006)
 tube(steer,iron,[V(s*.4,1.172,-.323),V(s*.448,1.162,-.433),V(s*.346,1.151,-.472),V(s*.202,1.144,-.424)],.012)
 let shield=group(steer,s*.34,1.17,-.46);shield.rotation.y=-s*.22;shield.rotation.z=s*.107
 rounded(shield,red,0,0,0,.207,.091,.04,.019)
 rounded(shield,black,0,-.027,-.019,.177,.028,.015,.007)
 label(shield,brand,0,.012,-.022,.117,.047,PI)
 tube(steer,black,[V(s*.259,1.181,-.383),V(s*.15,1.258,-.459),V(-s*.07,1.216,-.51),V(-s*.09,.96,-.511)],.005)
}
atX(steer,red,0,1.139,-.407,.204,.047)
label(steer,brand,0,1.166,-.366,.171,.068,0,-.58)
tube(steer,black,[V(-.074,.667,-.632),V(-.143,1.058,-.517),V(-.124,1.192,-.498),V(.214,1.18,-.372)],.006)
for(let part of [chassis,steer,fslide]){let temp=group(part);for(let c of [...part.children])if(c!==temp&&c!==fslide&&c!==fWheel)temp.add(c);weld(temp)}

