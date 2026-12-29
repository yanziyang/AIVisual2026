// Minimal GLB reader and WebGL 2 inspection renderer for the four exported meshes.
const $=id=>document.getElementById(id);
function unpack(id){
 const s=atob($(id).textContent.trim()), bytes=new Uint8Array(s.length);
 for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
 return bytes;
}
function save(id,name,type){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([unpack(id)],{type}));a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('modelFile').onclick=()=>save('mesh','Gelato.glb','model/gltf-binary');
$('codeFile').onclick=()=>save('code','The Pour - source.zip','application/zip');
const player=$('movie');
if($('preview').textContent.length>10){
 player.src=URL.createObjectURL(new Blob([unpack('preview')],{type:'video/mp4'}));
}
for(const btn of document.querySelectorAll('[data-time]')){
 btn.onclick=()=>{player.currentTime=Number(btn.dataset.time); player.play().catch(()=>{}); player.scrollIntoView({block:'center',behavior:'smooth'});};
}
let started=false;
function start(){
 if(started)return;
 started=true;
 try{showModel()}catch(err){$('fallback').hidden=false;$('spin').hidden=true;console.error(err);}
}
new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))start()},{rootMargin:'180px'}).observe($('spin'));
function showModel(){
 const cv=$('spin'), gl=cv.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 unavailable');
 const bytes=unpack('mesh'), d=new DataView(bytes.buffer), len=d.getUint32(12,true);
 const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len))), offset=28+len;
 function raw(i){
   const a=json.accessors[i],v=json.bufferViews[a.bufferView], start=offset+v.byteOffset;
   return bytes.subarray(start,start+v.byteLength);
 }
 function compile(type,src){
   const sh=gl.createShader(type); gl.shaderSource(sh,src); gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
 }
 const program=gl.createProgram();
 gl.attachShader(program,compile(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec4 ao;
 uniform vec3 eye,aim;uniform float aspect,zoom;
 out vec3 P,N;out float A;
 void main(){
  vec3 f=normalize(eye-aim),u=normalize(cross(vec3(0.,1.,0.),f)),v=cross(f,u);
  vec3 p=position-eye;
  float z=-dot(p,f);
  gl_Position=vec4(zoom*dot(p,u)/aspect,zoom*dot(p,v),1.02*z-.10,z);
  P=position;N=normal;A=ao.r;
 }`));
 gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 P,N;in float A;uniform vec3 eye; uniform int mat,style;
 out vec4 color;
 void main(){
  vec3 v=normalize(eye-P),n=normalize(N);
  n=faceforward(n,-v,n);
  vec3 r=reflect(-v,n),l=normalize(vec3(.3,1.,-.42));
  float k=.26+.74*max(.0,dot(n,l));
  float s=pow(max(0.,dot(l,r)),72.);
  float f=pow(1.-max(0.,dot(n,v)),4.);
  vec3 rgb=vec3(1.,.92,.78)*k*A+.09*A+f*.086;
  if(mat==1){
    float sheen=pow(abs(sin(r.x*6.+.8*r.z)),6.);
    rgb=vec3(.75,.77,.8)*(.10+.15*k+.24*r.y*r.y+.31*sheen+.59*s+.19*f);
  }
  if(mat==2)rgb=vec3(.91,.91,.88)*k+.07;
  if(mat==3)rgb=vec3(.116,.034,.013)*(.28+.72*k)*A+.046*f+s*.56+.21*smoothstep(.93,.99,dot(r,normalize(vec3(-1.,1.,.3))));
  if(style==1)rgb=vec3(.64,.56,.45)*k*A;
  color=vec4(pow(max(rgb,vec3(0)),vec3(.47)),1.);
 }`));
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 function bind(raw,target){
  const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,raw,gl.STATIC_DRAW);
 }
 const meshes=json.meshes.map(m=>{
   const obj=m.primitives[0], vao=gl.createVertexArray();gl.bindVertexArray(vao);
   ['POSITION','NORMAL','COLOR_0'].forEach((name,i)=>{
     bind(raw(obj.attributes[name]),gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);
     gl.vertexAttribPointer(i,i==2?4:3,i==2?gl.UNSIGNED_BYTE:gl.FLOAT,i==2,0,0);
   });
   bind(raw(obj.indices),gl.ELEMENT_ARRAY_BUFFER);
   return {vao,count:json.accessors[obj.indices].count};
 });
 const uni=name=>gl.getUniformLocation(program,name);
 let yaw=.68,pitch=.57,scale=1,drag=null;
 function draw(){
  const dpi=Math.min(2,window.devicePixelRatio||1);
  const width=Math.max(1,Math.round(cv.clientWidth*dpi)),height=Math.max(1,Math.round(cv.clientHeight*dpi));
  if(cv.width!=width||cv.height!=height){cv.width=width;cv.height=height;}
  gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  const radius=.68, h=.085;
  gl.uniform3f(uni('aim'),0,h,0);
  gl.uniform3f(uni('eye'),radius*Math.sin(yaw)*Math.cos(pitch),h+radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch));
  gl.uniform1f(uni('aspect'),width/height);
  gl.uniform1f(uni('zoom'),scale*Math.min(3.03*width/height,3.9));
  gl.uniform1i(uni('style'),$('clay').checked?1:0);
  meshes.forEach(({vao,count},i)=>{
    if(i===3&&!$('sauce').checked)return;
    gl.uniform1i(uni('mat'),i);gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  });
 }
 function reset(){yaw=.68;pitch=.57;scale=1;$('zoom').value=100;$('clay').checked=false;$('sauce').checked=true;draw();}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
 cv.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.009;
  pitch=Math.max(.05,Math.min(1.53,drag[3]+(e.clientY-drag[1])*.008));draw();
 };
 cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=()=>drag=null;
 cv.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;e.preventDefault();
  yaw+=e.key==='ArrowLeft'?.13:e.key==='ArrowRight'?-.13:0;
  pitch=Math.max(.05,Math.min(1.53,pitch+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0)));draw();
 };
 $('zoom').oninput=e=>{scale=Number(e.target.value)/100;draw()};
 $('sauce').onchange=$('clay').onchange=draw;
 $('reset').onclick=reset;
 new ResizeObserver(draw).observe(cv);draw();
}
