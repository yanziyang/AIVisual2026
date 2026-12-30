async function inspectCar(){
 const canvas=document.getElementById("viewport"), gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
 if(!gl||!window.DecompressionStream)throw new Error('WebGL 2 and gzip decompression are required');
 const compressed=Uint8Array.from(atob(document.getElementById("shell").textContent),c=>c.charCodeAt(0));
 const data=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const [vertices,count]=new Uint32Array(data,0,2);
 const program=gl.createProgram();
 const vs=`#version 300 es
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 col;
 layout(location=3) in float mat;
 uniform vec2 size,rot;
 uniform float zoom;
 out vec3 n,v,c;
 flat out float m;
 void main(){
    vec3 front=vec3(sin(rot.x)*cos(rot.y),sin(rot.y),cos(rot.x)*cos(rot.y));
    vec3 right=normalize(cross(vec3(0,1,0),front));
    mat3 R=transpose(mat3(right,cross(front,right),front));
    vec3 p=R*(pos*.0001-vec3(0,.17,0));
    float d=max(7.4,4.1*size.x/size.y);
    v=vec3(0,0,d)-p;
    float f=min(.65,.289*size.x/size.y)*d*zoom;
    gl_Position=vec4(p.xy*f*vec2(size.y/size.x,1),-p.z*.61,v.z);
    n=R*normal;c=col;m=mat;
 }`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 n,v,c;
 flat in float m;
 uniform int mode;
 out vec4 color;
 float strip(float x,float w){return exp(-x*x/w);}
 void main(){
    vec3 N=normalize(n),V=normalize(v);if(dot(N,V)<0.)N=-N;
    vec3 r=reflect(-V,N);
    float f=pow(1.-abs(dot(N,V)),3.);
    float d=max(dot(N,normalize(vec3(-.5,.9,.4))),0.);
    vec3 base=c*(.12+.64*d);
    vec3 env=vec3(.06,.12,.17)*(.6+r.y*.35)+vec3(.72,.9,1.)*strip(r.y-.59,.014)
          +vec3(1.,.48,.24)*strip(r.x+.84,.0012)
          +vec3(.43,.76,1.)*strip(r.x-.71,.0038)
          +vec3(.75,.94,1.)*strip(r.y+.44,.00071);
    vec3 b=base+env*(.31+f*.68);
    if(m==7.) b=base+env*(.075+f*.9);
    if(m==9.) b=vec3(4.,.022,.004);
    if(m==10.||m==2.) b=vec3(.37,2.,3.);
    if(mode==1) b=vec3(.74,.82,.86)*(.08+.78*d+.24*f+.09*N.y);
    if(mode==2)b=vec3(.18,.66,.85)*(.22+.74*f+.32*d);
    color=vec4(pow(clamp(b,0.,1.),vec3(.53)),1.);
 }`;
 for(const [src,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(program,sh);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 function buffer(target,data){gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW)}
 buffer(gl.ARRAY_BUFFER,new Uint8Array(data,8,vertices*16));
 for(const [i,n,type,norm,off] of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,3,gl.UNSIGNED_BYTE,true,9],[3,1,gl.UNSIGNED_BYTE,false,12]]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,16,off);
 }
 const ids=new Uint32Array(data,8+vertices*16,count),tri=gl.createBuffer(),lines=gl.createBuffer();
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,tri);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
 const edges=new Uint32Array(count*2);
 for(let i=0;i<count;i+=3){let a=ids[i],b=ids[i+1],c=ids[i+2];edges.set([a,b,b,c,c,a],i*2)}
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lines);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,edges,gl.STATIC_DRAW);
 gl.enable(gl.DEPTH_TEST);
 const loc=s=>gl.getUniformLocation(program,s);
 let yaw=1.04,pitch=.236,mode=0,drag=null;
 const zoom=document.getElementById('zoom');
 function paint(){
   const ratio=Math.min(2,devicePixelRatio),width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
   if(!width||!height)return;
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   gl.viewport(0,0,width,height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
   gl.uniform2f(loc("size"),width,height);gl.uniform2f(loc("rot"),yaw,pitch);
   gl.uniform1i(loc("mode"),mode);gl.uniform1f(loc("zoom"),Number(zoom.value));
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mode===2?lines:tri);
   gl.drawElements(mode===2?gl.LINES:gl.TRIANGLES,mode===2?count*2:count,gl.UNSIGNED_INT,0);
 }
 function move(x,y){yaw+=x;pitch=Math.min(1.54,Math.max(-1.54,pitch+y));paint()}
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;move((drag[0]-e.clientX)*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY]};
 canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null;
 canvas.onkeydown=e=>{const u={ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowLeft:[.1,0],ArrowRight:[-.1,0]}[e.key];if(u){e.preventDefault();move(...u)}};
 zoom.oninput=paint;
 document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{mode=+el.dataset.mode;document.querySelectorAll('[data-mode]').forEach(e=>e.setAttribute('aria-pressed',String(e===el)));paint()});
 document.getElementById('reset').onclick=()=>{yaw=1.04;pitch=.236;zoom.value=1;paint()};
 new ResizeObserver(paint).observe(canvas);paint();
 document.getElementById('studio').classList.add('loaded');
}
inspectCar().catch(e=>{document.getElementById("hint").textContent="The interactive model requires WebGL 2 and a browser with gzip support. Showing a film still.";document.getElementById('studioTools').hidden=true;console.warn(e)})
