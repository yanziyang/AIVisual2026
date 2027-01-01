// Stereo underwater Foley locked to the passage of the vessel and gates.
// Written as float PCM to keep the score untouched until final mastering.
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import path from 'node:path'
const dst=process.argv[2]||'master',rate=48000,N=72*rate,fx=new Float32Array(2*N)
let state=43
const {exp,sin,cos,PI,min,max,pow}=Math,tau=2*PI,R=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2147483648-1)
function put(i,x,p){
 if(i<N&&i>=0){fx[2*i]+=x*(1-p);fx[2*i+1]+=x*(1+p)}
}
function gaussian(t,w){return exp(-t*t/(w*w))}
const crossings=[8.67,14.67,20,24.44,28.89,32]
for(let k=0;k<2;k++){
 let low=0,hi=0,mid=0,phase=0
 for(let i=0;i<N;i++){
 let t=i/rate,x=R(),wash=0,p=0
 low+=(x-low)*.009;mid+=(x-mid)*.054;hi+=(x-hi)*.14
 for(let c of crossings){let g=gaussian(t-c,.54);wash+=g;p+=g*sin((t-c)*3.1)}
 let near=gaussian(t-9,3)+gaussian(t-28,3)+gaussian(t-43,3)
 let fast=gaussian(t-24,10),pass=gaussian(t-53,2.8)
 phase+=tau*(43+fast*19+3*sin(.94*t)+2*wash)/rate
 let screw=.004*(sin(phase)+.39*sin(phase*2.02)+.21*sin(phase*4))*(.6+near+fast)*(.76+.24*cos(phase*.25))
 put(i,.5*screw+low*(.046+.08*near+.23*wash+.19*pass)+(mid-low)*(.007+.017*near+.045*wash)+(hi-mid)*.009*wash,k?.54:-.54)
 if(k===0)put(i,.035*wash*sin(phase*.762),p*.52)
 }}
// Rising bubble resonances with a fast decay, spatially scattered.
for(let j=0;j<760;j++){
 let t=(R()+1)*36,p=R()*.78,f=380+1550*pow(R()*.5+.5,2),level=(.004+.01*gaussian(t-28,4)+.006*gaussian(t-39,5))*(1+R())
 for(let i=0;i<6200;i++){let s=i/rate;put(Math.floor(t*rate)+i,level*sin(tau*f*s*(1+.37*s))*exp(-s*49)*(1-exp(-s*990)),p)}
}
// Long echoes from the canyon walls.
for(let t of [1.3,10.8,33.9,45.35,68.1])for(let k=0;k<6;k++){
 let start=Math.floor((t+.24*k)*rate)
 for(let i=0;i<rate*2.6;i++){
 let s=i/rate
 put(start+i,.029*pow(.48,k)*exp(-s*2.8)*(1-exp(-s*107))*sin(2*PI*(763*s-4*s*s)),.54*sin(k*3.6+t))
 }}
fs.mkdirSync(dst,{recursive:true})
const raw=path.join(dst,'foley.f32')
fs.writeFileSync(raw,Buffer.from(fx.buffer))
const run=spawnSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-i','music-72s-3510d974fa9d.wav','-f','f32le','-ar','48000','-ac','2','-i',raw,'-filter_complex','[0:a][1:a]amix=inputs=2:normalize=0,highpass=f=29,volume=3dB,afade=t=in:d=0.55,afade=t=out:st=68.15:d=3.83:curve=hsin,alimiter=limit=0.87:level=0:latency=1','-t','72','-c:a','pcm_s24le',path.join(dst,'sound.wav')],{stdio:'inherit'})
if(run.status!==0)throw Error('Audio mix failed')

