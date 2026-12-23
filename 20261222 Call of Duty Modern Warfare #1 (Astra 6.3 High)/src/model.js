// Mesh construction. Bake rigid parts into colorized geometry to keep draw calls low.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=c=>new T.Color(c)
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,9),plane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,12)
const mats=new Map(),shapes=new Map()
function surface(c){
 if(c.isMaterial)return c
 if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial({color:c,specular:0x15191e,shininess:32}))
 return mats.get(c)
}
function basic(c){let k='b'+c;if(!mats.has(k))mats.set(k,new T.MeshBasicMaterial({color:c}));return mats.get(k)}
function group(p,x=0,y=0,z=0,ry=0){
 const g=new T.Group();if(p)p.add(g);g.position.set(x,y,z);g.rotation.y=ry;return g
}
function mesh(p,m,geo,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
 const b=new T.Mesh(geo,surface(m));b.position.set(x,y,z);b.scale.set(w,h,d);b.rotation.set(rx,ry,rz,'YXZ');p.add(b);return b
}
function box(p,m,x,y,z,w,h,d,...r){return mesh(p,m,cube,x,y,z,w,h,d,...r)}
function egg(p,m,x,y,z,w,h,d,...r){return mesh(p,m,sphere,x,y,z,w,h,d,...r)}
function flat(p,m,x,y,z,w,h,ry=0,rx=0){return mesh(p,m,plane,x,y,z,w,h,1,rx,ry)}
function cyl(p,m,x,y,z,r,h,rx=0,rz=0){return mesh(p,m,tube,x,y,z,r,h,r,rx,0,rz)}
function stick(p,m,a,b,w,d=w,round=false){
 const v=V(...a),u=V(...b),mid=v.clone().lerp(u,.5)
 const o=mesh(p,m,round?tube:cube,...mid.toArray(),w,v.distanceTo(u),d)
 o.quaternion.setFromUnitVectors(V(0,1,0),u.sub(v).normalize());return o
}
function shape(key,fn){if(!shapes.has(key))shapes.set(key,fn());return shapes.get(key)}
// A solid described by successive chamfered cross sections along its longitudinal axis.
function shell(p,m,sections){
 const vertices=[],faces=[]
 sections.forEach(([z,y,x,h,b=.06],i)=>{
  b=Math.min(b,h*.44,x*.6)
  vertices.push(-x+b,y,z,x-b,y,z,x,y+b,z,x,y+h-b,z,x-b,y+h,z,-x+b,y+h,z,-x,y+h-b,z,-x,y+b,z)
  if(i)for(let j=0;j<8;j++){const a=(i-1)*8+j,k=(i-1)*8+(j+1)%8;faces.push(a,k,a+8,k,k+8,a+8)}
 })
 const n=(sections.length-1)*8
 for(let j=1;j<7;j++)faces.push(0,j+1,j,n,n+j,n+j+1)
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(faces)
 const f=g.toNonIndexed();f.computeVertexNormals()
 return mesh(p,m,f,0,0,0)
}
const lit=new T.MeshPhongMaterial({vertexColors:true,specular:0x15191c,shininess:26}),unlit=new T.MeshBasicMaterial({vertexColors:true})
function bake(root){
 root.updateWorldMatrix(true,true)
 const lists=new Map(),inv=root.matrixWorld.clone().invert(),mat=new T.Matrix4(),normal=new T.Matrix3(),pt=V()
 root.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,k=m===surface(glass)&&windowMaterial?windowMaterial:m.map||m.transparent||m.vertexColors?m:m.isMeshBasicMaterial?unlit:lit
  if(!lists.has(k))lists.set(k,{p:[],n:[],c:[],uv:[],index:[]})
  const dst=lists.get(k),geo=o.geometry,{position,normal:n,uv,color}=geo.attributes,off=dst.p.length/3
  mat.multiplyMatrices(inv,o.matrixWorld);normal.getNormalMatrix(mat)
  for(let i=0;i<position.count;i++){
   pt.fromBufferAttribute(position,i).applyMatrix4(mat);dst.p.push(pt.x,pt.y,pt.z)
   pt.fromBufferAttribute(n,i).applyNormalMatrix(normal);dst.n.push(pt.x,pt.y,pt.z)
   if(k.vertexColors){
    if(color)dst.c.push(color.getX(i),color.getY(i),color.getZ(i))
    else dst.c.push(m.color.r,m.color.g,m.color.b)
   }
   if(k.map)dst.uv.push(uv?.getX(i)||0,uv?.getY(i)||0)
  }
  const ix=geo.index
  for(let i=0;i<(ix?ix.count:position.count);i++)dst.index.push(off+(ix?ix.getX(i):i))
 })
 root.clear()
 for(const [m,d] of lists){
  const g=new T.BufferGeometry()
  for(const [k,a,n] of [['position',d.p,3],['normal',d.n,3],['uv',d.uv,2],['color',d.c,3]])if(a.length)g.setAttribute(k,new T.Float32BufferAttribute(a,n))
  g.setIndex(d.index);mesh(root,m,g,0,0,0)
 }
 return root
}
function texture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function sign(str,bg='#163445',fg='white',font='bold 68px Arial'){
 let key=str+bg+fg+font
 if(!mats.has(key))mats.set(key,new T.MeshBasicMaterial({map:texture(512,128,(g,w,h)=>{
   g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle=fg;g.lineWidth=4;g.strokeRect(6,6,w-12,h-12)
   g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;g.fillText(str,256,68,470)
 })}))
 return mats.get(key)
}
const tire=0x111316,steel=0x5c6367,metal=0x22272a,glass=0x233340,warm=basic(0xffe4b2),red=basic(0xff2912)
let shadeMat,glowMap,fireMap,smokeMap,flashMap
function shadow(p,x,z,w,d,y=.024){
 return flat(p,shadeMat,x,y,z,w,d,0,-pi/2)
}
const carCache={}
function vehicle(kind,color=0x424a55){
 const key=kind+':'+color
 if(carCache[key])return carCache[key].clone()
 const p=group(),truck=kind=='truck',suv=kind=='suv',wreck=kind=='wreck',h=suv?1.08:.89
 if(truck){
  shell(p,color,[[-3,.48,1,.78,.2],[-2.7,.36,1.21,1.02,.22],[-1.45,.36,1.21,1.16,.2],[-.92,.36,1.21,2.12,.19],[2.83,.36,1.21,2.12,.19],[3,.48,1.08,1.93,.11]])
  box(p,metal,0,.57,0,2.2,.37,6.1)
  box(p,tire,0,1,-3.03,1.3,.48,.07)
  for(let i=-4;i<=4;i++)box(p,steel,.13*i,1,-3.07,.04,.46,.04)
  box(p,metal,0,2.51,.36,2.15,.14,3.7)
  cyl(p,tire,0,2.63,.32,.64,.21)
  box(p,metal,0,2.93,.32,.42,.45,.67)
  cyl(p,metal,0,3,-.52,.08,1.5,pi/2)
  for(let s of [-1,1]){
   box(p,glass,.52*s,1.98,-1.226,.92,.65,.08,.51)
   box(p,glass,1.218*s,1.95,-.3,.055,.62,1.12)
   box(p,metal,1.224*s,1.28,1.32,.07,1.67,1.9)
   box(p,color,1.27*s,1.27,1.32,.04,1.54,1.84)
   box(p,metal,s*.5,1.41,3.02,.972,1.8,.07)
   box(p,color,s*.5,1.41,3.07,.91,1.68,.04)
   box(p,tire,s*.5,1.87,3.1,.56,.38,.05)
   for(let j of [-1,0,1])box(p,steel,s*.5,1.87+j*.11,3.135,.59,.028,.03)
   box(p,steel,s*.11,1.28,3.14,.05,.36,.076)
   box(p,warm,.84*s,.99,-3,.28,.2,.12)
   box(p,red,1.04*s,.94,2.98,.16,.4,.1)
   for(let j=0;j<3;j++){
    let y=.611+j*.576
    box(p,metal,s*.919,y,3.108,.145,.082,.086)
    cyl(p,steel,s*.976,y,3.16,.033,.12)
    cyl(p,metal,s*.88,y,3.158,.019,.02,pi/2)
   }
   box(p,metal,s*.692,.507,3.139,.691,.112,.21)
   box(p,metal,s*.987,2.264,3.041,.089,.076,.176)
   box(p,red,s*.987,2.264,3.135,.062,.042,.031)
   for(let j=0;j<5;j++)box(p,tire,s*1.299,1.65,1.16+j*.21,.03,.43,.067,.29)
   for(let j=0;j<3;j++)box(p,0xb56b26,s*.71,.73+j*.135,3.105,.32,.06,.014,0,0,.25)
   cyl(p,metal,s*.99,2.86,2.28,.018,1.3)
  }
  flat(p,sign('RAVEN   06','#1d2528','#bbb9a6'),0,.896,3.15,.948,.225)
 }else{
  shell(p,color,[[-2.28,.29,.78,.49,.09],[-2.09,.24,.91,h-.24,.12],[-1.08,.24,.934,h-.17,.095],[1.23,.24,.935,h-.12,.105],[2.08,.28,.89,h-.19,.1],[2.21,.32,.79,h-.32,.1]])
  const roof=suv?1.81:1.42,rz=suv?1.69:.94
  shell(p,wreck?tire:glass,[[-1.24,h-.016,.85,.065,.01],[-.49,h-.016,.815,roof-h-.03,.054],[-.22,h,.794,roof-h,.065],[rz,h,.79,roof-h-.014,.05],[suv?1.99:1.61,h,.85,.075,.02]])
  box(p,color,0,roof-.012,(rz-.43)/2,1.55,.078,rz+.47)
  for(let s of [-1,1]){
   for(let [a,b,w] of [[-1.22,-.44,.076],[.26,.26,.103],[suv?1.95:1.5,rz-.06,.18]])stick(p,color,[s*.858,h,a],[s*.76,roof,b],w,.093)
   box(p,metal,.895*s,h+.026,.2,.044,.044,2.67)
   box(p,metal,.939*s,.31,0,.045,.097,2.68)
   box(p,metal,.936*s,.61,.25,.018,.57,.018)
   for(let j of [0,1.02])box(p,steel,.942*s,h-.095,.09+j,.033,.048,.18)
   box(p,metal,s*1.003,h+.1,-.86,.255,.12,.14)
   box(p,color,s*1.04,h+.115,-.9,.21,.106,.107)
   if(suv)box(p,metal,s*.67,roof+.063,.6,.06,.081,2.21)
   box(p,wreck?tire:warm,.665*s,h-.195,-2.231,.38,.14,.103,0,-s*.23)
   box(p,wreck?tire:red,.644*s,h-.119,2.176,.38,.131,.091,0,s*.27)
   box(p,metal,.637*s,.41,-2.23,.237,.082,.065)
  }
  box(p,tire,0,h-.235,-2.29,.934,.242,.04)
  for(let j=0;j<4;j++)box(p,steel,0,h-.318+.054*j,-2.318,.93,.012,.023)
  for(let s of [-1,1]){
    box(p,metal,0,.335,s*2.195,1.66,.095,.14)
    if(!wreck)flat(p,sign(suv?'GF - 817 - CP':'ED - 308 - JB','#cfcec3','#1c2227'),0,.515,s*2.343,.465,.114,s<0?pi:0)
  }
  if(suv){box(p,metal,0,roof+.09,.34,1.3,.12,.24);box(p,red,0,roof+.15,.34,.92,.067,.18)}
 }
 for(let z of (truck?[-1.97,1.91]:[-1.39,1.38]))for(let s of [-1,1]){
   let r=truck?.54:suv?.395:.34,x=truck?1.15:.838
   cyl(p,tire,x*s,r,z,r,r*.75,0,pi/2);x+=r*.38
   cyl(p,truck?tire:steel,x*s,r,z,r*.65,.032,0,pi/2)
   cyl(p,metal,(x+.02)*s,r,z,r*.5,.028,0,pi/2)
   for(let j=0;j<5;j++)box(p,truck?steel:0x9a9c9c,(x+.04)*s,r,z,.025,.12*r,1.04*r,j*pi/5)
   cyl(p,metal,(x+.05)*s,r,z,r*.25,.04,0,pi/2)
 }
 bake(p);for(let o of p.children)if(o.material===lit)o.material=carMaterial
 shadow(p,0,0,truck?4.6:3.4,truck?8.4:6.3)
 carCache[key]=p
 return p.clone()
}
function soldier(){
 const p=group(),legs=[],suit=0x343937,vest=0x20231f,fabric=0x565749,strap=0x181b18,mark=0xb44223
 for(let s of [-1,1]){
  const leg=group(p,s*.128,.86,0);legs.push(leg)
  egg(leg,suit,0,-.206,0,.122,.272,.128)
  cyl(leg,strap,0,-.27,0,.126,.05)
  box(leg,vest,s*.11,-.195,.011,.082,.176,.14)
  egg(leg,suit,0,-.599,-.027,.098,.255,.108,-.13)
  egg(leg,vest,0,-.43,.093,.095,.134,.066)
  cyl(leg,tire,0,-.71,-.052,.1,.218)
  box(leg,tire,0,-.798,.018,.19,.124,.31);bake(leg)
 }
 const b=group(p,0,.88,0)
 egg(b,suit,0,.28,0,.253,.386,.159)
 box(b,vest,0,.35,0,.455,.449,.337)
 box(b,suit,0,.38,-.19,.364,.435,.14)
 box(b,strap,0,.074,0,.493,.094,.314)
 for(let j=-2;j<=2;j++){
  box(b,fabric,j*.085,.237,.179,.073,.18,.08)
  box(b,strap,j*.085,.268,.224,.072,.04,.016)
 }
 for(let s of [-1,1]){
  box(b,fabric,.151*s,.5,.016,.076,.212,.362)
  let x=s*.298
  egg(b,suit,x,.46,.016,.115,.146,.135)
  stick(b,suit,[x,.48,.02],[s*.34,.255,.19],.094,.096,true)
  cyl(b,mark,x,.419,.06,.119,.086,-.35)
  stick(b,fabric,[s*.34,.255,.188],[s<0?.025:.122,.43,s<0?.59:.279],.084,.082,true)
  egg(b,strap,s<0?.025:.122,.43,s<0?.59:.279,.08,.072,.09)
 }
 egg(b,strap,0,.714,.049,.136,.177,.148)
 egg(b,0x45473f,0,.795,.027,.173,.134,.19)
 box(b,metal,0,.796,.196,.105,.08,.057)
 box(b,0x96704a,0,.72,.18,.208,.055,.049)
 box(b,0x161a1b,0,.717,.203,.194,.035,.016)
 for(let s of [-1,1])box(b,vest,s*.145,.715,.012,.071,.152,.113)
 box(b,tire,.093,.51,.38,.087,.105,.623)
 box(b,metal,.093,.598,.366,.062,.075,.124)
 box(b,tire,.093,.411,.447,.059,.194,.09,-.16)
 cyl(b,tire,.093,.51,.783,.03,.28,pi/2);bake(b)
 shadow(p,0,0,1.13,.87)
 return {p,b,legs}
}
function helicopter(){
 const p=group(),h=group(p),armor=0x3a4141
 egg(h,armor,0,0,0,1.3,1.18,3.18);egg(h,glass,0,.23,1.56,1.21,1,1.86)
 box(h,armor,0,.12,.56,2.55,1.66,2.15)
 stick(h,armor,[0,1.26,1.36],[0,.15,3.48],.13,.13)
 cyl(h,metal,0,1.36,0,.21,1.22)
 cyl(h,tire,0,1.78,0,.53,.19)
 stick(h,armor,[0,0,-1.86],[0,.93,-8.78],.63,.54)
 stick(h,armor,[0,.93,-8.78],[0,2.91,-9.33],.17,.8)
 box(h,armor,0,1.31,-8.94,3.3,.14,.72)
 box(h,armor,0,-.24,0,6.76,.18,1.44)
 for(let s of [-1,1]){
  box(h,glass,s*1.285,.39,.584,.075,.767,1.66)
  cyl(h,armor,s*.72,.929,-.793,.452,2.83,pi/2)
  cyl(h,tire,s*.72,.929,.642,.348,.104,pi/2)
  cyl(h,metal,s*2.82,-.573,0,.414,2.64,pi/2)
  for(let j=0;j<5;j++)cyl(h,tire,s*2.82+.21*cos(j*TAU/5),-.573+.21*sin(j*TAU/5),1.351,.088,.079,pi/2)
  stick(h,metal,[s*.62,-.69,.424],[s*1.31,-1.45,.82],.12)
  cyl(h,tire,s*1.31,-1.45,.82,.359,.24,0,pi/2)
  egg(h,s==1?red:warm,s*3.372,-.21,.044,.103,.107,.169)
 }
 egg(h,metal,0,-.961,1.792,.407,.466,.533)
 cyl(h,tire,0,-1.073,2.753,.098,1.76,pi/2);bake(h)
 const rotor=group(p,0,1.98,0),tail=group(p,.24,1.41,-8.89)
 for(let i=0;i<3;i++)box(rotor,metal,0,0,0,.28,.052,15,0,i*pi/3)
 for(let i=0;i<2;i++)box(tail,metal,0,0,0,.05,.136,2.83,i*pi/2)
 return {p,rotor,tail}
}

