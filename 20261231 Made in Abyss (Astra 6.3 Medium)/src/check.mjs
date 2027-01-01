// Geometric clearance check. Use the production mesh builders with a CPU-only
// substitute for mesh upload. Count near-camera vertices and centre-ray hits.
import fs from 'node:fs'
let file=n=>fs.readFileSync('src/'+n+'.js','utf8')
const a=file('01-sea'),b=file('04-city'),c=file('05-film')
const audit=`
let meshes=[],originList=[]
function mesh(){
 let a=new Float32Array(verts),ii=new Uint32Array(idx)
 verts=[];idx=[]
 let lower=[Infinity,Infinity,Infinity],upper=[-Infinity,-Infinity,-Infinity]
 for(let j=0;j<a.length;j+=12)for(let i=0;i<3;i++){lower[i]=min(lower[i],a[j+i]);upper[i]=max(upper[i],a[j+i])}
 return (o=zero,b=I,s=1)=>meshes.push({a,ii,o,s,lower,upper})
}
`
new Function(
a.slice(a.indexOf('const {sin'),a.indexOf('function program'))+
a.slice(a.indexOf('let verts'),a.indexOf('function mesh'))+
a.slice(a.indexOf('const zero='))+audit+
file('03-cast')+
b.slice(0,b.indexOf('let dust='))+c.slice(0,c.indexOf('function draw'))+`
for(let [z,M] of world)M()
for(let [n,z] of [-26,-48,-72,-92,-112,-126,-285].entries()){
 let o=[0,depth(z),z];gates[n%2](o,I,n>=6?2:1)
 for(let k of [-1,1])for(let j=0;j<3;j++)fan(add(o,[k*(6.5+j),-3.9,1.3*j]),I,1.45)}
for(let i=1;i<cuts.length;i++){
 let near=Infinity,when=-1,bell=Infinity,bt=-1
 for(let f=0;f<24*(cuts[i]-cuts[i-1]);f++){
 let t=cuts[i-1]+f/24,p=route(t),{eye}=camera(i,t,(t-cuts[i-1])/(cuts[i]-cuts[i-1]),p)
 for(let [x,y,z,s,h] of jelly){
 let d=Math.hypot(eye[0]-x,eye[1]-y-depth(z)-.38*(t-39)-.36*sin(t+z),eye[2]-z)/s
 if(d<bell){bell=d;bt=t}}
 for(let {a,ii,o,s,lower,upper} of meshes){
 let v=mul(sub(eye,o),1/s),lim=min(3,near)/s
 if(v.some((x,k)=>x<lower[k]-lim||x>upper[k]+lim))continue
 for(let j=0;j<a.length;j+=12){
 let dx=a[j]-v[0],dy=a[j+1]-v[1],dz=a[j+2]-v[2]
 if(abs(dx)>lim||abs(dy)>lim||abs(dz)>lim)continue
 let r=s*sqrt(dx*dx+dy*dy+dz*dz)
 if(r<near){near=r;when=t}
 }
 }}
 console.log(i,'stone',near.toFixed(2),when.toFixed(2),'bell radii',bell.toFixed(2),bt.toFixed(2))
}`)()

