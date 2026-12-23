function cellCut(s){
 const cut=new Surface()
 function corner(i,j){
  const x=i+.087*sin(i*3+j*2)+.058*sin(17*i+.8*j)
  const y=j-.5+.13*sin(.8*i+j*29)+.18*sin(i*9.1)
  return [x+.12*sin(y*1.7),y*.83]
 }
 // Shared, distorted lattice. Rounded shoulders surround each lumen.
 for(let j=-23;j<=23;j++)for(let i=-39;i<39;i++){
  let corners=[corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)]
  let x=0,y=0;for(let p of corners){x+=p[0]/4;y+=p[1]/4}
  const hue=range(.15,1),z=range(-.036,.032),w=range(.54,.76)
  const length=hypot(x,y)
  const profile=length>9?[[1.01,-.01,.54],[.9,.031,.94],[w,0,.91],[w*.91,-.25,.21],[w*.71,-.74,.035]]:
    [[1.009,-.019,.41],[.969,.012,.71],[.935,.027,.87],[.89,.037,1],[w+.076,.039,.96],[w+.023,.027,1],[w,-.002,.81],[w*.96,-.06,.56],[w*.88,-.25,.24],[w*.88,-.81,.07],[w*.77,-1.4,.02]]
  let loop=[]
  for(let k=0;k<4;k++){
   let p=corners[k],b=corners[(k+1)%4],a=corners[(k+3)%4]
   const interp=(ax,bx)=>[p[0]+ax*(a[0]-p[0])+bx*(b[0]-p[0]),p[1]+ax*(a[1]-p[1])+bx*(b[1]-p[1])]
   loop.push(interp(.22,0))
   if(length<9)loop.push(interp(.088,.023),interp(.046,.046),interp(.023,.088))
   loop.push(interp(0,.22))
   if(length<9)loop.push(interp(0,.5))
  }
  const n=loop.length
  profile.forEach(([r,h,l],m)=>{
   const start=cut.xyz.length/3
   for(const [px,py] of loop){
    const xx=x+r*(px-x),yy=y+r*(py-y)
    let zz=h+z*(1.06-r)*3+.023*sin(xx*4.2+yy)+.013*sin(5*yy-xx*1.61)
    cut.add(xx,yy,zz,[hue,l,w],r,h)
   }
   if(m)for(let k=0;k<n;k++){
    const b=start+k,c=start+(k+1)%n
    cut.quad(b-n,c-n,c,b)
   }
  })
 }
 let shell=cut.mesh(s,shader(vert,frag+`
 void main(){
  vec3 n=normalize(N);
  if(dot(n,V)<0.)n=-n;
  float l=dot(light,n);
  vec2 q=P.xy+P.z*vec2(.5,1.);
  float grain=noise(q*42.)*.4+.39*noise(q*125.)+.21*noise(q*355.);
  float ring=cos(U.x*226.+grain*5.+sin(P.z*90.));
  float lamella=.86+.15*ring+.31*(grain-.4);
  vec3 amber=mix(vec3(.79,.35,.115),vec3(1.,.76,.38),C.x);
  vec3 straw=mix(vec3(.36,.77,.74),vec3(.96,.87,.6),C.x);
  vec3 color=mix(amber,straw,smoothstep(4.58,5.71,zoom));
  vec3 c=color*C.y*(.68+.54*max(0.,l))*lamella;
  c+=vec3(.2,.66,.65)*C.y*max(0.,-l)*.76;
  c+=vec3(1.,.89,.62)*pow(max(0.,dot(normalize(light+normalize(V)),n)),18.)*.44*C.y;
  c+=vec3(.016,.062,.078)*(1.-C.y);
  gl_FragColor=vec4(c,1.);
 }`))
 // Place the shared face midway between two cells at the optical axis.
 shell.position.set(-.058,-.004,-.012)
 s.background=new T.Color(.012,.045,.054)
 motes(s,27,1400,0)
}
// Twisted bundles in layers at different orientations. Fine ridges remain
// attached to the surface, so rotation produces a moving specular response.
function threads(s,nano){
 const silk=new Surface()
 const size=nano?3.05:.143
 const num=nano?48:95
 for(let layer=0;layer<3;layer++){
  let theta=nano?[.21,.09,-.31][layer]:[.63,-.57,1.19][layer]
  let dx=cos(theta),dy=sin(theta)
  for(let i=-num;i<=num;i++){
   const central=i===0&&layer===0
   const radius=(central?.5:range(.33,.53)),base=i*1.14
   const seed=6.28*rand(),jitter=central?0:range(-.26,.26)
   const stride=abs(i)>16?7:(nano?22:14),segments=abs(i)>16?46:128
   const offset=central?0:range(-.63,.05)-(nano?.48*(i%4)**2:0)
   const shade=central?.95:range(.16,.94)
   const X=nano?80:146
   for(let j=0;j<=segments;j++){
    let q=j*2/segments-1,u=X*q*(.28+.72*q*q)
    const bend=nano?1.13*sin(.076*u+layer*1.2)+.36*sin(.13*u):.71*sin(.14*u+layer*1.2)+.12*sin(.51*u)
    const center=base+jitter+bend+.29*(sin(.22*u+seed)-sin(seed))+(nano? .73*Math.trunc(i/4):0)
    const depth=offset-layer*1.73+.34*sin(u*.16)+.22*(sin(.26*u+seed)-sin(seed))
    for(let k=0;k<=stride;k++){
     let a=PI*2*k/stride
     let r=radius*(.982+(nano?.132:.036)*sin(a*5+u*.55)+.024*cos(u*1.3+seed))
     let b=center+r*cos(a),z=depth+r*sin(a)-.5
     let x1=dx*u-dy*b,y1=dy*u+dx*b
     const m=silk.add(x1*size,y1*size,z*size,[shade,layer,seed],u,a)
     if(j&&k)silk.quad(m-stride-2,m-stride-1,m,m-1)
    }
   }
  }
 }
 silk.mesh(s,shader(vert,frag+`
 void main(){
  vec3 n=normalize(N);
  vec3 eye=normalize(V);
  n*=sign(dot(n,eye));
  float a=${nano?'U.y*5.+U.x*.55':'U.y*13.+U.x*2.4+sin(U.x*.85+C.z)'};
  float g=noise(vec2(U.x*1.72,sin(U.y)*76.));
  float f=cos(a+.61*g);
  float fw=1.-smoothstep(.43,2.9,fwidth(a));
  float lit=max(0.,dot(n,light));
  float glint=pow(max(0.,dot(n,normalize(light+eye))),18.);
  float rim=pow(1.-max(0.,dot(eye,n)),2.);
  float ao=exp(-C.y*.68)*(.41+.59*max(0.,sin(U.y)));
  vec3 honey=vec3(1.,.72,.38),teal=vec3(.125,.65,.68);
  vec3 strand=mix(teal,honey,smoothstep(.34,.95,C.x));
  strand=mix(strand,mix(vec3(.12,.48,.66),vec3(.69,.95,.96),C.x),smoothstep(7.36,8.66,zoom)*.89);
  vec3 c=strand*(.48+.53*lit+.47*rim+.34*glint);
  c+=vec3(.97,.94,.75)*(.35*glint+.15*lit*lit);
  c+=vec3(.012,.115,.16)*(1.-lit);
  c*=1.+fw*(.125*f+.13*(g-.5)+.07*sin(3.*a));
  c=c*ao+vec3(.008,.048,.071);
  ${nano?'c+=ao*lit*(.16*sin(a)+.11*cos(3.*a)+.069*sin(41.*U.x)*smoothstep(8.63,9.32,zoom));':''}
  gl_FragColor=vec4(c,1.);
 }`))
 s.background=new T.Color(.008,.048,.071)
 motes(s,size*78,900,0)
}
stage(32e-6,4.04,4.62,cellCut)
stage(1e-6,5.93,6.51,s=>threads(s,false))
stage(1e-9,7.81,8.43,s=>threads(s,true))

