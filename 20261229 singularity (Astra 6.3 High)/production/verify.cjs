const {chromium}=require('playwright'), {pathToFileURL}=require('node:url');
async function check(){
 let browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
 try{
 let page=await browser.newPage({viewport:{width:1360,height:880}});
 let errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push("external request")});
 const proof=process.argv.includes('--proof');
 await page.goto(pathToFileURL(proof?'review/proof.html':'../Singularity - Inside the Render.html').href,{timeout:90000});
 await page.waitForFunction(()=>document.querySelector("video").readyState>0);
 await page.waitForTimeout(1300);
 await page.screenshot({path:"review/layout.png"});
 await page.locator('video').evaluate(v=>{v.muted=true;return v.play()});
 await page.waitForFunction(()=>document.querySelector("video").currentTime>.25);
 await page.locator("video").evaluate(v=>v.pause());
 await page.locator('[data-t="31"]').click();
 if(!proof) await page.waitForFunction(()=>document.getElementById('shot').textContent=='Plasma flight');
 let meta=await page.locator('video').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight,v.currentTime,v.error?.message]);
 console.log('preview',meta);
 if(!proof&&(meta[0]!=72||meta[1]!=960||meta[2]!=540||Math.abs(meta[3]-31)>.2))errors.push("metadata or seek");
 for(let [key,expected] of [['14','Captured'],['22','Escapes'],['critical','Near orbit']]){
    await page.locator('[data-ray="'+key+'"]').click();
    const result=await page.locator('#result').textContent();
    console.log(key,result);
    if(result!==expected)errors.push("ray "+key);
 }
 await page.locator('.lab').screenshot({path:"review/lab.png"});
 for(let width of [390,768,1360]){
    await page.setViewportSize({width,height:860});
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))errors.push("overflow "+width);
 }
 console.log("errors",errors);
 if(errors.length)process.exitCode=1;
 }finally{await browser.close()}
}
check().catch(err=>{console.error(err.message.slice(0,450));process.exitCode=1});
