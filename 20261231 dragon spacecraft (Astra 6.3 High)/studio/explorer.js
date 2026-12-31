async function buildViewer(){
 const c=document.getElementById('model');
 const gl=c.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!gl||!window.DecompressionStream)throw Error('WebGL 2 or gzip support unavailable');
 const packed=Uint8Array.from(atob(document.getElementById('mesh').textContent.trim()),x=>x.charCodeAt(0));
 const raw=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 const program=gl.createProgram();
 function shader(kind,s){
  const h=gl.createShader(kind);
  gl.shaderSource(h,s);gl.compileShader(h);
  if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));
  gl.attachShader(program,h);
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 uv;
 layout(location=3) in vec3 color;
 layout(location=4) in vec2 material;
 layout(location=5) in float kind;
 uniform vec3 rightDir, upDir, cameraDir;
 uniform float offsetX, centerX, aspect, span;
 out vec2 tex,mat;
 out vec3 N,col,P;
 flat out int k;
 void main(){
  vec3 p=position/4000.+vec3(offsetX-centerX,-.32,0.);
  P=p;N=normal;col=color;tex=uv/16000.;mat=material;k=int(kind);
  gl_Position=vec4(2.*dot(rightDir,p)/span,2.*dot(upDir,p)*aspect/span,-dot(cameraDir,p)/18.,1.);
 }`);
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 tex,mat;
 in vec3 N,col,P;
 flat in int k;
 uniform sampler2D hull;
 uniform vec3 cameraDir;
 uniform bool lines;
 out vec4 outputColor;
 float grid(float z){
  float w=max(.001,fwidth(z));
  return (1.-smoothstep(.018-w*.4,.018+w*.4,abs(fract(z+.5)-.5)))*(1.-smoothstep(.16,.56,w));
 }
 void main(){
  vec3 n=normalize(N);
  if(dot(n,cameraDir)<0.)n=-n;
  vec3 L=normalize(vec3(-.38,.74,.55)),H=normalize(cameraDir+L);
  vec3 a=k==1?texture(hull,tex).rgb:col;
  if(k==2)a+=vec3(.26,.26,.34)*(grid(tex.x*160.)+grid(tex.y*38.));
  float x=max(0.,dot(n,L)),f=pow(1.-max(0.,dot(n,cameraDir)),3.);
  float s=pow(max(0.,dot(H,n)),mix(250.,10.,mat.y))*mix(.08,.94,mat.x);
  vec3 lit=a*(.23+vec3(.92,.88,.83)*x+vec3(.09,.22,.41)*max(0.,-n.y))+s+f*vec3(.12,.18,.22);
  if(k==4)lit+=vec3(.035,.15,.27)*smoothstep(.0,.8,-reflect(-cameraDir,n).y);
  if(k==5)lit=vec3(.7,.97,1.);
  if(lines)lit=mix(vec3(.063,.16,.23),vec3(.37,.88,1.),.3+.6*x);
  outputColor=vec4(lit,1.);
 }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const img=new Image();
 img.src='data:image/png;base64,@@PAINT@@';await img.decode();
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
 gl.generateMipmap(gl.TEXTURE_2D);
 const items=[];let off=0;
 for(let j=0;j<3;j++){
  const [nv,ni]=new Uint32Array(raw,off,2);off+=8;
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(raw,off,nv*20),gl.STATIC_DRAW);off+=nv*20;
  [[3,gl.SHORT,false,0],[3,gl.BYTE,true,6],[2,gl.SHORT,false,10],[3,gl.UNSIGNED_BYTE,true,14],[2,gl.UNSIGNED_BYTE,true,17],[1,gl.UNSIGNED_BYTE,false,19]].forEach(([dim,type,norm,offset],i)=>{
   gl.vertexAttribPointer(i,dim,type,norm,20,offset);gl.enableVertexAttribArray(i);
  });
  const triangles=new Uint32Array(raw,off,ni);off+=ni*4;
  const edges=new Uint32Array(ni*2);
  for(let i=0;i<ni;i++){edges[2*i]=triangles[i];edges[2*i+1]=triangles[i%3===2?i-2:i+1]}
  const elem=data=>{const buffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data,gl.STATIC_DRAW);return buffer};
  items.push({vao,ni,tri:elem(triangles),edge:elem(edges)});
 }
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 let yaw=-.33,pitch=.25,zoom=1,wire=false,gap=1.8;
 const loc=x=>gl.getUniformLocation(program,x);
 function draw(){
  const dpi=Math.min(2,devicePixelRatio||1),w=Math.round(c.clientWidth*dpi),h=Math.round(c.clientHeight*dpi);
  if(!w||!h)return;
  if(w!==c.width||h!==c.height){c.width=w;c.height=h}
  gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const s=Math.sin(yaw),q=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
  gl.uniform3f(loc('cameraDir'),s*b,a,q*b);
  gl.uniform3f(loc('rightDir'),q,0,-s);
  gl.uniform3f(loc('upDir'),-a*s,b,-a*q);
  gl.uniform1f(loc('centerX'),2.25+gap*.5);
  gl.uniform1f(loc('aspect'),w/h);
  gl.uniform1f(loc('span'),Math.max(11.4+gap,6.55*w/h)/zoom);
  gl.uniform1i(loc('lines'),Number(wire));
  for(let i=0;i<3;i++){
   const part=items[i];gl.bindVertexArray(part.vao);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,wire?part.edge:part.tri);
   gl.uniform1f(loc('offsetX'),i?gap:0);
   gl.drawElements(wire?gl.LINES:gl.TRIANGLES,part.ni*(wire?2:1),gl.UNSIGNED_INT,0);
  }
 }
 const input=document.getElementById('gap'),output=document.getElementById('meters');
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function update(){gap=+input.value;output.textContent=gap===0?'Contact':gap.toFixed(2)+' m';draw()}
 input.oninput=update;
 document.getElementById('wire').onclick=function(){wire=!wire;this.setAttribute('aria-pressed',String(wire));draw()};
 document.getElementById('reset').onclick=()=>{yaw=-.33;pitch=.25;zoom=1;input.value='1.8';wire=false;document.getElementById('wire').setAttribute('aria-pressed','false');update()};
 document.getElementById('closer').onclick=()=>{zoom=Math.min(2.8,zoom*1.2);draw()};
 document.getElementById('farther').onclick=()=>{zoom=Math.max(.7,zoom/1.2);draw()};
 let start=null;
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,yaw,pitch]};
 c.onpointermove=e=>{if(!start)return;yaw=start[2]-(e.clientX-start[0])*.009;pitch=clamp(start[3]+(e.clientY-start[1])*.008,-1.5,1.5);draw()};
 c.onlostpointercapture=()=>start=null;
 c.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();
  yaw+=e.key==='ArrowRight'?-.12:e.key==='ArrowLeft'?.12:0;
  pitch=clamp(pitch+(e.key==='ArrowDown'?-.1:e.key==='ArrowUp'?.1:0),-1.5,1.5);draw()
 };
 new ResizeObserver(draw).observe(c);
 update();
 document.querySelector('.viewer').classList.add('ready');
}
buildViewer().catch(e=>{
 console.warn(e.message);
 document.getElementById('hint').textContent='Static view · The interactive model needs WebGL 2 and gzip support.';
 document.getElementById('controls').hidden=true;
});
