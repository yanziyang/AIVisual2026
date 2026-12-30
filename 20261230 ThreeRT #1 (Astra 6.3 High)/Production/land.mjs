import {T,fs,tree,tracer} from './base.mjs'
const {sin,cos,sqrt,abs,pow,floor,min,max,PI,exp}=Math, TAU=PI*2
let seed=158972
function r(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const rand=(a,b)=>a+(b-a)*r(),cl=(a)=>min(max(0,a),1),sm=(a,b,f)=>{f=cl((f-a)/(b-a));return f*f*(3-2*f)},mix=(a,b,f)=>a+(b-a)*f
const mul=(a,b)=>[a[0]*b,a[1]*b,a[2]*b],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],lerp=(a,b,f)=>add(mul(a,1-f),mul(b,f)),len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],up=[0,1,0],one=[1,1,1],dir=(a,y=0)=>[cos(a),y,sin(a)]
const table=Float32Array.from({length:65536},()=>r()*2-1)
function noise(x,z){let i=floor(x),j=floor(z),a=sm(0,1,x-i),b=sm(0,1,z-j),k=i+(j<<8);return mix(mix(table[k&65535],table[k+1&65535],a),mix(table[k+256&65535],table[k+257&65535],a),b)}
const fb=(x,z)=>noise(x,z)*.59+noise(x*2.14,z*2.14)*.275+noise(x*4.41,z*4.41)*.14+noise(x*9.6,z*9.6)*.076+noise(x*18.3,z*18.3)*.041
function creek(x){return 17.2+sin(.56*x)*.53+.19*sin(x*1.54)}
function H(x,z){
 const h=1.26+.55*fb(x*.136,z*.16)+.065*fb(x*1.6,z*1.6)+.52*sin(x*.21+z*.33)+.48*sm(8,15,abs(x))
 const rim=z+9.4+1.74*sin(x*.41)+.33*sin(x*1.52)
 const land=mix(-1.42,h,sm(-3,7,rim))
 const dh=Math.hypot(max(abs(x-5)-3,0),max(abs(z+2.7)-2.6,0))
 return mix(mix(-.37+.21*fb(x,z),land,sm(1.08,4.15,abs(z-creek(x))+.4*fb(x,z))),1.22,sm(2.1,0,dh))
}
const G=(x,z)=>[x,H(x,z),z]
const normal=(x,z,f=H,d=.04)=>norm([f(x-d,z)-f(x+d,z),2*d,f(x,z-d)-f(x,z+d)])
const scene=new T.Scene()
let count=0,triangles=0,meshes=[],D=[],I=[],parts=[],colliders=[],ao=false
function v(p,n,c,k,u=0,w=0,a=1,t=0){D.push(...p,...n,...c,k,u,w,a,t);return D.length/14-1}
function quad(a,b,c,d){I.push(a,b,c,a,c,d)}
function flush(tag='world'){
 if(!I.length)return
 let g=new T.BufferGeometry(),b=new T.InterleavedBuffer(new Float32Array(D),14)
 for(let [s,l,o] of [['position',3,0],['normal',3,3],['tint',4,6],['data4',4,10]])g.setAttribute(s,new T.InterleavedBufferAttribute(b,l,o))
 g.setIndex(I);g.computeBoundingSphere();g.boundingSphere.radius+=1.4
 let m=new T.Mesh(g);m.name=tag;scene.add(m);meshes.push(m);triangles+=I.length/3;count+=D.length/14
 D=[];I=[]
}
function bake(){for(let i of I)colliders.push(D[i*14],D[i*14+1],D[i*14+2])}
function tube(p,q,a,b,c,k=-1,s=9,rough=0,t=0){
 let axis=norm(sub(q,p)),X=norm(cross(axis,abs(axis[1])>.94?[0,0,1]:up)),Y=cross(axis,X),l=len(sub(q,p)),u0=r(),w0=r()
 for(let i=0;i<=s;i++){
  let ang=i/s*TAU,N=add(mul(X,cos(ang)),mul(Y,sin(ang))),dn=norm(add(N,mul(axis,(a-b)/l))),dr=1+rough*(.6*sin(3*ang)+.4*sin(7*ang)),u=u0+i/s*max(.15,a*3.45)
  let j=v(add(p,mul(N,a*dr)),dn,c,k,u,w0,1,t)
  v(add(q,mul(N,b*dr)),dn,c,k,u,w0+l*.49,1,t)
  if(i)quad(j-2,j,j+1,j-1)
 }
}
const spheres=new Map()
function stone(p,size,c,k=2,detail=1,rough=.15,t=0){
 if(!spheres.has(detail))spheres.set(detail,new T.IcosahedronGeometry(1,detail).attributes.position.array)
 let ar=spheres.get(detail),u0=r(),z0=r(),j=D.length/14
 for(let i=0;i<ar.length;i+=3){
  let [x,y,z]=[ar[i],ar[i+1],ar[i+2]],f=1+rough*(sin(5*x+u0*5)*sin(4*y+9*z0)+cos(3*z+2*x)*.5)
  let n=norm([x/size[0],y/size[1],z/size[2]]),q=add(p,[x*size[0]*f,y*size[1]*f,z*size[2]*f])
  I.push(v(q,n,c,k,q[0]*.8+q[2]*.33+u0,q[1]*.75+q[2]*.71+z0,.83+.17*y,t))
 }
}
function plane(p,X,Y,c,k=-1,u=1,w=1,t=0){
 const n=norm(cross(X,Y)),j=v(p,n,c,k,0,w,1,t)
 v(add(p,X),n,c,k,u,w,1,t);v(add(add(p,X),Y),n,c,k,u,0,1,t);v(add(p,Y),n,c,k,0,0,1,t);quad(j,j+1,j+2,j+3)
}
function box(p,l,h,d,c,k=-1,axis=[1,0,0],y=up){
 const A=[mul(axis,l),mul(y,h),mul(cross(axis,y),d)]
 for(let i=0;i<3;i++)for(let s of [-1,1]){
  let X=mul(A[(i+1)%3],s),Y=A[(i+2)%3]
  plane(add(p,mul(sub(mul(A[i],s),add(X,Y)),.5)),X,Y,c,k,len(X)*.53,len(Y)*.53)
 }
}
function grid(f,x0,x1,z0,z1,n,m,k,c,scale,aoFn){
 let j=D.length/14
 for(let i=0;i<=m;i++)for(let h=0;h<=n;h++){
  let x=mix(x0,x1,h/n),z=mix(z0,z1,i/m),y=f(x,z),N=normal(x,z,f,(x1-x0)/n*.51)
  let idx=v([x,y,z],N,c(x,y,z,N),k,x*scale,z*scale,aoFn?aoFn(x,y,z):1)
  if(i&&h)quad(idx-n-2,idx-1,idx,idx-n-1)
 }
}
const stagP=G(-1.65,3.45)
function deer(){
 const buf=fs.readFileSync('maps/stag.bin'),pos=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4),ind=fs.readFileSync('maps/index.bin')
 let fur=[]
 for(let j=0;j<pos.length;j+=6){
  let [x,y,z,a,b,c]=pos.subarray(j,j+6),Z=abs(z),p=add(stagP,[x,y-.04,z])
  let coat=lerp([.71,.372,.17],[.34,.164,.09],sm(.2,.86,-x+.08*noise(y*13,z*10)))
  coat=lerp(coat,[.84,.64,.41],sm(.82,.743,y)*sm(.62,.42,abs(x))*.85+sm(.79,.96,x)*sm(.76,1.2,y))
  coat=lerp(coat,[.28,.148,.077],sm(.85,.18,y)*.85+sm(1.32,1.58,y)*.31)
  if(y>1.65){
   let jaw=sm(1.69,1.76,y)*sm(1.876,1.813,y+.34*(x+1.27))*sm(-1.017,-1.24,x)
   coat=lerp(coat,[.88,.712,.51],max(jaw,.72*sm(.12,.06,Math.hypot(x+1.111,(y-1.98)*1.2))))
   coat=lerp(coat,[.096,.054,.041],sm(-1.365,-1.424,x))
  }
  if(y<.084)coat=[.095,.067,.05]
  coat=mul(coat,rand(.92,1.08)*(.97+.10*noise(x*10,y*9+z*4)))
  if(y>1.996&&y<2.27&&x>-.984&&Z>.134){
   let pinch=sm(.134,.292,Z)
   p[2]+=pinch*.073*Math.sign(z)
   p[1]+=.041*pinch
  }
  let N=[a,b,c]
  if(y<.75){p[1]+=(H(p[0],p[2])-stagP[1]-.035)*sm(.75,.1,y)}
  if(x< -1.35 && y<1.93){
   let a=sm(-1.351,-1.453,x)
   p[0]+=.041*a
   coat=lerp(coat,[.142,.091,.067],sm(-1.361,-1.408,x))
  }
  if(x<-.903&&x>-1.285&&y>1.87)coat=lerp(coat,[.21,.121,.084],.83*sm(.062,.028,Math.hypot(x+1.107,y-1.984)))
  if(x>-.951&&x<-.635&&Z>.15&&y>1.997)coat=lerp(coat,[.771,.477,.297],.72*sm(2.03,2.165,y))
 
  v(p,N,coat,20,x,y,.88+.12*b,1)
  if(r()<.47&&y>.44&&x> -1.32)fur.push([p,N,coat])
 }
 I.push(...[])
 for(let ii of new Uint32Array(ind.buffer,ind.byteOffset,ind.length/4))I.push(ii)
 for(let [p,n,c] of fur){
  let l=rand(.007,.02)*(p[0]-stagP[0]<-.5?1.33:1)
  let q=add(add(p,mul(n,l*.56)),[l*.35,-l,l*rand(-.21,.21)])
  let j=v(p,n,c,20,0,0,1,1);v(add(p,mul(cross(n,up),.005)),n,c,20,0,0,1,1);v(q,n,mul(c,1.26),20,0,0,1,1);I.push(j,j+1,j+2)
 }
 for(let s of [-1,1]){
  const pt=(x,y,z)=>add(stagP,[x,y-.04,z*s])
  stone(pt(-1.112,1.982,.145),[.032,.021,.013],[.042,.021,.009],21,2,0,1)
  stone(pt(-1.122,1.988,.158),[.0035,.003,.002],[1,.88,.71],22,1,0,1)
  stone(pt(-1.393,1.805,.074),[.019,.012,.008],[.043,.025,.018],21,1,0,1)
  tube(pt(-1.388,1.749,.063),pt(-1.249,1.788,.094),.0024,.0014,[.123,.051,.036],20,6,0,1)
  stone(pt(-1.388,1.803,0),[.054,.049,.081],[.116,.071,.053],21,3,.013,1)
  function tine(points){
   let curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...pt(...a))))
   let n=(points.length-1)*9
   let frames=curve.computeFrenetFrames(n,false),rings=14
   for(let i=0;i<=n;i++){
    let p=curve.getPoint(i/n).toArray(),f=Math.max(0,(i-1)/9|0),h=mix(points[f][3],points[f+1][3],i===0?0:((i-1)%9+1)/9)
    let A=frames.normals[i].toArray(),B=frames.binormals[i].toArray()
    for(let j=0;j<=rings;j++){
     let a=j*TAU/rings,N=add(mul(A,cos(a)),mul(B,sin(a))),q=add(p,mul(N,h*(1+.064*sin(a*6+i*.085))))
     let c=mul(lerp([.434,.247,.125],[.878,.738,.509],sm(.032,.002,h)),1+.104*sin(a*5+i*.123))
     let k=v(q,N,c,20,j/rings,i/n,1,1)
     if(i&&j)quad(k-rings-2,k-rings-1,k,k-1)
    }
   }
  }
  let bias=s*.046
  tine([[-.96,2.09,.099,.038],[-.98,2.232,.168,.035],[-.81,2.411,.346,.032],[-.555,2.585,.474,.027],[-.418,2.84+bias,.522,.018],[-.34,3.051+bias,.604,.001]])
  tine([[-.97,2.215,.153,.026],[-1.145,2.256,.215,.021],[-1.29,2.427+bias,.264,.001]])
  tine([[-.862,2.361,.31,.022],[-1.005,2.459,.37,.016],[-1.116,2.747+bias,.415,.001]])
  tine([[-.608,2.543,.445,.024],[-.74,2.65,.493,.02],[-.781,2.955-bias,.52,.001]])
  tine([[-.536,2.605,.46,.019],[-.378,2.667,.526,.014],[-.206,2.852-bias,.636,.001]])
  tine([[-.452,2.772,.51,.016],[-.51,2.931,.49,.013],[-.493,3.11+bias,.51,.001]])
 }
 flush('Hart')
}

