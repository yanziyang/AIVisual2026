import http from 'node:http'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import puppeteer from 'puppeteer-core'
import {once} from 'node:events'
process.chdir(import.meta.dirname)
const test=!process.argv.includes('--film')
if(test)fs.mkdirSync('../work',{recursive:true})
const server=http.createServer((req,res)=>{
 let file=req.url.slice(1);res.setHeader("Content-Type","text/html")
 if(file==='favicon.ico')return res.end();if(!file)return res.end('<meta charset=utf-8><script type=module src="/film.mjs"></script>')
 if(['film.mjs','unpack.mjs','new.json','rusty.json','node_modules/three/build/three.module.js','node_modules/three/build/three.core.js'].includes(file)){
 res.setHeader('Content-Type','text/javascript');return fs.createReadStream(file).pipe(res)}
 res.writeHead(404);res.end()
}).listen(0,'127.0.0.1')
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
const page=await browser.newPage()
page.on('console',m=>console.log(m.text().slice(0,800))).on('pageerror',console.error)
await page.goto('http://127.0.0.1:'+server.address().port)
await page.waitForFunction('!!window.frameReady')
const ff=test?null:spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','-','-i','../assets/music-70s-bc1a00d92340.wav','-af','afade=t=out:st=67:d=3','-c:a','aac','-b:a','224k','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','../The Immortal Helmet.mp4'],{stdio:['pipe','inherit','inherit']})
for(let i=0;i<(test?7:1680);i++){
 let buf=Buffer.from(await page.evaluate(t=>window.frameReady(t),test?i*10+5:i/24),'base64')
 if(test)fs.writeFileSync('../work/still'+i+'.jpg',buf)
 else if(!ff.stdin.write(buf))await once(ff.stdin,'drain')
 if(test||i%120===0)console.log(i,new Date().toISOString())
}
if(ff){ff.stdin.end();if((await once(ff,'close'))[0])throw Error('encode')}
}finally{await browser.close();server.close()}
