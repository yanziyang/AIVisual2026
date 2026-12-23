const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs')
process.chdir(path.resolve(__dirname,'..'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const modes=process.argv.slice(2)
  for(const name of modes.length?modes:['verify','inputs','play']){
   if(!['play','verify','inputs'].includes(name))throw new Error('Choose inputs, play or verify')
   const p=await b.newPage({viewport:{width:1366,height:768},offline:true})
   let faults=[]
   p.on('pageerror',e=>faults.push(e.message))
   p.on('console',m=>{if(m.type()=='error')faults.push(m.text());else console.log(m.text().slice(0,250))})
   p.on('request',r=>{if(r.url().startsWith('http'))faults.push('Remote dependency')})
   await p.goto(pathToFileURL(path.resolve('Black Transit.html')).href)
   const snap=async n=>{if(process.env.CAPTURE)await p.screenshot({path:'qa/'+n+'.jpg',quality:92,timeout:60000})}
   const wait=n=>p.waitForTimeout(n),ev=fn=>p.evaluate(fn)
   const run=Object.getPrototypeOf(async()=>{}).constructor
   await new run('p','snap','wait','ev','require',fs.readFileSync('qa/'+name+'.cjs','utf8'))(p,snap,wait,ev,require)
   if(faults.length)throw new Error(faults.join(', '))
   await p.close()
   console.log(name+' passed')
  }
 }finally{await b.close()}
})()
