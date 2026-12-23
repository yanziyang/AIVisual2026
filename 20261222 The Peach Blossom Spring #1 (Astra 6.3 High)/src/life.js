const villageObjects=scene.children.slice(villageStart),life=new T.Group(),actors=[]
scene.add(life)
function actor(x,d,y=.46,rot=0,size=1){
 let g=new T.Group();g.position.copy(P(x,y,d));g.rotation.y=rot;g.scale.setScalar(size);life.add(g);return g
}
function person(d,x,angle,robe,role='farmer',s=1,Y=.45){
 let g=actor(x,d,d<119?ground(d):Y,angle,s),hat=role==='farmer',old=role==='elder',beard=role==='host'||old,kid=role==='child'
 let hair=old?0xb4b1a5:0x332729,skin=0xeeaf79,trim=0xc4a481
 let waist=0x64382a
 for(let k of [-1,1]){
  stick(v(k*.108,.08,0),v(k*.096,.76,0),.073,.1,0x49403f,7)
  blob(v(k*.11,.057,.059),.088,.067,.143,0x3b3031,8,.012)
 }
 stick(v(0,kid?.51:.25,0),v(0,.98,0),.31,.178,C(robe,.83),12,true)
 stick(v(0,.85,0),v(0,1.28,0),.185,.239,robe,12,true)
 stick(v(0,.84,0),v(0,.936,0),.219,.206,waist,12,true)
 stick(v(0,1.26,0),v(0,1.46,0),.095,.094,skin)
 for(let side of [-1,1]){
  quad(v(.105*side,1.32,.135),v(.17*side,1.29,.135),v(-side*.128,side===1?1:.94,.167),v(-side*.142,1.02,.182),trim)
  stick(v(side*.17,1.232,0),v(side*.313,.982,.067),.143,.117,robe,8,true)
 }
 stick(v(-.14,1.289,.18),v(.178,.977,.159),.027,.028,trim,5)
 flush(g)
 let arms=[]
 for(let k of [-1,1]){
  let arm=new T.Group();arm.position.set(k*.306,1,.052);g.add(arm)
  stick(v(),v(-k*.086,-.319,.17),.133,.153,robe,9,true)
  stick(v(-k*.078,-.31,.166),v(-k*.087,-.35,.189),.151,.15,trim,9,true)
  blob(v(-k*.089,-.38,.202),.072,.089,.071,skin,7,.01)
  flush(arm);arms.push(arm)
 }
 const head=new T.Group();g.add(head);head.position.y=1.49
 blob(v(),.173,.212,.179,skin,12,.02)
 blob(v(0,.082,-.04),.193,.165,.18,hair,12,.012)
 blob(v(0,.24,-.064),.108,.104,.112,hair,8,.051)
 for(let k of [-1,1]){
  blob(v(.067*k,.004,.171),.017,.016,.01,0x382224,6,.01)
  stick(v(k*.032,.049,.171),v(k*.094,.053,.143),.011,.007,hair,5)
  blob(v(k*.166,-.017,.017),.035,.048,.027,skin,6,.01)
  if(kid)blob(v(.162*k,.18,-.014),.08,.082,.082,hair,8,.01)
 }
 stick(v(-.033,-.084,.158),v(.033,-.084,.158),.006,.008,0x863f34)
 blob(v(0,-.034,.175),.023,.026,.021,0xdf9f6f)
 if(beard){
  stick(v(0,-.112,.078),v(0,old?-.425:-.297,.183),.135,.028,hair,10,true)
  for(let k of [-1,1])stick(v(0,-.064,.179),v(k*.101,-.105,.137),.017,.023,hair)
 }
 if(hat){
  stick(v(0,.188,0),v(0,.381,0),.42,.061,straw,18,true)
  stick(v(0,.166,0),v(0,.19,0),.406,.42,0xcd9037,18)

 }
 flush(head)
 if(hat){
  stick(v(-.42,.28,.21),v(.16,1.91,.21),.025,.025,0x90562f,6)
  stick(v(.17,1.9,.21),v(.24,1.9,.52),.056,.066,0x665543)
  flush(g)
 }
 if(old){stick(v(.33,.01,.29),v(.33,1.13,.29),.031,.034,dark);flush(g)}
 actors.push((t,pos)=>{
  let greeting=step(d-9,d-3,pos)*step(d+2,d,pos)
  head.rotation.y=.13*sin(t*1.4+d)+clampAngle(Math.atan2(route(pos)-x,d-pos)-angle)*greeting
  head.rotation.x=.046*sin(t*2+d)+(beard?.29:0)*greeting*(.5+.5*sin(t*2))
  for(let i=0;i<2;i++)arms[i].rotation.z=(i===0?1:-1)*(.21+greeting*.53)
  for(let i=0;i<2;i++)arms[i].rotation.x=-.18-(hat?.67:greeting*(.46+.16*sin(t*2)))
 })
}
const clampAngle=a=>max(-.7,min(.7,a))
function hen(d,x,c){
 let g=actor(x,d,.47,r(-2.7,2.7))
 for(let k of [-1,1])stick(v(k*.055,0,0),v(k*.055,.172,0),.012,.019,straw,4)
 blob(v(0,.207,0),.14,.141,.2,c)
 for(let i=-1;i<=1;i++)stick(v(0,.22,-.13),v(i*.078,.42,-.31),.066,.02,0x32413f,5)
 flush(g)
 let neck=new T.Group();neck.position.set(0,.22,.113);g.add(neck)
 blob(v(0,.119,.048),.078,.144,.079,c)
 blob(v(0,.236,.063),.048,.044,.063,0xc02f1d)
 stick(v(0,.135,.11),v(0,.13,.205),.031,.004,0xffbe4a,5)
 flush(neck)
 actors.push(t=>{neck.rotation.x=.25+.99*pow(.5+.5*sin(t*4+x),3);g.rotation.y=sin(t*.92+d)*1.3})
}
function dog(d,x){
 let g=actor(x,d,.45,-.61),c=0xbd7337
 blob(v(0,.39,0),.177,.192,.356,c)
 for(let k of [-1,1]){
  for(let j of [-1,1])stick(v(k*.107,.0,.202*j),v(k*.109,.36,.202*j),.048,.068,c,6,true)
  stick(v(.099*k,.71,.28),v(.156*k,.917,.274),.083,.008,c)
  blob(v(k*.078,.66,.432),.023,.025,.023,0x2e211c)
 }
 blob(v(0,.619,.302),.18,.184,.17,c)
 blob(v(0,.55,.44),.123,.085,.123,0xf2dab2)
 blob(v(0,.582,.546),.055,.043,.045,0x392b26)
 flush(g)
 let tail=new T.Group();g.add(tail);tail.position.z=-.292;tail.position.y=.42
 stick(v(),v(0,.232,-.17),.07,.067,c)
 stick(v(0,.232,-.17),v(0,.351,-.074),.067,.04,0xffd5ad)
 flush(tail)
 actors.push(t=>{tail.rotation.z=sin(t*8)*.74;g.rotation.y=-.74+.36*sin(t*1.36)})
}
function feast(){
 let x=route(160.8),d=160.8
 box(P(x,.99,d),2.25,.112,.91,0x995228)
 for(let k of [-1,1])for(let j of [-1,1])box(P(x+.94*k,.739,d+.32*j),.093,.536,.09,dark)
 for(let k of [-1,1])pot(P(x+.858*k,1.04,d+.11),.55)
 for(let j=0;j<5;j++){
  let X=x+(j-2)*.356,z=d+(j%2?.15:-.186)
  stick(P(X,1.033,z),P(X,1.166,z),.076,.159,0xded6b0,14,true)
  for(let k=0;k<11;k++)blob(P(X+r(-.077,.077),1.17,z+r(-.077,.077)),.046,.044,.048,pick([0xf8e6bf,0x8d9a36,0xeaa733]),5)
 }
 flush()
}
person(102,route(102)+1.73,-.87,0x577588,'farmer')
person(112,route(112)-1.59,.49,0xae6942,'farmer')
person(114,route(114)-2.36,.73,0x6b7f6a,'child',.63)
person(130,route(130)+1.52,-.6,0xb45b45,'woman')
person(130.5,route(130.5)+.89,-.49,0x7f96a4,'child',.658)
person(137,route(137)-1.32,.72,0x7c7770,'elder',.955)
person(144,route(144)+1.46,-.86,0x498479,'woman')
person(147,route(147)-1.59,.62,0x975039,'child',.67)
person(158.98,route(159)-1.08,.48,0x607b80,'host',1.045)
person(160.53,route(160)+1.63,-.68,0xb86548,'woman',.96)
person(161.7,route(161.7)-.26,.03,0x857664,'elder',.99)
dog(134,route(134)+1.07);dog(159.23,route(159)+.82)
for(let [d,k] of [[128,-1],[129,-1],[128.4,-.58],[142,.81],[142.7,1.24],[150,-1],[150.8,-.64]])hen(d,route(d)+k,pick([0xfaecdb,0xc2783a]))
feast()
const plume=new T.Mesh(new T.PlaneGeometry(1,1),shader(`
varying vec2 st;uniform float time;
void main(){
 st=uv;
 vec3 p=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
 p.y+=uv.y*6.;
 p.x+=uv.y*uv.y*4.4+.28*uv.y*sin(11.*uv.y-time*1.12+p.z);
 p+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x*(.71+uv.y*3.);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,common+`
varying vec2 st;
void main(){
 float cloud=fbm(vec2(st.x*4.,st.y*8.-time*.76));
 float alpha=cloud*.65*(1.-smoothstep(.01,.46,abs(st.x-.5)))*(1.-st.y);
 gl_FragColor=vec4(.96,.953,.925,alpha);
}`,{depthWrite:false,transparent:true}))
for(let p of smokes){let m=plume.clone();m.position.copy(p);m.frustumCulled=false;life.add(m)}

