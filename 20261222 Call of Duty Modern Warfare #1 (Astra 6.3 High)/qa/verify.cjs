const assert=require('node:assert')
const requests=[]
p.on('request',r=>requests.push(r.url().slice(0,70)))
await p.context().setOffline(true)
await p.reload()
await p.setViewportSize({width:1366,height:768})
await p.click('#settings')
await p.selectOption('#quality','2')
await p.click('#dismiss')
await p.click('#start');await p.waitForFunction(()=>mode==="play");await wait(430)
console.log('loaded offline',await ev(()=>[T.REVISION,config.quality,locked,ac.state]))
const test=await ev(()=>{
  cancelAnimationFrame(frameId)
  const step=n=>{for(let i=0;i<n;i++)simulate(1/60)}
  player.x=-2.5;player.z=-6.91;keys.KeyC=true
  step(32)
  let a=[player.y,rayCover(camera.position,V(0,0,-1))]
  keys.KeyC=false;action('Space');keys.KeyW=true;step(58)
  a.push(player.z)
  keys={};player.x=.03;player.z=-21;player.yaw=.396;player.pitch=.128;step(57)
  renderer.info.autoReset=false;renderer.info.reset();render();drawHUD()
  return [a,renderer.info.render,renderer.info.memory]
})
console.log(test)
assert(test[0][0]<.92&&test[0][1]<2&&test[0][2]<-9)
await snap('marksman')
for(let i of [1,2,0]){
 await ev('launch('+i+')');await p.waitForFunction(()=>mode==='play')
 await ev(()=>wound(1000));await wait(240)
 assert.equal(await ev(()=>mode),'lost')
 await p.click('#resume');await p.waitForFunction(()=>mode==='play')
 console.log('restarted',await ev(()=>({part,health,clock,mem:renderer.info.memory})))
 assert.equal(await ev(()=>part),i)
}
await p.keyboard.press("p")
await p.click("#home")
console.log('requests',requests)
assert(requests.every(r=>!r.startsWith('http')))
await wait(320);await snap('main-final')

