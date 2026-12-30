const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require("node:assert");
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const test=process.argv.includes('--test'),page=await browser.newPage({offline:true,viewport:{width:1280,height:800},reducedMotion:'reduce'});
 let errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(0,240))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push("network resource")});
 page.setDefaultTimeout(60000);
 await page.goto(pathToFileURL(test?'review/index.html':'../Night Ascent - Inside the Film.html').href);
 await page.waitForFunction(()=>document.querySelector('#studio').className||document.querySelector('#studioTools').hidden);
 console.log('viewer',await page.locator('#hint').innerText(),'errors',errors);
 await page.screenshot({path:'review/cover.png'});
 await page.locator('#vehicle').scrollIntoViewIfNeeded();
 await page.locator('#studio').screenshot({path:'review/studio.png'});
 if(!await page.locator('#studioTools').isHidden()){
 await page.locator('[data-mode="1"]').click();
 await page.locator('canvas').press("ArrowRight");
 await page.locator('#studio').screenshot({path:'review/clay.png'});
 await page.locator('[data-mode="2"]').click();
 await page.locator('#studio').screenshot({path:'review/wire.png'});
 await page.locator('#reset').click();
 }
 await page.locator('[data-scene="67"]').click();
 await page.locator('#pair input').press('ArrowRight');
 assert.equal(await page.locator('#plateTime').innerText(),'01:07.30');
 await page.locator('#pair').screenshot({path:'review/compare.png'});
 for(let width of [390,768,1340]){
   await page.setViewportSize({width,height:826});
   console.log(width,await page.evaluate(()=>[document.body.scrollWidth,[...document.images].every(a=>a.naturalWidth>0)]));
   assert.equal(await page.evaluate(()=>document.body.scrollWidth),width)
 }
 await page.locator('button.watch').click();
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.12);
 console.log('movie',await page.locator('video').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight,v.error]));
 assert.equal(await page.locator('video').evaluate(v=>v.duration),test?4:90);
 if(!test){
   for(const t of [10,42,86]){
     await page.locator('[data-time="'+t+'"]').click();
     await page.waitForFunction(t=>{const v=document.querySelector('video');return v.currentTime>=t&&v.currentTime<t+4&&v.readyState>=2},t);
     console.log('chapter',t,'OK')
   }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
