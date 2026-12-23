const T=THREE, $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,tan,atan,atan2,sqrt,abs,min,max,pow,exp,PI,floor}=Math, TAU=2*PI
const sat=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t, wrap=(x,m)=>x-m*floor(x/m)
function smooth(a,b,x){let t=sat((x-a)/(b-a));return t*t*(3-2*t)}
function rng(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
function surface(w,h=w){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:false})}
function tex(ctx,color=true,repeat=false){
 const t=new T.CanvasTexture(ctx.canvas)
 if(color)t.colorSpace=T.SRGBColorSpace
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=4; return t
}
const renderer=new T.WebGLRenderer({canvas:$('view'),alpha:false,antialias:false,powerPreference:'high-performance'})
renderer.autoClear=false;renderer.info.autoReset=false
const world=new T.Scene(),car=new T.Scene(),cam=new T.PerspectiveCamera(54,16/9,.018,170)
const outside=new T.PerspectiveCamera(54,16/9,.018,170), mirrorCam=outside.clone()
const target=()=>new T.WebGLRenderTarget(4,4,{colorSpace:T.NoColorSpace})
const scenery=target(),puddle=target()
const U=value=>({value}), clockU=U(0),illum=U(.85),rainU=U(1),speedU=U(1),mirrorM=U(new T.Matrix4()),lens=U(new T.Vector2())
const put=(p,obj,x=0,y=0,z=0)=>{p.add(obj);obj.position.set(x,y,z);return obj}
const group=(p,...args)=>put(p,new T.Group(),...args)
const mesh=(p,g,m,...args)=>put(p,new T.Mesh(g,m),...args)
const basic=(color,attrs={})=>new T.MeshBasicMaterial({color,...attrs})
const mat=(color,gloss=25,shine=0x1a1c1f,attrs={})=>new T.MeshPhongMaterial({color,shininess:gloss,specular:shine,...attrs})
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)
function rounded(p,m,x,y,z,w,h,d,r=.01,n=3){
 let g=new T.BoxGeometry(w,h,d,n*2+1,n*2+1,n*2+1),pos=g.attributes.position,normal=g.attributes.normal
 const half=V(w,h,d).multiplyScalar(.5);r=min(half.x,half.y,half.z,r);half.addScalar(-r)
 for(let i=0;i<pos.count;i++){
  let v=V().fromBufferAttribute(pos,i),a=v.clone()
  for(const k of ['x','y','z']){let s=Math.sign(v[k]),t=abs(v[k])/(half[k]+r);v[k]=s*(half[k]+t*r);a[k]=s*half[k]}
  let b=v.sub(a).normalize();a.addScaledVector(b,r);pos.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(i,b.x,b.y,b.z)
 }
 return mesh(p,g,m,x,y,z)
}
function sphere(p,m,x,y,z,a,b=a,c=a,n=28){let o=mesh(p,new T.SphereGeometry(1,n,Math.round(n*.66)),m,x,y,z);o.scale.set(a,b,c);return o}
const yAxis=V(0,1,0)
function rod(p,m,a,b,r,rb=r,n=12){
 let d=b.clone().sub(a),o=mesh(p,new T.CylinderGeometry(rb,r,d.length(),n),m)
 o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(yAxis,d.normalize());return o
}
function tube(p,m,points,r,n=8,steps=0,closed=false){
 let curve=new T.CatmullRomCurve3(points,closed)
 return mesh(p,new T.TubeGeometry(curve,steps||max(8,points.length*3),r,n,closed),m)
}
function ring(p,m,x,y,z,a,r,n=48){return mesh(p,new T.TorusGeometry(a,r,12,n),m,x,y,z)}
function sheet(w,h,fn,flip=false){
 const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){let u=uv.getX(i),v=uv.getY(i);let a=fn(flip?1-u:u,v);p.setXYZ(i,a.x,a.y,a.z)}
 g.computeVertexNormals();return g
}
function panel(p,m,points,depth,bevel=.0015){
 const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 return mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel}),m)
}
// The open road repeats in the longitudinal coordinate. The ends have matching
// position, tangent, banking, surface heights, scenery and vehicle velocity.
const L=360,A=TAU/L
function centre(s){let a=s*A;return 7.6*sin(3*a)+3.8*sin(5*a+1.45)+2.4*sin(7*a+3.3)+.71*sin(10*a+.4)}
function grade(s){let a=s*A;return 2.6*sin(2*a)+1.12*sin(5*a+.1)+.34*sin(9*a+2.8)+.105*sin(16*a+1.2)}
const slope=s=>(centre(s+.2)-centre(s-.2))*2.5, angle=s=>atan(slope(s))
const bend=s=>(angle(s+2)-angle(s-2))*.25/sqrt(1+slope(s)**2)
const bank=s=>-.037*sat(18*abs(bend(s)))*Math.sign(bend(s))
const halfRoad=s=>2.06+.17*sin(A*s*7)+.085*cos(A*s*23)
function onRoad(s,x=0,h=0){
 const a=angle(s)
 return V(centre(s)+cos(a)*x,grade(s)+bank(s)*x+h,-s+sin(a)*x)
}
function sideHeight(s,x){
 let d=max(0,abs(x)-halfRoad(s)),t=A*s,k=Math.sign(x)
 return -.08*smooth(0,.5,d)+smooth(.3,4,d)*(.64+.42*sin(9*t+k*2)+.2*sin(17*t+k)+.19*sin(27*t+x))+
 max(0,d-3)*(.14+.27*sin(4*t+2*k))+.09*smooth(.2,1.4,d)*sin(92*t+3*x)
}
function rough(s,x){
 let a=s*A
 return .014*sin(131*a+2*x)+.0026*sin(293*a-x)+.0021*sin(451*a+4*x)+.003*sin(70*a+1.2*x)
 +.043*pow(max(0,cos(41*a+.66*x)),16)*sin(a*16+x)
}
