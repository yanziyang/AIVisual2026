import {readFileSync} from 'node:fs';
const js=['sea','ride','renderer'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {Ride,ChaseCamera,STEP,mix,swell,section,height}=Function(js+';return {Ride,ChaseCamera,STEP,mix,swell,section,height}')();
const profiles=Array.from({length:170},(_,i)=>section(-5+i*.3));
function occluded(a,b,t){
  for(let i=1;i<=6;i++){
    const u=i/6,s=-mix(a[2],b[2],u),row=swell(s,t);
    const x=mix(a[0],b[0],u),y=mix(a[1],b[1],u);
    let above=0,prevX=-1000,l;
    for(let j=0;j<profiles.length;j++){
      const p=profiles[j],curX=row.shift+p.q+p.dx*row.curl;
      if((curX>x)!==(prevX>x)&&l){
        if(mix(height(l,row),height(p,row),(x-prevX)/(curX-prevX))>y)above++;
      }
      if(p.q>16&&curX>x)break;
      l=p;prevX=curX;
    }
    if(above%2)return true;
  }
  return false;
}
const scenarios=[['automatic',()=>({})],['idle',()=>({})],['left',()=>({steer:-1,pump:true})],['carving',t=>({steer:Math.sign(Math.sin(t*1.66)),jump:t%4<.025})],['outer',t=>({steer:Math.sign(Math.sin(t*.68)),pump:true})]];
for(const [name,drive] of scenarios){
  const g=new Ride(name==='automatic');
  const cameras=[0,1,2].map(mode=>Object.assign(new ChaseCamera(),{mode}));
  const times=[[],[],[]];
  let frames=0;
  for(let i=0;i<120*90;i++){
    g.step(drive(g.t));
    if(i%6)continue;
    frames++;
    cameras.forEach((cam,k)=>{
      cam.update(g,frames===1?0:STEP*6,false,1.78);
      const target=g.position.slice();target[1]+=.74;
      if(occluded(target,cam.eye,g.t))times[k].push(+g.t.toFixed(2));
    });
  }
  console.log(name,frames,'samples,',g.airs,'airs, obscured frames by camera:');
  for(const ts of times){
    console.log(ts.length,ts.slice(0,6).join(', '));
    if(ts.length)process.exitCode=1;
  }
}
