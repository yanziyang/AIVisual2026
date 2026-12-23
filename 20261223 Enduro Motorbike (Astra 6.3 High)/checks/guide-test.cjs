const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
 try{
 const p=await b.newPage({viewport:{width:1440,height:948},reducedMotion:'reduce'})
 let errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 const url=pathToFileURL(path.resolve('Implementation.html')).href
 await p.route('**/*',r=>{if(r.request().url()===url)return r.continue()
 errors.push(r.request().url().slice(0,65));return r.abort()})
 p.setDefaultTimeout(8500)
 await p.goto(url);await p.waitForFunction(()=>document.querySelector('#motionFilm').readyState>=2)
 fs.mkdirSync('checks/work/guide',{recursive:true})
 const snap=name=>p.screenshot({path:'checks/work/guide/'+name+'.jpg',quality:89})
 await snap('desktop')
 assert.equal(await p.evaluate(()=>[...document.images].filter(i=>!i.naturalWidth).length),0)
 for(let id of ['rig','motion','optics','sound','blender']){
  await p.evaluate(id=>document.getElementById(id).scrollIntoView(),id);await snap(id)
 }
 await p.click('#watch')
 await p.waitForFunction(()=>document.querySelector('#film').currentTime>.1)
 await p.click('#nextshot');await p.waitForFunction(()=>document.querySelector('#cut').innerText.includes('Goggles'))
 await p.keyboard.press('Escape')
 for(let i=0;i<6;i++){
  await p.locator('.strip button').nth(i).click()
  await p.waitForFunction(i=>document.querySelector('#cut').innerText.startsWith('0'+(i+1)),i)
  await p.click('#cinema .close')
 }
 await p.focus('#wipe');await p.keyboard.press('ArrowRight');assert.equal(await p.inputValue('#wipe'),'49')
 await p.focus('#time');await p.keyboard.press('Home')
 await p.waitForFunction(()=>document.querySelector('#clock').value.startsWith('F001'))
 await p.focus('#yaw');await p.keyboard.press('End');assert.equal(await p.locator('#angle').textContent(),'+24°')
 await p.click('#reset')
 for(let l of await p.locator('.layer').all()){
  await l.click();await p.waitForTimeout(250);assert.equal(await l.getAttribute('aria-pressed'),'true');assert(await p.evaluate(()=>player.currentTime>0 && player.duration>5.9));await l.click()
 }
 await p.locator('.passes summary').click()
 for(let x of await p.locator('[data-file]').all()){
  await x.click();const file=await x.getAttribute('data-file')
  assert.equal(await p.inputValue('#select'),file)
  if(await x.getAttribute('data-at'))assert.equal(await p.locator('.match').count(),1,file)
  await p.keyboard.press('Escape')
 }
 await p.evaluate(()=>scrollTo(0,0))
 for(let w of [1024,820,390,320]){
  await p.setViewportSize({width:w,height:840});await snap('screen'+w)
  console.log(w,await p.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('main section,.hero')].filter(e=>e.scrollWidth>e.offsetWidth+2).map(e=>e.id)]))
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)
 }
 await p.click('.mobile');await p.click('nav a[href="#optics"]')
 assert.deepEqual(errors,[])
 console.log('Guide passed, no external requests.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

