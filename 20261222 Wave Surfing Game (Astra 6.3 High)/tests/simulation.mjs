import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['sea','ride','materials','rider','spray'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {Ride,Rider,Spray,STEP,seaMesh,surface,rng}=Function(source+';return {Ride,Rider,Spray,STEP,seaMesh,surface,rng}')();
const random=rng(2026);
for(const detail of [.54,.78,1]){
  const mesh=seaMesh(detail);
  for(const t of [0,2.5,5.6,13.2,87,235]){
    const data=mesh.update(t*16,t);
    assert(data.every(Number.isFinite));
    for(let i=0;i<data.length;i+=9*17){
      const xyz=surface(data[i+6],-data[i+2],t);
      assert(Math.abs(data[i]-xyz[0])<.001&&Math.abs(data[i+1]-xyz[1])<.002,'Surface diverges from physics');
      assert(Math.abs(Math.hypot(data[i+3],data[i+4],data[i+5])-1)<.001);
    }
  }
}
console.log('Three mesh levels agree with the physics surface.');
const g=new Ride(),rider=new Rider(),spray=new Spray();
for(let i=0;i<120;i++)g.step({steer:1,pump:true});
assert(g.q>17&&g.speed>15);
for(let i=0;i<180;i++)g.step({steer:-1});
assert(g.q<14);
for(let i=0;i<650;i++)g.step({steer:1,jump:true});
assert(g.airs>0);
let input={},lastScore=0;
for(let i=0;i<120*180;i++){
  if(i%51===0)input={steer:random()*2-1,brake:random()<.25,pump:random()>.5,jump:random()<.3};
  g.step(input);
  spray.update(g,STEP);
  assert(g.position.every(Number.isFinite)&&g.q>0&&g.q<=40);
  assert(g.score>=lastScore&&g.combo>0&&g.combo<=5);
  lastScore=g.score;
  if(i%72===0){
    const v=rider.update(g);assert(v.every(Number.isFinite)&&v.length===rider.count*9);
    spray.build(g,1);assert(spray.pointCount<=spray.points.length/6);
  }
}
console.log('Steering, acceleration, jumps, scoring, rider and spray passed a seeded three-minute ride.');
const pilot=new Ride(true);
for(let i=0;i<120*90;i++)pilot.step({});
assert(pilot.airs>=4&&pilot.longest>1&&pilot.tubeTime>9);
console.log('90-second demonstration:',pilot.airs,'jumps,',pilot.tubeTime.toFixed(1),'s under the lip.');
