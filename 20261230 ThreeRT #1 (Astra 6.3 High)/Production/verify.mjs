import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const url=pathToFileURL(resolve(process.argv[2] || '../Evenfall - Inside the Film.html')).href
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--mute-audio']})
try {
 const page=await browser.newPage({viewport:{width:1366,height:900},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^http/.test(r.url()))errors.push('remote resource requested')})
 await page.goto(url,{waitUntil:'load',timeout:120000})
 await page.waitForFunction(()=>document.getElementById('film').readyState>=1)
 const stat=await page.evaluate(()=>({duration:document.querySelector('video').duration,images:Array.from(document.images).map(i=>i.complete&&i.naturalWidth),scroll:document.documentElement.scrollWidth,files:document.querySelectorAll('details').length}))
 console.log(stat)
 await page.screenshot({path:'book/desktop.jpg',quality:89})
 await page.locator('#gold').click()
 await page.locator('#slider').focus()
 await page.keyboard.press('End')
 let wipe=await page.locator('#compare').evaluate(e=>e.style.getPropertyValue('--x'))
 if(wipe!=='100%')throw new Error('Comparison control failed')
 await page.locator('#light').scrollIntoViewIfNeeded()
 await page.screenshot({path:'book/light.jpg',quality:86})
 await page.locator('summary').first().click()
 if(await page.locator('details[open]').count()!==1)throw new Error('Detail control failed')
 await page.setViewportSize({width:390,height:844})
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.screenshot({path:'book/mobile.jpg',quality:89})
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))errors.push('Mobile overflow')
 if (stat.duration>52){
  await page.evaluate(()=>{const v=document.querySelector('video'); v.addEventListener('playing',()=>{v.requestVideoFrameCallback(()=>{window.proof=v.currentTime;v.pause()})},{once:true})})
  await page.locator('.cut').last().click()
  await page.waitForFunction(()=>window.proof>=51 && window.proof<53);console.log('First decoded frame after seek',await page.evaluate(()=>window.proof))
  await page.locator('video').evaluate(v=>v.pause())
  await page.evaluate(()=>window.scrollTo(0,0))
  await page.screenshot({path:'book/seek.jpg',quality:87})
  console.log('Chapter selection and local playback passed')
 }
 if(errors.length)throw new Error(errors.join(','))
}finally{await browser.close()}
