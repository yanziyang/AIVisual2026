let shutter=1
const sum=target(),stack=new T.Scene(),copyMat=new T.ShaderMaterial({
 uniforms:{image:U(filmBuffer.texture),gain:U(1)},transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
 vertexShader:finish.vertexShader,fragmentShader:`varying vec2 st;uniform sampler2D image;uniform float gain;void main(){gl_FragColor=vec4(texture2D(image,st).rgb,gain);}`})
mesh(stack,new T.PlaneGeometry(2,2),copyMat)
function resolveFrame(t,q){
 let n=(shot===2||shot===3)?1:shutter
 if(n>1){
  sum.setSize(filmBuffer.width,filmBuffer.height);copyMat.uniforms.gain.value=1/n
  renderer.setRenderTarget(sum);renderer.clear();renderer.render(stack,flatCam)
  let f=fWheel.rotation.x,r=rWheel.rotation.x
  for(let i=1;i<n;i++){
   let dt=(i%2?1:-1)*Math.ceil(i/2)*.014/n
   fWheel.rotation.x=f-dt*q.sp/.352;rWheel.rotation.x=r-dt*q.sp/.338
   clockU.value=t+dt
   renderer.setRenderTarget(filmBuffer);renderer.clear();renderer.render(plane,flatCam)
   renderer.render(car,cam);renderer.render(sprayScene,cam)
   renderer.setRenderTarget(sum);renderer.render(stack,flatCam)
  }
  clockU.value=t;fWheel.rotation.x=f;rWheel.rotation.x=r
 }
 finish.uniforms.image.value=n===1?filmBuffer.texture:sum.texture
 renderer.setRenderTarget(null);renderer.clear();renderer.render(filmScene,flatCam)
}
function expose(t,n=5){
 shutter=n;frame(t);shutter=1
 return renderer.domElement.toDataURL('image/jpeg',.968).split(',')[1]
}
function b64(a){
 let raw=new Uint8Array(a.buffer),s=''
 for(let i=0;i<raw.length;i+=16384)s+=String.fromCharCode(...raw.subarray(i,i+16384))
 return btoa(s)
}
async function renderAudio(){
 let ctx=new OfflineAudioContext(2,48000*duration,48000),m=makeSound(ctx)
 for(let i=0;i<duration*120;i++)m.update(pose(i/120),i/120)
 let buf=await ctx.startRendering(),pcm=new Int16Array(buf.length*2)
 for(let i=0;i<buf.length;i++){
  let vol=30000*smooth(0,.08,i/48000)*smooth(0,.18,duration-i/48000)
  for(let c=0;c<2;c++)pcm[i*2+c]=Math.round(max(-1,min(1,buf.getChannelData(c)[i]))*vol)
 }
 return b64(pcm)
}
function exportScene(){
 const materials=[],nodes=[],meshes=[],tracks=[],objects=[],images={}
 const names=new Map([[bike,'Chassis lean'],[rig,'RIFT 27'],[fork,'Steering'],[steer,'Cockpit'],[chassis,'Frame and engine'],[fslide,'Fork travel'],[rear,'Rear suspension'],[fWheel,'Front wheel'],[rWheel,'Rear wheel'],[head,'Head turn'],[shell,'Helmet'],[goggles,'Goggles'],[rider,'Rider'],[body,'Torso'],[terrain,'Trail'],[woods,'Forest']])
 for(let {up,low,s,glove} of arms)for(let [o,k] of [[up,'Upper arm'],[low,'Forearm'],[glove,'Glove']])names.set(o,k+(s>0?' R':' L'))
 for(let {thigh,shin,s,boot} of legs)for(let [o,k] of [[thigh,'Thigh'],[shin,'Shin'],[boot,'Boot']])names.set(o,k+(s>0?' R':' L'))
 const palette=new Map(Object.entries({iron,black,rubber,alloy,steel,gold,red,white,lime,deep,mud,tail,num,brand,numberW,racing,led,cloth,suit,bone,leather,glass,wetBeads,woodMat,terrainMat,furniture}).map(([k,v])=>[v,k]))
 function collect(o,parent=-1,section='Bike'){
  if(o===rider||arms.find(a=>a.glove===o))section='Rider'
  let index=nodes.length,name=names.get(o)||nodes[parent]?.name||section
  if(o.isMesh){
   let m=o.material,mat=palette.get(m),b=o.geometry.attributes
   if(!materials.find(r=>r.name===mat)){
    materials.push({name:mat,color:m.color?.toArray(),opacity:m.opacity})
    if(m.map)images[mat]=m.map.image.toDataURL().split(',')[1]
   }
   meshes.push({name,section,mat,parent,p:b64(b.position.array),n:b.normal&&b64(b.normal.array),u:b.uv&&b64(b.uv.array),c:b.tint&&b64(b.tint.array),i:b64(o.geometry.index.array),bytes:o.geometry.index.array.BYTES_PER_ELEMENT})
  }else{
   nodes.push({parent,name,section});objects.push(o);for(let c of o.children)collect(c,index,section)
  }
 }
 collect(rig);collect(terrain,-1,'Stage');collect(woods,-1,'Stage')
 for(let i=0;i<600;i++){
  let t=i/30,q=pose(t);animate(q,t);cameraRig(q,t,0)
  tracks.push({shot,lens:cam.fov,focus:focus.value,cam:outside.matrixWorld.toArray(),m:objects.map(o=>o===rig?ground.toArray():o.matrix.toArray()),visible:objects.map(o=>o.visible)})
 }
 return {meshes,images,materials,nodes,tracks}
}

