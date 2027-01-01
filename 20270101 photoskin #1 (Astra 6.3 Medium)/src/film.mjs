import * as T from './node_modules/three/build/three.module.js'
import {unpack} from './unpack.mjs'
const {PI:P,sin:S,cos:C,sqrt,abs,max,min}=Math
let seed=31415
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const W=1920,H=1080,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
canvas.width=W;canvas.height=H
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1920,1080)
const gl=renderer.getContext()
console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
const scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1920/H,.1,40)
camera.position.z=7
// Rasterize fitted elliptical strokes from the central iron boss, then mirror tile.
async function iron(name){
 const {marks}=unpack(await (await fetch(name+'.json')).json(),1024)
 let N=180,a=new Float32Array(N*N)
 for(let j=0;j<marks.length;j+=8){
 let [x,y,u,v,k,b,h]=marks.subarray(j,j+7);x-=422;y-=422
 let r=Math.hypot(u,v)
 if(h||x<-20||x>N+20||y<-20||y>N+20)continue
 for(let i=max(0,Math.floor(y-2*r));i<min(N,y+2*r);i++)
 for(let l=max(0,Math.floor(x-2*r));l<min(N,x+2*r);l++){
 let X=l-x,Y=i-y,f=(X*u+Y*v)/(r*r),g=(X*v-Y*u)/(r*r*k)
 a[i*N+l]+=b*Math.exp(-1.6*(f*f+g*g))
 }}
 let bytes=new Uint8Array(N*N*4)
 for(let i=0;i<a.length;i++)bytes.set([min(255,max(0,128+a[i]*5)),min(255,max(0,128+(a[i]-a[i-1]||0)*6)),rand()*255,255],i*4)
 let t=new T.DataTexture(bytes,N,N);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
const clean=await iron('new'),rust=await iron('rusty')
const clock={value:0},age={value:0}
function mat(hex,rough=.4,str=1,light=0){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{metal:{value:clean},oxide:{value:rust},time:clock,age,base:{value:new T.Color(hex).convertLinearToSRGB()},rough:{value:rough},strength:{value:str},lit:{value:light}},
 vertexShader:`varying vec3 p,n,v;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}`,
 fragmentShader:`varying vec3 p,n,v;uniform vec3 base;uniform sampler2D metal,oxide;uniform float time,rough,strength,lit,age;
 void main(){
 vec3 N=normalize(n),V=normalize(v);if(dot(N,V)<0.)N=-N;
 vec2 uv=vec2(p.x+.58*p.z,p.y+.31*p.z);
 vec3 m=mix(texture2D(metal,uv*1.37).rgb,texture2D(oxide,uv*1.37).rgb,age)-.5;
 vec3 g=texture2D(metal,uv*3.1).rgb-.5;
 float wear=strength*(m.x*.8+g.z*.19+g.x*.42);
 N=normalize(N+strength*vec3(m.y,g.y,m.z)*.115);
 vec3 R=reflect(-V,N);float F=pow(1.-max(0.,dot(N,V)),3.);
 vec3 L=normalize(vec3(-.9+.6*sin(time*1.1),1.,.6));
 float key=max(0.,dot(N,L)),s=1.-rough;
 float band=exp(-pow(abs(R.x+.54-.24*sin(time*.95))/(.08+.33*rough),2.))*smoothstep(-.4,.45,R.y);
 float rim=smoothstep(.48,1.,dot(N,normalize(vec3(.95,.4,-.48))));
 float hot=pow(max(dot(R,L),0.),10.+55.*s);
 vec3 color=base*(.13+.72*key+.14*N.y+.24*F+wear);
 color+=mix(base,vec3(1.,.96,.86),.38)*(hot*1.3+band*.76+F*.45)*s*(1.+wear);
 color+=vec3(.56,.8,1.)*(rim*1.15+F*.32)*(.29+s);
 color+=vec3(1.,.47,.17)*pow(max(0.,dot(N,normalize(vec3(-1.,-.25,-.39)))),5.)*(.32+s);
 if(age>.0)color=mix(color,vec3(.55,.205,.065)*(.3+key+wear),age*smoothstep(.52,.76,texture2D(oxide,uv*.58).x+m.x*.36));
 gl_FragColor=vec4(mix(color,base,lit),1.);}`})
}
const brass=mat(0xe1a452,.28),steel=mat(0xa6adb5,.28),black=mat(0x161416,.97,.1),gun=mat(0x444852,.52),red=mat(0xa51f19,.81),glow=mat(0x66faff,0,0,1),glass=mat(0x18333e,.05,.12),rubber=mat(0x292727,.88),ivory=mat(0xe4dfd1,.35,.25)
let root
function add(geo,m,x=0,y=0,z=0){let o=new T.Mesh(geo,m);o.position.set(x,y,z);root.add(o);return o}
function ball(m,x,y,z,a,b=a,c=a){let o=add(new T.SphereGeometry(1,36,22),m,x,y,z);o.scale.set(a,b,c);return o}
function box(m,x,y,z,a,b,c){return add(new T.BoxGeometry(a,b,c),m,x,y,z)}
function rod(m,a,b,r){let A=new T.Vector3(...a),B=new T.Vector3(...b),o=add(new T.CylinderGeometry(r,r,A.distanceTo(B),12),m,...A.clone().lerp(B,.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o}
function tube(m,pts,r){return add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),max(12,pts.length*2),r,8),m)}
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
function ring(m,y,w,d,r,a=-P,b=P){tube(m,seq(52,u=>[w*S(a+u*(b-a)),y,d*C(a+u*(b-a))]),r)}
function plate(m,pts,z,depth=.055,bend=.45){
 let sh=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
 let geo=new T.ExtrudeGeometry(sh,{depth,bevelThickness:.016,bevelSize:.015,bevelSegments:3})
 let a=geo.attributes.position
 for(let i=0;i<a.count;i++)a.setZ(i,a.getZ(i)+z-bend*a.getX(i)**2)
 geo.computeVertexNormals();return add(geo,m)
}
function disk(m,x,y,z,r,d,side=false){let o=add(new T.CylinderGeometry(r,r,d,40),m,x,y,z);if(side)o.rotation.z=P/2;else o.rotation.x=P/2;return o}
const helmets=[]
function build(k){
 root=new T.Group();helmets.push(root)
 let main=[mat(0xcd8945,.42),steel,steel,mat(0x626069),mat(0x777957,.77),ivory,mat(0x896951,.72,1.6)][k],trim=[brass,brass,brass,brass,gun,gun,gun][k]
 let modern=k>=4, mask=k>=3
 ball(black,0,-.23,-.06,.86,1.06,.98)
 let geo=new T.SphereGeometry(1,80,42,0,2*P,0,P/2)
 let cap=add(geo,main,0,.21,0);cap.scale.set(1,1.12,1.13)
 ring(trim,.22,1,1.13,.046);ring(main,.34,1,1.13,.046)
 for(let j=0;j<32;j++){let a=j*P/16;ball(trim,1.008*S(a),.307,1.14*C(a),.027)}
 if(k<4){
 for(let s of [-1,1])tube(trim,seq(38,t=>[s*.074,.21+1.13*S(t*P),1.13*C(t*P)]),.031)
 for(let j=0;j<9;j++)ball(trim,0,.22+1.13*S(j*.18),1.14*C(j*.18),.031)
 }
 for(let s of [-1,1]){
 let cheek=[[.85,.19],[.99,.19],[.96,-.57],[.69,-1.03],[.33,-1.24],[.28,-.94],[.44,-.47],[.39,-.32],[.22,-.17],[.68,-.12]].map(([x,y])=>[x*s,y])
 if(k<2){
 plate(main,cheek,1.12,.05,.94)
 tube(trim,cheek.concat([cheek[0]]).map(([x,y])=>[x,y,1.18-.94*x*x]),.022)
 for(let j=0;j<6;j++){let x=s*(.39+j*.075);ball(trim,x,-1.134+j*.057,1.185-.94*x*x,.023)}
 }
 for(let j=0;j<4;j++)disk([rubber,trim,main,trim][j],s*(.94+j*.04),.015,0,[.27,.224,.174,.075][j],.065,true)
 if(!modern)for(let j=0;j<3;j++)ring(j===2?gun:main,-.14-j*.15,1+j*.039,1.16+j*.065,.083,P*.54,1.46*P)
 }
 if(k===0){
 plate(main,[[-.89,.22],[-.44,.31],[0,.22],[.44,.31],[.89,.22],[.62,.14],[.34,.16],[.11,.06],[.09,-.33],[.13,-.47],[0,-.57],[-.13,-.47],[-.09,-.33],[-.11,.06],[-.34,.16],[-.62,.14]],1.135,.085,.62)
 tube(brass,[[0,-.51,1.23],[0,.18,1.23],[0,.5,1.11]],.023)
 for(let s of [-1,1])for(let j=0;j<10;j++){let x=s*(.14+j*.06),y=.51+.043*j;ball(brass,x,y,1.14*sqrt(max(.01,1-x*x-((y-.21)/1.12)**2)),.032,.089,.027).rotation.z=s*.65}
 }
 if(k===1){
 for(let s of [-1,1])tube(brass,[[s*.08,.39,1.13],[s*.39,.55,1.01],[s*.8,.53,.61],[s*.99,.39,0]],.059)
 ball(brass,0,.21,1.15,1.01,.055,.265).position.z=.96
 for(let j=0;j<260;j++){let a=-1.25+rand()*2.7,r=1.62+rand()*.13,x=(rand()-.5)*.21
 rod(j%3?red:matRed,[x,.24+1.16*C(a),1.15*S(a)],[x*1.5,.21+r*C(a),r*S(a)],.024)}
 tube(brass,seq(36,t=>[0,.22+1.18*C(t*2.6-1.25),1.18*S(t*2.6-1.25)]),.119)
 }
 if(k===2){
 let lathe=add(new T.LatheGeometry([[.68,-1.27],[.83,-1.12],[1,-.46],[1.01,-.12],[.99,-.08]].map(v=>new T.Vector2(...v)),96),main);lathe.scale.z=1.19
 ring(trim,-.1,1,1.19,.037);ring(trim,-1.26,.695,.83,.034)
 plate(trim,[[-.078,.35],[.078,.35],[.062,-1.14],[0,-1.22],[-.062,-1.14]],1.18,.044,0)
 for(let s of [-1,1])for(let j=1;j<7;j++){let x=s*j*.113;rod(black,[x,-.34,1.207*sqrt(1-x*x)],[x*.94,-.76,1.126*sqrt(1-x*x)],.028)}
 }
 if(mask){
 for(let s of [-1,1]){
 ball(rubber,s*.84,-.48,.09,.186,.59,.45)
 if(k===3||k===6){
 for(let [m,r,z] of [[rubber,.409,.969],[trim,.369,1.065],[gun,.317,1.129],[glass,.284,1.154]])disk(m,s*.429,-.126,z,r,.099)
 for(let j=0;j<12;j++)ball(steel,s*.429+.344*S(j*P/6),-.126+.344*C(j*P/6),1.13,.022)
 }else{
 plate(gun,[[0,.14],[.54,.19],[.92,.08],[.84,-.36],[.41,-.53],[0,-.32]].map(([x,y])=>[s*x,y]),1.105,.063,.65)
 plate(glass,[[0,.09],[.54,.13],[.861,.05],[.78,-.29],[.41,-.45],[0,-.26]].map(([x,y])=>[s*x,y]),1.19,.056,.65)
 }
 plate(main,[[.875,-.3],[.947,-.65],[.61,-1.14],[.28,-1.26],[.22,-.69]].map(([x,y])=>[s*x,y]),1.13,.08,.85)
 if(k!==5){
 for(let j=0;j<8;j++)disk(j%2?gun:rubber,s*.635,-.813,.83+j*.058,.264-(j>5?.03:0),.064)
 disk(black,s*.635,-.813,1.313,.186,.025)
 for(let j=-3;j<=3;j++)box(gun,s*.635,-.813+j*.044,1.33,.28-.01*j*j,.017,.033)
 }else{
 tube(glow,[[s*.025,-.12,1.26],[s*.47,-.19,1.13],[s*.807,-.107,.85]],.019)
 for(let j=0;j<3;j++)box(gun,s*(.555+j*.064),-.754+j*.045,1.006-j*.056,.034,.24,.06).rotation.z=-s*.38
 }
 }
 plate(k===5?main:gun,[[-.29,-.5],[0,-.29],[.29,-.5],[.38,-.94],[.21,-1.24],[-.21,-1.24],[-.38,-.94]],1.18,.119,.59)
 for(let j=0;j<6;j++)box(black,0,-.718-j*.069,1.31,.37-.023*j,.031,.035)
 if(k===3)ball(gun,0,.207,0,1.22,.091,1.38)
 if(k===4||k===6){
 box(rubber,0,.64,1.064,.414,.57,.18)
 for(let j=0;j<4;j++)box(gun,0,.44+j*.126,1.175,.349,.073,.11)
 for(let s of [-1,1])for(let j=0;j<5;j++)box(gun,s*.914,.46,j*.143-.34,.17,.19,.107)
 }
 if(k===6){rod(gun,[-.97,0,0],[-1.29,1.6,0],.026);for(let i=0;i<5;i++)tube(rubber,[[.86,.1,i*.05],[1.17,-.51,.34],[1.01,-1.23,i*.049],[.52,-1.17,-.16]],.035)}
 if(k===5)for(let s of [-1,1])tube(gun,seq(28,u=>[s*.53,.22+.963*S(u*P),.97*C(u*P)]),.025)
 }
}
const matRed=mat(0x570c0b,.88)
for(let i=0;i<7;i++)build(i)
const names=['Bronze','Legion','Great helm','Ironworks','Tactical','Sentinel','Afterfall']
const labels=['ANCIENT WORLD','IMPERIAL ROME','MIDDLE AGES','INDUSTRIAL AGE','MODERN ERA','DISTANT FUTURE','AFTER THE COLLAPSE']
const colors=['#f5b567','#ff9965','#98c5e8','#ef955c','#cfcc99','#70edff','#f69853']
const dust=seq(260,()=>[rand()*W,rand()*H,rand(),rand()])
function smooth(x){x=min(1,max(0,x));return x*x*(3-2*x)}
function text(str,x,y,size,spacing,col,font='Arial'){
 ctx.fillStyle=col;ctx.font=size+'px '+font;ctx.letterSpacing=spacing+'px';ctx.fillText(str,x,y)
}
function radial(x,y,r,c){
 let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)
}
window.frameReady=t=>{
 let k=Math.floor(t/10),u=t%10,f=u/10,col=colors[k],obj=helmets[k]
 scene.clear();scene.add(obj);age.value=k===6?smooth(u/5):0;clock.value=t
 let turn=(k%2?1:-1)
 obj.rotation.set(.07+.16*C(f*P),turn*(1.16-1.83*smooth(f)+.65*(1-smooth(u/1.7))-.95*smooth((u-8.5)/1.5)),.045*S(t),'YXZ')
 obj.position.y=.048*S(t*1.23)-(k===1?.24:0)
 camera.position.z=5.73+1.25*smooth(u/3)+.54*S(f*P)-1.32*smooth((u-7)/3)+(k===1?1:0)
  const macro=k>0&&k<6&&u>=6.65?1:0
 if(macro){
 camera.position.z=3.02+.57*(u-6.65)
 obj.position.y=[0,-.69,.27,.08,-.28,.13,0][k]+.13*(u-6.65)
 obj.rotation.y=turn*(.89-.37*(u-6.65))
 obj.rotation.z=turn*(-.32+.07*(u-6.65))
 }
 for(const part of obj.children){
 const b=part.userData
 if(!b.home)b.home=part.position.clone()
 const factor=(1-smooth((u-.05-b.home.length()*.28)/1.22))*(k?.32:0)
 part.position.copy(b.home).multiplyScalar(1+factor)
 }
 renderer.render(scene,camera)
 ctx.fillStyle='#07090d';ctx.fillRect(0,0,W,H)
 radial(1350+100*S(t*.7),360,900,col+'48');radial(1620,720,720,'#538ab84a')
 for(let [x,y,r,v] of dust){
 let X=(x+30*S(v*20+t*.53)+W)%W,Y=(y+3*H-t*(8+32*v))%H
 ctx.globalAlpha=(.25+.23*S(v*323+t))*r;ctx.fillStyle=col;ctx.beginPath();ctx.arc(X,Y,.5+2*r,0,7);ctx.fill()
 }
 ctx.globalAlpha=1;ctx.drawImage(renderer.domElement,260*(1-macro),0)
 if(k===5&&!macro)radial(1220,595,270,'#00eafa24')
 let fade=smooth((u-.16)/1.1)*(1-smooth((u-8.45)/1.34))
 ctx.globalAlpha=fade*(macro?0:k>0&&k<6?1-smooth((u-6)/.63):1)
 text('THE IMMORTAL HELMET',114,124,21,7,'#ece4d8')
 text('0'+(k+1)+'    /    07',118,407,23,4,col)
 text(names[k],110,553,112,0,'#fff3df','Georgia')
 text(labels[k],119,629,24,6,col)
 for(let j=0;j<7;j++){ctx.fillStyle=j<=k?col:'#414346';ctx.fillRect(118+72*j,949,58,3)}
 ctx.globalAlpha=1
 if(k===0||k===6){
 let a=k===0?1-smooth((u-2.25)/1.34):smooth((u-5.35)/1.42)
 ctx.globalAlpha=a;ctx.fillStyle='#07090d';ctx.fillRect(0,0,W,H);radial(960,850,900,col+'20')
 ctx.textAlign='center'
 if(!k){text('THE IMMORTAL HELMET',960,540,92,12,'#fff1dc','Georgia');text('EVOLUTION OF A WARRIOR',960,636,24,10,col)}
 else{text('A thousand years of progress.',960,499,66,1,'#fff1dc','Georgia');text('The same instinct to survive.',960,598,66,1,col,'Georgia')}
 ctx.textAlign='left';ctx.globalAlpha=1
 }
 let opacity=min(smooth(u/(k?.41:1)),smooth((10-u)/(k===6?1.12:.49)))
 ctx.globalAlpha=1-opacity;ctx.fillStyle='#040506';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1
 return canvas.toDataURL('image/jpeg',.96).split(',')[1]
}


