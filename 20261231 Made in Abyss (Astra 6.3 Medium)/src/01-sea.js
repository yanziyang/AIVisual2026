// Bathyal • world space is in metres. The route heads toward -Z.
const canvas=document.querySelector('canvas'), g=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true}), scale=+(new URLSearchParams(location.search).get('s')||1),W=canvas.width=Math.round(1920*scale),H=canvas.height=Math.round(1080*scale);
console.log(g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
const {sin,cos,PI,pow,abs,sqrt,exp,max,min,floor}=Math,T=PI*2,add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],mix=(a,b,k)=>a+(b-a)*k,clamp=x=>max(0,min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),blend=(a,b,k)=>add(mul(a,1-k),mul(b,k));
let seed=705,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rr=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)];
function program(v,f){
 let p=g.createProgram()
 for(let [kind,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
 let h=g.createShader(kind);g.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h)}
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p}
let P
function use(p,u){g.useProgram(P=p);for(let [k,v] of Object.entries(u)) uni(k,v)}
function uni(k,v){let l=g.getUniformLocation(P,k);if(typeof v==='number')g.uniform1f(l,v);else if(v.length===9)g.uniformMatrix3fv(l,false,v);else g['uniform'+v.length+'fv'](l,v)}
function bind(k,tex,i=0){g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,tex);g.uniform1i(g.getUniformLocation(P,k),i)}
function texture(w,h,data=null,hdr=false){
 let t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,hdr?g.RGBA16F:g.RGBA8,w,h,0,g.RGBA,hdr?g.HALF_FLOAT:g.UNSIGNED_BYTE,data)
 for(let d of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,d,data?g.REPEAT:g.CLAMP_TO_EDGE)
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,data?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);if(data)g.generateMipmap(g.TEXTURE_2D);return t}
g.getExtension('EXT_color_buffer_float')
function target(w,h,depth=false){
 let t=texture(w,h,null,true),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0)
 if(depth){let r=g.createTexture();g.bindTexture(g.TEXTURE_2D,r);g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
 for(let t of [g.TEXTURE_MAG_FILTER,g.TEXTURE_MIN_FILTER])g.texParameteri(g.TEXTURE_2D,t,g.NEAREST)
 for(let t of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,t,g.CLAMP_TO_EDGE)
 g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,r,0);depth=r}
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('HDR')
 return {t,f,w,h,depth}}
function dest(b){g.bindFramebuffer(g.FRAMEBUFFER,b?.f||null);g.viewport(0,0,b?.w||W,b?.h||H)}
let scene=target(W,H,true),acc=target(W,H),bloom=[2,4,8,16,32,64].map(d=>target(Math.ceil(W/d),Math.ceil(H/d)))
let noiseData=new Uint8Array(512*512*4)
for(let i=0;i<noiseData.length;i++)noiseData[i]=rand()*256
const noiseTex=texture(512,512,noiseData)
let verts=[],idx=[]
function grid(n,m,fn,col,mat=0){
 let start=verts.length/12,A=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)A.push(fn(i/n,j/m))
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
 let a=j*(n+1)+i,k=start+a,p=A[a],N=norm(cross(sub(A[i<n?a+1:a],A[i?a-1:a]),sub(A[j<m?a+n+1:a],A[j?a-n-1:a])))
 verts.push(...p,...N,...(typeof col==='function'?col(i/n,j/m,p):col),mat,i/n,j/m)
 if(j<m&&i<n)idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
 }}
function ball(o,r,c,m=0,n=24,basis=null){grid(n,n/2,(u,v)=>{let a=T*u,b=PI*(v-.5)*.9999,p=[cos(a)*cos(b)*r[0],sin(b)*r[1],sin(a)*cos(b)*r[2]];return add(o,basis?transform(basis,p):p)},c,m)}
function tube(a,b,r,c,m=0,n=10,r2=r){
 let z=norm(sub(b,a)),x=norm(cross(z,abs(z[1])<.9?[0,1,0]:[1,0,0])),y=cross(z,x)
 grid(n,1,(u,v)=>add(blend(a,b,v),mul(add(mul(x,cos(u*T)),mul(y,sin(u*T))),mix(r,r2,v))),c,m)}
function tor(o,r,s,c,m=0,n=72,b=null){grid(n,12,(u,v)=>{let a=u*T,h=r+s*cos(v*T),p=[h*cos(a),h*sin(a),s*sin(v*T)];return add(o,b?transform(b,p):p)},c,m)}
function mesh(){
 let vao=g.createVertexArray();g.bindVertexArray(vao)
 for(let [slot,d] of [[g.ARRAY_BUFFER,new Float32Array(verts)],[g.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx)]]){g.bindBuffer(slot,g.createBuffer());g.bufferData(slot,d,g.STATIC_DRAW)}
 for(let i=0;i<4;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,48,i*12)}
 let count=idx.length;verts=[];idx=[]
 return (o=zero,b=I,s=1,h=0)=>{uni('origin',o);uni('model',b);uni('size',s);uni('phase',h);g.bindVertexArray(vao);g.drawElements(g.TRIANGLES,count,g.UNSIGNED_INT,0)}}
const zero=[0,0,0],I=[1,0,0,0,1,0,0,0,1],transform=(b,p)=>p.map((_,i)=>b[i]*p[0]+b[i+3]*p[1]+b[i+6]*p[2]),basis=(d,roll=0)=>{let z=mul(norm(d),-1),x=norm(cross([0,1,0],z)),y=cross(z,x);return [...add(mul(x,cos(roll)),mul(y,sin(roll))),...sub(mul(y,cos(roll)),mul(x,sin(roll))),...z]}

