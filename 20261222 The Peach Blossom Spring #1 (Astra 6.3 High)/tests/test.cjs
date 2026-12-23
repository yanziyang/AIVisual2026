const {chromium}=require('playwright'),path=require('path')
;(async()=>{
const b=await chromium.launch({args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']})
try{
 const page=await b.newPage({viewport:{width:+process.env.W||880,height:+process.env.H||495}})
 page.on('pageerror',e=>console.log('ERROR',e));page.on('console',e=>console.log(e.text().slice(0,2500)))
 await page.goto(require('url').pathToFileURL(path.resolve('桃花源记.html')).href,{timeout:90000})
 console.log('loaded',await page.evaluate(()=>[performance.now(),renderer.info.memory,renderer.info.programs.length]))
 for(let t of process.argv.slice(2)){
  console.time(t)
  await page.evaluate(n=>{playing=false;dirty=false;time=+n;sync();frame(time);document.querySelector('#load').removeAttribute('style');document.querySelector('#load').hidden=true;document.querySelector('#load').style.display='none';document.body.classList.toggle('still',time>2&&time<161);clearTimeout(hideTimer)},t)
  await page.screenshot({path:'test'+t+'.jpg',quality:90,timeout:90000})
  console.timeEnd(t)
 }
}finally{await b.close()}
})()

