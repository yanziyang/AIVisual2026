const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-logging']})
 try{
  const desktop={width:1320,height:760},mobile={width:390,height:844}
  const p=await browser.newPage({viewport:desktop,offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!/^(file|data):/.test(r.url()))errors.push(r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
  const visit=file=>p.goto(pathToFileURL(path.resolve(file+'.html')).href)
  await visit('Implementation')
  await p.screenshot({path:'tests/guide.jpg'})
  for(const viewport of [desktop,mobile]){
   await p.setViewportSize(viewport)
   for(let i=0;i<9;i++){
    await p.locator('button').nth(i).click()
    const [title,w,barWidth]=await p.evaluate(async()=>{
     const image=document.querySelector('#still')
     await image.decode()
     return [image.alt,document.documentElement.scrollWidth,document.getElementById('ruler').getBoundingClientRect().width/image.width]
    })
    assert(title);assert(w<=viewport.width);assert(Math.abs(barWidth-.14625)<.001)
   }
   assert.equal(await p.locator('#measure').textContent(),'77.5 pm')
  }
  console.log('Verified the nine frame guide at both sizes')
  await visit('Redwood')
  await p.waitForFunction(()=>started&&time>0)
  await p.keyboard.press('Space')
  assert.equal(await p.evaluate(()=>playing),false)
  await p.evaluate(()=>jump(0))
  await p.waitForFunction(()=>!dirty)
  await p.screenshot({path:'tests/phone.jpg',quality:90})
  assert.equal(await p.locator('#scale').textContent(),'1.69 m')
  await p.setViewportSize(desktop)
  await p.waitForFunction(()=>document.getElementById('scale').textContent==='4.16 m')
  await p.locator('#rate').click()
  assert.equal(await p.evaluate(()=>speed),1.5)
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.evaluate(()=>time),3)
  await p.locator('#rail').click({position:{x:350,y:17}})
  assert(await p.evaluate(()=>time>15&&time<60))
  let result=await p.evaluate(()=>{
    let last=-1
    for(let i=0;i<=7200;i++){
      let current=distance(i/100)
      if(current<=last)return false
      last=current
    }
    return true
  })
  assert(result)
  await p.setViewportSize({width:640,height:360})
  await p.evaluate(async()=>{
    for(let s of stages.slice(1)){
     for(let d of [s.start,(s.start+s.end)*.5,s.end]){
      draw(d,seconds(d))
      if(gl.getError()!==0)throw Error('WebGL error at '+d)
      await new Promise(requestAnimationFrame)
     }
    }
  })
  console.log('All handoffs rendered, curve monotonic')
  await p.keyboard.press('End')
  await p.waitForFunction(()=>time===72&&!dirty&&!playing)
  assert.equal(await p.locator('#scale').textContent(),'77.5 pm')
  await p.locator('#play').click()
  await p.waitForFunction(()=>playing&&time>0&&time<5)
  await p.keyboard.press('Space')
  await p.setViewportSize({width:1440,height:810})
  await p.evaluate(()=>{jump(seconds(.15));document.body.classList.add('quiet')})
  await p.waitForTimeout(1150)
  await p.screenshot({path:'Preview.jpg',quality:95})
  assert.deepEqual(errors,[])
  console.log('Verified offline playback, pause, seek, speed, replay, scale, resize, no errors')
 }finally{await browser.close()}
})()
