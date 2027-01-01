const cuts=[0,6,12,17,22,26,30,34,40,46,51,56,61,68,72]
const list=()=>cuts.slice(1).map((t,i)=>[String(i+1),(t-cuts[i])*24])
const ramp=t=>t<-1?0:t>1?t:.25*(t+1)**2
const travel=t=>-3*t-1.5*ramp(t-12)+3*ramp(t-34)-2*ramp(t-46)
function route(t){let z=travel(t);return [2.3*sin(.36*t)+.31*cos(t),depth(z)+1.36*sin(t*.63),z]}
function giant(t){let p=route(t);return [6*sin((t-52)*.23),depth(p[2])+8+1.5*cos(t*.65),p[2]-3-1.2*(t-54)]}
const jelly=Array.from({length:175},(_,i)=>[pick([-1,1])*rr(6.4,24),rr(-16,19),rr(-176,-132),rr(.35,2.32),i%3])
function camera(i,t,u,p){
 let eye,aim,roll=0,lens=1.72
 let shot=(a,b,l,r=0)=>{eye=add(p,a);aim=add(p,b);lens=l;roll=r}
 switch(i){
 case 1:shot([3.8-2*u,2+2*u,-12+7*u],[-2.7+3.6*u,1.45-1.65*u,1],1.65,.09);break
 case 2:shot([3.3*cos(u*2),.45+.8*u,-3.7+1.1*u],[.19,.11,-.22],1.95,-.08+.16*u);break
 case 3:shot([3-6*u,2.4,8-u*3],[1.6*cos(u*PI),0,-6],1.35,.25*cos(T*u));break
 case 4:shot([-4.2+1*u,1.9-u*3,3-6*u],[0,0,-1.6+u*2.5],1.44,.13);break
 case 5:shot([.5,5-1*u,2],[0,0,-1],1.35,-.35*u);break
 case 6:shot([1.89,.29,3.7],[.26,.09,.38],1.61,.21*sin(u*T));break
 case 7:shot([0,2,6+5*u],[0,-1,-7],1.23,-.21+u*.29);break
 case 8:shot([3.7*cos(2*u),-3,5],[1.82*cos(u*PI),1.42,-2],1.34,.16);break
 case 9:shot([-3.6,.4,-3],[1.2,.5,-.3],1.49,-.11);break
 case 10:shot([1,-2,5],[0,1+u*4,-6],1.5,.08);break
 case 11:shot([-3,-2,-7],[0,3+u*2,0],1.25,-.18);break
 case 12:shot([4.5,10+u*4,-19-4*u],sub(giant(t),p),1.23,.15);break
 case 13:shot([-12+6*u,-3,5],[1,5,-12],1.77,-.08);break
 case 14:shot([3+u*4,6+u*9,11+u*12],[1,4,-9],1.52,.05);break
 }
 return {eye,cam:basis(sub(aim,eye),roll),lens}}