// View models use a dedicated camera and a real open sight.
function weapon(index){
 const pistol=index==1,mg=index==2
 const root=group(),p=group(root),mag=group(root),black=0x15181a,rail=0x34373a,park=0x25282b,edge=0x494d50,bronze=mg?0x434842:0x796a53,grip=0x262926
 const w=mg?.069:.047
 const body=(c,z1,z2,y,x,h,b)=>shell(p,c,[[z1,y,x,h,b],[z2,y,x,h,b]])
 const L=pistol?-.27:mg?-.98:-.804
 if(!pistol){
  body(park,-.275,.211,-.057,w,.122,.016)
  body(rail,-.264,.199,.001,w+.001,.071,.012)
  body(black,-.244,.238,-.015,w+.003,.019,.003)
  body(park,.157,.337,-.054,.042,.104,.014)
  cyl(p,black,0,0,.255,.04,.237,pi/2)
  body(black,-.693,-.273,-.046,.041,.104,.013)
  body(bronze,-.667,-.294,-.048,.047,.108,.015)
  box(p,black,0,.069,-.234,.068,.016,.893)
  for(let j=0;j<48;j++)box(p,j%3?rail:edge,0,.083,.207-j*.0186,.083,.012,.011)
  for(let s of [-1,1]){
   for(let i=0;i<10;i++){
    const z=-.318-i*.035
    box(p,black,.0473*s,.025,z,.002,.014,.024)
    box(p,park,.0474*s,-.01,z,.002,.016,.025)
   }
   box(p,black,s*w,.031,.012,.012,.035,.171)
   box(p,edge,s*(w+.006),.031,.018,.007,.018,.143)
   box(p,park,s*(w+.011),.033,.062,.014,.029,.033)
   for(let z of [-.235,-.164,-.085,.103,.182]){
     cyl(p,black,s*(w+.002),-.028,z,.009,.01,0,pi/2);cyl(p,edge,s*(w+.007),-.028,z,.006,.004,0,pi/2)
   }
   box(p,black,.049*s,.048,.17,.042,.025,.029)
   box(p,bronze,s*(w+.006),-.041,.11,.013,.018,.06,.32)
  }
  cyl(p,black,0,.004,(L-.659)*.5,.019,-L-.639,pi/2)
  cyl(p,park,0,.004,L+.059,.029,.133,pi/2)
  for(let i=0;i<6;i++)cyl(p,black,0,.004,L+i*.015,.03,.005,pi/2)
  box(p,black,0,.091,-.615,.048,.016,.092)
  box(p,park,0,.108,-.619,.012,.03,.014)
  // Reflex optic, adjustment caps, mount, fasteners and rear controls
  body(black,-.138,.033,.088,.067,.043,.008)
  body(bronze,-.132,.021,.098,.069,.031,.006)
  box(p,rail,0,.136,-.043,.12,.018,.141)
  for(let s of [-1,1]){
   box(p,black,.067*s,.173,-.052,.016,.094,.094)
   box(p,edge,.068*s,.173,-.052,.012,.09,.099)
   stick(p,edge,[.067*s,.217,-.052],[.048*s,.239,-.052],.014,.097)
   box(p,park,s*.064,.172,-.047,.011,.085,.093)
   cyl(p,black,s*.078,.166,-.043,.028,.013,0,pi/2)
   cyl(p,edge,s*.087,.166,-.043,.023,.01,0,pi/2)
   for(let i=0;i<14;i++)box(p,rail,s*.092,.166+.02*sin(i*TAU/14),-.043+.02*cos(i*TAU/14),.005,.005,.005)
   cyl(p,tire,s*.049,.114,.039,.01,.007,pi/2)
   cyl(p,edge,s*.049,.114,.044,.006,.002,pi/2)
   box(p,black,s*.016,.114,.039,.023,.021,.01)
   box(p,0xbab9b2,s*.016,.114,.0435,.012,.0015,.0009)
  }
  box(p,0xbab9b2,.016,.114,.0435,.0015,.012,.0009)
  body(rail,-.102,-.002,.231,.052,.015,.004)
  box(p,black,0,.23,-.051,.096,.006,.094)
  flat(p,sign(mg?'H M G   /   1 2':'R - 6     O P T I C','#282927','#b4b0a5'),0,.135,.043,.073,.014)
  const lens=new T.MeshBasicMaterial({transparent:true,opacity:.10,color:0x4c97ac,depthWrite:false})
  flat(p,lens,0,.186,-.071,.118,.088)
  if(mg)for(let i=0;i<14;i++){
    cyl(p,0xa3844a,-.079-i*.023,-.012-i*i*.0006,-.08,.014,.137,pi/2)
    cyl(p,0x735536,-.079-i*.023,-.012-i*i*.0006,-.153,.009,.038,pi/2)
    box(p,metal,-.079-i*.023,-.012-i*i*.0006,-.068,.018,.034,.034)
  }
  box(mag,black,0,-.147,-.178,.079,.228,.129,.16)
  for(let i=0;i<3;i++)box(mag,rail,0,-.142,-.139-i*.037,.082,.19,.021,.16)
  box(p,park,0,-.061,-.168,.098,.079,.166)
 }else{
  body(black,L,.038,-.025,.034,.064,.009)
  body(edge,L+.005,.054,.015,.035,.052,.007)
  body(black,-.12,.013,.065,.039,.017,.003)
  for(let s of [-1,1]){
   box(p,park,s*.025,.088,.007,.019,.026,.021)
   cyl(p,warm,s*.024,.092,.018,.004,.002,pi/2)
   for(let i=0;i<8;i++)box(p,black,s*.035,.041,.034-i*.009,.003,.036,.004,.22)
  }
  box(p,black,0,.082,-.249,.011,.033,.022)
  cyl(p,red,0,.093,-.235,.004,.006,pi/2)
  box(mag,black,0,-.149,.021,.055,.131,.065,-.18)
 }
 box(p,black,0,-.104,pistol?0:.07,.062,.169,.086,-.27)
 function arm(s,x,y,z){
  const a=[s*.252,-.33,.292],b=[x,y,z]
  stick(p,0x454538,a,b,.083,.08,true)
  for(let i=0;i<7;i++){
   const t=i/8
   egg(p,i%2?0x414133:0x4a4a3b,mix(a[0],x,t),mix(a[1],y,t),mix(a[2],z,t),.09,.099,.098,.3)
  }
  egg(p,black,x,y,z,.081,.092,.103)
  egg(p,grip,x,y+.038,z-.045,.071,.072,.102,.13)
  for(let i=0;i<4;i++){
   const j=z-.109+i*.034
   egg(p,black,x*.81,y+.068,j,.043,.041,.023)
   egg(p,0x383932,x*.82,y+.087,j,.037,.022,.019)
  }
  egg(p,grip,x*.91,y+.105,z-.06,.035,.025,.086,-.1,0,s*.34)
  for(let i=0;i<3;i++)egg(p,black,x*.92,y+.117,z-.105+i*.02,.033,.016,.008)
 }
 arm(1,.03,-.164,pistol?.056:.14)
 if(!pistol&&!mg)arm(-1,-.075,-.117,-.399)
 if(pistol)arm(-1,-.036,-.166,.004)
 if(!pistol)detailing(p,mg)
 bake(p);bake(mag);for(let o of [...p.children,...mag.children])if(o.material===lit)o.material=weaponMaterial
 const burst=new T.Sprite(new T.SpriteMaterial({map:flashMap,blending:T.AdditiveBlending,depthWrite:false}))
 root.add(burst);burst.position.set(0,.006,L-.036);burst.visible=false
 return {root,mag,burst,optic:pistol?.098:.186}
}

