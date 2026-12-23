let cockpit,driver=false,renderer,world,view,camera,gunCam,mirror,rt,pavement,sky,ambient,keyLight,fillLight,flashLight,city,skyline,tower
let W,H,scale,mirrorMatrix=new T.Matrix4(),chunks=[],ready=false,guns=[]
function resize(){
 W=innerWidth;H=innerHeight;scale=clamp(H/850,.78,1.45)
 let pr=Math.min(devicePixelRatio,[.73,1,1.6][config.quality],Math.sqrt([860000,1970000,3700000][config.quality]/W/H))
 renderer.setPixelRatio(pr);renderer.setSize(W,H,false)
 for(const cam of [camera,gunCam,mirror]){cam.aspect=W/H;cam.updateProjectionMatrix()}
 hud.width=W;hud.height=H
 rt.setSize(Math.floor(W*pr*(config.quality==2?.51:.32)),Math.floor(H*pr*(config.quality==2?.51:.32)))
}
function noiseTexture(){
 let seed=seeded(9612)
 let tex=texture(512,512,(g,w,h)=>{
  let img=g.createImageData(w,h),data=img.data
  for(let i=0;i<w*h;i++){data[i*4]=seed()*255;data[i*4+1]=seed()*255;data[i*4+2]=seed()*255;data[i*4+3]=255}
  g.putImageData(img,0,0)
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.NoColorSpace;tex.anisotropy=1;return tex
}
function init(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.autoClear=false;renderer.setClearColor(0xb1b7ba)
 camera=new T.PerspectiveCamera(68,1,.046,560);camera.rotation.order='YXZ'
 mirror=camera.clone()
 gunCam=new T.PerspectiveCamera(54,1,.025,5)
 world=new T.Scene();world.fog=new T.FogExp2(0xadb4b8,.014)
 view=new T.Scene()
 rt=new T.WebGLRenderTarget(512,256)
 resize()
 ambient=new T.HemisphereLight(0xdce9ff,0x948a84,1.63);world.add(ambient)
 keyLight=new T.DirectionalLight(0xffe0bc,2.16);keyLight.position.set(-.32,.74,-.57);world.add(keyLight)
 fillLight=new T.DirectionalLight(0xb0ccec,.54);fillLight.position.set(.4,.31,1);world.add(fillLight)
 view.add(new T.HemisphereLight(0xd0e2f5,0x676560,1.5))
 let rim=new T.DirectionalLight(0xffc188,3.4);rim.position.set(-2,3,-3);view.add(rim)
 const bounce=new T.DirectionalLight(0xd2e5ff,1.6);bounce.position.set(1,.54,1);view.add(bounce)
 flashLight=new T.PointLight(0xff9036,0,1.6);view.add(flashLight)
 initFX()
 let noise=noiseTexture();finishes(noise)
 sky=mesh(world,new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{grain:{value:noise}},
   vertexShader:`varying vec3 ray;
    void main(){ ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`uniform sampler2D grain;varying vec3 ray;
   float n(vec2 u){return texture2D(grain,u/512.).r-.5;}
   void main(){
     vec3 d=normalize(ray);
     vec2 p=d.xz/max(.12,d.y+.21)*3.2;
     float f=n(p)*.48+n(p*2.1)*.25+n(p*4.2)*.13+n(p*8.4)*.07+n(p*17.)*.04;
     float sun=max(dot(normalize(vec3(-.29,.39,-1.)),d),0.);
     vec3 fog=vec3(.434,.464,.49);
     vec3 sky=mix(vec3(.67,.735,.785),vec3(.096,.158,.21),smoothstep(.02,.82,d.y));
     sky+=f*.98+vec3(1.,.76,.51)*pow(sun,11.)*.67;
     gl_FragColor=vec4(mix(fog,sky,smoothstep(-.08,.28,d.y)),1.);
     #include <colorspace_fragment>
   }`
 }),new T.SphereGeometry(475,36,20),0,0,0)
 sky.renderOrder=-100
 pavement=mesh(world,new T.ShaderMaterial({
  uniforms:{ref:{value:rt.texture},mirrorM:{value:mirrorMatrix},grain:{value:noise},wet:{value:1},dark:{value:0},distanceZ:{value:0},track:{value:0}},
  vertexShader:`varying vec3 pos;varying vec4 refl;uniform mat4 mirrorM;
  void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;refl=mirrorM*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D ref,grain;uniform float wet,dark,distanceZ,track;varying vec3 pos;varying vec4 refl;
  float n(vec2 uv){return texture2D(grain,uv/512.).r-.5;}
  float line(float x,float w){return 1.-smoothstep(w,w+max(.009,fwidth(x)),abs(x));}
  void main(){
   vec2 p=pos.xz;p.y-=distanceZ;
   float dist=length(cameraPosition-pos);
   float l=n(p*.62)+n(p*1.3)*.45+n(p*3.)*.26+n(p*9.)*.14;
   float stone=n(p*89.),fine=n(p*213.);
   float v=l*.14+stone*.43+fine*.33+n(p*16.)*.13;
   float puddle=smoothstep(-.09,.11,l*.46+v*.36);
   vec2 r=refl.xy/refl.w*.5+.5;
   float ripple=(.17+puddle*.95);
   r+=vec2(n(p*39.)*.021,(stone*.22+n(p*vec2(4.,46.))*.14+fine*.09))*ripple;
   vec3 image=texture2D(ref,r).rgb;
   if(wet<.5) image=vec3(.27,.31,.36)*(.7+.35*n(p*2.));
   float grazing=1.-clamp(cameraPosition.y/dist,0.,1.);
   float k=abs(p.x);
   float dashed=smoothstep(3.84,3.91,mod(p.y,7.));
   float paint=line(k-3.55,.065)*dashed+line(k-7.17,.081)+line(k,.065)*dashed;
   float crossing=abs(mod(p.y+13.,48.)-24.);
   paint=max(paint,line(crossing,1.56)*line(mod(p.x+.55,1.1)-.55,.303)*step(k,6.97)*(1.-track));
   paint=max(paint,line(crossing-2.27,.14)*step(k,7.)*(1.-track));
   float streak=sin(k*1.78)*sin(k*3.56);
   float shade=1.-smoothstep(5.2,8.1,k)*.61;
   vec3 base=vec3(.043,.049,.055)*(.81+v*1.24+streak*.128)+vec3(.38,.36,.313)*clamp(paint,0.,1.)*smoothstep(-.27,.235,v+.12);
   vec3 color=base*shade*(1.-.73*dark)+image*(.05+.43*grazing*grazing)*(.94-puddle*.81)*shade;
   color=mix(color,mix(vec3(.416,.452,.49),vec3(.061,.076,.092),dark),1.-exp(-.000205*dist*dist));
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
  }`
 }),plane,0,-.001,-50,22,340,1,-pi/2)
 initArchitecture()
 for(let i=0;i<3;i++){let w=weapon(i);guns.push(w);view.add(w.root)}
 cockpit=cabin();ready=true
}
function render(){
 let u=pavement.material.uniforms
 u.wet.value=config.quality?1:0;u.track.value=part?1:0;u.distanceZ.value=part?distance:0
 sky.position.copy(camera.position)
 camera.updateMatrixWorld()
 if(config.quality){
  mirror.position.copy(camera.position);mirror.position.y*=-1
  mirror.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ')
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  mirror.updateMatrixWorld()
  mirrorMatrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  renderer.setRenderTarget(rt);renderer.clear();pavement.visible=false
  renderer.render(world,mirror);pavement.visible=true;renderer.setRenderTarget(null)
 }
 renderer.clear();renderer.render(world,camera)
 if(part!=1||driver){renderer.clearDepth();renderer.render(view,gunCam)}
}
const shops=[]
let facadeMat,paving,barrierStripe
function initArchitecture(){
 facadeMat=new T.MeshLambertMaterial({map:texture(1254,1254,g=>g.drawImage($('facade'),0,0,1254,1254)),color:0xcecece})
 for(let i=0;i<4;i++)shops.push(new T.MeshLambertMaterial({map:texture(1254,316,(g,w,h)=>g.drawImage($('shops'),0,[0,318,631,944][i],1254,310,0,0,w,h)),color:0xc0c6ca,emissive:0x040302}))
 paving=new T.MeshLambertMaterial({map:texture(512,1536,(g,w,h)=>{
  let R=seeded(271)
  g.fillStyle='#393d41';g.fillRect(0,0,w,h)
  for(let j=0;j<24;j++)for(let i=-1;i<6;i++){
   let k=95+(R()*17|0);g.fillStyle='rgb('+[k,k+1,k+1]+')'
   g.fillRect(i*96+(j%2)*48,j*64,94,62)
  }
  for(let i=0;i<97000;i++){g.fillStyle=R()<.5?'#ffffff14':'#12142036';g.fillRect(R()*w,R()*h,2,2)}
 })})
 barrierStripe=new T.MeshBasicMaterial({map:texture(512,128,g=>{
  g.fillStyle='#f3ede1';g.fillRect(0,0,512,128)
  g.transform(1,0,-.64,1,0,0);g.fillStyle='#ad2817';for(let i=0;i<7;i++)g.fillRect(i*96,0,46,128)
 })})
 tower=makeTower();world.add(tower)
 skyline=group(world)
 const sr=seeded(232)
 for(let j=0;j<55;j++){
   let x=(sr()-.5)*292,h=sr()*16+8;if(Math.abs(x)<32)continue
   box(skyline,0x59616a,x,h/2,-136-sr()*36,6+sr()*15,h,14)
 }
 bake(skyline)
}
function makeTower(){
 const p=group(),iron=0x353436
 const levels=[[0,23],[5,20.4],[11,17.1],[18,14.1],[23,12],[30,9.3],[39,6.71],[45,5.4],[54,4.2],[66,3.13],[79,2.36],[92,1.53],[104,1.17]]
 for(let i=1;i<levels.length;i++){
  const [y,r]=levels[i-1],[Y,R]=levels[i],w=i>7?.33:.79
  for(let s of [-1,1])for(let t of [-1,1]){
   const a=[s*r,y,t*r],b=[s*R,Y,t*R],x=i>7?R:Math.min(R,3.2)
   stick(p,iron,a,b,w)
   if(i<8){
    stick(p,iron,[s*(r-x),y,t*r],[s*(R-x),Y,t*R],w*.61)
    stick(p,iron,[s*(r-x),y,t*r],b,.32)
    stick(p,iron,a,[s*(R-x),Y,t*R],.32)
    stick(p,iron,[s*r,y,t*(r-x)],[s*R,Y,t*(R-x)],w*.83)
   }
   if(i>5){
    box(p,iron,0,y,t*r,r*2,.44,.43);box(p,iron,s*r,y,0,.43,.44,r*2)
    stick(p,iron,a,[-s*R,Y,t*R],w*.66)
   }
  }
 }
 for(let [y,size] of [[21,32],[44,16],[102,5]]){
  box(p,iron,0,y,0,size,2.3,size);box(p,iron,0,y+1.7,0,size+1,.57,size+1)
 }
 for(let s of [-1,1])for(let i=0;i<32;i++){
   const X=a=>[15*cos(a),3.8+15*sin(a),s*(20-6*sin(a))]
   let a=i*pi/32;stick(p,iron,X(a),X(a+pi/32),.95)
   if(i%2==0)stick(p,iron,X(a),[15*cos(a),21,s*14],.34)
 }
 cyl(p,iron,0,108,0,.52,12);cyl(p,iron,0,114,0,.18,7);egg(p,red,0,117,0,.4,.4,.4)
 bake(p);p.position.set(5,0,-200);p.scale.setScalar(.75)
 p.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.fog=false;o.material.color.setHex(0xcac8c6);o.material.transparent=false;o.material.emissive?.setHex(0x666870)}})
 return p
}

function lamp(p,x,z,s){
 const iron=0x242829
 cyl(p,iron,x,2.55,z,.064,5.1);cyl(p,iron,x,.58,z,.123,1.15)
 for(let y of [.14,1.07,4.43,4.78])cyl(p,iron,x,y,z,.153,.097)
 stick(p,iron,[x,4.42,z],[x-s*.48,5,z],.055)
 box(p,iron,x-s*.3,5,z,.96,.105,.11)
 for(let u of [x-s*.76,x+s*.14]){
  cyl(p,iron,u,5.14,z,.18,.115)
  mesh(p,warm,shape('lantern',()=>new T.CylinderGeometry(.23,.142,.584,6)),u,5.44,z)
  mesh(p,iron,shape('cap',()=>new T.ConeGeometry(.345,.35,6)),u,5.905,z)
  cyl(p,iron,u,6.08,z,.035,.21)
  for(let t of [-1,1])box(p,iron,u+t*.18,5.46,z,.037,.61,.047,0,0,-.14*t)
 }
}
function cityBlock(seed){
 let p=group(),R=seeded(seed),stone=0x9b9386,zinc=0x353d45
 for(let s of [-1,1]){
  let side=group(p,s*11.46,0,0,-s*pi/2)
  box(side,0x5c5c59,0,.055,1.89,48,.16,3.81)
  flat(side,paving,0,.14,1.89,48,3.78,0,-pi/2)
  box(side,0x96938d,0,.086,3.763,48,.17,.21)
  for(let j=0;j<3;j++){
   let b=group(side,j*16-16,0,R()*.25),top=16.6+R()*2.7
   box(b,stone,0,top*.5,-5.13,16,top,10.19)
   flat(b,facadeMat,0,(top+4)/2,0,16,top-4)
   const ix=(j+(s==1?1:3)+seed)%4
   flat(b,shops[ix],0,2.092,.031,15.91,3.91)
   for(let k of [-1,1])box(b,stone,7.953*k,top*.5,.11,.157,top,.276)
   for(let [y,w,h] of [[4,.28,.21],[4.25,.18,.129],[top-.18,.45,.26],[top,.34,.27],[top+.24,.56,.12],[(top-4)*.503+4,.484,.16]]){
    box(b,y==4?zinc:stone,0,y,0,16.07,h,w*2)
   }
   box(b,zinc,0,top+1.586,-1.014,16,3.69,.33,-.53)
   box(b,0x38434d,0,top+1.5,-5.73,16,3,7.732)
   for(let k=-2;k<=2;k++){
    let x=k*3.21
    box(b,stone,x,top+1.28,-.56,1.35,2.01,1.64)
    box(b,glass,x,top+1.26,.27,1.05,1.64,.061)
    box(b,zinc,x,top+2.37,-.56,1.58,.13,2)
    box(b,stone,x,top+1.26,.318,.049,1.64,.057)
    if(R()<.54){
     box(b,stone,x,top+3.5,-3,1.3,2,.72)
     for(let q=0;q<3;q++)cyl(b,0x734637,x+.38*q-.36,top+4.649,-3,.126,.71)
    }
   }
   for(let y of [4.3,4+(top-4)*.50]){
    box(b,zinc,0,y+.91,.532,16,.044,.044)
    for(let k=0;k<=32;k++)box(b,zinc,k*.5-8,y+.43,.501,.029,.93,.031)
   }
   if(ix==0||ix==1){
    if(!ix)coffee(p,s*9.93,-s*(16-j*16)-3)
    let color=ix?0x1a3735:0x722925
    for(let k=-1;k<=1;k++){
     box(b,color,k*4.95,3.121,.792,4.81,.073,1.81,.285)
     box(b,color,k*4.95,2.72,1.66,4.81,.34,.07)
     box(b,0xcebf9b,k*4.95,2.592,1.701,4.81,.036,.01)
    }
   }
   if(ix==2){
    for(let k of [-1,1]){
     let x=k*4.295
     stick(b,metal,[x,3.855,0],[x,5.71,2.16],.036,.036,true)
     for(let t=0;t<3;t++)box(b,[0x233b6e,0xe0e2d7,0xb13131][t],x+.27*t,5.086-.14*t,1.976+.4*t,.05,1.14,.546,.1,.5,-.18)
    }
   }
   cyl(b,zinc,7.67,top*.5,.313,.066,top)
   flat(b,sign(['RUE ROYALE','RUE DU BAC','AV. VICTOR'][j],'#1b3853','#f6f6e9','bold 59px Arial'),7.07,3.061,.25,1.28,.36)
  }
  for(let i=0;i<24;i++){
   let z=i*2-23
   if(i%6){
    cyl(p,metal,s*8.01,.58,z,.061,.83);cyl(p,steel,s*8.01,.986,z,.078,.08)
   }
   if(i%8==0&&!(s==1&&z==9&&seed==722))lamp(p,s*8.31,z,s)
   if(i%8==4)canopy(p,s*8.71,z,R)
  }
  streetDetails(p,s,R)
  // signals
  let x=7.67*s,z=-5.12
  cyl(p,metal,x,2.12,z,.077,4.25)
  box(p,metal,x,3.51,z,.486,1.32,.326)
  for(let j=0;j<3;j++)cyl(p,j==0?red:tire,x,3.902-j*.398,z+.19,.146,.11,pi/2)
  let signPost=group(p,s*8.045,2.66,13)
  cyl(signPost,metal,0,-1.22,0,.048,2.49)
  cyl(signPost,0xb12a1b,0,0,0,.38,.095,pi/2);box(signPost,0xe8e9e5,0,0,.06,.54,.115,.014)
 }
 for(let i=0;i<360;i++){
   let x=(R()-.5)*15,z=R()*48-24
   const len=.02+Math.pow(R(),7)*.217
   box(p,[0x484447,0x746555,0x353439,0x222327,0x9d896b,0x8c8982][R()*6|0],x,.013,z,len,len*.27,len*.63,R()*.31,R()*pi)
 }
 return bake(p)
}
function underpass(){
 const p=group(),clad=0x666c6e
 box(p,0x343c43,0,7.97,0,24,2.95,48)
 for(let s of [-1,1]){
  box(p,clad,s*9,3,0,2,7.47,48)
  box(p,0x956438,s*7.986,2,0,.05,.41,48)
  box(p,0x232628,s*7.82,.483,0,.75,.967,48)
  box(p,0xd8cc9c,s*7.43,.76,0,.04,.13,48)
  box(p,0x33363a,s*7.38,5.65,0,.66,2.47,48,0,0,s*.797)
  for(let i=0;i<12;i++){
   const z=i*4-22
   box(p,metal,s*7.973,3,z,.072,6,.05)
   box(p,metal,s*4.04,6.352,z,.622,.34,3.17)
   box(p,warm,s*4.04,6.15,z,.431,.065,2.9)
   box(p,warm,s*7.41,.57,z,.07,.224,.15)
  }
 }
 return bake(p)
}
function highroad(seed){
 let R=seeded(seed),p=group()
 for(let s of [-1,1]){
  box(p,0x747778,8*s,.52,0,.84,1.05,48)
  box(p,0x4c5056,8*s,1.65,0,.16,.12,48)
  for(let i=0;i<16;i++){
   let z=i*3-22.5
   box(p,metal,8*s,1.28,z,.127,.78,.126)
   box(p,warm,7.55*s,.88,z,.08,.152,.266)
   if(i%5==0){
    cyl(p,steel,s*8.36,4.68,z,.082,9.36)
    stick(p,metal,[s*8.36,9.36,z],[s*5.36,9.748,z],.13)
    box(p,warm,s*5.44,9.68,z,1.14,.089,.242)
   }
   if(i%4==2){
    let h=R()*18+12, x=s*(30+R()*14)
    box(p,0x646970,x,h/2-6,z,13,h,12)
    flat(p,facadeMat,x-s*6.51,h/2-6,z,11.9,h,-s*pi/2)
    for(let t of [-1,1])flat(p,facadeMat,x,h/2-6,z+t*6.018,12.99,h,t==1?0:pi)
    box(p,0x84858a,x,h-6,z,13.45,.31,12.39)
    box(p,0x343e47,x,h-5.13,z,12.87,1.77,11.88)
    for(let j=0;j<4;j++)box(p,0x9b968e,x+s*(R()-.62)*10,h-4.41,z+4.71-j*3,.77,2+R()*2,1.05)
   }
  }
 }
 return bake(p)
}
function overhead(p,z,str){
 for(let s of [-1,1])cyl(p,metal,s*7.81,3.279,z,.156,6.562)
 box(p,steel,0,6.426,z,16,.36,.38)
 flat(p,sign(str,'#184071'),-2.94,6.194,z+.29,6.29,1.624)
 flat(p,sign('↑   PÉRIPHÉRIQUE','#1a493e'),3.19,6.194,z+.29,5.74,1.624)
}
function initChunks(){
 for(let i=0;i<6;i++){
  const root=group(world)
  const a=cityBlock(721+i),b=underpass(),c=highroad(i+2)
  root.add(a,b,c)
  const marker=group(root);overhead(marker,-14,i%2?'A 13    VERSAILLES':'A 6     LYON  ↑');bake(marker)
  chunks.push({root,a,b,c,marker})
 }
}
function updateChunks(){
 let d=part==0?-player.z:distance
 for(let i=0;i<6;i++){
  let a=Math.floor((d+24)/48)-2,j=a+((i-a)%6+6)%6
  let o=chunks[i]
  o.root.position.z=-j*48+(part?d:0)
  let tunnel=part==1&&(j>=3&&j<=6||j==10||j==11)
  let highway=part==2||part==1&&j>=7&&!tunnel
  o.a.visible=!highway&&!tunnel;o.b.visible=tunnel;o.c.visible=highway
  o.marker.visible=part==1&&!tunnel&&j%3!=0
  o.root.visible=Math.abs(o.root.position.z-camera.position.z)<(config.quality?133:96)
 }
 tower.visible=part!=1||distance<145
 tower.position.z=part==0?-191:part==1?-223+distance*.4:-219
 tower.position.x=part==2?-27:part==0?1:6
 let dark=part==1?Math.max(clamp(Math.min(distance-118,313-distance)/9,0,1),clamp(Math.min(distance-454,553-distance)/9,0,1)):0
 ambient.intensity=1.63-dark*.47;keyLight.intensity=2.16-dark*1.6
 pavement.material.uniforms.dark.value=dark
 world.fog.color.set(0xadb4b8).lerp(C(0x464e58),dark)
}

let leafMat
function foliage(){
 const map=texture(512,512,g=>{
  const R=seeded(263)
  for(let i=0;i<2450;i++){
   const a=R()*TAU,r=Math.sqrt(R())*225,x=252+r*cos(a)+R()*21,y=245+r*sin(a)
   const shade=R()*.94+(1-y/512)*.68
   g.fillStyle='rgb('+[52+shade*64,50+shade*60,33+shade*39]+')'
   g.beginPath();g.ellipse(x,y,4+R()*7,1.6+R()*3,R()*pi,0,TAU);g.fill()
  }
 })
 leafMat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.52,color:0xe9e8db})
}
function canopy(p,x,z,R){
 if(!leafMat)foliage()
 const bark=0x373430
 cyl(p,bark,x,1.693,z,.156,3.4)
 for(let i=0;i<8;i++){
   let a=i*2.4,dx=x+cos(a)*1.12,dz=z+sin(a)*1.28,y=3.8+R()*2.1
   stick(p,bark,[x,1.76+R()*1.42,z],[dx,y,dz],.063,.063,true)
   for(let j=0;j<4;j++){
     const tx=dx+R()*1.61-.71,tz=dz+R()*1.59-.76,ty=y+R()*1.7
     stick(p,bark,[dx,y-.22,dz],[tx,ty,tz],.027)
     let size=1.36+R()*.97
     flat(p,leafMat,tx,ty,tz,size,size,a+j*1.43,R()*1.45-.76)
   }
 }
 shadow(p,x,z,4.4,5,.157)
}
function coffee(p,x,z){
 const iron=0x202425,oak=0x77523c
 for(let i=0;i<3;i++){
  const zz=z+i*3
  cyl(p,iron,x,.52,zz,.042,.754)
  cyl(p,iron,x,.188,zz,.255,.07)
  cyl(p,oak,x,.923,zz,.419,.065)
  cyl(p,0xbfaa94,x,.984,zz,.076,.11)
  for(let s of [-1,1]){
   let a=group(p,x+.11,.147,zz+s*.754,s*.32)
   for(let j of [-1,1]){
    cyl(a,iron,j*.194,.255,.157*s,.02,.51)
    cyl(a,iron,j*.194,.516,-.157*s,.02,1.032)
   }
   box(a,oak,0,.493,0,.456,.06,.461)
   for(let j=0;j<3;j++)box(a,oak,0,.71+j*.115,-.16*s,.442,.081,.032)
  }
  shadow(p,x,zz,1.62,2.62,.153)
 }
}
function streetDetails(p,s,R){
 for(let z of [-14,9]){
   const x=s*7.194
   box(p,0x1e2122,x,.018,z,.32,.031,.735)
   for(let j=0;j<8;j++)box(p,0x5b5b58,x,.035,z+j*.083-.29,.293,.014,.025)
 }
 for(let i=0;i<6;i++){
  const x=s*(6.22+R()),z=R()*46-23
  box(p,0x242529,x,.04,z,.36,.067,.36)
  mesh(p,0xc74b1f,shape('cone',()=>new T.CylinderGeometry(.034,.143,.547,12)),x,.342,z)
  mesh(p,0xc3bfac,shape('stripe',()=>new T.CylinderGeometry(.071,.092,.093,12)),x,.39,z)
  shadow(p,x,z,.66,.73)
 }
 for(let i=0;i<5;i++){
  const x=s*(6.77+R()),z=R()*43-22
  for(let j=0;j<14;j++){
   let size=.06+R()*.21
   box(p,R()<.6?0x4a4741:0x635954,x+R()*.79,.02+R()*.062,z+R()*1.21,size,size*.61,size*.87,R(),R(),R())
  }
 }
 for(let z of [-18,15]){
  let x=s*8.44
  let b=group(p,x,.15,z)
  cyl(b,0x29312f,0,.501,0,.285,1.02)
  cyl(b,metal,0,.97,0,.31,.073)
  cyl(b,0x111417,0,1.021,0,.234,.028)
  for(let i=0;i<14;i++)box(b,0x454e4c,.285*sin(i*TAU/14),.55,.285*cos(i*TAU/14),.037,.724,.039)
 }
}
