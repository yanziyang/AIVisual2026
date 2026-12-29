async function start(){
 const el=id=>document.getElementById(id), c=el('model'), g=c.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!g||!window.DecompressionStream)throw Error('WebGL 2 or gzip support unavailable');
 const data=Uint8Array.from(atob(el('binary').textContent.trim()),c=>c.charCodeAt(0));
 const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const [n,count,nBones,nFrames]=new Uint32Array(raw,0,4), p=g.createProgram();
 function attach(type,src){
  const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s);
 }
 attach(g.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0)in vec3 point;
 layout(location=1)in vec3 normal;
 layout(location=2)in vec3 base;
 layout(location=3)in vec4 parts;
 uniform highp sampler2D rig;
 uniform vec4 orbit;
 uniform float zoom;
 out vec3 N,C,V,W;
 void main(){
   int id=int(parts.w);
   vec4 a=texelFetch(rig,ivec2(0,id),0),b=texelFetch(rig,ivec2(1,id),0),c=texelFetch(rig,ivec2(2,id),0);
   vec4 q=vec4(point/8192.,1.);
   vec3 pos=vec3(dot(q,a),dot(q,b),dot(q,c))-vec3(.01,0.,1.586);
   mat3 R=transpose(mat3(a.xyz,b.xyz,c.xyz));
   N=normalize(R*(normal/max(vec3(.00001),vec3(dot(R[0],R[0]),dot(R[1],R[1]),dot(R[2],R[2])))));
   C=base;W=parts.xyz;
   vec3 d=vec3(sin(orbit.x)*cos(orbit.y),-cos(orbit.x)*cos(orbit.y),sin(orbit.y));
   vec3 r=vec3(cos(orbit.x),sin(orbit.x),0.);vec3 u=cross(d,r);
   V=d*8.-pos;
   float z=dot(d,V);
   gl_Position=vec4(dot(r,pos)*zoom/orbit.z,dot(u,pos)*zoom,z*1.02-.42,z);
 }`);
 attach(g.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 N,C,V,W;
 uniform int mode;
 out vec4 col;
 void main(){
   vec3 n=normalize(N),v=normalize(V);if(dot(n,v)<0.)n=-n;
   vec3 L=normalize(vec3(-.59,-.62,.85));
   float k=max(0.,dot(n,L)),rim=pow(1.-max(dot(v,n),0.),3.);
   vec3 base=mode==1?vec3(.9,.82,.72):C;
   vec3 b=base*(vec3(.59,.63,.695)+.341*k+.136*n.z);
   b+=rim*vec3(.11,.122,.143);
   if(mode==0)b+=vec3(.19+W.y*.001)*pow(max(dot(n,normalize(v+L)),0.),83.-W.x*.244);
   if(mode==2)b=mix(vec3(.025,.15,.18),vec3(.034,.576,.587),k);
   col=vec4(b,1.);
 }`);
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.useProgram(p);
 const buffer=(kind,data)=>{const b=g.createBuffer();g.bindBuffer(kind,b);g.bufferData(kind,data,g.STATIC_DRAW);return b};
 buffer(g.ARRAY_BUFFER,new Uint8Array(raw,16,n*16));
 const attr=(i,num,type,norm,off)=>{g.vertexAttribPointer(i,num,type,norm,16,off);g.enableVertexAttribArray(i)};
 attr(0,3,g.SHORT,false,0);attr(1,3,g.BYTE,true,6);attr(2,3,g.UNSIGNED_BYTE,true,9);attr(3,4,g.UNSIGNED_BYTE,false,12);
 const idx=new Uint32Array(raw,16+n*16,count), triangles=buffer(g.ELEMENT_ARRAY_BUFFER,idx);
 const edges=new Uint32Array(count*2);
 for(let i=0;i<count;i+=3)edges.set([idx[i],idx[i+1],idx[i+1],idx[i+2],idx[i+2],idx[i]],2*i);
 const wire=buffer(g.ELEMENT_ARRAY_BUFFER,edges);
 const poses=new Int16Array(raw,16+n*16+count*4),stride=nBones*12;
 const rig=g.createTexture();g.bindTexture(g.TEXTURE_2D,rig);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,3,nBones,0,g.RGBA,g.FLOAT,null);
 const uni=k=>g.getUniformLocation(p,k),orbit=uni('orbit'),zoom=uni('zoom'),mode=uni('mode');
 let ax=.37,ay=.135,scale=1,shade=0,frame=107,drag=null,timer=0,started=0,baseFrame=0;
 g.enable(g.DEPTH_TEST);g.clearColor(0,0,0,0);
 function draw(){
  const d=Math.min(1.8,devicePixelRatio||1),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);
  if(w===0||h===0)return;
  if(w!==c.width||h!==c.height){c.width=w;c.height=h}
  g.viewport(0,0,w,h);
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.texSubImage2D(g.TEXTURE_2D,0,0,0,3,nBones,g.RGBA,g.FLOAT,Float32Array.from(poses.subarray(frame*stride,frame*stride+stride),v=>v/4096));
  g.uniform4f(orbit,ax,ay,w/h,0);g.uniform1f(zoom,scale*Math.min(3.77,2.826*w/h));
  g.uniform1i(mode,shade===2?1:shade);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,triangles);
  if(shade===2){g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1,1)}
  g.drawElements(g.TRIANGLES,count,g.UNSIGNED_INT,0);
  if(shade===2){
    g.disable(g.POLYGON_OFFSET_FILL);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,wire);g.uniform1i(mode,2);g.drawElements(g.LINES,edges.length,g.UNSIGNED_INT,0)
  }
  el('pose').value=frame;
  el('frame').textContent='F '+String(frame).padStart(3,'0')+' / 767';
 }
 const stop=()=>{cancelAnimationFrame(timer);timer=0;el('animate').textContent='Play poses';el('animate').setAttribute('aria-pressed','false')};
 el('animate').onclick=()=>{
   if(timer){stop();return}started=performance.now();baseFrame=frame;
   el('animate').textContent='Pause';el('animate').setAttribute('aria-pressed','true');
   function tick(t){let f=baseFrame+Math.max(0,Math.floor((t-started)*.024));if(f>=nFrames){stop();frame=0;draw();return}
     if(f!==frame){frame=f;draw()}timer=requestAnimationFrame(tick)}
   timer=requestAnimationFrame(tick)
 };
 el('pose').oninput=e=>{stop();frame=+e.target.value;draw()};
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
   shade=+b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(a=>a.setAttribute('aria-pressed',a===b?'true':'false'));draw()
 });
 document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>{
   stop();frame=+b.dataset.pose;ax=+b.dataset.angle;ay=.132;scale=1;draw()
 });
 c.onpointerdown=e=>{drag=[e.clientX,e.clientY,ax,ay];c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(!drag)return;ax=drag[2]-(e.clientX-drag[0])*.009;ay=Math.min(1.4,Math.max(-1.34,drag[3]+(e.clientY-drag[1])*.009));draw()};
 c.onlostpointercapture=()=>drag=null;
 c.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();ax+=e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0;ay=Math.min(1.4,Math.max(-1.34,ay+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)));draw()};
 el('plus').onclick=()=>{scale=Math.min(2.7,scale*1.2);draw()};el('minus').onclick=()=>{scale=Math.max(.61,scale/1.2);draw()};
 el('home').onclick=()=>{scale=1;ax=.37;ay=.135;draw()};
 new ResizeObserver(draw).observe(c);draw();el('loading').hidden=true;
 c.closest('.viewport').classList.add('ready');
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
}
start().catch(e=>{console.error(e);document.getElementById('loading').textContent='To rotate this model, open the guide in a browser with WebGL 2 and gzip support.'});

