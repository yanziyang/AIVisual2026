const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const width=Number(process.env.WIDTH||1366),height=Number(process.env.HEIGHT||768)
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-networking','--ignore-gpu-blocklist']})
 try{
 const page=await browser.newPage({viewport:{width,height}})
 page.on('console',m=>{if(['error','warning','log'].includes(m.type()))console.log(m.type(),m.text().slice(0,1900))})
 page.on('pageerror',err=>console.error('PAGE ERROR',err))
 await page.route(/^https?:/,r=>r.abort())
 let start=Date.now()
 await page.goto(pathToFileURL(path.resolve('Enduro.html')).href+'?test')
 await page.waitForFunction(()=>!!window.enduro||document.querySelector('#loading').innerText.startsWith('Unable'),null,{timeout:25000})
 console.log('load ms',Date.now()-start,await page.evaluate(()=>window.enduro?.info()||document.querySelector('#loading').innerText))
 for(let shot of process.argv.slice(2)){
  if(shot==='bench'){
    const bench=await page.evaluate(async()=>{let start=performance.now(),count=0;while(performance.now()-start<5300){await new Promise(requestAnimationFrame);enduro.frame((performance.now()-start)/1000,0,false);count++}return {fps:Math.round(count*10000/(performance.now()-start))/10,stats:enduro.info()}})
    console.log(bench);continue
  }
  if(shot==='ui'){
    await page.mouse.move(220,height-60);await page.screenshot({path:'checks/ui.png'});continue
  }
  let [t,v,w,weather]=shot.split('-').map(Number)
  await page.evaluate(([t,v,w,weather])=>enduro.frame(t,v||0,!!w,weather),[t,v,w,weather])
  await page.waitForTimeout(160)
  if(process.env.PREVIEWS){
   await page.screenshot({path:'checks/'+(w?'Mesh':v===1?'Visor':v===2?'Driver':'Onboard')+'.jpg',quality:95,animations:'disabled'})
  }else await page.screenshot({path:'checks/'+shot+'.png',animations:'disabled'})
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
