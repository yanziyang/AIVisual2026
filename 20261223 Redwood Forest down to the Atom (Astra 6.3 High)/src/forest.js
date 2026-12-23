// Each surface is centred on the next point of interest. The dense centre
// of the mesh resolves relief at close range without tessellating distant bark.
function grove(s){
 const sky=obj(s,frame,shader(fullscreen,`
 varying vec2 uv0;uniform float aspect;
 void main(){
  vec2 p=uv0-.5;
  p.x*=min(1.,aspect/1.777);
  vec2 uv=.5+p*(1.-.24*smoothstep(0.,1.,zoom));
  uv.x-=.02*zoom;
  vec3 c=texture2D(grove,uv).rgb;
  gl_FragColor=vec4(c,1.);}`,{depthWrite:false,depthTest:false}));sky.renderOrder=-5
 relief(s,false)
 ferns(s)
 motes(s,17,1300,1)
}
function relief(s,macro){
 const g=new T.PlaneGeometry(2,2,software?300:540,software?230:420)
 const mat=shader(`
 varying vec3 P;varying vec2 U;varying float shade;
 #define MACRO ${macro?1:0}
 float tone(sampler2D map,vec2 uv,float lod){
  return dot(textureLod(map,uv,lod).rgb,vec3(.47,.4,.13));
 }
 vec2 coord(vec2 q){
 #if MACRO
  return q/vec2(14.,17.)+vec2(.479,.534);
 #else
  return vec2(q.x+.044*sin(q.y*2.+q.x)+.052*sin(q.x*5.+q.y*.51),q.y)/vec2(2.76,4.75)+vec2(.384,.679);
 #endif
 }
 vec3 reliefAt(vec2 q){
  vec2 uv=coord(q);
 #if MACRO
  float r=.53*tone(fibers,uv,3.2)+.058*tone(fibers,uv*7.,3.5);
  return vec3(q,r);
 #else
  float a=q.x/2.17;
  float root=pow(max(0.,-q.y/5.8),5.);
  float r=2.04-.017*q.y+.146*(tone(bark,uv,3.6)-.4)+.017*tone(bark,uv*9.,3.7);
  r+=.055*sin(a*15.+q.y*.28)+(.52+1.2*pow(.5+.5*cos(a*11.+sin(q.y)*.14),4.))*root;
  return vec3(sin(a)*r,q.y,cos(a)*r-2.04);
 #endif
 }
 void main(){
  vec2 p=position.xy;
 #if MACRO
  vec2 q=vec2(147.,98.)*p*(.018+.982*p*p);
 #else
  vec2 q=vec2(4.6,p.y<0.?5.8:13.)*p*(.13+.87*p*p);
 #endif
  U=coord(q);
  P=reliefAt(q)-reliefAt(vec2(0));
  #if MACRO
   P.z*=.36+.64*smoothstep(.26,3.,length(q));
  #else
   P.z*=.25+.75*smoothstep(.04,.44,length(q));
  #endif
  shade=1.-smoothstep(3.4,5.8,-q.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
 }`,`
 varying vec3 P;varying vec2 U;varying float shade;
 void main(){
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  float lit=max(0.,dot(n,normalize(vec3(.87,.39,.24))));
  vec3 c;
  ${macro?`
  vec3 al=texture2D(fibers,U).rgb;
  vec3 deep=texture2D(fibers,U*6.5+vec2(.23,.34)).rgb;
  vec3 micro=texture2D(fibers,U*37.+vec2(.32,.0)).rgb;
  c=mix(al,deep,.17+.57*smoothstep(3.15,4.11,zoom));
  c*=.56+micro*.94;
  c*=.68+.56*lit;
  c+=vec3(.1,.17,.2)*(1.-lit)*.26;
  `:`
  vec3 al=texture2D(bark,U).rgb;
  vec3 detail=texture2D(bark,U*8.3).rgb;
  vec3 micro=texture2D(fibers,U*67.).rgb;
  c=al*mix(vec3(1.),.38+detail*1.21,smoothstep(.18,1.58,zoom));
  c=mix(c,micro,.026+.68*smoothstep(1.23,2.37,zoom));
  float pattern=noise(P.xy*.92)+.46*noise(P.xy*3.6)+.28*noise(P.xy*10.);
  float sun=smoothstep(.69,1.15,pattern+.21*P.x-.16*P.y);
  float closeUp=smoothstep(.45,1.43,zoom);
  vec3 fill=vec3(.29,.39,.4)+vec3(.12,.1,.08)*(n.x+.5*n.y);
  c*=mix(fill+sun*(.26+.54*lit)*vec3(1.22,1.07,.61),vec3(.73+.63*lit),closeUp);
  float moss=smoothstep(.86,1.25,pattern+(1.-shade)*.77-.38*shade);
  c=mix(c,vec3(.32,.41,.065)*(.38+1.18*sun*lit)*detail.r,moss*(1.-closeUp));
  c+=vec3(.86,.57,.17)*pow(max(0.,n.x),5.)*sun*.31*(1.-closeUp);
  c*=.38+.62*shade;
  c+=vec3(.037,.058,.055)*(1.-closeUp);
  c+=vec3(.54,.35,.105)*smoothstep(1.4,2.17,P.x)*(1.-closeUp)*(.3+sun);
  c*=mix(.71,1.,smoothstep(-1.24,.31,P.x));
  `}
  gl_FragColor=vec4(c,${macro?'1.':'smoothstep(-5.77,-5.15,P.y)'});
 }`,{transparent:!macro,forceSinglePass:true,side:macro?T.DoubleSide:T.FrontSide})
 const surface=obj(s,g,mat)
 surface.renderOrder=-1
}
function ferns(s){
 const leaf=new Surface()
 // Pinnate blades on a bowed rachis.
 function blade(x,y,z,angle,len,up,bright){
  const dx=cos(angle),dz=sin(angle)
  function pos(t,l=0,bend=0){
   const r=len*(.62*t+.28*t*t)
   return [x+dx*r-dz*l,y+len*(up*t-.71*t*t)+bend,z+dz*r+dx*l]
  }
  let count=22
  for(let j=1;j<count;j++){
   const f=j/count, w=len*.137*pow(sin(f*PI),.72)*(1.3-.56*f)
   const base=pos(f),tip=pos(f+.058)
   const c=[bright*range(.73,1.21),range(.64,1.1),f]
   for(let sign of [-1,1]){
    const k=leaf.add(...base,c,0,0)
    leaf.add(...pos(f+.01,w*sign*.54,.018*len),c,.54,0)
    leaf.add(...pos(f+.098,w*sign,.007*len),c,1,.5)
    leaf.add(...pos(f+.06,w*sign*.58,.014*len),c,.58,1)
    leaf.add(...tip,c,0,1)
    leaf.add(...pos(f+.04,w*sign*.46,.028*len),c,.5,.5)
    for(let b=0;b<5;b++)leaf.idx.push(k+b,k+(b+1)%5,k+5)
   }
  }
 }
 for(let i=0;i<38;i++){
  let a=range(0,PI),r=range(2.55,5.8)
  const x=r*cos(a),z=r*sin(a)-1.6,y=-5.29+.16*sin(3*x)+.2*rand()
  for(let j=0;j<9;j++)blade(x,y,z,j*2.4+i,range(.75,1.77),range(.87,1.63),range(.29,.73))
 }
 for(let side of [-1,1])for(let j=0;j<12;j++)blade(side*7.1,-4.4,8.8,range(0,PI*2),range(1.7,3),range(1.03,1.73),.36)
 leaf.mesh(s,shader(vert,frag+`
 void main(){
  float g=noise(17.*P.xy)*.26+.74;
  float sp=abs(dot(normalize(N),light));
  float edge=smoothstep(.19,.5,abs(U.y-.5));
  vec3 c=mix(vec3(.014,.097,.06),vec3(.86,.99,.16),C.x*pow(C.z,.7)*(.33+.63*sp+.41*edge)*g);
  gl_FragColor=vec4(c*vec3(C.y,1.,1.),1.);
 }`))
}
function motes(s,size,count,air){
 let p=[],a=[]
 for(let j=0;j<count;j++){
  let r=size*pow(.045,rand())
  p.push(range(-1,1)*r,range(-.65,.65)*r,range(.04,.94)*r)
  a.push(rand(),rand(),r)
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('seed',new T.Float32BufferAttribute(a,3))
 let particles=new T.Points(g,shader(`
 attribute vec3 seed;varying float intensity;
 void main(){
  vec3 q=position+seed.z*.014*vec3(sin(clock*.69+seed.x*50.),sin(clock*.36+seed.y*33.),0.);
  vec4 mv=modelViewMatrix*vec4(q,1.);
  float depth=-mv.z/viewH;
  float ratio=seed.z/viewH;
  float dia=(.001+seed.x*.0018)*ratio/max(depth,.09);
  intensity=(.22+.78*seed.y)*smoothstep(.1,.63,depth)*smoothstep(.1,.9,ratio)*(1.-smoothstep(2.,6.,ratio));
  gl_PointSize=clamp(dia*pixels,1.,pixels*.039);
  gl_Position=projectionMatrix*mv;
 }`,`
 varying float intensity;
 void main(){
  float r=length(gl_PointCoord-.5)*2.;
  vec3 color=mix(vec3(1.,.8,.44),vec3(.56,.94,1.),smoothstep(4.,7.,zoom));
  gl_FragColor=vec4(color,intensity*(1.-smoothstep(.1,1.,r))*${air?'0.82':'0.36'});
 }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 particles.frustumCulled=false;s.add(particles)
}
stage(1,0,0,grove)
stage(.001,2.3,2.94,s=>{relief(s,true);motes(s,64,610,0)})

