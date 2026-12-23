// Run after node checks/guide-assets.cjs, from the project directory.
process.chdir(require('node:path').resolve(__dirname,'..'))
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const get=f=>fs.readFileSync(f,'utf8'),base='checks/work/guide/',bytes=f=>fs.readFileSync(f).toString('base64')
const shots=[
 [0,41.5,'Tracking','The camera moves around the exhaust side toward the front. Its target follows just over half the chassis lean, leaving room for the bike to tip into the corner.'],
 [4.5,37,'Goggles','The close-up follows the helmet. A separate cube camera samples the forest beside the lens, so trees slide across the amber coating as the rider looks into the bend.'],
 [8,79,'Onboard','The camera rolls with about half the bike’s lean. Hiding the head, torso and upper arms keeps the view over the gloves clear.'],
 [12,44,'Front axle','The low camera follows the hub. The fork sliders travel up and back while the wheel continues to spin independently.'],
 [14,36,'Chase','The camera sweeps behind the bike. The spray spreads as it rises, then drops along a parabolic path and fades.'],
 [17.5,39.5,'Low pass','The final camera moves toward the chain side. Motion blur affects the passing scenery separately from the rider and bike.']
].map(([t,fov,name,note])=>({t,fov,name,note}))
const layers={engine:'Engine & shifts',ground:'Tyres & chassis',air:'Wind & rain'}
const files={},sounds={},waves={}
for(const k of ['core.js','bike.js','rider.js','motion.js','forest.js','post.js','finish.js','film.js','sound.js','export.js','run.js','blender.py','build.cjs','checks/make.cjs','checks/encode.ps1','checks/verify.py','checks/playback.cjs']){
 files[k]=get(k.includes('/')?k:'src/'+k)
}
for(const id in layers){
 const path=base+id+'.m4a';sounds[id]=bytes(path)
 const raw=execFileSync('ffmpeg',['-v','error','-i',path,'-ac','1','-f','f32le','-'],{maxBuffer:4000000})
 const a=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
 const levels=Array.from({length:94},(_,i)=>{
  let v=0
  for(let j=Math.floor(a.length*i/94);j<Math.floor(a.length*(i+1)/94);j++)v+=a[j]**2
  return Math.sqrt(v)
 })
 waves[id]=levels.map(v=>+(v/Math.max(...levels)).toFixed(3))
}
const image=f=>'data:image/webp;base64,'+bytes(base+f)
const data={shots,files,sounds,waves,track:JSON.parse(get(base+'track.json')),yaws:Array.from({length:25},(_,i)=>image('yaw'+(i*2-24)+'.webp')),video:bytes(base+'ride.mp4')}
const repl={
 css:get('src/guide.css'),js:get('src/guide.js'),cycles:'data:image/png;base64,'+bytes('checks/Cycles102.png'),
 data:JSON.stringify(data).replaceAll('<','\\u003c'),
 shots:shots.map((s,i)=>`<button aria-label="Play ${s.name} from ${s.t} seconds"><span class="shot"><img src="${image('shot'+i+'.webp')}" alt=""><span class="mono">${s.t.toFixed(1).padStart(4,'0')} s</span><svg><use href="#play"/></svg></span><span class="shotlabel"><span class="mono">0${i+1}</span>${s.name}</span></button>`).join(''),
 layers:Object.entries(layers).map(([id,name])=>`<button class="layer" data-id="${id}" aria-pressed="false"><i><svg><use href="#play"/></svg></i><span>${name}</span><canvas aria-hidden="true" width="564" height="76"></canvas></button>`).join('')
}
const html=get('src/guide.html').replace(/@@(.*?)@@/g,(_,k)=>repl[k]??image(k))
fs.writeFileSync('Implementation.html',html)
console.log('Implementation.html',fs.statSync('Implementation.html').size,'bytes')