function draw(i,t,jitter,j,n){
 let p=route(t),f=norm(sub(route(t+.03),route(t-.03))),b=basis(f,.21*sin(.36*t)),cam=camera(i,t,(t-cuts[i-1])/(cuts[i]-cuts[i-1]),p)
 let angle=j*2.399963,aperture=(i==2||i==6?.024:.026)*sqrt((j+.5)/n)
 let dx=aperture*cos(angle),dy=aperture*sin(angle)
 let focus=Math.hypot(...sub(i===12?giant(t):p,cam.eye))-(i===6?1.15:i===2?.64:0)
 cam.eye=add(cam.eye,transform(cam.cam,[dx,dy,0]))
 jitter=add(jitter,[dx*.28125*cam.lens/focus,dy*.5*cam.lens/focus])
 let U={lightCam:basis([.48,-.84,.32]),...cam,time:t,night:.94*smooth((t-20)/17)-.83*smooth((t-50)/14),flash:smooth((t-49)/10),jitter,ship:p,axis:f,height:H}
 function objects(shadow){
 for(let [z,M] of world)if(abs(z-cam.eye[2])<(shadow?54:87))M()
 for(let [n,z] of [-26,-48,-72,-92,-112,-126,-285].entries()){
 if(abs(z-cam.eye[2])>82)continue
 let o=[0,depth(z),z];gates[n%2](o,I,n>=6?2:1)
 for(let k of [-1,1])for(let j=0;j<3;j++)fan(add(o,[k*(6.5+j),-3.9,1.3*j]),I,1.45)}
 boat(p,b,t)
 for(let j=0;j<3;j++)for(let k=0;k<90;k++){
 let z=-26-j*66+sin(k*27.7)*3+cos(k*13)*3,x=13*sin(t*.63+j*1.7)+sin(k*62)*4+.29*sin(t*5+k),y=depth(z)+2.6*cos(j+t)+sin(k*72)*1.36+.4*sin(x)
 if(abs(z-cam.eye[2])<42)fish([x,y,z],basis([cos(t*.63+j*1.7),.14*cos(t+k),.12]),.26+.17*sin(k*5),k)}
 if(!shadow)for(let [x,y,z,s,h] of jelly)if(abs(z-cam.eye[2])<91)bells[h]([x,y+depth(z)+.38*(t-39)+.36*sin(t+z),z],I,s,z)
 // A ribbon of silver fish crosses the light twice.
 if(t<12||t>54)for(let j=0;j<160;j++){
 let age=t<12?t-2.4:t-66,x=age*4+5*cos(j*63)+2*sin(j*71),z=(t<12?1:-201)+sin(j*1.51)*2
 let y=depth(z)+2.9+1.1*sin(j*47)+.91*sin(x*.36)
 if(abs(x)<20)fish([x,y,z],basis([1,.34*cos(x*.36),.12]),.35+.19*sin(j*6),j)}
 if(t>=46){let o=giant(t);rayFish(o,basis([ .29*cos((t-52)*.23),.05, -1],.19*sin(t*.8)),2.5)
 for(let j=0;j<7;j++)rayFish(add(o,[(j%2?1:-1)*(10+6*abs(sin(j*78))),5+6*sin(j*4),-20+j*6]),I,.55+.21*cos(j),j)}
 }
 g.disable(g.BLEND)
 if(j%8===0){
 dest(shadows);g.enable(g.DEPTH_TEST);g.clear(g.DEPTH_BUFFER_BIT);g.colorMask(false,false,false,false)
 use(caster,{...U,shadowPass:1});objects(true);g.colorMask(true,true,true,true)}
 dest(scene);g.disable(g.DEPTH_TEST);g.clear(g.DEPTH_BUFFER_BIT)
 use(sky,U);bind('grain',noiseTex);quad();g.enable(g.DEPTH_TEST)
 use(geo,{...U,shadowPass:0});bind('grain',noiseTex);bind('shadowMap',shadows.depth,1);objects(false)
 use(dust,U);g.bindVertexArray(cloud);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.drawArrays(g.POINTS,0,motes.length);use(wake,{...U,model:b});g.bindVertexArray(null);g.drawArrays(g.POINTS,0,510);g.disable(g.BLEND);g.disable(g.DEPTH_TEST)
}
function frame(i,seconds,n){
 let t=cuts[i-1]+seconds
 dest(acc);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)
 for(let j=0;j<n;j++){
 let a=(j+.5)/n-.5
 draw(i,t+a/48,[(((j*.75487766+.5)%1)-.5)/W,(((j*.56984029+.5)%1)-.5)/H],j,n)
 dest(acc);use(average,{weight:1/n,seq:j*.318,lens:1.6});bind('img',scene.t);bind('depthTex',scene.depth,1);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);quad();g.disable(g.BLEND)
 }
 let last=acc
 for(let b of bloom){dest(b);use(down,{px:[1/last.w,1/last.h],first:+(last===acc)});bind('img',last.t);quad();last=b}
 dest(null);use(grade,{time:t,fade:smooth(t/.84)*smooth((72-t)/2.25)});bind('img',acc.t);bloom.forEach((b,i)=>bind('b'+i,b.t,i+1));quad()
 let data=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,data)
 if(g.isContextLost()||g.getError())throw Error('GLERR')
 return data}
async function shot(i,t,n,name=i+'-'+t){await fetch('/shot?name='+name,{method:'POST',body:frame(+i,t,n)});return name}
async function renderShot(i,k,e,n){for(;k<e;k++)await fetch('/frame',{method:'POST',body:frame(+i,k/24,n)})}
window.READY=true

