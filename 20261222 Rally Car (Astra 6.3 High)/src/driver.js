// Driver. A small cube camera samples the same moving scenery
// seen through the windscreen. Reflection vectors use the deformed surface's
// actual normal in car coordinates, then intersect the side and front glass.
const driver=group(car),body=group(driver),head=group(driver),arms=group(car)
const probeRT=new T.WebGLCubeRenderTarget(192,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const probe=new T.CubeCamera(.18,128,probeRT)
// Roof and floor are opaque. Only the four horizontal probe views see glass.
for(let i of [2,3]){probe.children[i].layers=new T.Layers();probe.children[i].layers.disableAll()}
const probeMat=(isVisor,map=null)=>new T.ShaderMaterial({
 uniforms:{env:U(probeRT.texture),baseMap:U(map),lightLevel:illum,visor:U(isVisor?1:0),wiperAngle:U(0),grain:noiseU},
 side:T.DoubleSide,
 vertexShader:`varying vec3 norm,pos;varying vec2 st;void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;
 norm=normalize(mat3(modelMatrix)*normal);st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`,
 fragmentShader:`varying vec3 norm,pos;varying vec2 st;
 uniform samplerCube env;uniform sampler2D baseMap;
 uniform float lightLevel,visor,wiperAngle;uniform sampler2D grain;
 float windowShape(vec2 p,vec2 b,float rad){
  vec2 q=abs(p)-b+rad;float d=min(max(q.x,q.y),0.)+length(max(q,vec2(0.)))-rad;
  return 1.-smoothstep(-.008,.008,d);
 }
 void main(){
  vec3 N=normalize(norm);vec3 V=normalize(cameraPosition-pos);
  if(dot(N,V)<0.)N=-N;
  vec3 R=reflect(-V,N);
  float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
  vec3 pn=vec3(0.,-.54,.842);
  float tf=dot(vec3(0.,.805,-.953)-pos,pn)/min(-.001,dot(pn,R));
  vec3 f=pos+R*tf;
  float wind=windowShape(vec2(f.x,f.y-1.157),vec2(.815,.30),.054);
  float ts=(sign(R.x)*.826-pos.x)/(R.x+.000001);
  vec3 s=pos+R*ts;
  float side=windowShape(vec2(s.z-.026,s.y-1.158),vec2(.665,.273),.048);
  side*=smoothstep(-.91,-.87,s.z-.7*(s.y-.82));
  float aperture=max(wind,side)*(1.-smoothstep(.91,.995,abs(R.y)/max(.01,max(abs(R.x),abs(R.z)))));
  vec2 w=vec2(f.x-.105,(f.y-.794)/.842);
  float blade=dot(w,vec2(cos(wiperAngle),sin(wiperAngle)));
  float wiper=(1.-smoothstep(.004,.013,abs(blade)))*(1.-smoothstep(.791,.811,length(w)))*step(0.,w.y);
  vec3 e=textureCube(env,R,visor>.5?0.:1.4).rgb;
  float L=dot(e,vec3(.27,.62,.11));
  e=mix(e,vec3(L),.18);
  vec3 reflected=clamp((e-.22)*1.55+.147,0.,1.15)*aperture*(1.-.84*wiper*wind);
  vec3 ceiling=vec3(.049,.06,.077)*smoothstep(-.21,.9,R.y);
  float glint=.065*pow(max(0.,dot(R,normalize(vec3(.17,.5,-1.)))),4.);
  vec3 c;
  if(visor>.5){
   vec3 coat=mix(vec3(.47,.69,.79),vec3(1.18,.89,.58),smoothstep(.23,.86,st.y));
   coat=mix(coat,vec3(.96,1.01,1.06),.62);
   c=vec3(.036,.045,.059)+.60*ceiling+(reflected*(.88+.19*edge))*coat+glint;
   c+=.056*edge+vec3(.024,.038,.045)*aperture;
   c+=vec3(.13,.18,.21)*pow(1.-abs(st.y-.72),6.)*(.21+.38*edge);
   c+=.035*smoothstep(.82,.95,st.y);
   c*=.66+.34*smoothstep(.0,.08,min(st.y,1.-st.y));
  }else{
   float n=max(0.,dot(N,normalize(vec3(.23,.91,-.84))));
   vec3 color=texture2D(baseMap,st).rgb;
   float shade=.27+.49*n+.13*max(N.y,0.)+.08*(1.-N.z);
   c=color*shade*sqrt(lightLevel)*.85+.053*edge+reflected*(.22+.53*edge)+ceiling*.66;
   c+=.045*pow(max(dot(R,normalize(vec3(.64,.36,-1.))),0.),8.);
  }
  c+=(texture2D(grain,st*vec2(3.,1.3)).b-.5)*.018;
  gl_FragColor=vec4(c,1.);
 }`
})
function livery(){
 const c=surface(2048,1024)
 c.fillStyle='#13181f';c.fillRect(0,0,2048,1024)
 function polygon(color,pts){
  c.fillStyle=color;c.beginPath();for(let p of pts)c.lineTo(...p);c.closePath();c.fill()
 }
 for(let sign of [-1,1]){
  c.save();c.translate(1024,0);c.scale(sign,1)
  polygon('#eae8dc',[[0,0],[1024,0],[1024,219],[831,152],[367,274],[211,221],[0,244]])
  polygon('#202329',[[126,0],[824,0],[644,83],[302,133]])
  polygon('#ef4019',[[411,0],[595,0],[488,58],[353,71]])
  polygon('#f3431d',[[1024,192],[621,154],[382,270],[426,273],[622,202],[1024,349]])
  polygon('#e2e6de',[[1024,368],[623,214],[459,273],[620,245],[1024,426]])
  polygon('#e9ece1',[[1024,398],[729,350],[205,806],[0,828],[0,895],[421,769],[830,519],[1024,609]])
  polygon('#b93317',[[1024,448],[767,393],[233,800],[464,713],[785,467],[1024,556]])
  polygon('#f6441b',[[1024,622],[834,524],[492,768],[0,908],[0,960],[349,919],[717,745],[1024,791]])
  polygon('#11161b',[[218,912],[539,783],[817,689],[1024,821],[1024,879],[821,798]])
  polygon('#dedfd9',[[114,932],[798,742],[1024,858],[1024,902],[814,834]])
  for(let i=0;i<9;i++)polygon('#7c858a',[[604+i*16,321-i*4],[612+i*16,319-i*4],[634+i*16,342-i*6],[624+i*16,346-i*6]])
  c.restore()
 }
 c.fillStyle='#11161d';c.fillRect(0,963,2048,61)
 c.fillStyle='#e8e9de';c.font='italic 900 43px Arial';c.textAlign='center';c.fillText('A P E X',1024,224)
 return tex(c,false)
}
const lacquer=probeMat(false,livery()),mirrorVisor=probeMat(true)
const graphite=mat(0x15191c,45,0x565b61),trim=mat(0x0a0c0e,15,0x121414)
const profile=[
 [-.163,.091,.144,.088],[-.157,.115,.181,.106],[-.141,.126,.195,.121],
 [-.109,.136,.197,.142],[-.075,.14,.186,.155],[-.044,.143,.165,.163],
 [.006,.145,.159,.168],[.058,.138,.164,.165],[.088,.13,.155,.151],
 [.12,.111,.129,.13],[.143,.086,.104,.102],[.16,.053,.068,.065],[.169,.027,.038,.033],[.172,.001,.001,.001]
]
function sections(y,k){
 const a=profile
 let i=0;while(i<a.length-2&&y>a[i+1][0])i++
 let p=a[i],q=a[i+1],l=a[max(0,i-1)],r=a[min(a.length-1,i+2)]
 let t=sat((y-p[0])/(q[0]-p[0])),d=q[0]-p[0]
 return mix(p[k],q[k],t*t*(3-2*t))+t*(1-t)*d*((1-t)*(q[k]-l[k])/(q[0]-l[0])-t*(r[k]-p[k])/(r[0]-p[0]))
}
function helmetPoint(a,y,e=0){
 return V((sections(y,1)+e)*sin(a),y,-(sections(y,cos(a)>0?2:3)+e)*cos(a))
}
mesh(head,sheet(112,54,(u,v)=>helmetPoint((u-.5)*TAU,mix(-.163,.172,v))),lacquer)
function visorPoint(a,v,offset=0){
 let x=a/1.49,side=pow(abs(x),3.6)
 let b=-.061+.041*side-.005*cos(a*3),t=.076-.029*side
 let y=mix(b,t,v)
 let bulge=.0067*(1.-(v-.52)**2*4)
 return V((.15+bulge+offset)*sin(a),y,-(.19+bulge*1.07+offset)*cos(a))
}
mesh(head,sheet(70,20,(u,v)=>visorPoint((u-.5)*2.98,v)),mirrorVisor)
for(let v of [0,1]){
 let path=Array.from({length:51},(_,i)=>visorPoint(-1.49+2.98*i/50,v,.0002))
 tube(head,trim,path,v?.005:.004,8,64)
 tube(head,graphite,path.map(p=>p.clone().add(V(0,v?.005:-.004,0))),.0015,6,52)
}
for(let y of [-.154,-.159]){
 const pts=Array.from({length:72},(_,i)=>helmetPoint(TAU*i/72,y,.0006))
 tube(head,trim,pts,.004,8,90,true)
}
mesh(head,sheet(50,6,(u,v)=>visorPoint((u-.5)*2.96,v*.042+.93,.001)),graphite)
for(let side of [-1,1]){
 const cap=group(head,side*.156,.008,-.017);cap.rotation.y=side*PI*.5
 cap.scale.set(.76,.76,.76)
 coax(cap,trim,0,0,-.011,.029,.017,.028)
 coax(cap,steel,0,0,.006,.023,.002,.02)
 coax(cap,graphite,0,0,.008,.018,.003)
 ring(cap,steel,0,0,.011,.016,.0008)
 bolt(cap,0,0,.011,.008,alloy)
 for(let a of [-1,1])bolt(cap,.016*a,.009*a,.008,.0025)
 const radio=group(head,.136*side,-.082,.003);radio.rotation.y=side*1.49;radio.scale.setScalar(.71)
 coax(radio,graphite,0,0,-.008,.023,.014)
 ring(radio,steel,0,0,.006,.015,.0024)
 bolt(radio,0,0,.007,.01,alloy)
 let gasket=[]
 for(let i=0;i<16;i++)gasket.push(visorPoint(side*1.49,i/15))
 tube(head,trim,gasket,.005)
 for(let j=0;j<4;j++){
  const a=side*(.25+.115*j)
  let loc=helmetPoint(a,-.099,.0012)
  let vent=sphere(head,trim,...loc,.0035,.010,.0023,14)
  vent.rotation.y=-a;vent.rotation.z=-.17*side
 }
 for(let j=0;j<3;j++){
  let pts=[]
  for(let i=0;i<9;i++)pts.push(helmetPoint(side*(.59+j*.114+i*.032),.1+i*.004,.0012))
  tube(head,graphite,pts,.0033)
 }
}
const suit=woven(0x303338,6,.0015,0x17191c),patches=woven(0x1e2329,5),seam=mat(0x57595c,11,0x161717)
const harness=woven(0xb72b16,9,.0014,0x222222),strapEdge=mat(0x581511,10,0x161414)
sphere(body,suit,0,.736,.202,.211,.262,.16)
sphere(body,patches,0,.969,.213,.115,.117,.116)
sphere(body,padding,0,.654,.351,.277,.325,.105)
for(let side of [-1,1]){
 sphere(body,suit,side*.174,.871,.175,.113,.101,.12)
 for(let k of [.14,.29]){
  let points=[]
  for(let j=0;j<=16;j++){
   let a=-1.4+2.8*j/16
   points.push(V(side*(.174+.113*cos(a)*cos(k)),.871+.101*cos(a)*sin(k),.175+.12*sin(a)))
  }
  tube(body,patches,points,.0015)
 }
 let seat=rounded(body,padding,side*.239,.756,.34,.094,.43,.17,.045)
 seat.rotation.z=side*.26
 let path=(u,v)=>{
  let a=mix(-1.29,1.53,v)
  return V(side*(.122+.018*sin(a)+.071*(u-.5)),.83+.147*cos(a),.189-.167*sin(a))
 }
 const strap=mesh(body,sheet(12,24,path),harness);strap.material.side=T.DoubleSide
 for(let u of [.04,.96])tube(body,strapEdge,Array.from({length:25},(_,i)=>path(u,i/24)),.002)
}
const glove=mat(0xa5aaa6,17,0x292a2b),leather=woven(0x90918d,4,.0014,0x262624),stitch=mat(0xb4b5a9,14,0x222222)
const sleeves=[]
function makeArm(s){
 let palm=group(rim,s*.169,.017,0)
 // The fingers curl around the far side of the suede rim and the thumb
 // crosses its inner edge. A compliant fabric sleeve joins wrist and shoulder.
 function hand(u,v,offset=0){
  let a=(u-.5)*TAU,width=.039-.015*smooth(.72,1,v)-.01*smooth(.13,0,v)
  let r=width+offset+.00085*sin(4*a+2*v)*cos(v*21)
  let y=mix(-.071,.048,v),z=.018+.026*(1-v)
  return V(s*.015+r*sin(a),y,z+.72*r*cos(a))
 }
 mesh(palm,sheet(36,25,hand),leather)
 sphere(palm,leather,s*.015,.035,.017,.032,.022,.024)
 sphere(palm,leather,s*.015,-.055,.037,.032,.027,.023)
 mesh(palm,sheet(12,12,(u,v)=>hand(.36+.28*u,.075+.54*v,.001)),patches)
 for(let j=0;j<4;j++){
  let y=.036-.021*j,x=(j===0?.031:.036)-.003*j
  tube(palm,glove,[V(s*x,y,.025),V(s*(x+.002),y,.003),V(s*.023,y,-.018),V(s*.004,y,-.027),V(s*-.016,y,-.018),V(-s*.02,y,-.003)],.0124-j*.00042,10,16)
  tube(palm,seam,[V(s*(x+.011),y-.009,.02),V(s*(x+.012),y-.009,.002),V(s*.03,y-.009,-.018)],.0013)
 }
 tube(palm,leather,[V(s*.014,-.025,.029),V(-s*.006,-.004,.03),V(-s*.018,.013,.018),V(-s*.021,.029,.009)],.017,12)
 sphere(palm,glove,-s*.021,.029,.009,.015,.016,.015,16)
 for(let side of [-1,1]){
  tube(palm,stitch,Array.from({length:13},(_,i)=>hand(.5+side*.14,.095+i*.055,.0014)),.00085)
  tube(palm,side===1?orange:glove,Array.from({length:13},(_,i)=>hand(.5+(i-6)*.019,.51+side*.036-.013*abs(i-6),.003)),.003)
 }
 const knot=group(palm,s*.015,-.047,.045)
 const n=24
 function sleevePart(material,m=36){
  let o=mesh(arms,sheet(n,m,(u,v)=>V(sin(u*TAU),v,cos(u*TAU))),material)
  o.userData.segments=m
  o.frustumCulled=false;o.geometry.attributes.position.setUsage(T.DynamicDrawUsage);return o
 }
 const upper=sleevePart(suit),fore=sleevePart(suit),cuff=sleevePart(leather,20)
 const cuffLine=sleevePart(patches,5),cuffTrim=sleevePart(stitch,2),suitTrim=sleevePart(seam,3)
 let elbowPad=sphere(arms,patches,0,0,0,.069,.067,.072)
 const shoulder=V(),elbow=V(),wrist=V(),axis=V(),uvec=V(),vvec=V(),p=V()
 function loft(o,a,b,r0,r1,wrinkle,from=0,to=1){
  axis.subVectors(b,a).normalize()
  uvec.crossVectors(axis,V(0,0,1)).normalize();vvec.crossVectors(axis,uvec)
  let geo=o.geometry,attr=geo.attributes.position,m=o.userData.segments
  for(let j=0;j<=m;j++){
   let f=j/m,t=mix(from,to,f),rad=mix(r0,r1,f)
   p.lerpVectors(a,b,t)
   for(let i=0;i<=n;i++){
    let z=TAU*i/n
    let wave=sin(t*52+1.45*sin(z*2+t*10)+1.8*cos(z-t*17))
    let w=rad+wrinkle*(.0025*wave+.0016*sin(93*t+2*sin(z+t*10))+.0018*cos(5*z-14*t))
    let x=cos(z)*w,y=sin(z)*w*.94
    attr.setXYZ(i+(m-j)*(n+1),p.x+uvec.x*x+vvec.x*y,p.y+uvec.y*x+vvec.y*y,p.z+uvec.z*x+vvec.z*y)
   }
  }
  attr.needsUpdate=true;geo.computeVertexNormals()
 }
 sleeves.push(()=>{
  knot.getWorldPosition(wrist)
  shoulder.set(.178*s,.872,.179).add(body.position)
  let off=wrist.y-.9
  elbow.set(wheelX+s*(.265+.035*off),.646+.45*off,.042-.42*off+.14*(wrist.z+.29))
  elbow.x+=.21*(wrist.x-wheelX-.18*s)
  elbowPad.position.copy(elbow)
  loft(upper,shoulder,elbow,.093,.065,1)
  loft(suitTrim,shoulder,elbow,.0925,.092,1,.178,.211)
  loft(fore,elbow,wrist,.065,.039,1,0,.762)
  loft(cuff,elbow,wrist,.056,.036,.66,.558,1.022)
  loft(cuffLine,elbow,wrist,.059,.056,.64,.554,.658)
  loft(cuffTrim,elbow,wrist,.055,.0548,.66,.665,.676)
 })
}
makeArm(1);makeArm(-1)
function updateDriver(q,t){
 const lean=.017*Math.tanh(q.lateral*.07)
 body.position.set(-.375-lean, q.heave*.61,.009*Math.tanh(q.acc*.22))
 head.scale.setScalar(.942)
 head.position.set(-.391-lean*1.31,1.157+q.heave*1.36+.002*sin(10*t),.231+.011*Math.tanh(.24*q.acc))
 head.rotation.set(q.acc*.006+.012*sin(4*t)+q.shock*.065,q.neck-.069+.008*sin(14*t),-q.roll*1.55+sin(t*3.5)*.019,'YXZ')
 mirrorVisor.uniforms.wiperAngle.value=lacquer.uniforms.wiperAngle.value=blade.rotation.z
 driver.visible=viewIndex!==2
 for(const move of sleeves)move()
 probe.position.copy(head.position).applyQuaternion(carQ).add(carPos)
 probe.quaternion.copy(carQ)
}
