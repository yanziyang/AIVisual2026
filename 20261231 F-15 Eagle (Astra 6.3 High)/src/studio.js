// Guide-only forward renderer. Geometry, pivots and paint come from the film.
// Normals and ambient occlusion are packed by the assembler to avoid re-baking.
const partName = document.querySelector('#angle');
const statusLabel = document.querySelector('#model-info');
const vsStudio=`
layout(location=0)in vec3 p;
layout(location=1)in vec4 normal;
layout(location=2)in vec4 meta;
layout(location=3)in vec2 coord;
uniform mat4 vp,part[13];
out vec3 P,N;out vec2 uv;out float occlusion;flat out int material,index,mirror;
void main(){
 index=int(meta.y+.5);material=int(meta.x+.5);mirror=int(meta.z+.5);
 mat4 model=part[index];P=(model*vec4(p,1.)).xyz;
 N=mat3(model)*normal.xyz;uv=coord;occlusion=normal.w;
 gl_Position=vp*vec4(P,1.);
}`;
const fsStudio=`
in vec3 P,N;in vec2 uv;in float occlusion;flat in int material,index,mirror;
uniform vec3 eye;uniform sampler2D top,bot,side;
uniform float mode,wire;
out vec4 c;
void main(){
 vec3 v=normalize(eye-P),n=normalize(N);
 if(dot(v,n)<0.)n=-n;
 vec3 r=reflect(-v,n),l=normalize(vec3(-.64,.84,.36));
 float f=pow(1.-abs(dot(n,v)),3.);
 vec3 base=vec3(.095,.127,.175);
 int m=material;
 if(m<3){
    vec2 q=uv/vec2(19.6,7.2);
    vec4 b=m==0?texture(top,q):m==1?texture(bot,q):texture(side,q);
    float mark=b.b;
    if((m==0&&P.x<0.)||(m==1&&P.x>0.))mark=0.;
    if(m==2&&uv.y>3.2&&((P.x<0.)!=(mirror==1)))mark=texture(side,vec2((30.6-uv.x)/19.6,q.y)).b;
    if(m==2&&uv.y<3.2&&P.x<0.&&abs(uv.x-7.72)<.6)mark=texture(side,vec2((15.44-uv.x)/19.6,q.y)).b;
    base=vec3(.52,.62,.71)*b.g*b.g*(.23+.77*b.r)*(1.-.83*mark);
    if(m==2&&uv.y>6.065&&uv.y<6.41&&uv.x<17.6)base=vec3(.66,.027,.012);
 }
 if(m==5||m==6||m==14)base*=.18;
 if(m==16||m==17||m==13)base=vec3(.056,.046,.041)*(.88+.12*cos(uv.y*6.28));
 if(m==10||m==11)base=vec3(.53,.58,.61);
 float diff=max(0.,dot(n,l));
 vec3 light=vec3(.28,.38,.48)*(.88+.62*n.y)+vec3(1.7,1.58,1.40)*diff;
 vec3 x=light*base*(.14+.86*occlusion*occlusion);
 x+=vec3(.19,.34,.56)*max(0.,r.y)*f+.25*pow(max(0.,dot(l,r)),22.);
 x+=vec3(.42,.19,.09)*pow(max(0.,dot(r,normalize(vec3(.34,.52,-1.)))),10.);
 if(m==3){
    x=mix(vec3(.018,.027,.043),vec3(.14,.24,.39),smoothstep(.05,.33,r.y));
    x+=vec3(.95,.61,.31)*pow(max(0.,dot(r,l)),10.);
    x+=vec3(.28,.36,.48)*smoothstep(.8,.85,r.y);
 }
 if(m==15)x=P.x>0.?vec3(1.,.02,.01):vec3(.04,1.,.37);
 if(mode>1.5){
   x=light*vec3(.14,.18,.22)*occlusion;
   if(index>0&&index<=8)x=mix(vec3(.38,.022,.01),vec3(1.5,.16,.018),diff*.8+.2);
 }
 if(mode>.5&&mode<1.5)x=wire>.5?vec3(.23,.56,.68):vec3(.014,.024,.041);
 c=vec4(pow(x/(.87+x),vec3(.46)),1.);
}`;
async function openStudio(){
 await buildEagle();
 paintJets();
 const jet=HULLS.eagle,mat=program(vsStudio,fsStudio);
 gl.bindVertexArray(jet.vao);
 jet.indexBuffer=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
 const triangles=window.MESH.I,lines=new Uint32Array(triangles.length*2);
 for(let i=0;i<triangles.length;i+=3){
   const [a,b,c]=triangles.subarray(i,i+3);
   lines.set([a,b,b,c,c,a],2*i);
 }
 jet.edges=gl.createBuffer();
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,jet.edges);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,lines,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,jet.indexBuffer);
 delete window.MESH;
 let az=-1.13,alt=.44,distance=30,mode=0,cursor=null,rotating=false,queued=false,last=0;
 const neutral=document.querySelector('#neutral'),bank=document.querySelector('#bank'),spin=document.querySelector('#spin');
 const viewport=canvas.parentElement;
 let visible=true;
 function schedule(){
   if(!queued&&visible){queued=true;requestAnimationFrame(draw)}
 }
 function draw(t){
   queued=false;
   if(!visible)return;
   if(rotating){az+=Math.min(50,t-last)*.00027;schedule()}
   last=t;
   const w=viewport.clientWidth,h=viewport.clientHeight,ratio=Math.min(devicePixelRatio,2);
   if(!w||!h)return;
   if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
     canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
   }
   const eye=[sin(az)*cos(alt)*distance,sin(alt)*distance,cos(az)*cos(alt)*distance];
   const forward=nrm(sub([0,.27,0],eye)),right=nrm(cross(forward,[0,1,0])),up=cross(right,forward);
   const extent=.41*Math.max(1,1.55*h/w),q=extent*h/w;
   const vp=M4.mul(M4.frustum(-extent,extent,-q,q,1,130),M4.view(eye,right,up,forward));
   const theta=Number(bank.value)*PI/180;
   const part=new Float32Array(16*13);
   jet.parts({ail:theta,elev:-.46*theta,rud:.64*theta}).forEach((m,i)=>part.set(m,16*i));
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
   gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   use(mat,{vp,part,eye,top:PAINT.rt,bot:PAINT.rb,side:PAINT.rs,mode,wire:0});
   if(mode===1){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1)}
   jet.draw(false);jet.draw(true);
   if(mode===1){
     gl.disable(gl.POLYGON_OFFSET_FILL);use(mat,{wire:1});
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,jet.edges);
     gl.drawElements(gl.LINES,jet.tris*6,gl.UNSIGNED_INT,0);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,jet.indexBuffer)
   }
   partName.textContent=(bank.value>0?'+':'')+bank.value+'°';
 }
 const stop=()=>{rotating=false;spin.setAttribute('aria-pressed','false');spin.textContent='Orbit'};
 canvas.addEventListener('pointerdown',e=>{
   stop();canvas.setPointerCapture(e.pointerId);cursor=[e.clientX,e.clientY]
 });
 canvas.addEventListener('pointermove',e=>{
   if(!cursor)return;
   az-=(e.clientX-cursor[0])*.009;alt=clamp(alt+(e.clientY-cursor[1])*.008,-1.569,1.569);
   cursor=[e.clientX,e.clientY];schedule()
 });
 canvas.addEventListener('lostpointercapture',()=>{cursor=null});
 canvas.addEventListener('keydown',e=>{
   if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
   stop();e.preventDefault();az+=(e.key==='ArrowLeft')*.1-(e.key==='ArrowRight')*.1;
   alt=clamp(alt+.10*((e.key==='ArrowUp')-(e.key==='ArrowDown')),-1.569,1.569);schedule()
 });
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
   mode=Number(b.dataset.mode);
   document.querySelectorAll('[data-mode]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));
   if(mode===2&&!Number(bank.value))bank.value=16;
   if(mode===0)bank.value=0;
   schedule()
 };
 bank.oninput=schedule;
 spin.onclick=()=>{if(rotating)stop();else{rotating=true;spin.textContent='Pause';spin.setAttribute('aria-pressed','true');schedule()}};
 for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>{
   stop();[az,alt,distance]=el.dataset.view.split(',').map(Number);
   if(el===neutral){bank.value=0;document.querySelector('[data-mode="0"]').click()}
   schedule()
 };
 new ResizeObserver(schedule).observe(viewport);
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule()}).observe(viewport);
 statusLabel.textContent='Drag to turn  /  Arrow keys to rotate';
 viewport.classList.add('ready');schedule()
}
openStudio().catch(e=>{statusLabel.textContent='3D unavailable. The airframe still is shown.';console.warn(e)})
