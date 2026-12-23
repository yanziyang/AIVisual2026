// The tree atlas is painted once, from seeded branching systems. Each stand
// combines different silhouettes, scales, hues, clearings and layers of scrub.
function treeAtlas(){
 const c=surface(2048),random=rng(402),raw=c.canvas
 const R=(a=0,b=1)=>a+random()*(b-a)
 function branch(x,y,a,b,r,col){
  c.lineWidth=r;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 function clump(x,y,w,h,rot,col){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,rot,0,TAU);c.fill()
 }
 const bark=['#352f2a','#262722','#4d4134','#292824','#685946','#434336','#76664f']
 const green=['#192724','#20302a','#2d3c2e','#334831','#485539','#576143','#6f793e','#7e8041']
 function trunk(x,y,h,w,light){
  const sh=c.createLinearGradient(x-w,y,x+w,y)
  sh.addColorStop(0,light?'#827865':'#25201e');sh.addColorStop(.3,light?'#c0b59e':'#473831');sh.addColorStop(.6,light?'#847c69':'#302923');sh.addColorStop(1,'#171d19')
  c.fillStyle=sh;c.beginPath();c.moveTo(x-w*1.45,y);c.lineTo(x-w*.84,y-h*.19);c.lineTo(x,y-h);c.lineTo(x+w*.84,y-h*.19);c.lineTo(x+w*1.45,y);c.fill()
  for(let i=0;i<150;i++){
   let t=R(),dx=R(-1,1)*(1-t)*w,h0=y-t*h
   branch(x+dx,h0,x+dx+R(-1,1),h0-R(1,light?4:22),R(1,light?5:3),bark[floor(R(0,7))])
  }
 }
 function pine(k){
  const h=R(935,989),base=1017-h,radius=R(170,232)
  trunk(256,1017,h,R(6,12),false)
  for(let i=0;i<90;i++){
   let t=R(.36,.9),y=base+h*t,dx=R(22,114)*(R()>.5?1:-1)
   branch(256,y,256+dx,y+R(-33,42),R(.8,2.8),'#342e27')
  }
  for(let i=0;i<188;i++){
   let t=R(.008,[.66,.87,.51][k]),y=base+h*t,x=256+R(-5,5)
   let side=R()>.5?1:-1,dx=side*(.1+1.05*pow(t,.68))*R(.25,1.12)*radius,dy=abs(dx)*R(.03,.52)-R(0,22)
   let shade=floor(R(0,2)+1.4*(1-t))
   branch(x,y,x+dx,y+dy,1+abs(dx)*.019,bark[floor(R(0,4))])
   for(let j=0;j<24;j++){
    let u=R(.03,1),p=x+dx*u,q=y+dy*u-7*sin(u*PI),l=(.3+abs(dx)/210)*R(18,58)*(1.34-u*.53)
    let ex=p+side*l*R(.1,.88),ey=q+l*R(-.38,1.1)
    branch(p,q,ex,ey,R(.9,3.1),green[shade])
    for(let z=0;z<11;z++){
     let a=z/11,xx=mix(p,ex,a),yy=mix(q,ey,a),v=R(.18,1)*(1-a*.3)
     branch(xx,yy,xx+side*R(4,18)*v,yy+v*R(-9,19),R(1,4),green[shade+floor(R(0,2))])
    }
   }
  }
 }
 function broad(k){
  const shrub=k===5||k===6,h=shrub?R(354,495):R(830,980),sun=k===4||k===6
  let base=1018-h,tw=R(5,12)
  trunk(256,1018,h*.92,tw,k===4)
  function canopy(x,y,r){
   let shade=floor(R(0,2.6))+(sun?1:0)
   for(let j=0;j<68;j++){
    let a=R(0,TAU),f=R(0,1.4),dx=cos(a)*r*f,dy=sin(a)*r*f
    let col=green[min(7,max(0,floor(shade+R(0,2.7)-dy/r*1.2)))]
    let size=R(2,7)*(shrub?1.13:1)
    clump(x+dx,y+dy,size*1.5,size*.81,R(-2,2),col)
    for(let l=0;l<3;l++)clump(x+dx+R(-11,11),y+dy+R(-9,9),R(1.6,4.5),R(.9,3.5),R(-2,2),col)
   }
  }
  for(let i=0;i<(shrub?52:66);i++){
   let a=R(0,TAU),u=R(.22,1),x=256+cos(a)*u*189,y=base+h*(shrub?.58:.35)+sin(a)*u*h*(shrub?.44:.27)
   let start=1018-h*R(.01,.41),mx=mix(256,x,.54),my=mix(start,y,.68)
   branch(256,start,mx,my,R(1,4.8),bark[1]);branch(mx,my,x,y,2.2,bark[2])
   for(let j=0;j<6;j++){
    let ex=x+R(-32,32),ey=y+R(-43,22)
    branch(mx,my,ex,ey,R(.7,2),bark[3]);canopy(ex,ey,R(11,32))
   }
  }
 }
 for(let k=0;k<8;k++){
  c.save();c.translate(k%4*512,floor(k/4)*1024);c.beginPath();c.rect(3,3,506,1018);c.clip()
  if(k<3)pine(k)
  else if(k<7)broad(k)
  else for(let i=0;i<1800;i++){
   const x=R(9,503),y=1023-R(0,37),h=R(24,159)*sin(PI*x/512),dx=R(-1,1)*h*.62
   c.strokeStyle=['#75663d','#af9455','#49502b','#53562a','#353b23','#72723c'][floor(R(0,6))]
   c.lineWidth=R(.6,3.2);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.26,y-h*.76,x+dx,y-h);c.stroke()
   if(R()<.2)branch(x+dx,y-h,x+dx*1.13,y-h-12,2,'#b6a363')
  }
  c.restore()
 }
 const t=tex(c,false);t.anisotropy=1;return t
}
const atlasU=U(treeAtlas())
function noiseMap(){
 const n=512,c=surface(n),im=c.createImageData(n,n),data=im.data,r=rng(4085),buf=Float32Array.from({length:n*n},()=>r())
 const read=(x,y)=>buf[(x&511)+((y&511)<<9)]
 function n2(x,y,p){
  let i=floor(x),j=floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j)
  return mix(mix(read(i%p,j%p),read((i+1)%p,j%p),u),mix(read(i%p,(j+1)%p),read((i+1)%p,(j+1)%p),u),v)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let k=(i+j*n)*4,f=0,amp=.47
  for(let p=4;p<=256;p*=2){f+=amp*n2(i*p/n,j*p/n,p);amp*=.58}
  data[k]=min(255,255*f);data[k+1]=n2(i/16,j/16,32)*255;data[k+2]=read(i,j)*255;data[k+3]=255
 }
 c.putImageData(im,0,0)
 // Occasional fractured tar seams, with no hard edge at tile boundaries.
 function crack(x,y,a,l,w){
  c.beginPath();c.moveTo(x,y)
  for(let z=0;z<l;z++){
   a+=r()*.91-.46;x+=cos(a)*4;y+=sin(a)*4
   if(x<1||x>510||y<1||y>510)break
   c.lineTo(x,y)
  }
  c.strokeStyle='rgba(3,24,4,.68)';c.lineWidth=w;c.stroke()
 }
 for(let i=0;i<18;i++)crack(r()*512,r()*512,r()*TAU,r()*72,.3+r()*.65)
 return tex(c,false,true)
}
const noiseU=U(noiseMap())
const mistGL=`
float fogAmount(float d,float h) {
 return min(1.,1.-exp(-max(0.,d-4.)*(.022+.006*rain)*max(.49,1.-h*.055)) + smoothstep(73.,139.,d)*.36);
}
vec3 mist(float h){return mix(vec3(.52,.615,.635),vec3(.963,.889,.753),smoothstep(-10.,9.,h));}
`
const sky=mesh(world,new T.SphereGeometry(145,28,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{noiseTex:noiseU},
 vertexShader:`varying vec3 d;
 void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D noiseTex;varying vec3 d;
 void main(){
  vec3 n=normalize(d);float h=max(0.,n.y);
  vec2 p=n.xz/(h+.25)*.23;
  float noise=texture2D(noiseTex,p).r*.7+texture2D(noiseTex,p*3.1).r*.3;
  float sun=pow(max(0.,dot(n,normalize(vec3(-.52,.35,.8)))),8.);
  vec3 c=mix(vec3(.88,.9,.904),vec3(.417,.501,.565),pow(h,.68));
  gl_FragColor=vec4(c+sun*vec3(.61,.39,.15)+(noise-.5)*(.07+.39*h),1.);
 }`
}))
sky.renderOrder=-100
const woodMat=new T.ShaderMaterial({
 uniforms:{atlas:atlasU,rain:rainU,lightLevel:illum},side:T.DoubleSide,
 vertexShader:`attribute vec3 tint; varying vec2 vuv;varying vec3 col;varying vec3 pos;
 void main(){vuv=uv;col=tint;pos=position-cameraPosition;
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D atlas;uniform float rain,lightLevel;varying vec2 vuv;varying vec3 col,pos;`+mistGL+`
 void main(){
  vec4 a=texture2D(atlas,vuv);
  if(a.a<.36)discard;
  float dist=length(pos.xz);
  vec3 c=a.rgb*col*(.67+lightLevel*.23)*vec3(.92,1.,1.04)+.018;
  float h=pos.y;
  float ray=pow(max(0.,dot(normalize(pos),normalize(vec3(-.52,.35,.8)))),5.);
  c+=ray*vec3(.84,.57,.26)*min(.62,dist*.026);
  c*=.82+.28*smoothstep(-1.,3.,h)+.16*sin((pos.z+cameraPosition.z)*.74);
  gl_FragColor=vec4(mix(c,mist(h),fogAmount(dist,h)),1.);
 }`
})
const terrainMat=new T.ShaderMaterial({
 uniforms:{localRoad:U(new T.Matrix4()),noiseTex:noiseU,reflection:U(puddle.texture),mirror:mirrorM,lightLevel:illum,rain:rainU},side:T.DoubleSide,
 vertexShader:`varying vec2 vuv;varying vec3 pos;varying vec4 refl;uniform mat4 mirror;
 void main(){vuv=uv;pos=position;refl=mirror*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vuv;varying vec3 pos;varying vec4 refl;uniform float lightLevel,rain;
 uniform mat4 localRoad;uniform sampler2D noiseTex,reflection;`+mistGL+`
 void main(){
  vec2 p=vuv;
  float d=length(cameraPosition-pos);
  vec3 gravel=texture2D(noiseTex,p*vec2(.44,.5)).rgb;
  vec3 vein=texture2D(noiseTex,p*vec2(.132,.125)).rgb;
  vec3 zone=texture2D(noiseTex,p*vec2(.066,.04166667)).rgb;
  float r=abs(p.x)+.15*(vein.g-.42)+.082*(gravel.g-.5);
  float mid=abs(abs(p.x+.05*sin(p.y*.27)+.04*vein.g)-.84);
  float tracks=1.-smoothstep(.08,.34,mid+(gravel.g-.5)*.08);
  float edge=1.-smoothstep(2.48,2.79,r+(zone.r-.5)*1.75);
  float shadow=mix(.61,1.1,smoothstep(.19,.85,zone.r))*(.8+lightLevel*.2);
  float grit=(gravel.b-.5)*.18+(vein.b-.5)*.075+(gravel.r-.5)*.08;
  float tar=.321+grit+.065*(vein.g-.5)+.07*(zone.r-.5)-.056*tracks-.1*(1.-smoothstep(.06,.17,vein.r));
  float wet=.68*zone.r+.32*vein.r+.12*tracks+.052*(gravel.g-.5);
  float pools=smoothstep(.54,.648,wet);
  float shine=clamp(.12+.25*wet+(.37+.12*rain)*pools+.09*tracks,0.,.87);
  vec2 uv=refl.xy/refl.w*.5+.5;
  uv+=(vec2(gravel.g,vein.g)-.5)*vec2(.031,.079)*(1.-.73*pools);
  vec3 sky=texture2D(reflection,clamp(uv,vec2(.001),vec2(.999))).rgb;
  sky=mix(sky,vec3(.75,.8,.82),smoothstep(.4,.54,abs(uv.y-.5)));
  sky=mix(sky,vec3(dot(sky,vec3(.26,.61,.13))),.48);
  vec3 road=mix(vec3(1.12,.86,.66)*tar*shadow,sky,shine*.83);
  road+=vec3(.048,.026,.011)*smoothstep(.25,.78,wet);
  float rut=texture2D(noiseTex,p*vec2(1.1,.026)).g;
  road+=((rut-.5)*.123+(gravel.g-.5)*.125)*(1.-pools)+.25*(vein.r-.5);
  road+=smoothstep(.75,.89,gravel.g)*.095;
  road*=1.-.29*tracks;
  road+=.24*grit+vec3(.048,.046,.04)*smoothstep(.63,.96,sky.g);
  float shoulder=1.-smoothstep(2.7,3.49,r+(vein.r-.5)*1.75+(gravel.g-.5)*.31);
  vec3 grass=mix(vec3(.129,.165,.084),vec3(.394,.365,.214),smoothstep(.24,.8,zone.g*.4+vein.r*.6));
  vec3 dirt=mix(grass,vec3(.404,.355,.278),shoulder);
  dirt=(dirt+1.17*grit+(gravel.g-.5)*.104+(vein.r-.5)*.26)*shadow;
  vec3 col=mix(dirt,road,edge);
  vec3 b=(localRoad*vec4(pos,1.)).xyz;
  col*=1.-.62*exp(-3.2*b.x*b.x-1.26*b.z*b.z);
  col*=1.-.82*exp(-55.*b.x*b.x-19.*pow(abs(abs(b.z)-.715),2.));
  gl_FragColor=vec4(mix(col,mist(0.),fogAmount(d,0.)),1.);
 }`
})
const woods=group(world),terrain=group(world)
function geometry(ps,us,ids,cs){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(ids)
 if(us)g.setAttribute('uv',new T.Float32BufferAttribute(us,2))
 if(cs)g.setAttribute('tint',new T.Float32BufferAttribute(cs,3))
 return g
}
const verges=[-32,-20,-12,-8,-6,-5,-4.25,-3.8,-3.45,-3.15,-2.96,-2.75,-2.6,-2.4,-1.6,-.8,0,.8,1.6,2.4,2.6,2.75,2.96,3.15,3.45,3.8,4.25,5,6,8,12,20,32]
for(let chunk=-2;chunk<15;chunk++){
 const start=chunk*36,random=rng(88+wrap(chunk,10)*3107)
 const R=(a,b)=>a+random()*(b-a)
 let ps=[],us=[],ids=[],cs=[]
 for(let j=0;j<=48;j++){
  let s=start+j*.75
  for(let k=0;k<verges.length;k++){
   let xx=verges[k],x=xx*halfRoad(s)/2.67
   let point=onRoad(s,x,sideHeight(s,x)-.025*(x*x/7)*smooth(3.9,2.6,abs(x)))
   let n=ps.length/3,v=verges.length
   ps.push(...point);us.push(xx,s)
   if(k*j)ids.push(n-v-1,n-v,n,n-v-1,n,n-1)
  }
 }
 mesh(terrain,geometry(ps,us,ids),terrainMat)
 ps=[];us=[];ids=[]
 function card(s,x,h,w,k,a,shade,cross=false){
  const base=onRoad(s,x,sideHeight(s,x)-min(.21,h*.06)),i=ps.length/3
  let dx=cos(a)*w*.5,dz=sin(a)*w*.5,lean=R(-.051,.051)*h
  let u=(k%4)*.25+.0008,v=k<4?.501:.001
  let tx=R(.86,1.19)*shade,ty=R(.91,1.12)*shade,tz=R(.88,1.13)*shade
  if(k===4&&random()<.36){tx*=1.58;ty*=1.04;tz*=.6}
  for(const [j,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
   ps.push(base.x+j*dx+b*lean,base.y+b*h,base.z+j*dz)
   us.push(u+(j+1)*.1242,v+b*(k===7?.109:k>=5?.265:.498))
   const br=b?1.35:k>=5?.69:.72
   cs.push(br*tx,br*ty,br*tz)
  }
  ids.push(i,i+1,i+2,i,i+2,i+3)
 }
 for(let sign of [-1,1]){
  for(let j=0;j<139;j++){
   let s=start+R(0,36),x=R(4.5,24),density=.46+.32*sin(5*A*s+sign*1.8)+.39*cos(9*A*s+sign*2.2)
   if(x<21&&random()>density+.09)continue
   let k=random()<.24?floor(R(3,5)):floor(R(0,3)),h=R(10,22)*(k>2?.64:1)
   let w=min(x*1.64-3.5,h*R(.4,.64)*(k>=3?1.35:1))
   let a=R(-.28,.33)+sign*.34+angle(s)
   card(s,x*sign,h,w,k,a,R(.65,1.1))
   if(x<10)card(s,x*sign,h,w,k,a+1.56,R(.71,1.07))
  }
  for(let j=0;j<85;j++){
   let s=start+R(0,36),x=R(3.23,10),h=R(.68,3.5)*smooth(2.8,5.4,x)
   card(s,x*sign,h,h*R(1.24,1.93),random()<.27?6:5,R(.04,1.14)*sign+angle(s),R(.65,1.32))
  }
  for(let j=0;j<138;j++){
   let s=start+R(0,36),x=R(2.98,5.45),h=R(.16,.83)*smooth(2.8,3.7,x)
   card(s,(x+halfRoad(s)-2.67)*sign,h,R(.62,1.9),7,sign*R(-.4,1.7),R(.67,1.3))
  }
 }
 mesh(woods,geometry(ps,us,ids,cs),woodMat)
}
// Batching keeps posts, temporary rally tape, fences, rocks and chevrons
// to one additional draw per visible sector, including their reflections.
const furniture=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{rain:rainU,lightLevel:illum},
 vertexShader:`attribute vec3 tint;varying vec3 c,offset;
 void main(){offset=position-cameraPosition;c=tint;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 c,offset;uniform float rain,lightLevel;`+mistGL+`
 void main(){gl_FragColor=vec4(mix(c*(.88+.12*lightLevel),mist(offset.y),fogAmount(length(offset.xz),offset.y)),1.);}`
})
function stageProps(){
 for(let section=-1;section<8;section++){
  const start=section*72,prng=rng(983+wrap(section,5)*715),ps=[],ids=[],cs=[]
  function quad(a,b,c,d,tint,val=1){
   const i=ps.length/3;ps.push(...a,...b,...c,...d)
   for(let k=0;k<4;k++)cs.push(...tint.map(v=>v*val))
   ids.push(i,i+1,i+2,i,i+2,i+3)
  }
  const postCol=[.82,.821,.791],dark=[.113,.13,.124],signal=[1.,.228,.068],wood=[.29,.245,.196]
  function place(s,d,h=0){let x=Math.sign(d)*halfRoad(s)+d;return onRoad(s,x,h+sideHeight(s,x))}
  function pole(p,r,b,t,c){
   for(let i=0;i<5;i++){
    let a=i*TAU/5,l=(i+1)*TAU/5
    let pt=(a,y)=>V(p.x+cos(a)*r,p.y+y,p.z+sin(a)*r)
    quad(pt(a,b),pt(l,b),pt(l,t),pt(a,t),c,.68+.28*cos(a+.6))
   }
  }
  for(let j=0;j<3;j++){
   const s=start+5.5+j*24,dir=bend(s)>.0?-1:1
   for(let sign of [-1,1]){
    if(sign!==dir&&j!==1)continue
    let p=place(s,sign*.48)
    pole(p,.045,-.16,.56,postCol);pole(p,.046,.56,.76,dark)
    pole(p,.045,.76,.835,postCol);pole(p,.048,.613,.688,signal)
   }
  }
  for(let [where,sign] of [[95,-1],[171,-1],[244,1],[336,-1],[373,1],[509,-1],[604,1],[660,-1]]){
   let s=where+L*floor(section/5)
   if(s<start||s>=start+72)continue
   for(let n=-1;n<=1;n++){
    let k=s+n*6.7,p=place(k,sign*1.1)
    pole(p,.034,-.24,.725,wood)
    let a=angle(k)+sign*.52
    let pos=(x,h,d=0)=>V(p.x+x*cos(a)-d*sin(a),p.y+1.04+h,p.z+x*sin(a)+d*cos(a))
    quad(pos(-.304,-.324),pos(.304,-.324),pos(.304,.324),pos(-.304,.324),dark)
    for(let m of [-1,1])quad(pos(.213*sign,m*.288,.008),pos(-.039*sign,m*.288,.008),pos(-.272*sign,0,.008),pos(-.02*sign,0,.008),[1,.694,.135])
   }
  }
  let a=wrap(section,10)
  if([0,2,4,6,8,9].includes(a)){
   let sign=[-1,1,1,1,-1,1,1,1,-1,-1][a],tape=(a===2||a===4||a===8),last=null
   for(let i=0;i<(tape?10:19);i++){
    let s=start+4+i*3.5,p=place(s,sign*(tape?.88:1.65)+sin(i*.7)*.13)
    pole(p,.05,-.25,tape?.93:1.29,wood)
    if(last){
     if(tape){
      let at=(n,y)=>V().lerpVectors(last,p,n/10).add(V(0,.78+y-.084*sin(PI*n/10),0))
      for(let j=0;j<10;j++)quad(at(j,0),at(j+1,0),at(j+1,.087),at(j,.087),j%2?[.86,.123,.073]:postCol)
     }else for(let h of [.39,.65,.89,1.14]){
      let u=last.clone().add(V(0,h,0)),v=p.clone().add(V(0,h,0))
      quad(u,v,v.clone().add(V(0,.013,0)),u.clone().add(V(0,.013,0)),[.53,.52,.457])
     }
    }
    last=p
   }
  }
  for(let i=0;i<290;i++){
   let s=start+72*prng(),d=(prng()>.5?1:-1)*(-.48+prng()*2.65)
   let p=place(s,d,-.008),r=(.018+prng()**3*.44)*min(1,abs(d)*.75),h=r*(.29+prng()*.59)
   let col=[.34,.32,.266].map(v=>v+prng()*.05),points=[]
   for(let j=0;j<6;j++){let t=j*TAU/6;points.push(p.clone().add(V(cos(t)*r*(.81+prng()*.44),-.09,sin(t)*r)))}
   let peak=p.clone().add(V(-r*.33,h,r*.11))
   for(let j=0;j<6;j++){
    let a=points[j],b=points[(j+1)%6]
    let c=b.clone().lerp(peak,.44),e=a.clone().lerp(peak,.44)
    c.y=p.y+h*.88;e.y=c.y
    quad(a,b,c,e,col,.6+prng()*.27);quad(c,e,peak,peak,col,1.23)
   }
  }
  mesh(woods,geometry(ps,null,ids,cs),furniture)
 }
}
stageProps()
