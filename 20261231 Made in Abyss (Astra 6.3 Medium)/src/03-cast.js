const gold=[.95,.43,.09],iron=[.094,.117,.13],red=[.83,.066,.012],cream=[.94,.77,.46],glass=[.012,.13,.18],hot=[7,2.6,.54],ice=[.14,3,4],amber=[2.7,.54,.063]
function vehicle(){
 ball([0,0,.23],[.89,.82,1.4],red,1,64)
 ball([0,0,-.65],[.79,.79,.79],glass,2,64)
 tor([0,0,-.72],.798,.072,gold,1);tor([0,0,-.57],.85,.048,iron,1)
 for(let i=0;i<24;i++){
 let a=i*T/24,x=cos(a),y=sin(a)
 ball([x*.798,y*.798,-.784],[.028,.028,.022],cream,1,10)
 if(!(i%6))grid(28,8,(u,v)=>{let b=1.48*u,r=.8*cos(b)+.018*cos(T*v);return [x*r-y*.022*sin(T*v),y*r+x*.022*sin(T*v),-.65-.8*sin(b)]},gold,1)
 }
 for(let [z,r] of [[-.32,.83],[.45,.887],[.56,.88],[1.11,.695],[1.36,.54]])tor([0,0,z],r,.034,gold,1)
 for(let i=0;i<10;i++){let a=i*T/10;ball([.84*cos(a),.792*sin(a),.05],[.068,.068,.074],gold,1,12)}
 let side=[0,1,0,0,0,1,1,0,0],top=[1,0,0,0,0,1,0,1,0]
 for(let k of [-1,1]){
 tor([k*.874,0,.06],.238,.047,gold,1,48,side);ball([k*.884,0,.06],[.06,.22,.22],amber,2)
 for(let j=0;j<10;j++)ball([k*.918,.24*sin(T*j/10),.06+.24*cos(T*j/10)],[.015,.019,.019],iron,1,8)
 tube([k*.51,-.31,-.36],[k*.96,-.46,-.56],.058,gold,1)
 ball([k*.89,-.44,-.63],[.18,.18,.31],iron,1)
 tor([k*.89,-.44,-.8],.156,.03,gold,1)
 ball([k*.89,-.44,-.81],[.14,.14,.11],hot,3)
 ball([k*.86,.04,.94],[.52,.045,.26],cream,1)
 tube([k*.51,-.89,-.78],[k*.51,-.89,1.2],.045,gold,1)
 for(let z of [-.4,.78])tube([k*.51,-.89,z],[k*.46,-.42,z],.035,iron,1)
 for(let j=0;j<5;j++)tube([k*.78,.12,.63+j*.062],[k*.73,-.14,.63+j*.062],.032,iron,1)
 ball([k*1.34,.06,.94],[.052,.05,.073],k>0?ice:hot,3,12)
 }
 tube([0,.72,.19],[0,1.02,.19],.34,gold,1,40,.31)
 ball([0,1,.19],[.31,.14,.31],iron,1)
 tor([0,1,.19],.31,.024,cream,1,48,top)
 tube([0,1.02,.19],[0,1.53,.19],.037,gold,1);ball([0,1.53,.19],[.069,.074,.069],hot,3)
 ball([0,.45,1.24],[.061,.55,.27],red,1)
 tube([0,0,1.36],[0,0,1.82],.41,iron,1,36,.14)
 tor([0,0,1.62],.28,.033,hot,3)
 tor([0,0,1.84],.58,.05,gold,1)
 for(let j=0;j<3;j++)tube([0,0,1.6],[.58*cos(j*T/3),.58*sin(j*T/3),1.84],.022,gold,1)
 // Hatch dogs, inset lights and pressure lines.
 for(let k of [-1,1]){
 for(let j=0;j<8;j++){
 let a=T*j/8
 ball([k*.923,.246*cos(a),.06+.246*sin(a)],[.021,.019,.019],cream,1,10)
 }
 for(let j=0;j<2;j++){
 let x=k*(.53+.046*j)
 tube([x,.59,-.28],[x,.59,.52],.018,iron,1)
 for(let z of [-.28,.14,.45])ball([x,.59,z],[.031,.031,.04],gold,1,10)
 }
 for(let j=0;j<3;j++)ball([k*(.64-j*.061),.53+j*.057,.04],[.018,.022,.092],ice,3,10)
 ball([k*.51,-.89,-.78],[.047,.047,.048],gold,1,12)
 ball([k*.51,-.89,1.2],[.047,.047,.048],gold,1,12)
 }
 for(let i=0;i<54;i++){
 let a=T*i/54
 ball([.88*cos(a),.88*sin(a),.45],[.017,.017,.022],iron,1,8)}
 const hull=mesh()
 for(let i=0;i<4;i++){let b=basis([0,0,-1],i*PI/2);ball(transform(b,[.29,0,0]),[.284,.114,.039],gold,1,18,b)}
 ball(zero,[.14,.14,.19],gold,1)
 const screw=mesh()
 return (o,b,t)=>{hull(o,b);screw(add(o,transform(b,[0,0,1.88])),basis(b.slice(6).map(x=>-x),t*16+Math.atan2(b[1],b[0])))}
}
const boat=vehicle()
function medusa(c){
 grid(96,30,(u,v)=>{let a=u*T,h=v*1.79+.001,r=sin(h)*(.97+.035*cos(16*a));return [r*cos(a),cos(h)*.87+.047*sin(a*16)*v**4,r*sin(a)]},c,6)
 for(let i=0;i<28;i++){
 let a=i*T/28,h=rr(1.2,3.8),r=i%2?.9:.44
 grid(4,32,(u,v)=>{let l=a+.1*sin(9*v+a),s=(.004+(i%2?.013:.043)*(1-v)),d=r*(1-.36*v)+.091*sin(10*v+a);return [d*cos(l)+s*cos(u*T),-.124-v*h,d*sin(l)+s*sin(u*T)]},c,7)}
 return mesh()}