function cabin(){
 let beam=[.53,.46,.395],warm=[.91,.72,.53],frame=[.71,.56,.4],stoneC=[.55,.55,.53]
 const B=(x,y,z,l,h,d,c=one,k=3,...a)=>box([x+5,y+1.22,z-2.7],l,h,d,c,k,...a)
 B(0,1.67,0,5.41,2.57,4.205,[.19,.13,.09])
 B(0,.145,0,5.65,.32,4.36,stoneC,2)
 B(0,.308,.65,5.92,.19,5.87,frame)
 for(let i=0;i<17;i++){
  let y=.48+i*.152
  for(let s of [-1,1]){
   B(0,y,2.14*s,5.84,.15,.186,mul(warm,rand(.78,1.24)),3)
   B(s*2.778,y,0,.184,.15,4.526,mul(warm,rand(.78,1.24)))
  }
 }
 for(let i=0;i<14;i++){
  let y=3.065+i*.15
  B(0,y,2.14,max(.1,5.77-i*.41),.151,.173,warm);B(0,y,-2.14,max(.1,5.77-i*.41),.146,.173,warm)
 }
 for(let s of [-1,1]){
  let axis=norm([1,-s*.74,0]),Y=norm([s*.74,1,0])
  B(1.65*s,3.932,0,4.21,.144,5.43,[.63,.72,.85],4,axis,Y)
  for(let z of [-2.71,2.71])B(1.65*s,3.86,z,4.23,.21,.152,beam,3,axis,Y)
  for(let j=0;j<21;j++)B(s*(j*.163+.08),5.236-(j*.163+.08)*.74,0,.246,.049,5.47,[.61,.67,.72],4,axis,Y)
  for(let z of [-2.18,2.18,3.355])B(2.706*s,1.633,z,.177,2.53,.177,beam)
  B(2.697*s,.971,2.957,.095,.097,1.13,beam)
  B(2.704*s,.62,2.952,.082,.081,1.12,beam)
 }
 for(let a of [-1,1]){
  for(let i=0;i<17;i++){
   let z=2.72-i*.329
   B(a*3.061,2.79,z,.19,.213,.135,frame)
  }
  for(let i=0;i<16;i++){
   let x=a*(.186+i*.173)
   B(x,2.61,3.33,.116,.132,1.033,beam)
  }
 }
 B(0,5.255,0,.19,.16,5.565,beam)
 B(0,2.764,2.957,6.48,.126,1.843,beam,4,[1,0,0],norm([0,1,.246]))
 B(0,2.541,3.87,6.495,.14,.131,beam)
 for(let x of [-1.05,1.05])B(x,1.525,3.346,.142,2.31,.142,beam)
 for(let s of [-1,1]){
  B(1.98*s,.989,3.38,1.75,.105,.115,beam)
  B(1.98*s,.56,3.38,1.75,.08,.09,beam)
  for(let a=0;a<10;a++)B((1.15+a*.163)*s,.782,3.38,.037,.43,.04,beam)
 }
 for(let i=0;i<3;i++)B(0,.278-i*.12,3.737+.28*i,2.09,.14,.3,frame)
 B(0,1.379,2.257,1.07,2.03,.134,beam)
 B(.345,1.286,2.347,.062,.064,.075,[.69,.47,.24],-1)
 function window(x,y,z,w,h,s=0){
  function P(X,Y,Z,L,H,D,C=frame,K=3){if(!s)B(x+X,y+Y,z+Z,L,H,D,C,K);else B(x+s*Z,y+Y,z+X,D,H,L,C,K)}
  P(0,0,0,w+.21,h+.21,.115,beam)
  P(0,0,.061,w,h,.046,[1,.57,.165],30)
  for(let i of [-.5,0,.5])P(w*i,0,.116,.047,h+.12,.058,beam)
  for(let i of [-.5,.1,.5])P(0,h*i,.116,w+.11,.05,.058,beam)
  P(0,-h*.5-.046,.092,w+.27,.085,.246,frame)
  for(let i of [-1,1]){
   P(i*(w*.5+.227),0,.013,.277,h+.124,.102,beam)
   for(let j=0;j<12;j++)P(i*(w*.5+.227),(j-5.5)*h*.077,.079,.203,h*.062,.026,frame)
   P(i*(w*.5+.061),0,.109,.071,h+.147,.079,frame)
  }
  P(0,h*.5+.089,.097,w+.335,.073,.215,frame)
  P(0,-h*.217,.116,w+.111,.022,.049,beam)
 }
 for(let s of [-1,1]){window(1.83*s,1.58,2.256,1.029,1.13);for(let z of [-1.05,1.05])window(s*2.878,1.505,z,1.07,1.247,s)}
 window(0,3.773,2.257,.74,.795)
 for(let x of [-.807,.807]){B(x,2.08,2.459,.138,.232,.15,[1,.633,.26],31);B(x,2.24,2.459,.21,.08,.2,beam)}
 for(let i=0;i<11;i++)B(1.685,3.64+i*.212,-.71,.72,.208,.687,[.69,.598,.505],5)
 B(1.685,5.941,-.71,.883,.15,.81,stoneC,2)
 bake();flush('Lodge')
}
function trees(){
 let trees=[]
 for(let i=0;i<780;i++){
  let x=rand(-29,29),z=rand(-10,34)
  if(abs(z-creek(x))<2.48||H(x,z)<.39)continue
  if(z<14&&x>-11+.18*z&&x<9.85+sin(z*.43)*1.83)continue
  if(z>=14&&abs(x+4)<2.72)continue
  if(trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<1.62))continue
  trees.push([x,z,rand(7.5,21)])
 }
 trees.unshift([-6.21,20.97,15],[-1.59,21.71,17],[-8.42,13.22,19],[.23,13.815,18],[-11.2,8,18],[9.48,-5,17])
 for(let [x,z,h] of trees){
  let rad=h*rand(.0115,.022),p=G(x,z),q=add(p,[rand(-.65,.65),h,rand(-.5,.5)])
  let near=Math.hypot(x+4,z-20)<12||Math.hypot(x-5,z+3)<11
  tube(add(p,[0,-.48,0]),q,rad,.021,mul(one,rand(.71,1.1)),0,near?18:7,.146)
  if(near)for(let i=0;i<9;i++){
   let a=i*.698,ep=add(p,mul(dir(a),rad*rand(1.96,4.05)));ep[1]=H(ep[0],ep[2])-.092
   tube(add(p,[0,rad*rand(.84,3.76),0]),ep,rad*.6,.03,[.7,.76,.55],8,6,.22)
  }
 }
 bake();flush('Cedars')
 for(let [x,z,h] of trees){
  let p=G(x,z),near=Math.hypot(x+4,z-20)<14||Math.hypot(x-5,z+3)<13
  let lower=rand(.1,.48),cc=mul([.77,.87,.89],rand(.64,1.1))
  let num=near?104:42
  for(let i=0;i<num;i++){
   let f=(i+r())/num,ang=i*2.4+x+rand(-.4,.4),l=(.25+sqrt(1-f)*min(3,h*.154))*rand(.6,1.16),b=add(p,[0,h*f,0])
   let X=mul(dir(ang,rand(-.29,.078)+f*.28),l),Y=mul(dir(ang+PI/2),l*.34),tip=add(b,X)
   if(f<lower){if(near&&f>.118&&r()<.56)tube(b,lerp(b,tip,rand(.17,.83)),.029,.004,cc,0,4);continue}
   if(near)tube(b,tip,.034,.004,cc,0,4)
   let n=near?5:1
   for(let m=0;m<n;m++){
    let side=m%2?-1:1
    let A=m?lerp(b,tip,m/n*.79):b,U=m?add(mul(X,.336),mul(Y,side*1.369)):X
    let V=mul(add(mul(Y,rand(.45,.96)),[0,l*rand(-.44,.53),0]),m?.69:1.58)
    let N=norm([rand(-.3,.3),1,rand(-.3,.3)]),c=mul(cc,rand(.73,1.19))
    let j=v(sub(A,V),N,c,9,0,0,.66,0)
    v(add(sub(A,V),U),N,c,9,1,0,1,.047);v(add(add(A,V),U),N,c,9,1,1,1,.047);v(add(A,V),N,c,9,0,1,.66,0)
    quad(j,j+1,j+2,j+3)
   }
  }
  if(D.length>500000)flush('Boughs')
 }
 flush('Boughs')
 console.log(trees.length,'trees')
}
function mountains(){
 for(let i=0;i<4;i++){
  let R=92*2.62**i
  function height(x,z){
   let d=Math.hypot(x,z),a=Math.atan2(x,-z)
   let ridge=R*(1+.124*fb(a*6,i*8+2))
   let along=abs(d-ridge)/R
   let f=fb(x/R*5.31+16*i,z/R*5.31)
   let base=(.057+.043*i+.079*sin(a*6+2*i)+.098*noise(a*8,32+i)+.12*f)*(.5+i*.23)
   let opening=.39+.61*sm(.068,.466,abs(a+.339))
   return R*((base*.636+.045+.058*fb(x/R*21,z/R*21)-.023*abs(fb(x/R*26,z/R*26)))*opening-along*(.64+.072*i))
  }
  let n=526,m=64
  for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
   let a=mix(-1.91,1.91,k/n),d=R*mix(.49,1.26,j/m),x=d*sin(a),z=-d*cos(a),y=height(x,z)
   let N=normal(x,z,height,d*.004),snow=sm(.094,.177,y/R+.08*(N[1]-.57)+.056*fb(x/d*34,z/d*34))
   let col=lerp([.136,.194,.177],[.94,.934,.93],snow)
   let l=v([x,y,z],N,col,14,x/R*9,z/R*8,1,i)
   if(j&&k)quad(l-n-2,l-1,l,l-n-1)
  }
  flush('Ridge')
 }
}
function stones(){
 for(let i=0;i<2400;i++){
  let x=rand(-15,11),z=creek(x)+rand(-3.58,3.58)
  let a=.021+pow(r(),4)*.234
  if(i%34===0)a*=3.2
  if(Math.hypot(x+4,z-17.2)<1.32)a*=.57
  let c=mul(lerp([.65,.74,.77],[.86,.78,.72],r()),rand(.45,1.16))
  stone(G(x,z),[a,a*rand(.39,1.17),a*rand(.77,1.55)],c,i%5==0?6:2,a>.32?2:a>.092?1:0,.22)
  if(D.length>720000)flush('Shingle')
 }
 flush('Shingle')
 for(let i=0;i<260;i++){
  let x=rand(-18,18),z=rand(-10,25),a=.14+r()**3*.71
  if((z<13.52&&abs(x)<9&&z>-6)||abs(x+4)<1.5)continue
  stone(G(x,z),[a,a*rand(.54,.88),a*rand(.71,1.49)],mul(one,rand(.57,.98)),r()<.6?6:2,2,.233)
 }
 bake();flush('Granite')
}
function terrain(){
 let arr=Float32Array.from(colliders),bvh=tree(arr,Uint32Array.from({length:arr.length/9},(_,i)=>i))
 let trace=tracer(bvh),n=188,m=188,buf=new Float32Array(n*m)
 let rays=Array.from({length:20},(_,i)=>{let y=(i+.5)/20;return [cos(i*2.399)*sqrt(1-y*y),y,sin(i*2.399)*sqrt(1-y*y)]})
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  let x=i*.203-19,z=j*.203-11,y=H(x,z)+.085,a=1
  for(let d of rays){let hit=trace(x,y,z,...d,4.5);if(hit.part>=0)a-=(1-hit.distance/4.5)*.049}
  buf[i*m+j]=max(.135,a)
 }
 function shade(x,y,z){
  let a=cl((x+19)/38)*(n-1.001),b=cl((z+11)/38)*(m-1.001),k=floor(a)*m+floor(b)
  let s=mix(mix(buf[k],buf[k+m],a%1),mix(buf[k+1],buf[k+m+1],a%1),b%1)
  return s*(1-.74*exp(-(((x+1.65)/1.14)**2+((z-3.45)/.55)**2)))
 }
 grid(H,-40,40,-17,35,496,346,1,(x,y,z)=>lerp([.82,.82,.741],[1.13,1,.627],sm(15,11,z)),.508,shade)
 flush('Valley')
 return shade
}

