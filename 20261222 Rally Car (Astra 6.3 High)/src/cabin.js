// Satin black cage, flocked dashboard, anodised controls and live instruments.
const shell=group(car),fixtures=group(shell)
const hemi=put(car,new T.HemisphereLight(0xd4e6ff,0x463932,1.16))
const key=put(car,new T.DirectionalLight(0xfff5e5,2.1),.21,1.5,-2.4)
const rimLight=put(car,new T.DirectionalLight(0xd4edff,1.1),-2,.93,-.27)
const fill=put(car,new T.DirectionalLight(0xe9f6ff,.34),1,.65,.53)
const black=mat(0x101114,16,0x0c0e10), steel=mat(0x606369,46,0x888e94),
 alloy=mat(0x989b9d,31,0x80858a), coal=mat(0x1a1d22,26,0x25272a),
 red=mat(0xe52e13,29,0x54342f), orange=mat(0xf65b14,24,0x643821),
 mustard=mat(0xffb210,19,0x665236), white=mat(0xc8c9c4,33,0x333539),
 gold=mat(0xb5782a,38,0xb9a66a), inner=mat(0x060709,10,0x070809)
function woven(color,n=6,rough=.0018,shine=0x181b20){
 const c=surface(128),r=rng(2009),m=c.createImageData(128,128)
 for(let i=0;i<128*128;i++){
  let x=i%128,y=floor(i/128),v=168+76*r()+13*cos((x-y)*PI*.5)
  m.data.set([v,v,v,255],4*i)
 }
 c.putImageData(m,0,0)
 let a=tex(c,false,true);a.repeat.set(n,n)
 return mat(color,10,shine,{map:a,bumpMap:a,bumpScale:rough})
}
const suede=woven(0x272a2e,14,.0011,0x141619),grip=woven(0x212124,8,.0017,0x1c1d1e)
const padding=woven(0x17191c,5,.0013),carbonTex=(()=>{
 const c=surface(128)
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  let v=((i+j)%4<2?39:27)+sin((i-j)*PI/2)*4
  c.fillStyle='rgb('+v+','+(v+2)+','+(v+5)+')';c.fillRect(i*4,j*4,4,4)
 }
 let t=tex(c,true,true);t.repeat.set(5,4);return t
})()
const carbon=mat(0xffffff,36,0x282b31,{map:carbonTex})
function label(p,map,x,y,z,w,h,extra={}){
 const m=basic(0xffffff,{map,transparent:true,depthWrite:false,...extra})
 return mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)
}
function print(p,str,x,y,z,w,h,color='#c4c9c9',bold=650){
 const c=surface(384,80);c.textAlign='center';c.textBaseline='middle'
 c.fillStyle=color;c.font=bold+' 60px Arial';c.fillText(str,192,42,380)
 return label(p,tex(c),x,y,z,w,h)
}
function bolt(p,x,y,z,r=.004,m=steel){
 rod(p,m,V(x,y,z),V(x,y,z+r*.45),r,r*.94,8)
 rod(p,black,V(x,y,z+r*.46),V(x,y,z+r*.54),r*.48,r*.46,6)
}
function coax(p,m,x,y,z,r,h,r2=r,n=28){return rod(p,m,V(x,y,z),V(x,y,z+h),r,r2,n)}
function vent(p,x,y,z,w,h){
 const q=group(p,x,y,z)
 rounded(q,coal,0,0,0,w+.011,h+.011,.031,.009)
 rounded(q,inner,0,0,.012,w,h,.017,.007)
 for(let j=-2;j<=2;j++)box(q,coal,0,j*h*.178,.022,w-.008,.0026,.012).rotation.x=-.09
 return q
}
// Windscreen surround, side windows, welds and roll cage.
rounded(fixtures,inner,0,1.649,.08,1.865,.192,1.23,.043)
rounded(fixtures,black,0,1.567,-.442,1.83,.086,.183,.033)
rod(fixtures,padding,V(-.868,1.55,-.374),V(.868,1.55,-.374),.036)
for(let s of [-1,1]){
 const a=V(s*.787,1.566,-.437),b=V(s*.889,.79,-.938)
 rod(fixtures,black,a,b,.044,.046,18)
 rod(fixtures,inner,V(s*.785,1.57,-.47),V(s*.874,.807,-.974),.04,.046)
 rod(fixtures,coal,V(s*.805,1.465,-.316),V(s*.832,.734,-.78),.033,.033,24)
 rod(fixtures,padding,V(s*.804,1.54,-.298),V(s*.823,.992,-.613),.037)
 rod(fixtures,black,V(s*.79,1.543,-.41),V(s*.802,1.499,.65),.053)
 rod(fixtures,padding,V(s*.77,1.515,-.321),V(s*.765,1.494,.65),.028)
 rounded(fixtures,coal,.88*s,.535,.015,.123,.664,1.84,.041)
 rounded(fixtures,black,.824*s,.763,.068,.056,.179,1.54,.023)
 box(fixtures,carbon,s*.817,.585,.015,.011,.39,1.38)
 rod(fixtures,coal,V(s*.811,.853,-.768),V(s*.811,.853,.63),.015)
 rod(fixtures,black,V(s*.79,.458,-.65),V(s*.79,.819,.521),.028)
 rod(fixtures,black,V(s*.8,.727,-.61),V(s*.8,.418,.47),.029)
 for(let y of [.99,1.33]){
  let u=(y-.734)/.731
  rod(fixtures,black,V(s*mix(.832,.805,u),y,mix(-.78,-.316,u)),V(s*mix(.832,.805,u),y+.014,mix(-.78,-.316,u)+.009),.038)
 }
 // Black ceramic edge with a small radius where the header meets the pillar.
 tube(fixtures,inner,[V(s*.62,1.545,-.479),V(s*.718,1.537,-.478),V(s*.76,1.49,-.505),V(s*.769,1.42,-.542)],.023)
 tube(fixtures,inner,[V(s*.824,.935,-.855),V(s*.797,.871,-.898),V(s*.762,.853,-.92),V(s*.65,.852,-.92)],.016)
}
rounded(fixtures,inner,0,.387,-.69,1.675,.794,.428,.044)
rounded(fixtures,suede,0,.736,-.731,1.772,.224,.482,.062,5)
rounded(fixtures,black,0,.818,-.944,1.68,.067,.064,.026)
rod(fixtures,inner,V(-.831,.852,-.911),V(.831,.852,-.911),.009)
for(let s of [-1,1]){
 const x=.345*s
 rounded(fixtures,inner,x,.848,-.76,.451,.008,.043,.004)
 box(fixtures,coal,x,.854,-.766,.452,.002,.003)
 for(let i=-4;i<=4;i++)box(fixtures,coal,x+i*.045,.854,-.76,.002,.002,.043)
}
vent(fixtures,.686,.709,-.49,.138,.071)
vent(fixtures,-.673,.695,-.49,.125,.073)
rounded(fixtures,black,.427,.68,-.478,.162,.057,.032,.012)
tube(fixtures,steel,[V(.383,.681,-.447),V(.382,.621,-.441),V(.401,.582,-.43),V(.474,.569,-.428),V(.505,.605,-.436),V(.482,.666,-.448),V(.477,.681,-.448)],.0045)
for(let x of [.382,.477])bolt(fixtures,x,.681,-.455,.009)
rounded(fixtures,steel,.271,.691,-.483,.1,.022,.012,.003)
print(fixtures,'S4   /   017',.271,.692,-.475,.081,.014,'#16191c')
// Keypad with water-resistant boots, rescue switches and an exposed loom.
const consoleBox=group(fixtures,.024,.578,-.372)
consoleBox.rotation.order='YXZ';consoleBox.rotation.y=-.17;consoleBox.rotation.x=-.28
rounded(consoleBox,black,0,0,-.047,.228,.345,.104,.021)
rounded(consoleBox,carbon,0,0,.004,.223,.338,.016,.009)
for(let i of [-1,1])for(let j of [-1,1])bolt(consoleBox,i*.098,j*.153,.014,.005)
for(let [i,name] of ['IGN','START','MASTER'].entries()){
 let x=(i-1)*.066
 coax(consoleBox,steel,x,.12,.014,.022,.004)
 coax(consoleBox,inner,x,.12,.018,.019,.009)
 if(i===0)rod(consoleBox,alloy,V(x,.12,.027),V(x,.137,.052),.0045,.004)
 else coax(consoleBox,i===2?red:coal,x,.12,.027,.017,.011,.014)
 print(consoleBox,name,x,.083,.014,.052,.012)
}
rounded(consoleBox,coal,0,-.036,.015,.198,.196,.024,.012)
const lamps=[basic(0xbefa71),basic(0xff9333),mat(0x324038)]
for(let i=0;i<12;i++){
 let x=(i%4-1.5)*.046,y=.027-floor(i/4)*.059
 rounded(consoleBox,inner,x,y,.031,.039,.041,.014,.006)
 rounded(consoleBox,coal,x,y,.038,.034,.034,.009,.004)
 print(consoleBox,['FAN','AUX','WIP','▲','PIT','FOG','MAP','▼','RST','ALS','DIFF','TC'][i],x,y,.043,.033,.012)
 box(consoleBox,lamps[[0,1,2,5,9].includes(i)?0:i===7?1:2],x,y+.023,.037,.011,.003,.005)
}
for(let i=0;i<4;i++)tube(fixtures,i===2?red:black,[V(.057,.69,-.394),V(.139+i*.009,.66,-.435),V(.14+i*.009,.529,-.406),V(.102,.38,-.351)],.004)
rod(fixtures,steel,V(-.043,.29,-.234),V(-.054,.53,-.283),.014,.012)
for(let i=0;i<9;i++)rod(fixtures,coal,V(-.054,.508+i*.007,-.283),V(-.054,.514+i*.007,-.283),.022,.022)
rod(fixtures,alloy,V(-.054,.571,-.283),V(-.054,.576,-.283),.021,.018)
// Wheel, hub and gauge binnacle.
const wheelX=-.354
const column=group(fixtures,wheelX,.89,-.326)
column.rotation.x=-.31
coax(column,black,0,0,-.278,.084,.215,.055)
coax(column,gold,0,0,-.078,.049,.059,.042)
coax(column,steel,0,0,-.051,.046,.019)
const wheel=group(car,wheelX,.89,-.326),rim=group(wheel)
wheel.rotation.x=-.31
ring(rim,grip,0,0,0,.17,.017,96)
const stripe=mesh(rim,new T.TorusGeometry(.17,.01765,16,8,.133),mustard);stripe.rotation.z=PI*.5-.0665
for(let side of [-1,1]){
 let points=[[.025,.044],[.083,.037],[.149,.03],[.151,-.018],[.069,-.023],[.035,-.052],[.006,-.038],[.004,.038]]
 panel(rim,coal,points.map(([x,y])=>[side*x,y]),.007)
 sphere(rim,grip,side*.147,.055,.001,.016,.031,.018).rotation.z=-side*.42
 coax(rim,steel,.115*side,.009,.009,.013,.004)
 coax(rim,side===1?mat(0x176297):red,.115*side,.009,.013,.009,.008,.0085)
 let tab=rounded(column,steel,.137*side,.007,-.061,.041,.104,.006,.003);tab.rotation.z=-side*.045
}
panel(rim,coal,[[-.045,-.012],[-.019,-.151],[.019,-.151],[.045,-.012]],.008)
coax(rim,coal,0,0,-.009,.058,.021)
coax(rim,black,0,0,.012,.032,.007)
ring(rim,steel,0,0,.017,.032,.001)
for(let i=0;i<6;i++)bolt(rim,.043*sin(TAU*i/6),.043*cos(TAU*i/6),.013,.0044,alloy)
print(rim,'R A C E',0,-.119,.011,.039,.009,'#dbcab1',800)
const pod=group(fixtures,wheelX,.943,-.49)
pod.rotation.x=-.21
rounded(pod,black,0,0,0,.182,.116,.073,.016)
rounded(pod,coal,0,0,.032,.17,.104,.017,.008)
const lcd=surface(512,282),lcdMap=tex(lcd)
const screen=mesh(pod,new T.PlaneGeometry(.155,.086),basic(0xffffff,{map:lcdMap}),0,0,.042)
let screenState=''
function updateLCD(q){
 const rpm=Math.round(q.rpm/100),speed=Math.round(q.sp*3.6)
 let id=[q.g,rpm,speed].join()
 if(id===screenState)return
 screenState=id
 const c=lcd;c.fillStyle='#172128';c.fillRect(0,0,512,282)
 for(let i=0;i<15;i++){
  c.fillStyle=rpm>43+2*i?(i<7?'#b1f24a':i<11?'#ffc143':'#ff3531'):'#323f45'
  c.fillRect(15+32.4*i,12,26,16)
 }
 c.fillStyle='#dee9e7';c.textAlign='center';c.font='bold 240px Arial';c.fillText(q.g,114,237)
 c.fillStyle='#617079';c.fillRect(210,44,3,215);c.fillRect(232,154,252,3)
 c.fillStyle='#94acb1';c.font='bold 27px Arial';c.textAlign='left';c.fillText('KM/H',229,113);c.fillText('RPM',229,224)
 c.fillStyle='#e3ebed';c.font='bold 83px Arial';c.textAlign='right';c.fillText(speed,486,128)
 c.font='bold 68px Arial';c.fillText(rpm*100,486,240);lcdMap.needsUpdate=true
}
function updateCabin(q,t){
 rim.rotation.z=q.steer
 updateLCD(q)
 let daylight=1.03+.25*sin(A*q.s*6)+.16*sin(A*q.s*13+2)+.07*sin(A*q.s*57)
 illum.value=daylight
 key.intensity=2.1*daylight;hemi.intensity=1.43*daylight;rimLight.intensity=1.29*daylight
 fill.intensity=.38+.25*daylight
}