// Microtexture and cool skylight on machined materials. Use object space so the finish follows the part.
let weaponMaterial,carMaterial,windowMaterial
function finishes(noise){
 function make(strength,spec,gloss,glass=false){
  let m=new T.MeshPhongMaterial({vertexColors:true,specular:spec,shininess:gloss})
  m.customProgramCacheKey=()=>String(strength)+':'+glass
  m.onBeforeCompile=shader=>{
   shader.uniforms.surfaceNoise={value:noise}
   shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;')
   shader.fragmentShader='uniform sampler2D surfaceNoise; varying vec3 localP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 st=(localP.xy+localP.zz*vec2(.821,.273))*${strength.toFixed(1)};
    vec3 grit=texture2D(surfaceNoise,st).rgb-.5;
    vec3 grime=texture2D(surfaceNoise,st*.06).rgb-.5;
    float wear=texture2D(surfaceNoise,st*vec2(.036,.53)).b;
    float chip=smoothstep(.78,.91,wear)*smoothstep(.1,.49,grime.r);
    diffuseColor.rgb*=1.+grit.r*.48+grit.g*.29+grime.g*.25+grime.r*.26+chip*1.2;
    diffuseColor.rgb+=vec3(.049,.047,.042)*chip;
    `).replace('#include <opaque_fragment>',`
    vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 vWorld=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    vec3 reflectDir=reflect(-vWorld,nWorld);
    ${glass?`
     float y=reflectDir.y;
     float a=atan(reflectDir.z,reflectDir.x);
     float edge=.22+.19*texture2D(surfaceNoise,vec2(a*.014,.2)).r;
     float env= .17+smoothstep(edge-.075,edge+.066,y)*.76;
     env+=.125*step(.49,fract(a*12.))*step(.52,fract(y*19.))*step(y,edge);
     outgoingLight=vec3(.076,.11,.147)*env*(.65+fres)+.008*grime.r;
    `:`
     outgoingLight+=vec3(.103,.13,.164)*(fres+.038)*(.52+.48*nWorld.y)*(1.+grit.r*.82);
     outgoingLight+=vec3(.022,.023,.028)*max(0.,nWorld.y)*(.52+grime.b);
    `}
    #include <opaque_fragment>`)
  }
  return m
 }
 weaponMaterial=make(6,0x323235,32)
 carMaterial=make(.86,0x2c3036,33)
 windowMaterial=make(.42,0x526477,38,true)
}
function detailing(p,mg){
 const black=0x161718,alloy=0x585858
 for(let s of [-1,1]){
  for(let i=0;i<6;i++){
   // Shallow serrations on the hood.
   box(p,0x383e41,s*.0747,.188,-.088+i*.011,.0028,.037,.004)
  }
  box(p,alloy,s*.0653,.174,-.0009,.002,.082,.002)
  for(let h of [.153,.21]){
   cyl(p,black,s*.068,h,-.0018,.0054,.005,pi/2)
   box(p,alloy,s*.068,h,.0011,.006,.0014,.001,.03,0,s*.31)
  }
  cyl(p,0x101315,s*.025,.106,.039,.0044,.004,pi/2)
  for(let i=0;i<7;i++){
   const z=.067+i*.022
   box(p,black,s*.049,.032,z,.004,.021,.009,.17)
  }
  box(p,0x171b1f,s*.055,.092,-.04,.029,.023,.141)
  box(p,0x3b3d3f,s*.047,.075,.123,.009,.006,.178)
 }
 for(let i=0;i<12;i++){
  let x=(i-5.5)*.0069
  box(p,black,x,.021,.238,.004,.049,.019)
 }
 box(p,black,0,.056,.204,.092,.022,.017)
 for(let z of [-.25,-.145,.064,.147]){
  box(p,0x71746e,0,.089,z,.033,.001,.004)
 }
 box(p,0x1b1d1f,0,.087,.118,.034,.009,.139)
 for(let i=0;i<7;i++)box(p,alloy,0,.092,.07+i*.016,.019,.002,.002)
 cyl(p,basic(0x7dff94),.032,.115,.043,.0028,.003,pi/2)
}

