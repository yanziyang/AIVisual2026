const fs=require("fs")
await p.click('#start')
await p.waitForFunction(()=>mode=='play')
for(let partIdx=0;partIdx<3;partIdx++){
 await p.waitForFunction('mode=="play"&&part=='+partIdx,null,{timeout:15000})
 let result=await ev(()=>{
  cancelAnimationFrame(frameId)
  let states=[],lastProgress=0
  let route=[[0,-16],[0,-22],[0,-28],[2.1,-29],[2.1,-36],[.15,-39],[0,-48],[.91,-52],[.4,-56],[-1.49,-57],[-1.49,-63],[-.33,-64.93]]
  let dt=1/60
  function aimAt(x,y,z){
   const dx=x-camera.position.x,dz=z-camera.position.z,dy=y-camera.position.y
   let yaw=Math.atan2(dx,-dz),pitch=Math.atan2(dy,Math.hypot(dx,dz))
   const sensitivity=.000024*config.sens*(1-ads*.49)
   look((yaw-player.yaw)/sensitivity,(player.pitch-pitch)/sensitivity)
  }
  for(let i=0;i<6000&&mode=='play';i++){
    if(i%300==0)states.push([clock.toFixed(1),stageKills,Math.round(health),player.x.toFixed(1),player.z.toFixed(1),distance.toFixed(1),carX.toFixed(1)])
    keys={};aim=fire=false
    if(part==0){
      let e=enemies.filter(e=>e.hp>0&&e.active&&e.seen).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0]
      if(e){
        aimAt(e.x,e.y+1.49,e.z)
        aim=true;fire=true
      }else if(route.length){
        let [x,z]=route[0]
        if(Math.hypot(player.x-x,player.z-z)<.36)route.shift()
        else{aimAt(x,player.y,z);keys.KeyW=true}
      }else if(nearTruck()){
       action('KeyE')
      }
    }else if(part==1){
      keys.KeyW=true
      let next=traffic.filter(t=>!t.soft&&t.at>distance-1)
      if(next.length){
        let cars=next.filter(t=>t.at===next[0].at)
        let lane=[0,-5,5].find(x=>cars.every(t=>Math.abs(t.x-x)>2.52))
        if(carX<lane-.76)keys.KeyD=true
        if(carX>lane+.76)keys.KeyA=true
      }
    }else{
      const e=rockets.find(r=>r.hp>0)||pursuers.find(e=>e.hp>0)
      if(e){
        const v=e.p.position
        aimAt(v.x,v.y+(e.air||e.rocket?0:1),v.z)
        fire=true;aim=true
      }
    }
    simulate(dt)
  }
  return {part,mode,states,totalKills,clock,elapsed,left:enemies.filter(e=>e.hp>0).map(e=>[e.x,e.z,e.seen])}
 })
 console.log(JSON.stringify(result))
 if(result.mode!='loading')break
}
await wait(350)
await snap("end")
require('node:assert').equal(await ev(()=>mode),'won')
await p.click('#resume')
await p.waitForFunction(()=>mode=='play'&&part==0)
require('node:assert').equal(await ev(()=>totalKills),0)
