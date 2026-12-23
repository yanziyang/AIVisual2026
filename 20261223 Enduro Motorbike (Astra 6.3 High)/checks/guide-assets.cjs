// Build the guide's stills from an instrumented copy of the existing viewer in memory.
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const out='checks/work/guide/'
fs.mkdirSync(out,{recursive:true})
const ff=(...a)=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit'})
async function prepare(){
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-webgl','--disable-background-networking']})
 try{
 const page=await b.newPage({viewport:{width:1600,height:900}})
 page.on('pageerror',console.error);page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 const html=fs.readFileSync('Enduro.html','utf8').replace("test=location.search.includes('test')","test=true")
 .replace("function makeSound(offline){","function makeSound(offline){let voice=0;")
 .replace('stereo.connect(master);src.start()', 'if(!window.solo||window.solo.includes(voice))stereo.connect(master);voice++;src.start()')
 .replace('animate(q,t);cameraRig(q,t,v)',`animate(q,t);cameraRig(q,t,v)
 if(window.angleOverride!=null){
  head.rotation.y=window.angleOverride*PI/180;car.updateMatrixWorld(true)
  probe.position.copy(headPos(0,.013,-.174)).applyMatrix4(ground)
 }`)
 .replace('window.enduro={renderAudio',`window.enduro={poses,read:(t,w=false,a=null)=>{
 window.angleOverride=a;split=1;frame(t,0,w,1)
 return renderer.domElement.toDataURL('image/webp',a===null?.92:.82).split(',')[1]
 },renderAudio`)
 await page.setContent(html);await page.waitForFunction(()=>window.enduro!==undefined)
 const get=async (file,...params)=>fs.writeFileSync(out+file+'.webp',Buffer.from(await page.evaluate(p=>enduro.read(...p),params),'base64'))
 const track=await page.evaluate(()=>enduro.poses.map(q=>[q.sp*3.6,q.front*1000,q.rear*1000,q.lean*180/Math.PI,q.neck*180/Math.PI,q.g,q.rpm,q.d].map(x=>+x.toFixed(2))))
 fs.writeFileSync(out+'track.json',JSON.stringify(track))
 console.log('goggle yaw',track[2960][4],'shifts',track.flatMap((v,i)=>i&&v[5]!==track[i-1][5]?[(i/480).toFixed(2)]:[]))
 await get('mesh',1.84,true);await get('paint',1.84)
 await get('hero',3.24);await get('reverse',18.2)
 await page.setViewportSize({width:960,height:540})
 for(let [i,t] of [3.24,6.17,9.05,12.96,15.5,18.94].entries())await get('shot'+i,t)
 await get('same',101/30)
 for(let a=-24;a<=24;a+=2)await get('yaw'+a,185/30,false,a)
 for(let [name,solo] of [['engine',[0,1,2,3,5,9]],['ground',[4,6,8]],['air',[7,10]]]){
 const audio=await page.evaluate(ids=>{window.solo=ids;return enduro.renderAudio()},solo)
 fs.writeFileSync(out+'mix.pcm',Buffer.from(audio,'base64'))
 ff('-f','s16le','-ar','48000','-ac','2','-i',out+'mix.pcm','-af','atrim=start=2.5:end=8.5,asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=5.9:d=0.1,volume='+(name==='engine'?'1.45':'2.1'),'-c:a','aac','-b:a','128k',out+name+'.m4a')
 }
 } finally{await b.close()}
 if(!process.argv.includes('--keep-film'))ff('-i','Enduro.mp4','-vf','scale=960:540:flags=lanczos','-c:v','libx264','-preset','veryfast','-crf','22','-g','15','-threads','4','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',out+'ride.mp4')
 console.log('Assets prepared.')
}
prepare().catch(e=>{console.error(e);process.exitCode=1})

