const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking','--disable-component-update','--no-first-run']});
 try{
  let errors=[];
  const page=await browser.newPage({viewport:{width:1320,height:900}});
  page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))});
  await page.goto(pathToFileURL(resolve(process.argv[2]||'Implementation.html')).href,{waitUntil:'load',timeout:90000});
  await page.waitForFunction(()=>document.querySelector('video').readyState>=1&&document.querySelector('.ready canvas'),null,{timeout:35000});
  console.log(await page.evaluate(()=>{let v=document.querySelector('video');return [v.duration,v.videoWidth,v.videoHeight,document.images.length,document.documentElement.scrollWidth]}));
  await page.screenshot({path:'work/header.jpg',quality:86});
  await page.locator('.viewport').screenshot({path:'work/viewer.jpg',quality:90});
  await page.locator('[data-pose="478"]').click();
  await page.locator('[data-mode="2"]').click();
  await page.locator('.viewport').screenshot({path:'work/grid.jpg',quality:85});
  await page.locator('.shot').nth(8).click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>25);
  await page.locator('[data-mode="0"]').click();
  await page.locator('#animate').click();
  await page.waitForFunction(()=>+document.querySelector('#pose').value>481);
  await page.locator('#animate').click();
  await page.setViewportSize({width:390,height:844});
  await page.locator('.viewport').screenshot({path:'work/small.jpg',quality:84});
  console.log(await page.evaluate(()=>[document.querySelector('#title').textContent,document.querySelector('#frame').textContent,document.documentElement.scrollWidth]));
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('page overflow');
  if(errors.length)throw Error(JSON.stringify(errors))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

