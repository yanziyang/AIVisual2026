// Each droplet stores a surface normal, height and a phase for reappearance.
// The time of the last blade crossing is solved analytically for every point.
function beads(){
 const w=1536,h=768,r=rng(72346),pixels=new Uint8Array(w*h*4)
 for(let i=0;i<20800;i++){
  let cx=r()*w,cy=r()*h,rad=(.62+3.52*pow(r(),7))*(i%38===4?1.54:1)
  let e=.54+.46*r(),a=r()*TAU,px=cos(a),py=sin(a),seed=r(),run=r()<.08&&rad>2.4?4+23*r():0
  for(let j=floor(cy-rad-1);j<=cy+rad+run+1;j++)for(let k=floor(cx-rad-1);k<=cx+rad+1;k++){
   let u=(k-cx)/rad,v=(j-cy)/rad
   let x=(u*px-v*py),y=(v*px+u*py)/e
   let d=sqrt(x*x+y*y)+(.064*sin(x*4+seed*12)*cos(y*5))
   let index=((j+h)%h*w+(k+w)%w)*4
   if(d<1){
    pixels[index]=(u*.43+.5)*255;pixels[index+1]=(v*.43+.5)*255
    pixels[index+2]=min(255,255*sqrt(1-d*d)*min(1,rad*.82))
    pixels[index+3]=seed*255
   }else if(run>0&&v>0&&abs(u+.08*sin(v))<.22&&pixels[index+2]===0){
    pixels[index]=128+u*210;pixels[index+1]=128;pixels[index+2]=38;pixels[index+3]=seed*255
   }
  }
 }
 let image=new T.DataTexture(pixels,w,h,T.RGBAFormat)
 image.wrapS=image.wrapT=T.RepeatWrapping
 image.magFilter=image.minFilter=T.LinearFilter;image.needsUpdate=true
 return image
}
const glassAngle=.57,bladeCenter=V(.105,.794,-.962),arm=group(car,...bladeCenter)
arm.rotation.x=glassAngle
const blade=group(arm),rubber=mat(0x111417,22,0x202328),edgeMetal=mat(0x313539,54,0x434945)
rod(arm,edgeMetal,V(0,0,-.013),V(0,0,.022),.022)
box(blade,rubber,0,.132,0,.021,.26,.014)
rod(blade,rubber,V(0,.105,0),V(-.017,.449,-.01),.009,.005)
rod(blade,edgeMetal,V(.004,.09,.001),V(.012,.455,-.008),.004,.0025)
box(blade,rubber,.003,.459,-.018,.013,.68,.007)
box(blade,edgeMetal,.004,.46,-.014,.005,.663,.005)
box(blade,rubber,-.001,.448,-.007,.023,.083,.013)
for(let s of [-1,1]){
 rod(blade,rubber,V(0,.455,-.009),V(0,.455+s*.198,-.014),.006,.004)
 rod(blade,rubber,V(0,.459+s*.169,-.011),V(0,.459+s*.277,-.016),.0045,.0035)
}
const plane=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const glassU={
 field:U(scenery.texture),beadTex:U(beads()),grain:noiseU,invLens:U(new T.Matrix3()),
 eye:U(cam.position),pivot:U(bladeCenter),angleG:U(glassAngle),time:clockU,period:U(0),rain:rainU,speed:speedU,
 isClose:U(0),lens:lens,vanish:U(new T.Vector2())
}
const glassMaterial=new T.ShaderMaterial({
 uniforms:glassU,depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 vuv;void main(){vuv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 vuv;
 uniform sampler2D field,beadTex,grain;
 uniform mat3 invLens;uniform vec3 pivot,eye;
 uniform float time,period,angleG,rain,speed,isClose;
 uniform vec2 lens,vanish;
 float square(float x){return x*x;}
 void main(){
  vec2 ndc=2.*vuv-1.;
  vec3 d=invLens*vec3(ndc/lens,-1.);
  vec3 glassNormal=vec3(0.,-sin(angleG),cos(angleG));
  vec3 ax=vec3(0.,cos(angleG),sin(angleG));
  float len=dot(pivot-eye,glassNormal)/min(-.015,dot(d,glassNormal));
  vec3 hit=eye+d*len-pivot;
  vec2 p=vec2(hit.x,dot(hit,ax));
  float side=step(.92,abs(hit.x+pivot.x));
  vec2 glassUV=p*vec2(.513,1.026)+vec2(.5,0.);
  float sideDist=(.81-sign(d.x)*eye.x)/max(.01,abs(d.x));
  glassUV=mix(glassUV,vec2(eye.z+d.z*sideDist,eye.y+d.y*sideDist)*vec2(.55,1.1),side);
  float r=length(p);float a=atan(p.x,max(p.y,.0001));
  float phase=acos(clamp(a/1.477,-1.,1.))/6.2831853;
  float last=min(fract(period-phase),fract(period+phase));
  float arc=smoothstep(.113,.121,r)*(1.-smoothstep(.790,.803,r))*(1.-smoothstep(1.464,1.481,abs(a)))*(1.-side);
  float age=mix(.87,last,arc);
  // Wind pulls the larger beads into rivulets between passes. The smaller
  // drops pin themselves to the glass and stay until the blade reaches them.
  vec4 drop=texture2D(beadTex,glassUV);
  float slip=.0036*period+.0013*sin(period*2.4+glassUV.x*8.);
  vec2 flowing=glassUV*vec2(.61,.46)+vec2(.27+slip*.32,.41-slip);
  vec4 runoff=texture2D(beadTex,flowing);
  if(runoff.a>.62&&runoff.b>.06&&runoff.b>drop.b){
   drop=runoff;drop.a=fract(drop.a*11.7);
  }
  float pulse=fract(drop.a-period*.097);
  float visible=smoothstep(pulse-.016,pulse+.016,age*(.43+.21*rain))*min(1.,rain*3.);
  float strength=smoothstep(.085,.53,drop.b)*visible;
  vec2 n=(drop.rg-.5)*strength;
  float streak=texture2D(grain,vec2(r*.92,a*.0038)).b;
  float film=(.6*streak+.3*texture2D(grain,glassUV*.43).r)*arc*exp(-age*5.)*rain;
  float ridge=(1.-smoothstep(.0005,.005,abs(r-.802+.003*streak)))*(1.-side)*rain;
  float trail=pow(max(0.,streak-.38),2.)*arc*rain*exp(-last*8.);
  float bead=square(1.-abs(2.*drop.b-1.))*strength;
  vec2 q=vuv+.043*n+.001*film+vec2(.001,.003)*(ridge+trail*3.);
  vec2 delta=vuv-vanish;
  float peripheral=dot(delta,delta);
  vec2 movement=mix(delta*(.004+.094*peripheral+side*.023),vec2(.039,-.001),isClose)*speed;
  movement+=vec2(.002,.001)*film;
  vec3 col=texture2D(field,q).rgb*.2;
  col+=texture2D(field,q-movement*.50).rgb*.13;
  col+=texture2D(field,q+movement*.50).rgb*.13;
  col+=texture2D(field,q-movement*.28).rgb*.14;
  col+=texture2D(field,q+movement*.28).rgb*.14;
  col+=texture2D(field,q-movement*.095).rgb*.13;
  col+=texture2D(field,q+movement*.095).rgb*.13;
  // Polarised glass, fine wipe marks, bright menisci and a faint reflected dash.
  col=mix(col,vec3(dot(col,vec3(.29,.57,.14))),.095);
  col=(col-.3)*1.12+.278;col*=vec3(.952,.98,.985);
  col+=.024+.047*film+.018*side+.033*ridge+.125*trail;
  float ghost=exp(-square((p.y-.637+.06*p.x)/.061));
  col+=vec3(.85,.9,1.)*.027*ghost*(1.-side);
  col+=.027*exp(-square((p.y-.55-.045*p.x)/.041))*smoothstep(.0,.46,abs(p.x))*(1.-side);
  float sun=smoothstep(.61,.95,col.g);
  col+=vec3(.049,.04,.024)*sun;
  col=mix(col,col*vec3(.65,.69,.73)+.032,side*.69);
  col*=1.-.18*bead-.18*strength;
  col+=strength*(smoothstep(.48,.83,drop.b)*(.24-.77*n.y)+.5*smoothstep(.19,.41,n.y));
  float grain1=texture2D(grain,gl_FragCoord.xy/512.+vec2(fract(time*14.16),0.)).b;
  col+=.022*(grain1-.5);
  col*=1.-.109*dot(ndc,ndc);
  gl_FragColor=vec4(col,1.);
 }`
})
mesh(plane,new T.PlaneGeometry(2,2),glassMaterial)
function updateGlass(t,q){
 const period=wrap(t,duration)*Math.round(duration*(rainU.value>1?1.31:.936))/duration+.148
 glassU.period.value=period
 glassU.invLens.value.setFromMatrix4(cam.matrixWorld)
 glassU.isClose.value=viewIndex===1?1:0
 const pt=V(0,0,-30).project(cam)
 glassU.vanish.value.set(.5+.5*pt.x,.5+.5*pt.y)
 blade.rotation.z=rainU.value?-1.477*cos(period*TAU):-1.504
 speedU.value=q.sp/28
}
