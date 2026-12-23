// Regression test for the standalone file using the local laptop's browser.
// Set PLAYWRIGHT_DIR to the path of Playwright on other development systems.
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--enable-webgl','--mute-audio','--disable-background-networking'],headless:true})
 try{
 const width=Number(process.env.WIDTH||1366),height=Number(process.env.HEIGHT||768)
 const page=await browser.newPage({viewport:{width,height}})
 const errors=[],external=[]
 await page.route(/^https?:/,r=>{external.push(r.request().url());r.abort()})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,550));if(m.type()==='warning')console.log('warning',m.text().slice(0,300))})
 await page.addInitScript(()=>{
  const old=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(dest instanceof AudioDestinationNode){
    window.analysis=this.context.createAnalyser()
    window.analysis.fftSize=2048
    old.call(this,analysis)
    window.recording=this.context.createMediaStreamDestination()
    old.call(this,recording)
    window.meter=()=>{let b=new Float32Array(2048);analysis.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((s,x)=>s+x*x,0)/2048)}
   }
   return old.call(this,dest,...args)
  }
 })
 const start=Date.now()
 await page.goto(pathToFileURL(path.resolve('Rally.html')).href)
 await page.waitForSelector('#loading.off',{state:'attached',timeout:22000})
 console.log('Load',Date.now()-start,'ms at',width,height)
 await page.waitForTimeout(920)
 console.log('Initial state',await page.locator('.controls').innerText())
 await page.screenshot({path:'checks/controls.png'})
 await page.keyboard.press('Space')
 const initial=await page.locator('#seek').inputValue()
 await page.waitForTimeout(410)
 assert.equal(initial,await page.locator('#seek').inputValue(),'Pause')
 await page.keyboard.press('ArrowRight')
 assert.ok(+await page.locator('#seek').inputValue()>+initial,'Step')
 await page.click('#restart');await page.waitForTimeout(150)
 assert.equal(await page.locator('#seek').inputValue(),'0')
 await page.click('#camera')
 assert.equal(await page.innerText('#camera'),'Visor')
 await page.click('#mesh')
 await page.locator('#divider').waitFor()
 const r=await page.locator('#divider').boundingBox()
 await page.mouse.move(r.x+17,r.y+60);await page.mouse.down();await page.mouse.move(width*.7,r.y+60);await page.mouse.up()
 assert.ok(+await page.getAttribute('#divider','aria-valuenow')>61)
 await page.keyboard.press('w');assert.ok(await page.isHidden('#divider'))
 await page.keyboard.press('c')
 assert.equal(await page.innerText('#camera'),'Driver')
 for(let i=0;i<3;i++){await page.keyboard.press('r');await page.waitForTimeout(120);console.log(await page.innerText('#msg'))}
 await page.keyboard.press('c')
 for(let i=0;i<3;i++)await page.keyboard.press('t')
 assert.equal(await page.innerText('#rate'),'1×')
 const s=await page.locator('#seek').boundingBox()
 await page.mouse.click(s.x+.49*s.width,s.y+s.height*.5)
 await page.waitForTimeout(210)
 let at=+await page.inputValue('#seek')
 console.log('Seek to',at,'of 1000')
 assert.ok(at>465&&at<510)
 await page.keyboard.press('f');await page.waitForTimeout(320)
 console.log('Fullscreen',await page.evaluate(()=>!!document.fullscreenElement))
 if(await page.evaluate(()=>!!document.fullscreenElement))await page.keyboard.press('f')
 await page.keyboard.press('0')
 await page.click('#audio')
 await page.click('#play')
 await page.mouse.move(10,32)
 await page.waitForTimeout(500)
 console.log('Audio level',await page.evaluate(()=>window.meter?.()))
 assert.ok(await page.evaluate(()=>window.meter?.()>.0001))
 if(process.env.RECORD){
  const sample=await page.evaluate(async()=>{
    const video=document.querySelector('canvas').captureStream(24)
    video.addTrack(recording.stream.getAudioTracks()[0])
    let recorder=new MediaRecorder(video,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:3200000})
    const parts=[];recorder.ondataavailable=e=>parts.push(e.data)
    recorder.start()
    await new Promise(resolve=>setTimeout(resolve,5600));const end=new Promise(resolve=>recorder.onstop=resolve)
    recorder.stop();await end;video.getTracks().forEach(track=>track.stop())
    const f=new FileReader();const done=new Promise(resolve=>f.onload=()=>resolve(f.result));f.readAsDataURL(new Blob(parts));return await done
  })
  fs.writeFileSync('checks/playback-test.webm',Buffer.from(sample.split(',')[1],'base64'))
 }
 const stats=await page.evaluate(async ms=>{
   let dt=[],start=performance.now(),last=start
   let a=document.getElementById('seek').value
   while(performance.now()-start<ms){
    await new Promise(requestAnimationFrame)
    const now=performance.now();dt.push(now-last);last=now
   }
   dt.sort((a,b)=>a-b)
   const c=document.querySelector('canvas')
   return {seconds:(last-start)/1000,frames:dt.length,fps:(dt.length*1000/(last-start)).toFixed(1),p95:dt[Math.floor(dt.length*.95)].toFixed(1),size:[c.width,c.height],from:a,to:document.getElementById('seek').value,controlsHidden:document.querySelector('main').classList.contains('quiet')}
 },Number(process.env.DURATION||7400))
 console.log('Playback',stats)
 await page.keyboard.press('s');await page.waitForTimeout(480)
 assert.ok(await page.evaluate(()=>meter()<.001))
 await page.setViewportSize({width:412,height:896});await page.waitForTimeout(460)
 await page.mouse.move(200,500);await page.waitForTimeout(440)
 await page.screenshot({path:'checks/portrait.png'})
 console.log('External HTTP requests',external,'Errors',errors)
 assert.equal(external.length,0);assert.equal(errors.length,0)
 console.log('All controls passed.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
