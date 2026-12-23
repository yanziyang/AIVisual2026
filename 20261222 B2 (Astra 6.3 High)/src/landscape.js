const sky=new T.Mesh(new T.SphereGeometry(3600,48,26),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{uNoise:{value:noiseTex},uDusk:duskU},
 vertexShader:`varying vec3 direction;
 void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:noiseGLSL+`
 varying vec3 direction;
 uniform float uDusk;
 float ridge(vec2 p){
  float h=fbm(p*3.4)*.68+.094*noise2(p*22.)+.035*noise2(p*63.)+.017*noise2(p*157.);
  return abs(h-.5)*.75+h*.49;
 }
 void main(){
  vec3 d=normalize(direction);
  vec3 sunDir=normalize(vec3(.34,.104,-1.));
  float dist=length(d-sunDir);
  float y=max(d.y,0.);
  vec3 day=mix(vec3(.91,.85,.75),vec3(.22,.48,.71),1.-exp(-y*4.35));
  vec3 sunset=mix(vec3(1.,.63,.39),vec3(.28,.31,.52),1.-exp(-y*4.2));
  sunset+=vec3(.22,.18,.13)*exp(-dist*2.1);
  vec3 col=mix(day,sunset,uDusk);
  vec2 p=d.xz/(y+.059)*vec2(.59,1.28)+vec2(-1.36,.6);
  float haze=fbm(p)*.72+.28*fbm(p*3.72);
  float cloud=smoothstep(.34,.73,haze)*smoothstep(.01,.175,y);
  vec3 duskCloud=mix(vec3(1.,.77,.64),vec3(.415,.355,.434),smoothstep(.45,.748,haze));
  duskCloud+=vec3(.26,.121,.06)*exp(-2.3*dist);
  col=mix(col,mix(vec3(.99,.96,.91),duskCloud,uDusk),cloud*mix(.63,.93,uDusk));
  col+=uDusk*(vec3(1.,.51,.21)*(.44*exp(-dist*7.)+.67*exp(-dist*29.))+vec3(1.,.93,.73)*(1.-smoothstep(.017,.02,dist)));
  vec2 f=normalize(d.xz+vec2(.0001));
  for(int i=0;i<3;i++){
   float k=float(i);
   float h=.003+(.139-.041*k)*ridge(f*vec2(1.25,1.32)+vec2(12.*k,3.1*k));
   float m=1.-smoothstep(h-.0011,h+.0011,d.y);
   vec3 mt=mix(vec3(.725,.639,.558),vec3(.56,.336,.326),uDusk);
   mt+=vec3(.046,.048,.052)*(1.-k)+.036*(fbm(f*91.+d.y*50.)-.5)+.052*(1.-smoothstep(-.002,.045,d.y));
   mt+=vec3(.22,.162,.126)*exp(-4.1*dist)*uDusk;
   col=mix(col,mt,m*.88);
  }
  col=mix(mix(vec3(.859,.796,.725),vec3(.843,.584,.502),uDusk),col,smoothstep(-.012,.022,d.y));
gl_FragColor=vec4(col,1.);
 }`
}));sky.renderOrder=5;scene.add(sky);
const travelU={value:0},contactU={value:0};
function pavementMap(){
 const g=canvas(1536,2048);
 g.fillStyle='#b4b0aa';g.fillRect(0,0,1536,2048);
 g.scale(1536/72,2048/96);g.translate(36,0);
 for(let i=-6;i<6;i++)for(let j=0;j<12;j++){
  let x=i*6+3,z=j*8;
  g.fillStyle='rgba(53,46,38,'+range(.01,.086)+')';g.fillRect(x,z,6,8);
  g.fillStyle='rgba(56,48,41,.46)';g.fillRect(x,z,.054,8);g.fillRect(x,z,6,.034);
  g.fillStyle='rgba(233,227,217,.38)';g.fillRect(x+.064,z,.042,8);
  for(let k=0;k<4;k++){
   g.fillStyle='rgba(62,61,53,.26)';g.fillRect(x+.079,z+k*2,.052,.134)
  }
 }
 g.fillStyle='#e9e5d9';
 for(let j=0;j<3;j++)g.fillRect(-.329,4+32*j,.658,16);
 for(let s of sides){
  g.fillRect(s*21.8-.25,0,.5,96);g.fillStyle='rgba(65,59,52,.27)';
  g.fillRect(s>0?22.91:-36,0,13.09,96);g.fillStyle='#e9e5d9'
 }
 for(let i=0;i<730;i++){
  let x=pick([-5.35,5.35,0,5.35,-5.35])+range(-1.9,1.9),z=range(-19,96),len=range(5,46),drift=range(-.55,.55);
  g.strokeStyle='rgba(26,21,21,'+range(.009,.128)+')';g.lineWidth=range(.013,.113);
  g.beginPath();g.moveTo(x,z);g.lineTo(x+drift,z+len);g.stroke();
 }
 for(let k=0;k<3200;k++){
  let x=range(-27,27);
  g.fillStyle='rgba(30,30,30,'+range(.01,.09)+')';g.fillRect(x,range(-10,96),range(.016,.068),range(2,34))
 }
 for(let k=0;k<116;k++){
  let x=range(-24,24),z=range(0,96);g.strokeStyle='rgba(48,39,32,.37)';g.lineWidth=.025;
  g.beginPath();g.moveTo(x,z);
  for(let j=0;j<14;j++)g.lineTo(x+=range(-.17,.21),z+=range(-.05,.18));g.stroke()
 }
 const t=tex(g);t.anisotropy=8;return t
}
const trackMat=new T.MeshPhongMaterial({color:0xffffff,shininess:7,specular:0x151310});
const pavement=pavementMap();
trackMat.onBeforeCompile=sh=>{
 Object.assign(sh.uniforms,{uNoise:{value:noiseTex},uRoad:{value:pavement},uTravel:travelU,uContact:contactU,uDusk:duskU});
 sh.vertexShader='varying vec3 wPos;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwPos=(modelMatrix*vec4(transformed,1.)).xyz;');
 sh.fragmentShader=noiseGLSL+`
 varying vec3 wPos;uniform sampler2D uRoad; uniform float uTravel,uContact,uDusk;
 float blob(vec2 x){return exp(-dot(x,x));}
 `+sh.fragmentShader.replace('#include <color_fragment>',`
 vec2 q=wPos.xz; vec2 p=q+vec2(0.,uTravel);
 float x=abs(p.x);
 float broad=fbm(p*.163);
 float grit=texture2D(uNoise,p*.139).g-.5;
 vec3 concrete=texture2D(uRoad,vec2(.5+p.x/72.,1.-p.y/96.)).rgb;
 concrete*=.928+.22*(broad-.5)+.127*(noise2(p*3.22)-.5)+.315*grit;
 vec3 sand=mix(vec3(.62,.484,.358),vec3(.931,.8,.624),.25+broad*.711)+grit*.17;
 sand+=.082*(noise2(p*1.4)-.5);
 float edge=smoothstep(25.2,28.7,x+broad*3.+grit*.85);
 vec3 color=mix(concrete,sand,edge);
 vec2 m=vec2(x,q.y);
 float occl=.27*blob(q/vec2(10.,6.5))+.45*blob((m-vec2(5.24,-1.56))/vec2(1.55,1.95))+.57*blob((m-vec2(0.,6.4))/vec2(1.13,.9));
 occl+=.52*blob((m-vec2(5.24,-1.56))/vec2(.77,1.14))+.65*blob((m-vec2(0.,6.4))/vec2(.51,.33));
 diffuseColor.rgb=color*color*(1.-min(.867,occl*uContact));
 `);
};
const ground=new T.Mesh(new T.PlaneGeometry(4400,4400),trackMat);ground.rotation.x=-PI/2;ground.position.y=-.004;ground.receiveShadow=true;scene.add(ground);
const groundCrew=new T.Group();runway.add(groundCrew);
// All static airfield objects are instanced by shape.
const props=[];
function drawProps(parent,geometry,list,shadows=true,unlit=false){
 let m=new T.InstancedMesh(geometry,unlit?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),list.length),o=new T.Object3D();
 list.forEach(([p,s,c,a=0],i)=>{
  o.position.set(...p);o.scale.set(...s);o.rotation.set(0,a,0);o.updateMatrix();
  m.setMatrixAt(i,o.matrix);m.setColorAt(i,color(c))
 });
 m.castShadow=m.receiveShadow=shadows;parent.add(m);return m
}
function airfield(){
 let scrub=[],boxes=[],barrels=[],lamps=[],bulbs=[];
 for(let j=0;j<1725;j++){
  let x=pick(sides)*(28+pow(rand(),1.55)*207),z=range(-262,665),w=range(.118,.861),h=w*range(.29,.85);
  for(let k=0;k<3;k++)scrub.push([[x+range(-.43,.43)*w,h*.29,z+range(-.57,.57)*w],[w*range(.32,.77),h*range(.44,.91),w*.58],pick([0x796741,0x867951,0x857554,0x635c3d,0xa68a63,0x8e754a]),rand()*PI])
 }
 drawProps(runway,new T.IcosahedronGeometry(1,0),scrub,false);
 for(let s of sides){
  for(let j=0;j<3;j++){
   let x=s*(23.84+j*.43),z=8+j*.676;
   barrels.push([[x,.446,z],[.311,.891,.311],j==1?0xb98134:0x983d27]);
   for(let h of [.084,.648,.841])barrels.push([[x,h,z],[.317,.03,.317],0x3e3932])
  }
  for(let b of [-1,1]){
   let x=s*24.34,z=b*17.5;
   boxes.push([[x,.57,z],[1.29,.688,2.318],0x515643],[[x,.969,z],[1.37,.1,2.4],0x7b7a5a]);
   for(let a of sides)for(let k of sides)boxes.push([[x+.656*a,.212,z+.766*k],[.219,.436,.41],0x242422]);
   for(let j=0;j<8;j++)boxes.push([[x-.65*s,.616,z-.65+j*.179],[.032,.31,.079],0x242927]);
   for(let j=0;j<3;j++)boxes.push([[x-s*1.8,.29,z+1.37*j],[.798,.58,1.12],j==0?0xab7c36:0x6d624c])
  }
  for(let j=-12;j<34;j++){
   let x=s*22.67,z=j*22+5;
   lamps.push([[x,.132,z],[.097,.261,.094],0xa08b62]);
   bulbs.push([[x,.304,z],[.119,.119,.119],0xffebcc]);
  }
  for(let j=0;j<6;j++){
   let x=s*range(280,328),z=-230+j*52,h=range(3.2,5);
   props.push([[x,h*.5,z],[29,h,34],pick([0xc0ad98,0xb1a494,0xb69c85])],[[x,h+.1,z],[30,.3,35],0xe1d2c0],[[x-s*14.55,h*.41,z],[.22,h*.8,26],0x736d66])
  }
 }
 drawProps(runway,new T.BoxGeometry(),props,false);
 drawProps(groundCrew,new T.BoxGeometry(),boxes);
 drawProps(groundCrew,new T.CylinderGeometry(1,1,1,12),barrels);
 drawProps(runway,new T.BoxGeometry(),lamps,false);
 drawProps(runway,new T.OctahedronGeometry(1),bulbs,false,true)
}
airfield();
const glows=[],glowCtx=canvas(128),gradient=glowCtx.createRadialGradient(64,64,0,64,64,64);
for(let [a,f] of [[0,1],[.057,.94],[.119,.48],[.24,.21],[.62,.044],[1,0]])gradient.addColorStop(a,'rgba(255,255,255,'+f+')');
glowCtx.fillStyle=gradient;glowCtx.fillRect(0,0,128,128);
const glowTex=tex(glowCtx,false);
function glow(parent,p,size,c){
 let spr=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:c,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
 spr.position.set(...p);spr.scale.setScalar(size);parent.add(spr);glows.push(spr);return spr
}
const landing=glow(plane,[0,1.865,6.725],3.7,0xffdfab);
glow(plane,[26.1,3.34,-7.91],1.65,0xff3921);glow(plane,[-26.1,3.34,-7.91],1.65,0x41ffb3);
for(let s of sides)for(let j=-9;j<30;j++)glow(runway,[s*22.67,.317,j*22+5],1.38,0xffe2ae);
function weather(t,dist,lift,spread){
 const dusk=duskU.value=ramp(33.29,35.45,t);
 travelU.value=dist;runway.position.z=-dist;groundCrew.visible=t<34.65;
 sky.position.copy(camera.position);
 scene.fog.color.copy(C(0xdbcbb9)).lerp(C(0xd79580),dusk);scene.fog.density=mix(.0037,.0045,dusk);
 sun.color.copy(C(0xffe8c8)).lerp(C(0xffb16d),dusk);
 sun.intensity=mix(3.31,3.48,dusk);sun.target.position.set(0,3+spread*6+lift,0);
 sun.position.set(mix(33,24,dusk),mix(54,15.8,dusk),mix(-32,-65,dusk)).add(sun.target.position);
 skyLight.color.copy(C(0xc9dcff)).lerp(C(0xe3c3da),dusk);skyLight.groundColor.copy(C(0xc2ad93)).lerp(C(0xb38d7c),dusk).lerp(C(0xffdcc0),.73*gauss((t-41.995)/.402));
 skyLight.intensity=mix(1.075,1.194,dusk)+spread*.48;
 contactU.value=(t<1.82?1:ramp(3.9,5.59,t))*(1-ramp(.03,4,lift));
 for(let a of glows)a.visible=dusk>.12;
 landing.material.opacity=dusk*clamp(camera.position.z/16);
}

