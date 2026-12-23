const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const c=await b.newContext({viewport:{width:1360,height:768},offline:true,acceptDownloads:true}),p=await c.newPage();
 p.setDefaultTimeout(40000);
 p.on("pageerror",x=>console.log('ERROR',x.message.slice(0,250)));
 const url=pathToFileURL(path.resolve(process.argv[2]||'work/preview.html')).href;
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>document.querySelector('video').readyState>=1);
 const get=()=>p.evaluate(()=>{const v=document.querySelector('video');return [v.duration,v.videoWidth,v.videoHeight,v.currentTime,v.paused,v.error?.message]});
 const info=await get();console.log(info);assert(Math.abs(info[0]-96)<.1);if(process.argv[2])assert.equal(info[1],1920);
 const shot=n=>p.screenshot({path:'work/'+n+'.jpg',quality:88});
 await shot('poster');
 await p.click('#read');assert((await p.locator('.essay').textContent()).includes('后遂无问津者'));await p.click('#leave');
 await p.keyboard.press('m');assert(await p.evaluate(()=>document.querySelector('video').muted));await p.keyboard.press('m');
 await p.click('#full');await p.waitForFunction(()=>!!document.fullscreenElement);await p.click('#full');await p.waitForFunction(()=>!document.fullscreenElement);
 await p.click('#mainplay');await p.waitForFunction(()=>document.querySelector('video').currentTime>.7);
 await p.keyboard.press('Space');console.log('space',await get());
 await p.click('#cc');await p.click('#chap');await p.locator('#menu button').nth(4).click();
 await p.waitForFunction(()=>document.querySelector('video').currentTime>57.1);await p.click('#play');
 console.log('caption',await p.textContent('#sub'),await get());
 await shot('watch');await p.click('#notes');await shot('notes');
 await p.locator('#steps article button').nth(2).click();await p.waitForFunction(()=>document.querySelector('video').currentTime>33.12&&document.querySelector('video').currentTime<40);
 await p.click('#notes');await p.locator('details').first().locator('summary').click();
 console.log('source',await p.locator('details[open] pre').first().innerText().then(t=>t.length));
 let dl=p.waitForEvent('download');await p.click('#project');let d=await dl;
 await d.saveAs('work/download.zip');console.log('ZIP success');
 await p.keyboard.press('Escape');dl=p.waitForEvent('download');await p.click('#download');d=await dl;
 console.log('film',d.suggestedFilename(),require('fs').statSync(await d.path()).size);
 const file=require('fs');
 const recovered=file.readFileSync(await d.path());
 assert(recovered.equals(file.readFileSync(process.argv[2]?'work/web.mp4':'work/draft.mp4')));
 await p.mouse.move(405,455);await p.waitForTimeout(360);await p.click('#chap');await p.locator('#menu button').last().click();
 await p.waitForFunction(()=>document.querySelector('video').currentTime>=87.2);
 await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('video').currentTime>92);
 await p.waitForFunction(()=>document.querySelector('video').ended);
 console.log('End reached',await get());
 await p.click('#mainplay');await p.waitForFunction(()=>document.querySelector('video').currentTime<2&&!document.querySelector('video').paused);
 await p.setViewportSize({width:390,height:844});await p.reload({timeout:120000});await shot('mobile');
 await p.click('#notes');await shot('smallnotes');
 console.log('overflow',await p.evaluate(()=>[document.querySelector('dialog[open]').scrollWidth,document.querySelector('dialog[open]').clientWidth]));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