function grass(shade){
 for(let cx=-18;cx<18;cx+=3)for(let cz=-10;cz<26;cz+=3){
  let near=cx>=-9&&cx<9,mead=cz<14,amount=near?(mead?3080:1490):433
  for(let i=0;i<amount;i++){
   let x=cx+r()*3,z=cz+r()*3,y=H(x,z)
   if(y<.009||abs(x-5)<3.05&&abs(z+2.7)<2.55||abs(x-5)<1.22&&z<2.2&&z>-.22)continue
   let a=rand(0,TAU),s=rand(.34,1.1),f=sm(15.5,11.2,z)*sm(10,7.6,abs(x))*sm(.4,1.1,y),ripple=fb(x*.773,z*.773)
   let path=abs(x+4.1-.63*sin(z*.72)-3.87*sm(11,0,z))
   let h=s*(.34+f*.37+.265*ripple)*mix(.073,1,sm(.03,.57,path+.19*noise(x*3,z*3)))
   if(h<.051)continue
   let col=mul(lerp([.363,.517,.107],[.913,.67,.254],cl(f*.84+ripple*.38+.12)),rand(.66,1.22))
   let ao=shade(x,y,z),w=near?rand(.005,.013):.026,lean=rand(.08,.51),b=[x,y-.047,z]
   let X=mul(dir(a),w),d=mul(dir(a+1.57,1/lean),h*lean)
   let N=norm(dir(a+1.57,rand(.32,1.26))),j=v(sub(b,X),N,col,11,0,0,ao*.32)
   v(add(b,X),N,col,11,1,0,ao*.32)
   if(near){
    let p=add(add(b,mul(d,.41)),[0,h*.194,0])
    v(add(p,mul(X,.63)),N,col,11,1,.63,ao*.85,h*.102)
    v(sub(p,mul(X,.63)),N,col,11,0,.63,ao*.85,h*.102)
    quad(j,j+1,j+2,j+3)
    v(add(b,d),N,col,11,.5,1,ao,h*.275)
    I.push(j+3,j+2,j+4)
   }else{v(add(b,d),N,col,11,.5,1,ao,h*.275);I.push(j,j+1,j+2)}
   if(r()<.19&&h>.246&&f>.4){
    let p=add(b,d),Y=mul(d,.234),C=mul([1,.799,.416],rand(.78,1.1))
    if(x>-9&&x<7&&z>1&&z<14){
     for(let s=0;s<7;s++){
      let f=s/7,st=add(p,mul(Y,f)),en=add(add(st,mul(Y,.31)),mul(X,(s%2?1:-1)*.92))
      let j=v(st,N,C,13,.4,0,ao,h*(.275+.071*f))
      v(add(st,mul(X,.56)),N,C,13,1,.4,ao,h*(.275+.071*f));v(en,N,C,13,.5,1,ao,h*(.293+.071*f));I.push(j,j+1,j+2)
     }
    }
    X=mul(X,.49);let j=v(sub(p,X),N,C,13,0,0,ao,h*.275)
    v(add(p,X),N,C,13,1,0,ao,h*.275)
    v(add(p,Y),N,C,13,.5,1,ao,h*.346);I.push(j,j+1,j+2)
   }
  }
  flush('Sedge')
 }
 for(let i=0;i<418;i++){
  let x=rand(-12,9),z=rand(11,24),y=H(x,z)
  if(y<.11||abs(x+4)<.94)continue
  let sc=rand(.32,1.01),a0=rand(0,6),cc=mul([.346,.59,.112],rand(.59,1.1))
  for(let m=0;m<8;m++){
   let a=a0+m*2.4,s=rand(.54,1.21)*sc,W=dir(a+1.57),X=dir(a),p=[x,y,z]
   for(let i=1;i<=13;i++){
    let f=i/13,q=add([x,y+s*(1.36*f-f*f),z],mul(X,s*f*.757)),N=norm([...dir(a,1)])
    for(let j of [-1,1]){
     let l=.116*s*(1-f*.822),end=add(add(q,mul(W,j*l)),mul(X,s*.094)),k=v(p,N,cc,11,0,0,.42+f*.51,f*.06)
     v(q,N,cc,11,0,1,.66+f*.34,f*.06);v(end,N,mul(cc,1.21),11,1,1,1,f*.068)
     I.push(k,k+1,k+2)
    }
    p=q
   }
  }
  if(D.length>440000)flush('Fern')
 }
 flush('Fern')
}
function shore(){
 // Distant evergreen islands
 for(let i=0;i<4400;i++){
  let a=rand(-1.56,1.455),d=rand(66,98),x=sin(a)*d,z=-cos(a)*d
  let h=rand(.8,4.87)*(1+.51*noise(a*18,d*.059))
  let col=mul([.069,.143,.111],rand(.56,1.3))
  let b=[x,-.64,z],w=mul(dir(a),h*.171)
  let n=[.24,.61,.53],idx=v(sub(b,w),n,col,15)
  v(add(b,w),n,col,15);v(add(b,[0,h,0]),n,col,15);I.push(idx,idx+1,idx+2)
 }
 flush('Island')
 // Wet stones, moss and small leafy stems along the waterline
 for(let i=0;i<960;i++){
  let x=rand(-8,1.5),z=rand(13.11,19.2),p=G(x,z),a=.019+.09*r()**2
  if(p[1]>.456)continue
  if(p[1]<-.204&&r()<.094)a*=3.42
  stone(p,[a*1.31,a*.771,a],mul([.525,.591,.661],rand(.54,1.31)),r()<.2?6:2,a>.127?2:1,.146)
  if(D.length>520000)flush('Moraine')
 }
 flush('Moraine')
 for(let i=0;i<2060;i++){
  let x=rand(-9,4),z=rand(12.31,20),p=G(x,z)
  if(p[1]>.45||p[1]<-.071)continue
  let sc=rand(.078,.266),c=mul([.377,.515,.081],rand(.47,1.19))
  for(let j=0;j<7;j++){
   let a=j*2.39+i,X=mul(dir(a),sc),W=mul(dir(a+PI*.5),sc*.211)
   let b=add(p,[0,sc*rand(.29,1.38),0]),N=norm(dir(a,1.31)),m=add(b,mul(X,.458))
   let k=v(p,N,c,11,0,0,.46)
   v(sub(m,W),N,c,11,1,0,.86,.009);v(add(b,X),N,c,11,1,1,1,.023);v(add(m,W),N,c,11,0,1,.86,.009)
   v(add(m,[0,sc*.114,0]),N,mul(c,1.36),11,.5,.5,1,.012)
   for(let t=0;t<4;t++)I.push(k+t,k+(t+1)%4,k+4)
  }
 }
 flush('Marsh')
}
function flock(){
 // Seven geese. The inner wing pivots at the shoulder and the outer flight feathers lag.
 for(let i=0;i<7;i++){
  let s=i%2?1:-1,j=Math.ceil(i*.5)
  let p=[-12.18+j*2.096,13.327+.294*sin(i*2.3)+s*j*.63,-46+s*j*2.04]
  let t=rand(0,6.28),c=[.081,.096,.119],k=40
  let start=D.length
  stone(p,[.366,.104,.119],c,k,2,.0)
  tube(add(p,[-.23,.018,0]),add(p,[-.546,.111,0]),.065,.047,c,k,6)
  stone(add(p,[-.57,.125,0]),[.091,.063,.062],c,k,1,.0)
  tube(add(p,[-.61,.126,0]),add(p,[-.78,.098,0]),.039,.009,c,k,6)
  tube(add(p,[.21,0,0]),add(p,[.484,.045,0]),.082,.029,c,k,7)
  for(let b=start;b<D.length;b+=14){D[b+10]=0;D[b+11]=t;D[b+13]=0}
  for(let side of [-1,1]){
   for(let l=0;l<22;l++){
    let f=l/21,y=sin(f*PI)*.082,z=side*(.065+f*.935),x=-.2+.33*f**2
    let w=.31*(1-.34*f)*(1-sm(.73,1.13,f))*(l%2?1:1.16)
    let idx=v(add(p,[x,y,z]),up,c,k,side*f,t,1,0)
    v(add(p,[x+w,y-.042,z]),up,c,k,side*f,t,1,0)
    if(l)quad(idx-2,idx,idx+1,idx-1)
   }
  }
 }
 flush('Passage')
}
function build(){
 console.time('landscape')
 cabin();trees();stones();mountains();deer()
 const shade=terrain();grass(shade);shore();flock()
 console.timeEnd('landscape');console.log(count,'vertices',triangles,'triangles',meshes.length,'batches',stagP)
}
export {build,scene,meshes,H,stagP,cl,sm,mix,lerp,add,mul,sub,cross,norm,len,up}

