const rock=[.16,.28,.31],stone=[.36,.45,.42],bronze=[.47,.29,.12]
function relief(x,y){return sin(x+sin(y))*cos(y*.81)+.44*sin(2.41*x-y)*cos(2*y)+.24*cos(5.13*y+x)*sin(6*x)+.12*sin(12*x+8*y)}
const depth=z=>z*.16,spread=z=>1+smooth((-z-103)/36)*1.05
function canyon(k,z,y){return k*spread(z)*(16+3*sin(z*.15)+3*relief(z*.114,y*.22)+1.6*relief(z*.32,y*1.4)+.69*relief(z*1.74,y*2))}
let world=[]
for(let j=-2;j<12;j++){
 let z0=-j*30
 for(let k of [-1,1]){
 grid(180,180,(u,v)=>{let z=z0-u*30,h=v*66-20;return [canyon(k,z,h),h+depth(z),z]},rock)
 for(let i=0;i<42;i++){
 let z=z0-rand()*30,h=rr(-14,27),r=rr(.63,3.1),x=canyon(k,z,h)
 grid(18,12,(u,v)=>{let a=u*T,s=r*(.93+.14*relief(cos(a)*3+v,sin(a)*3)+.04*sin(55*v))*(1-smooth((v-.8)*5));return [x+s*cos(a),depth(z)+h+v*r*3-r*3+.21*sin(a),z+s*sin(a)]},rock)
 }
 world.push([z0-15,mesh()])}
 grid(128,72,(u,v)=>{let x=(u-.5)*80,z=z0-30*v;return [x,depth(z)-13*spread(z)+2*relief(x*.26,z*.28)+.38*relief(x,z),z]},stone)
 for(let i=0;i<102;i++){
 let z=z0-rand()*30,x=pick([-1,1])*rr(6,15)*spread(z),r=rr(.34,2.8),y=depth(z)-12*spread(z)
 ball([x,y,z],[r,1.37*r,r],rock,0,10)
 for(let n=0;n<7;n++){
 let h=rr(1,7),a=rr(-1,1)
 grid(2,10,(u,v)=>[x+a+.64*v*sin(h+3*v)+.36*(u-.5)*(1-v),y+v*h,z+.25*sin(h+v*7)+.25*u],pick([[.053,.32,.18],[.1,.29,.31],[.39,.22,.077]]),5)}
 }
 world.push([z0-15,mesh()])
}
function ring(r,broken){
 for(let i=0;i<48;i++){
 let a=T*i/48
 if(broken&&i>8&&i<21)continue
 let s=rr(.01,.08),h=rr(.83,1.05)
 grid(12,8,(u,v)=>{let b=a+(v*.986)*T/48,l=T*u,w=r+h*(.97*Math.sign(cos(l))*abs(cos(l))**.34)+s;return [cos(b)*w,sin(b)*w,Math.sign(sin(l))*abs(sin(l))**.34*.8]},i%4?stone:rock,4)
 let b=a+T/96,x=cos(b),y=sin(b)
 for(let k of [-1,1]){
 let p=[r*x,r*y,k*.83]
 ball(p,[.22,.22,.13],bronze,1,12)
 ball([r*x,r*y,k*.957],[.09,.09,.049],i%4?amber:ice,3,10)
 }
 if(i%4===0){
 tube([x*r,y*r,0],[x*r*2.95,y*r*2.95,0],.32,rock,4,8,.88)
 tor([x*r,y*r,.87],.54,.052,gold,1,28)}
 }
 if(!broken)for(let s of [-.67,.67])for(let k of [-1,1])tor([0,0,k*.83],r+s,.074,bronze,1,144)
 for(let k of [-1,1]){
 let x=k*(r+2.3)
 for(let i=-2;i<3;i++){
 let a=x+i*.69
 tube([a,-22,0],[a,rr(6,15),0],.51,stone,4,14)
 }
 for(let i=-4;i<=4;i++){
 let y=i*2.55
 tube([x,y,0],[x,y+.29,0],2.29,rock,4,12)
 tor([x,y+.23,0],2.27,.067,bronze,1,36,[1,0,0,0,0,1,0,1,0])
 for(let j=0;j<14;j++){let a=j*T/14;ball([x+2*cos(a),y+.86,2*sin(a)],[.067,.33,.067],amber,3,8)}
 }}
 return mesh()}
let gates=[ring(6,false),ring(8,true)]
function reef(){
 function arm(p,a,l,r,n){
 let q=add(p,[l*sin(a),l*cos(a),rr(-.34,.34)*l])
 tube(p,q,r,[.82,.094,.053],0,6,r*.74)
 if(n){arm(q,a+rr(-.3,.3),l*.81,r*.78,n-1);arm(q,a+pick([-1,1])*rr(.42,.94),l*.64,r*.66,n-1)}
 else ball(q,[.022,.027,.022],amber,3,6)}
 for(let i=-2;i<=2;i++)arm(zero,i*.53,.76,.092,5)
 return mesh()}
const fan=reef()
const motes=Array.from({length:42000},()=>[rr(-35,35),rr(-25,25),rr(-296,45),rand()])
let dust=program(common+`
layout(location=0) in vec4 pos;out float br;uniform float height;
void main(){
vec3 p=pos.xyz;p.y+=p.z*.16+time*.12;p.x+=.43*sin(time*.68+p.z);
vec3 q=(p-eye)*cam;float z=-q.z;
gl_Position=vec4(q.xy*lens*vec2(.5625,1.)+jitter*2.*z,z*1.0004-.06001,z);
gl_PointSize=clamp(height*lens*(.004+.009*pos.w)/z,1.,height*.036);
br=(.08+pow(pos.w,6.))*exp(-z*.051)*smoothstep(.12,2.,z);}
`,`in float br;out vec4 frag;void main(){float a=length(gl_PointCoord-.5);frag=vec4(vec3(.53,.89,1.)*br*(1.-smoothstep(.15,.5,a)),1.);}`)
const cloud=g.createVertexArray();g.bindVertexArray(cloud);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(motes.flat()),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,4,g.FLOAT,false,0,0)

// Trailing microbubbles expand and buoy upward as they leave the propeller.
const wake=program(common+`
out float br;uniform float height;
void main(){
 float id=float(gl_VertexID),r=fract(id*.754877),age=fract(id*.61803+time*.59),a=id*531.+age*6.;
 vec3 p=vec3(cos(a),sin(a),0.)*(.15+r*.34+age*age*1.14);
 p.y+=age*age*1.79;p.z=1.94+age*6.3;
 vec3 q=(ship+model*p-eye)*cam;float z=-q.z;
 gl_Position=vec4(q.xy*lens*vec2(.5625,1.)+jitter*2.*z,z*1.0004-.06001,z);
 gl_PointSize=clamp(height*lens*(.003+.019*r*r)/z,1.,height*.035);
 br=.62*exp(-z*.05)*smoothstep(.0,.06,age)*(1.-age)*smoothstep(.14,1.,z);}
`,`in float br;out vec4 frag;void main(){
 vec2 p=gl_PointCoord-.5;float a=length(p);
 float b=exp(-abs(a-.38)*13.)+.9*exp(-length(p+.18)*10.);
 frag=vec4(vec3(.52,.78,1.)*br*b,1.);}`)

