import http from 'node:http'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import puppeteer from 'puppeteer-core'
import {once} from 'node:events'
process.chdir(import.meta.dirname)
const shots=[1.7,6.1,11.3,17.7,20,21.85,22.2,26.9,32,38,40,43,48,51,55]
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
if(test)for(const [label,value] of [['buried',-5],['clean',8]]){
 const data=await page.evaluate(v=>window.frameReady(13.55,v),value)
 fs.writeFileSync('../work/'+label+'.jpg',Buffer.from(data,'base64'))
}
const ff=test?null:spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','-','-i','../assets/music-60s-a0491546db70.wav','-af','afade=t=out:st=57:d=3','-c:a','aac','-b:a','224k','-c:v','libx264','-crf','19','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','../The Artifact.mp4'],{stdio:['pipe','inherit','inherit']})
for(let i=0;i<(test?shots.length:1440);i++){
 let buf=Buffer.from(await page.evaluate(t=>window.frameReady(t),test?shots[i]:i/24),'base64')
 if(test)fs.writeFileSync('../work/still'+i+'.jpg',buf)
 else if(!ff.stdin.write(buf))await once(ff.stdin,'drain')
 if(test||i%120===0)console.log(i,new Date().toISOString())
}
if(ff){ff.stdin.end();if((await once(ff,'close'))[0])throw Error('encode')}
}finally{await browser.close();server.close()}