function cabin(){
 const c=group(view),p=group(c),dark=0x15191c,frame=0x363b39
 // Windshield surround, lock bolts and external armored hood
 shell(p,0x3d4443,[[-2.94,-.491,.96,.091,.028],[-1.17,-.322,1.18,.094,.032],[-.833,-.28,1.24,.081,.02]])
 for(const s of [-1,1]){
  box(p,dark,s*.914,-.226,-1.78,.127,.086,1.41,-.083)
  box(p,dark,s*.914,-.121,-2.32,.091,.25,.174)
  stick(p,frame,[s*1.12,-.536,-.997],[s*1.08,.64,-.76],.111,.128)
  stick(p,dark,[s*1.05,-.536,-1.027],[s*1.025,.61,-.79],.035,.061)
  for(let j=0;j<12;j++)cyl(p,0x555751,s*1.087,-.391+j*.08,-.91+j*.017,.014,.035,pi/2)
  box(p,frame,s*1.14,-.368,-.51,.118,.39,1.05)
  box(p,dark,s*1.118,-.141,-.594,.071,.142,.74)
  for(let i=-1;i<=1;i++)box(p,frame,s*.36+i*.052,-.248,-1.449,.031,.044,.328,-.08)
 }
 box(p,frame,0,.522,-.776,2.61,.238,.288)
 box(p,dark,0,.421,-.815,2.6,.083,.128)
 for(let i=-13;i<=13;i++)cyl(p,steel,.078*i,.423,-.743,.009,.012,pi/2)
 box(p,dark,0,-.383,-.823,2.41,.348,.35)
 box(p,frame,0,-.28,-.755,2.35,.16,.221)
 box(p,metal,0,-.27,-.681,1.89,.142,.159)
 for(let i=0;i<24;i++)box(p,0x111419,.341+i*.016,-.238,-.594,.008,.066,.028)
 for(let i=0;i<8;i++){
  box(p,dark,-.354-i*.036,-.243,-.575,.029,.058,.046)
  box(p,basic(i==4?0xff6539:0x79c4bf),-.354-i*.036,-.226,-.551,.011,.004,.004)
 }
 shell(p,0x1b2021,[[-.76,-.371,.26,.205,.05],[-.586,-.37,.298,.193,.043]])
 for(let i=-2;i<=2;i++){
  let x=.107*i,y=-.264,r=i==0?.067:.046
  cyl(p,0x484e4c,x,y,-.581,r,.016,pi/2)
  cyl(p,basic(0x101416),x,y,-.569,r*.928,.018,pi/2)
  for(let j=0;j<29;j++){
   let a=(j/28-.5)*4.21
   box(p,basic(j>24?0xff743a:0x8db1af),x+sin(a)*r*.74,y+cos(a)*r*.74,-.557,.0013,j%4?.005:.013,.001,0,0,-a)
  }
  if(i)stick(p,red,[x,y,-.553],[x+.019,y+.023,-.553],.002)
 }
 flat(p,sign('RAVEN   //   06','#15191b','#bbb9a7'),.326,-.212,-.546,.109,.026)
 for(let s of [-1,1]){
   let pivot=[s*.423,-.196,-.89]
   stick(p,dark,pivot,[s*.296,-.135,-.979],.013,.015)
   stick(p,dark,[s*.263-.23,-.134,-.982],[s*.263+.23,-.134,-.982],.012,.006)
 }
 bake(p);for(let o of p.children)if(o.material===lit)o.material=weaponMaterial
 let needle=group(c,0,-.264,-.546)
 box(needle,red,0,.024,0,.0027,.057,.003);cyl(needle,metal,0,0,.002,.009,.006,pi/2)
 let wheel=group(c,0,-.322,-.402)
 mesh(wheel,dark,new T.TorusGeometry(.19,.018,12,52),0,0,0)
 for(let s of [-1,1]){
  stick(wheel,metal,[s*.19,.011,0],[0,-.021,0],.031)
  egg(wheel,0x282920,s*.183,.042,.003,.046,.062,.035,.187,0,s*.27)
  stick(wheel,0x494a39,[s*.184,.036,.018],[s*.273,-.131,.112],.057,.057,true)
  for(let i=0;i<4;i++)egg(wheel,dark,s*.173,.012+.016*i,.027,.025,.013,.016)
 }
 bake(wheel)
 c.visible=false;return {c,needle,wheel}
}
