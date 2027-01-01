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
async function grain(name){
 const {marks}=unpack(await (await fetch(name+'.json')).json(),1024)
 let N=104,a=new Float32Array(N*N)
 for(let j=0;j<marks.length;j+=8){
 let [x,y,u,v,k,b,h]=marks.subarray(j,j+7);x-=273;y-=205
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
const wood=await grain('new'),tau=2*P, mix=(a,b,u)=>a+(b-a)*u
function ramp(a,b,t){let u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
const clock={value:0},warm={value:0},fall={value:0},scale=.132,cy=3.24,cz=.101
function group(parent=scene){let o=new T.Group();parent.add(o);return o}
function mesh(parent,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
const king=group(),pawn=group(),board=group()
const common=`
varying vec3 p,w,n;uniform float time,warm,fall;uniform sampler2D timber;
float sq(float a){return a*a;}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 p){return noise(p)*.51+noise(p*2.13)*.28+noise(p*4.27)*.14+noise(p*8.81)*.07;}
vec3 oak(vec2 uv,vec3 tint){
 float bend=.14*fb(uv*vec2(4.,1.7))+.032*sin(uv.y*4.+uv.x*3.);
 vec2 a=vec2(uv.x+bend,uv.y);
 vec3 marks=texture2D(timber,a*vec2(2.1,.73)).rgb-.5;
 float ring=sin(a.x*132.+2.1*noise(a*vec2(26.,2.)));
 float fibres=noise(a*vec2(283.,6.))-.5;
 float split=smoothstep(.82,.985,noise(a*vec2(184.,3.)));
 return tint*(.87+.17*ring+.36*fibres+marks.x*.79+marks.z*.1-.63*split+.3*(fb(a*vec2(24.,2.))-.5));
}`
function shader(code,extra={},vertex=''){
 return new T.ShaderMaterial({uniforms:{time:clock,warm,fall,timber:{value:wood},...extra},side:T.DoubleSide,
 vertexShader:`varying vec3 p,w,n;uniform float warm;${vertex?'attribute float shade;varying float sun;':''}
 void main(){p=position;vec3 q=p;${vertex}w=(modelMatrix*vec4(q,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,fragmentShader:common+code})
}
// A ridged height field. Broad summits are carved by finer, rotated folds.
const values=Float32Array.from({length:65536},rand)
function noise(x,y){
 let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b)
 let at=(u,v)=>values[(u&255)+((v&255)<<8)]
 return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b)
}
function height(x,y){
 let u=x+.048*(noise(x*8,y*8)-.5),v=y+.043*(noise(y*9,x*9)-.5)
 let peak=(a,b,h,k)=>max(0,h-k*Math.hypot(u-a,(v-b)*.89))
 let h=max(peak(0,.066,.266,1.04),peak(-.24,.126,.207,.76),peak(.26,.14,.224,.91),peak(.476,-.05,.16,.66),peak(-.51,-.17,.17,.62),peak(-.23,-.24,.135,.76),peak(.19,-.34,.149,.77))
 let ridges=0,amp=.117,U=u*5.7,V=v*5.7
 for(let j=0;j<8;j++){let r=1-abs(noise(U,V)*2-1);ridges+=amp*(r*r-.44);amp*=.536;[U,V]=[1.79*U+1.12*V+6,-1.12*U+1.79*V+9]}
 return (.016+max(0,h*.87+ridges*(.52+h*2.1)+.072*noise(x*6,y*6)))*ramp(.987,.63,Math.hypot(x,y))
}
const N=630,terrain=new T.PlaneGeometry(2,2,N,N),pos=terrain.attributes.position,shades=new Float32Array(pos.count)
for(let i=0;i<pos.count;i++)pos.setZ(i,height(pos.getX(i),pos.getY(i)))
for(let i=0;i<pos.count;i++){
 let s=1
 for(let j=2;j<108&&j<=i%(N+1);j+=2){
 let k=i-j-Math.floor(j*.49)*(N+1);if(k<0)break
 s=min(s,1-ramp(-.002,.009,pos.getZ(k)-pos.getZ(i)-j*.00167))
 }
 shades[i]=s
}
terrain.setAttribute('shade',new T.BufferAttribute(shades,1));terrain.computeVertexNormals()
const land=mesh(scene,terrain,shader(`
varying float sun;
void main(){
 if(length(p.xy)>.992)discard;
 vec3 N=normalize(n);float detail=fb(p.xy*129.+p.z*32.)+.29*(noise(p.xy*560.)-.5);
 vec3 L=normalize(vec3(-1.,.49,.535));float key=max(0.,dot(N,L))*(sun*.82+.18);
 float snow=smoothstep(.145,.203,p.z+.068*(detail-.5)+.049*(N.z-.58));
 vec3 ice=mix(vec3(.104,.16,.242),vec3(.504,.681,.86),snow);
 vec3 c=ice*(.4+.34*N.z+.38*detail)+vec3(1.,.634,.316)*key*(.71+.49*detail);
 c+=vec3(.14,.105,.059)*sun*smoothstep(.7,1.,N.z);
 float range=length(w-cameraPosition)/.132;
 float mist=(1.-exp(-range*1.14))*clamp(1.16-p.z*3.3,0.,1.);
 float cloud=fb(p.xy*5.+vec2(time*.052,0.));
 mist+=.71*(1.-smoothstep(.034,.106,p.z))*smoothstep(.24,.8,cloud);
 c=mix(c,vec3(.846,.729,.607)+.12*cloud,min(.94,mist));
 vec3 carved=oak(p.xy*.57,vec3(.7,.354,.137))*(.74+.46*key+.19*N.z);
 gl_FragColor=vec4(mix(c,carved,warm),1.);
}`,{},'sun=shade;q.z*=.61-.38*warm;'),0,cy,cz)
land.scale.setScalar(scale)
const sky=mesh(scene,new T.SphereGeometry(14,48,24),shader(`
void main(){
 vec3 d=normalize(w-cameraPosition);
 float y=d.z+.165;vec3 c=mix(vec3(1.,.75,.47),vec3(.178,.354,.51),smoothstep(-.06,.46,y));
 float clouds=fb(d.xy*vec2(3.,6.)+vec2(time*.012,y*23.));
 c=mix(c,vec3(1.,.83,.7),smoothstep(.39,.79,clouds)*.75);
 float sun=length(d-normalize(vec3(-.32,1.,.065)));
 c+=vec3(1.,.66,.32)*(.74*exp(-sun*5.)+1.-smoothstep(.041,.044,sun));
 vec3 room=mix(vec3(.031,.026,.037),vec3(.303,.151,.068),(1.-smoothstep(-.35,.54,d.y)));
 room+=vec3(.55,.33,.16)*exp(-sq((d.x+.62)*3.)-sq((d.y-.13)*2.6));
 room*=.52+.48*smoothstep(.03,.15,abs(sin(6.*d.x+1.)));
 gl_FragColor=vec4(mix(c,room,warm),1.);
}`))
function finish(kind,color){
 return shader(`uniform vec3 tint; uniform float kind;
 void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-w);if(dot(N,V)<0.)N=-N;
 vec3 R=reflect(-V,N);float f=pow(1.-max(dot(N,V),0.),3.);
 vec2 a=kind>1.5?w.xz+floor(w.z+.5)*.39:p.xy+vec2(p.z*.61,0.);
 vec3 c=oak(a,tint);
 float key=max(0.,dot(N,normalize(vec3(-.85,1.,.38))));
 float spec=exp(-sq((R.x+.63)*5.))*smoothstep(-.4,.42,R.y);
 float back=pow(max(0.,dot(N,normalize(vec3(-.74,.28,-.75)))),3.);
 float fine=texture2D(timber,a*3.).r-.5;
 if(kind==1.)c=tint*(.8+.32*fine);
 c=c*(.255+.84*key+.16*N.y)+vec3(1.,.73,.39)*((.17+.58*float(kind==1.))*spec+.42*f+.57*back);
 if(kind>1.5){
 float s=length(w.xz);
 float shadow=exp(-sq(s/.64))*1.25+.54*exp(-sq((w.x-.84)*.72)-sq((w.z-.2*w.x)/.43));
 float pawnDist=length((w.xz-vec2(8.-4.92*smoothstep(31.,34.5,time)-1.07*fall,.82))*vec2(1.-.45*fall,1.));
 shadow+=.88*exp(-sq(pawnDist/(.53+.05*fall)));
 c*=1.-min(.95,shadow);
 c*=1.-.68*smoothstep(1.5,6.,s);
 }else c*=.62+.38*smoothstep(.0,.24,w.y);
 gl_FragColor=vec4(c,1.);}`,{kind:{value:kind},tint:{value:new T.Vector3(...color)}})
}
const walnut=finish(0,[.59,.282,.11]),ebony=finish(0,[.167,.084,.054]),gold=finish(1,[.97,.625,.22]),honey=finish(0,[.954,.738,.459])
function lathe(parent,pts,mat){
 let curve=new T.SplineCurve(pts.map(([x,y])=>new T.Vector2(x,y)))
 return mesh(parent,new T.LatheGeometry(curve.getPoints(pts.length*5),112),mat)
}
function tor(parent,y,r,t,mat=gold){let o=mesh(parent,new T.TorusGeometry(r,t,10,100),mat,0,y,0);o.rotation.x=P/2;return o}
function base(parent,m){
 lathe(parent,[[.002,.008],[.524,.008],[.59,.057],[.594,.126],[.549,.178],[.49,.218],[.532,.279],[.5,.34],[.385,.431],[.39,.491],[.32,.53],[.315,.59],[.001,.59]],m)
 for(let [y,r,t] of [[.059,.586,.017],[.161,.57,.012],[.237,.513,.017],[.347,.487,.015],[.465,.395,.017],[.545,.32,.014]])tor(parent,y,r,t)
}
base(king,walnut)
lathe(king,[[.317,.49],[.33,.57],[.296,.69],[.221,1.23],[.245,1.7],[.339,1.986],[.429,2.056],[.427,2.13],[.328,2.19],[.345,2.264],[.241,2.32],[.316,2.427],[.411,2.651],[.439,2.739],[.373,2.8],[.245,2.85],[.148,2.918],[.003,2.93]],walnut)
for(let [y,r,t] of [[.62,.321,.014],[1.966,.328,.021],[2.036,.412,.021],[2.14,.411,.015],[2.256,.338,.023],[2.354,.263,.018],[2.713,.436,.024],[2.791,.385,.014],[2.87,.215,.021]])tor(king,y,r,t)
for(let i=0;i<24;i++){
 let a=i*tau/24
 let o=mesh(king,new T.SphereGeometry(1,12,8),gold,.366*S(a),2.55,.366*C(a))
 o.scale.set(.018,.116,.018);o.rotation.order='YXZ';o.rotation.y=a;o.rotation.x=.435
}
function cross(mat,r,z,d){
 let sh=new T.Shape([[-1,-3.19],[1,-3.19],[1,-1],[2.55,-1],[2.55,1],[1,1],[1,2.62],[-1,2.62],[-1,1],[-2.55,1],[-2.55,-1],[-1,-1]].map(([x,y])=>new T.Vector2(x*r,y*r)))
 sh.closePath()
 return mesh(king,new T.ExtrudeGeometry(sh,{depth:d,bevelSegments:4,bevelSize:.012,bevelThickness:.009}),mat,0,cy,z)
}
cross(walnut,.12,-.083,.151);cross(gold,.109,.077,.004);cross(ebony,.092,.082,.008)
for(let [r,t,m] of [[.145,.014,gold],[.132,.004,gold],[.162,.005,walnut]])mesh(king,new T.TorusGeometry(r,t,10,96),m,0,cy,cz)
for(let i=0;i<32;i++)mesh(king,new T.SphereGeometry(.0047,8,6),gold,.156*S(tau*i/32),cy+.156*C(tau*i/32),cz+.007)
base(pawn,honey)
lathe(pawn,[[.315,.48],[.325,.594],[.19,1.02],[.228,1.16],[.39,1.27],[.34,1.361],[.189,1.39],[.001,1.41]],honey)
mesh(pawn,new T.SphereGeometry(.419,64,44),honey,0,1.736,0)
tor(pawn,1.29,.389,.02,ebony)
const squares=[finish(2,[.686,.457,.286]),finish(2,[.221,.121,.084])]
for(let i=-4;i<4;i++)for(let j=-4;j<4;j++)mesh(board,new T.BoxGeometry(1.385,.14,1.385),squares[(i+j+8)%2],1.39*i,-.07,1.39*j)
for(let [a,y,m] of [[11.26,-.158,gold],[11.76,-.177,ebony],[11.87,-.21,gold],[12.2,-.226,walnut]])mesh(board,new T.BoxGeometry(a,.28,a),m,-.695,y,-.695)

const dust=Array.from({length:210},()=>[rand()*W,rand()*H,rand(),rand()*tau])
const bokeh=Array.from({length:54},()=>[rand()*W,rand()*700,rand(),rand()*tau])
function halo(x,y,r,col,op){
 let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.77,col+'a5');g.addColorStop(1,col+'00')
 ctx.globalAlpha=op;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function label(s,y,size,k,a){
 ctx.save();ctx.globalAlpha=a;ctx.textAlign='center';ctx.fillStyle='#ffebca';ctx.font=size+'px Georgia';ctx.letterSpacing=k+'px';ctx.fillText(s,960+k/2,y);ctx.restore()
}
window.frameReady=t=>{
 clock.value=t;warm.value=ramp(13.2,19.9,t)
 const steep=ramp(8,23,t),room=ramp(24,33,t),settle=ramp(31,41,t)
 let dist=.372*Math.exp(.038*t+.086*Math.log(1+Math.exp((t-11)*.9))/.9+.165*Math.log(1+Math.exp((t-17)*1.2))/1.2)
 dist=dist/(1+(dist/78)**3)**(1/3)+6*settle
 let pitch=.206+.12*ramp(0,13,t)+1.271*steep+.235*room
 let orbit=.16*C(t*.29)*(1-steep)-.285*room+.45*settle
 let target=new T.Vector3(.008*S(t*.39)*(1-steep)+.18*room+.99*ramp(31,36,t),cy+.005*(1-steep)-1.57*ramp(25.5,32.3,t)-.13*settle,cz+.022*(1-steep)-.1*room)
 let D=dist*scale
 camera.position.copy(target).add(new T.Vector3(S(orbit)*D,-C(pitch)*C(orbit)*D,S(pitch)*C(orbit)*D))
 camera.near=max(.00025,D*.004);camera.far=34;camera.fov=49-15*ramp(14,30,t)-4*settle
 camera.up.set(0,S(pitch),C(pitch));camera.lookAt(target);camera.rotateZ(.055*S(t*.43)*(1-room))
 camera.updateProjectionMatrix();sky.position.copy(camera.position)
 king.visible=t>=16;board.visible=t>21
 const enter=ramp(31,34.5,t)
 pawn.visible=t>31
 let a=min(1,max(0,(t-33.25)/2.75)),dt=max(0,t-36)
 let angle=1.665*a*a-.211*abs(S(dt*8.3))*Math.exp(-dt*2.6)
 fall.value=a
 pawn.rotation.z=angle;pawn.scale.setScalar(.834)
 pawn.position.set(8-4.92*enter-.46*S(angle),.834*max(.589*S(angle)-.055*C(angle),.419-1.736*C(angle),0),.82)
 renderer.render(scene,camera)
 ctx.fillStyle='#08090b';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1
 ctx.globalCompositeOperation='lighter'
 
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
 ctx.drawImage(renderer.domElement,0,0)
 if(t>10&&t<16){king.visible=true;renderer.render(scene,camera);ctx.globalAlpha=ramp(10,16,t);ctx.drawImage(renderer.domElement,0,0);ctx.globalAlpha=1}
 ctx.globalCompositeOperation='lighter'
 for(let [x,y,r,q] of bokeh){
 let X=(x+410*orbit+W)%W,Y=y-145*room
 if(X<480||X>1460)halo(X,Y,14+74*r,'#ffb364',.32*r*warm.value*(.68+.3*S(t*.64+q)))
 }
 for(let [x,y,r,q] of dust){
 ctx.globalAlpha=.52*r*warm.value*(.58+.38*S(t*.97+q));ctx.fillStyle='#ffd4a2'
 ctx.beginPath();ctx.arc((x+t*r*6)%W,(y+H-t*(2+r*5)+18*S(q+t*.46))%H,.4+1.73*r,0,tau);ctx.fill()
 }
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
 let vig=ctx.createRadialGradient(960,518,340,960,530,1150)
 vig.addColorStop(0,'#15090400');vig.addColorStop(1,'#090508ad');ctx.fillStyle=vig;ctx.fillRect(0,0,W,H)
 ctx.fillStyle='#090707';ctx.globalAlpha=max(1-ramp(0,1.4,t),ramp(38,41,t)*.96,ramp(44,45,t));ctx.fillRect(0,0,W,H);ctx.globalAlpha=1
 label('Every surface contains a world.',557,69,1.45,ramp(39.3,41,t)*(1-ramp(43.45,45,t)))
 ctx.fillStyle='#050405';ctx.fillRect(0,0,W,90);ctx.fillRect(0,990,W,90)
 return canvas.toDataURL('image/jpeg',.958).split(',')[1]
}


