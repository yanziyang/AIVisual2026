const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const work='checks/work'
fs.mkdirSync(work,{recursive:true})
;(async()=>{
 let b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-webgl','--disable-background-networking']})
 try{
 const page=await b.newPage({viewport:{width:1920,height:1080}})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 page.on('pageerror',console.error)
 await page.route(/^https?:/,r=>r.abort())
 await page.goto(pathToFileURL(path.resolve('Enduro.html')).href+'?test')
 await page.waitForFunction(()=>window.enduro!==undefined)
 console.log(await page.evaluate(()=>enduro.info()))
 if(process.argv.includes('scene')){
 let data=await page.evaluate(()=>enduro.exportScene())
 fs.writeFileSync(work+'/scene.json',JSON.stringify(data))
 console.log(work);return
 }
 if(process.argv.includes('preview')){
 for(let t of [1,3.2,6.1,9,10.8,12.6,15,19.1]){
 fs.writeFileSync('checks/'+t+'.jpg',Buffer.from(await page.evaluate(t=>enduro.expose(t),t),'base64'))
 }
 return
 }
 if(!process.argv.includes('resume')){
 fs.writeFileSync(work+'/motor.pcm',Buffer.from(await page.evaluate(()=>enduro.renderAudio()),'base64'))
 }
 const start=Date.now()
 for(let i=0;i<600;i++){
 let name=work+'/'+String(i).padStart(4,'0')+'.jpg'
 if(process.argv.includes('resume')&&fs.existsSync(name))continue
 let data=await page.evaluate(t=>enduro.expose(t),i/30)
 fs.writeFileSync(name,Buffer.from(data,'base64'))
 if(i%30===0)console.log(i,(Date.now()-start)/1000)
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
