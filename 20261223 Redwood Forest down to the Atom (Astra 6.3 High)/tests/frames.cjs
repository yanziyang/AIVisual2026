const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-logging']})
 try{
 let p=await browser.newPage({viewport:{width:+process.env.W||800,height:+process.env.H||450}})
 p.on('pageerror',e=>console.error(e));p.on('console',e=>console.log(e.text().slice(0,1800)))
 await p.goto(pathToFileURL(path.resolve('Redwood.html')).href)
 await p.waitForFunction(()=>window.eval('started'),null,{timeout:15000})
 await p.evaluate(()=>{playing=false;dirty=false;document.body.classList.add('quiet');document.getElementById('loading').remove()})
 await p.addStyleTag({content:'*{transition:none!important;animation:none!important}#bar{display:none}'+(process.env.CLEAN?'main{display:none}':'')})
 for(const d of process.argv.slice(2)){
  await p.evaluate(d=>{time=seconds(d);draw(d,time);describe(d)},+d)
  await p.screenshot({path:'tests/v'+d+'.jpg',quality:93})
  console.log('frame',d)
 }
 }finally{await browser.close()}
})()
