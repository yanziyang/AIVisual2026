// WebGL 2 inspection view. Draws the production buffers, with simplified studio lighting.
async function inspectDrone() {
 const canvas=document.querySelector('#model'),box=document.querySelector('#assembly'),ctrl=document.querySelector('#tools');
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!gl)throw Error("WebGL 2 unavailable");
 const vert=`#version 300 es
 precision highp float;
 layout(location=0)in vec3 p;
 layout(location=1)in vec3 normal;
 layout(location=2)in vec3 tint;
 layout(location=3)in vec4 params;
 layout(location=4)in vec2 texcoord;
 uniform mat3 view;
 uniform vec3 offset;
 uniform float scale;
 uniform float aspect;
 out vec3 P,N,A,local;
 out vec4 props;
 out vec2 uv;
 void main(){
    vec3 pos=p+offset;
    P=view*pos;N=view*normal;A=tint;props=params;local=p;uv=texcoord;
    float h=3.9-P.z;
    gl_Position=vec4(P.x*scale/aspect,P.y*scale,-P.z,h);
 }`;
 const frag=`#version 300 es
 precision highp float;
 in vec3 P,N,A,local;in vec4 props;in vec2 uv;
 out vec4 result;
 uniform sampler2D printmap;
 float sq(float x){return x*x;}
 vec3 panel(vec3 r,vec3 l,vec3 tint,float rough){
    float k=1.-clamp(dot(r,normalize(l)),0.,1.);
    return tint*(exp(-k/(.005+rough*rough*.4))+.06*exp(-k/.5));
 }
 void main(){
    float rough=props.x,metal=props.y,emit=props.z;
    int mode=int(props.w+.5);
    vec3 v=normalize(vec3(0,0,3.9)-P);
    vec3 n=normalize(N);if(dot(v,n)<0.)n=-n;
    vec3 r=reflect(-v,n);
    vec3 base=A;
    if(mode>=10){
        float k=float(mode-10);
        vec4 decal=texture(printmap,(vec2(mod(k,4.),3.-floor(k*.25))+uv)*.25);
        if(decal.a<.5)discard;
        base=pow(decal.rgb,vec3(2.2));
    }
    vec3 key=normalize(vec3(.5,.82,.4));
    vec3 spec=panel(r,key,vec3(3.5,2.67,1.72),rough)+panel(r,vec3(-1.,.55,-.9),vec3(1.6,3.1,4.8),rough);
    spec+=vec3(.65,1.5,2.)*smoothstep(.91,.966,abs(r.x))*(1.-smoothstep(.45,.49,abs(r.y)));
    spec+=vec3(1.48,1.05,.81)*exp(-sq((r.y-.51)/(.035+rough*.14)));
    float k=max(dot(n,key),0.);
    vec3 lit=base*emit;
    if(mode==3){
       float a=length(vec2((abs(local.x)-.125),local.z-.024))/.05;
       lit=vec3(.28,.92,1.)*(2.8*smoothstep(.28,.36,a)*(1.-smoothstep(.48,.54,a))+.76*(1.-smoothstep(.015,.04,abs(a-.66))));
    }
    if(mode==4){
        vec2 a=(uv-.5)*vec2(1.9,1.);
        lit=vec3(.41,1.7,2.2)*(1.-smoothstep(.046,.072,abs(a.y+.118-a.x*a.x*.78)))*(1.-step(.52,abs(a.x)));
    }
    vec3 ambient=mix(vec3(.167,.142,.181),vec3(.59,.73,.97),n.y*.5+.5);
    vec3 rgb=base*(1.-.86*metal)*(ambient+vec3(1.01,.67,.43)*k);
    float edge=pow(1.-max(0.,dot(v,n)),4.);
    rgb+=spec*mix(mix(vec3(.065),base,metal),vec3(.84),edge)*(1.-.6*rough);
    rgb+=vec3(.17,.32,.57)*edge+lit;
    rgb=rgb*(2.51*rgb+.03)/(rgb*(2.43*rgb+.59)+.14);
    result=vec4(pow(max(rgb,vec3(.0025)),vec3(.47)),1.);
 }`;
 const p=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(p,s);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);
 const loc=x=>gl.getUniformLocation(p,x);
 const img=new Image();img.src='data:image/png;base64,@@ATLAS@@';await img.decode();
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
 gl.enable(gl.DEPTH_TEST);
 const bytes=Uint8Array.from(atob(document.querySelector('#geometry').textContent.trim()),c=>c.charCodeAt(0));
 const packed=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
 const data=await new Response(packed).arrayBuffer();
 const pieces=@@PARTS@@;
 for(const m of pieces){
    m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);
    for(const [type,buf] of [[gl.ARRAY_BUFFER,new Float32Array(data,m.start,m.n*15)],[gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(data,m.index,m.count)]]){
        gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,buf,gl.STATIC_DRAW);
    }
    for(const [attr,size,offset] of [[0,3,0],[1,3,3],[2,3,8],[3,4,11],[4,2,6]]){
        gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,size,gl.FLOAT,false,60,offset*4);
    }
 }
 const slider=document.querySelector('#spread');
 let yaw=.47,tilt=.234,drag=null;
 function draw(){
    const dpi=Math.min(2,window.devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){
        canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    }
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(tilt),b=Math.sin(tilt);
    gl.uniformMatrix3fv(loc('view'),false,[-c,-b*s,a*s,s,-b*c,a*c,0,a,b]);
    const x=slider.value/100;
    gl.uniform1f(loc('aspect'),w/h);
    gl.uniform1f(loc('scale'),Math.min(w/h*4.18/(1+.36*x),7.48/(1+.63*x)));
    for(const m of pieces){
       gl.uniform3f(loc('offset'),m.delta[0]*x,0,m.delta[1]*x);
       gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);
    }
 }
 function move(dx,dy){yaw+=dx;tilt=Math.max(-1.51,Math.min(1.51,tilt+dy));draw()}
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;move((drag[0]-e.clientX)*.012,(e.clientY-drag[1])*.01);drag=[e.clientX,e.clientY]};
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 canvas.onkeydown=e=>{if(e.key.startsWith("Arrow")){e.preventDefault();move(e.key==="ArrowLeft"?-.16:e.key==="ArrowRight"?.16:0,e.key==="ArrowUp"?.12:e.key==="ArrowDown"?-.12:0)}};
 document.querySelector('#reset').onclick=()=>{yaw=.47;tilt=.234;slider.value=0;draw()};
 document.querySelector('#reverse').onclick=()=>move(Math.PI,0);
 slider.oninput=draw;
 ctrl.hidden=false;box.classList.add("ready");
 new ResizeObserver(draw).observe(canvas);draw();
}
inspectDrone().catch(()=>{document.querySelector('#assembly').classList.remove('ready');document.querySelector('#tools').hidden=true;document.querySelector('#instruction').textContent='Film still • Basic view';});
