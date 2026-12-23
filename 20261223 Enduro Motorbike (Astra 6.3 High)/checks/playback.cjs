const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--disable-background-networking']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route(/^https?:/,r=>{errors.push(r.request().url());r.abort()})
 await page.goto(pathToFileURL(path.resolve('Enduro.html')).href)
 await page.waitForSelector('#loading.off',{state:'attached',timeout:60000})
 await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>10)
 const press=key=>page.keyboard.press(key)
 await press('Space')
 await press('s')
 assert.match(await page.locator('#audio').getAttribute('title'),/Mute/)
 await press('t')
 assert.equal(await page.locator('#rate').textContent(),'0.5×')
 for(let name of ['Track','Goggles','Onboard','Chase','Axle','Film']){
  await press('c');assert.equal(await page.locator('#camera span').textContent(),name)
 }
 await press('w');assert(await page.locator('#divider').isVisible())
 await press('w');assert(!await page.locator('#divider').isVisible())
 await press('r');await press('r');await press('r')
 await press('0');await press('ArrowRight')
 assert.equal(await page.locator('#seek').inputValue(),'2')
 await press('Space');await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>20)
 await press('s');assert.deepEqual(errors,[])
 console.log('Playback, sound, camera cycle, wireframe, time and rain controls passed offline.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