let bells=[medusa([.24,1.18,1.68]),medusa([2,.24,.45]),medusa([.59,.26,1.87])]
ball(zero,[.145,.24,.68],[.56,.75,.82],8,12)
grid(5,6,(u,v)=>[(u-.5)*.03,(v-.5)*.57,.51+u*.27+.19*abs(v-.5)],[.13,.33,.4],8)
for(let k of [-1,1])ball([k*.108,.06,-.36],[.035,.038,.044],gold,3,8)
const fish=mesh()
function leviathan(){
 let blue=[.055,.23,.31]
 for(let k of [-1,1]){
 function fin(u,v){let r=sin(PI*u)**.75;return [k*(.18+u*5.2),(.13+.15*sin(v*PI))*sin(u*PI)+.25*(v-.5),mix(-1.84+u*2.12,2.33-u*1.99,v)+.21*r*sin(v*PI)]}
 grid(70,48,fin,(u,v)=>blend(blue,[.42,.75,.8],smooth((v-.89)*9)+.45*smooth((u-.82)*6)),11)
 for(let i=0;i<115;i++){let u=rr(.12,.97),v=rr(.12,.94),s=rr(.009,.038);ball(fin(u,v),[s,.014,s],[.21,1.72,2.41],10,10)}
 ball([k*.71,.02,-1.45],[.29,.31,.51],blue,9)
 ball([k*.84,.08,-1.86],[.172,.162,.148],[.016,.024,.037],12)
 ball([k*.89,.08,-1.938],[.129,.125,.097],[2.1,.69,.08],12)
 ball([k*.915,.084,-1.988],[.087,.098,.062],[.006,.012,.024],12)
 ball([k*.95,.125,-2.04],[.023,.023,.022],[2,3,3],12,12)
 for(let j=0;j<8;j++){
 let z=-1.48+j*.21
 ball([k*(.987-.021*j),.022,z],[.031,.031,.034],ice,10,10)}
 grid(12,28,(u,v)=>[k*(.57+.105*sin(6*v))+.13*cos(u*T)*(1-v*.89),.01+.53*v*v+.11*sin(u*T)*(1-v*.9),-1.64-1.48*v],blue,9)
 for(let j=0;j<5;j++){
 function gill(u,v){let x=.19+u*(.48+.02*j),z=-1.21+j*.209+.14*sin(PI*u)+v*.046*sin(PI*u)
 return [k*x,-.526*sqrt(max(.001,1-(x/.94)**2-(z/2.14)**2)),z]}
 grid(30,2,gill,[.005,.027,.044],12)
 grid(30,2,(u,v)=>gill(u,1.+.31*v),[.038,1.23,1.65],12)}
 }
 ball(zero,[.94,.52,2.14],blue,9,72)
 grid(44,3,(u,v)=>{let x=(u-.5)*.98,y=-.12-.065*cos(x*6.)-.046*sin(u*PI)*v
 return [x,y,-2.15*sqrt(1-(x/.94)**2-(y/.52)**2)]},[.004,.018,.032],12)
 grid(12,86,(u,v)=>[.16*cos(u*T)*(1.-.94*v)+.36*v*sin(v*8),.16*sin(u*T)*(1.-.94*v),1.38+v*6],blue,9)
 for(let i=0;i<28;i++)ball([.03,.51*cos(i/28*1.53),2.09*sin(i/28*1.53)],[.039,.049,.046],ice,10,8)
 return mesh()}
const rayFish=leviathan()

