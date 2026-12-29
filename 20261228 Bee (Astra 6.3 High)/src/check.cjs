const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu','--no-first-run']});
try{
const page=await b.newPage({viewport:{width:1376,height:940},offline:true});
page.on('pageerror',e=>console.error(e.message.slice(0,150)));
await page.goto(pathToFileURL(path.resolve(process.argv[2])).href,{waitUntil:'load'});
await page.waitForFunction(()=>document.querySelector('video').readyState>=1);
console.log(await page.evaluate(()=>[document.title,document.querySelector('video').duration,document.querySelector('video').videoWidth,document.body.scrollWidth,Array.from(document.images).every(i=>i.complete&&i.naturalWidth)]));
await page.screenshot({path:'work/desk.jpg',quality:85});
await page.click('#play');
await page.waitForFunction(()=>document.querySelector('video').currentTime>.05);
await page.click('[data-start="19"]');
await page.waitForFunction(()=>document.querySelector('video').currentTime>19.02);
await page.evaluate(()=>document.querySelector('video').pause());
for (let i of [0,1,3,2]){
 await page.locator('.tabs button').nth(i).click();
 await page.evaluate(()=>document.querySelector('#study').decode());
}
await page.locator('#turn').press('ArrowRight');
await page.evaluate(()=>document.querySelector('#study').decode());
console.log(await page.locator('#deg').textContent());
await page.locator('#model').screenshot({path:'work/model.jpg',quality:90});
await page.setViewportSize({width:390,height:844});
await page.evaluate(()=>window.scrollTo(0,0));
console.log('mobile width',await page.evaluate(()=>document.body.scrollWidth));
await page.screenshot({path:'work/mobile.jpg',quality:85});
}finally{await b.close()}
})()
