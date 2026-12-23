// The molecular model uses nm. The alternating glucose residues are
// schematic chair conformations, repeated along the chain's local x axis.
function cellulose(s){
 const sites=[],edges=[]
 function unit(j,y,z,angle,shift){
  const flip=j%2===0?1:-1
  const point=(kind,x,b,c,parent)=>{
   let atom={kind,pos:v(j*.518+x-.131+shift,flip*(b*cos(angle)-c*sin(angle)),flip*(b*sin(angle)+c*cos(angle)))}
   atom.pos.y+=y;atom.pos.z+=z-.026
   if(parent)edges.push([parent,atom])
   sites.push(atom)
   return atom
  }
  const ring=[[.131,0,.026],[.065,-.119,-.025],[-.066,-.119,.026],[-.131,0,-.026],[-.065,.118,.026],[.066,.118,-.026]]
  let r=ring.map((p,i)=>point(i===5?1:0,...p))
  r.forEach((a,i)=>edges.push([a,r[(i+1)%6]]))
  for(let i=0;i<5;i++){
   let [x,b,c]=ring[i]
   point(2,x,b,c+Math.sign(c)*.108,r[i])
  }
  let o=point(1,.13,-.228,.041,r[1]);point(2,.219,-.247,.01,o)
  o=point(1,-.136,-.225,-.041,r[2]);point(2,-.211,-.247,.014,o)
  let c6=point(0,-.139,.237,-.035,r[4])
  point(2,-.236,.21,-.071,c6);point(2,-.083,.281,-.117,c6)
  o=point(1,-.162,.331,.071,c6);point(2,-.086,.384,.095,o)
  return [r[3],point(1,.259,.058,-.016,r[0])]
 }
 for(let k=0;k<4;k++)for(let i=-5;i<=5;i++){
  if(k===0&&abs(i)>2)continue
  const j0=i===0&&k===0, phase=j0?0:range(-.24,.24)
  let last=null
  for(let j=-12;j<=12;j++){
   let pair=unit(j,i*.74+k%2*.37,-k*.51-(j0?0:.18*abs(i)+.31),phase,phase)
   if(last)edges.push([last,pair[0]])
   last=pair[1]
  }
 }
 let look=new T.Group();s.add(look);look.rotation.z=.28
 const instVert=`
 varying vec3 K,N,V;
 void main(){
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
  V=-mv.xyz;N=normalMatrix*mat3(instanceMatrix)*normal;K=instanceColor;
  gl_Position=projectionMatrix*mv;
 }`
 const enamel=shader(instVert,`
 varying vec3 K,N,V;
 void main(){
  vec3 n=normalize(N),eye=normalize(V);
  vec3 key=normalize(vec3(-.45,.8,.56));
  vec3 h=normalize(key+eye);
  float nd=dot(n,key);
  float fres=pow(1.-sat(dot(n,eye)),2.5);
  float highlight=pow(sat(dot(n,h)),42.);
  float line=pow(sat(dot(n,normalize(vec3(.61,.49,.64)))),16.);
  float ao=.47+.53*sat(dot(eye,n));
  vec3 c=K*(.36+.56*nd+.16*nd*nd)*ao;
  c+=vec3(.54,.88,1.)*(highlight*.88+pow(sat(dot(n,h)),8.)*.21);
  c+=vec3(1.,.75,.43)*line*.61;
  c+=vec3(.15,.63,.8)*fres*(.43+.52*n.x);
  c+=vec3(.036,.096,.14)*(.57-.55*n.y);
  c+=K*pow(sat(dot(n,vec3(.02,-.89,.47))),6.)*.21;
  float fog=1.-exp(-max(0.,V.z-viewH-.048)*2.24);
  gl_FragColor=vec4(mix(c,vec3(.009,.033,.056),fog),1.);
 }`,{side:T.FrontSide})
 const temp=new T.Object3D(),up=v(0,1,0),col=new T.Color()
 function batch(items,g,apply){
  const radius=a=>(a.pos||a[0].pos).length()
  items.sort((a,b)=>radius(a)-radius(b))
  const bounds=items.map(radius)
  const mesh=new T.InstancedMesh(g,enamel,items.length)
  mesh.onBeforeRender=()=>{
   // Retain out-of-focus neighbouring chains beyond the visible segment.
   const limit=Math.max(1.7,uniform.viewH.value)*Math.max(1,cam.aspect*.55)+2.6
   let lo=0,hi=bounds.length
   while(lo<hi){
    const mid=(lo+hi)>>1
    if(bounds[mid]<limit)lo=mid+1;else hi=mid
   }
   mesh.count=lo
  }
  items.forEach((a,i)=>{
   apply(a);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,col)
  })
  mesh.frustumCulled=false;look.add(mesh)
 }
 for(let n=0;n<2;n++){
  const test=p=>p.lengthSq()<1.41?1:0
  batch(sites.filter(p=>test(p.pos)===n),new T.SphereGeometry(1,n?26:8,n?18:6),p=>{
   temp.position.copy(p.pos);temp.scale.setScalar([.054,.051,.031][p.kind])
   col.setRGB(...[[.165,.41,.51],[1.,.225,.087],[.95,.93,.83]][p.kind])
  })
  batch(edges.filter(e=>test(e[0].pos)===n),new T.CylinderGeometry(1,1,1,n?12:6),([a,b])=>{
   let axis=b.pos.clone().sub(a.pos)
   temp.position.copy(a.pos).lerp(b.pos,.5);temp.scale.set(.013,axis.length(),.013)
   temp.quaternion.setFromUnitVectors(up,axis.normalize());col.setRGB(.64,.77,.77)
  })
 }
 s.background=new T.Color(.009,.044,.076)
 motes(s,6,340,0)
}
function electronCloud(s){
 // A three-dimensional density illustration. The bright marker represents
 // the centre of the atom. It does not depict the nuclear radius.
 const bg=obj(s,frame,shader(fullscreen,`
 varying vec2 uv0;uniform float aspect;
 void main(){
  vec2 p=(uv0-.5)*vec2(aspect,1.)*viewH;
  float r=length(p);
  vec3 c=vec3(.006,.019,.05)+vec3(.022,.18,.25)*exp(-r*r*92.);
  c+=vec3(.027,.22,.23)*exp(-r*r*330.)+vec3(1.,.48,.07)*exp(-r*82.);
  c+=vec3(.92,.68,.5)*exp(-r*r*96000.);
  gl_FragColor=vec4(c,1.);
 }`,{depthWrite:false,depthTest:false}));bg.renderOrder=-1
 let g=new T.BufferGeometry(),p=[],attrib=[]
 const count=software?62000:135000
 for(let i=0;i<count;i++){
  let u=range(-1,1),a=range(-PI,PI),r
  const inner=rand()<.11
  if(inner)r=-.004* Math.log(rand()*rand()*rand())
  else r=.024-.0142*Math.log(rand()*rand()*rand()*rand()*rand())
  let m=sqrt(1-u*u)
  let x=r*m*cos(a),y=r*u,z=r*m*sin(a)
  // Polar enhancement of the outer density suggests angular structure.
  if(!inner && rand()<.48){
    if(i%2===0){x*=.45;y*=.54;z=Math.sign(z)*sqrt(r*r-x*x-y*y)}
    else {y*=.54;z*=.45;x=Math.sign(x)*sqrt(r*r-z*z-y*y)}
  }
  p.push(x,y,z)
  attrib.push(rand(),rand(),r)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(attrib,3))
 const dots=new T.Points(g,shader(`
 attribute vec3 seed;varying vec3 tint;
 void main(){
  float a=clock*.23+seed.x*6.28;
  vec3 p=position+vec3(sin(a),cos(a),sin(a*1.37))*.002;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float strength=pow(seed.y,5.)*.78+.086;
  float dilation=clamp(.37/-mv.z,.4,1.72);
  gl_PointSize=max(1.,pixels*.0027*dilation*(.57+seed.x*1.38));
  tint=mix(vec3(1.,.34,.055),vec3(.081,.65,1.),smoothstep(.03,.069,seed.z));
  tint=mix(tint,vec3(1.,.87,.63),step(.966,seed.y)*smoothstep(.02,.055,seed.z));
  tint*=mix(.38,1.,smoothstep(.016,.05,seed.z))*strength*.69*${software?'1.6':'1.'}*(.65+.35*sin(a*3.+seed.y*10.))*(.7+.42*position.z/.13);
  gl_Position=projectionMatrix*mv;
 }`,`
 varying vec3 tint;
 void main(){
  float r=length(gl_PointCoord-.5)*2.;
  gl_FragColor=vec4(tint,1.-smoothstep(.16,1.,r));
 }`,{blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 dots.frustumCulled=false;s.add(dots)
}
stage(1e-9,9.06,9.57,cellulose)
stage(1e-9,10.21,10.61,electronCloud)

