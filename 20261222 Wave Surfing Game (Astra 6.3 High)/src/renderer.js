// Intersect vertical lines along the camera boom with the whole folding
// surface. The first crossing gives the floor, the next can be the ceiling.
const cameraProfile=Array.from({length:208},(_,i)=>section(i<104?-9+i*.20:11.8+(i-104)*.42));
function clearBoom(foot,eye,t){
  const probe=add(foot,[0,.72,0]);
  let minY=-100,maxY=100;
  for(let i=1;i<=12;i++){
    const f=i/12,x=mix(probe[0],eye[0],f),s=-mix(probe[2],eye[2],f);
    const row=swell(s,t);
    let floor=Infinity,roof=Infinity,top=-Infinity,previous,px;
    for(const col of cameraProfile){
      const cx=row.shift+col.q+col.dx*row.curl;
      if(previous&&(px>x)!==(cx>x)){
        const y=mix(height(previous,row),height(col,row),(x-px)/(cx-px));
        top=max(y,top);
        if(y<floor){roof=floor;floor=y}else roof=min(roof,y);
      }
      previous=col;px=cx;
      if(col.q>8.4&&cx>x)break;
    }
    if(floor===Infinity)continue;
    const margin=.21+f*.28;
    const above=mix(probe[1],eye[1],f)>top+.25&&roof<Infinity;
    const lo=probe[1]+((above?top:floor)+margin-probe[1])/f;
    const hi=above?Infinity:probe[1]+(roof-margin-probe[1])/f;
    if(max(lo,minY)>min(hi,maxY)||lo>eye[1]+2.6||hi<eye[1]-3.2){
      // A falling curtain can completely obstruct a long view. Pull forward.
      return lerp(probe,[eye[0],clamp(eye[1],minY,maxY),eye[2]],max(.18,(i-1.3)/12));
    }
    minY=max(minY,lo);maxY=min(maxY,hi);
  }
  return [eye[0],clamp(eye[1],minY,maxY),eye[2]];
}
class ChaseCamera {
  constructor(){
    this.mode=0;this.eye=null;this.forward=[0,0,-1];this.bank=0;
  }
  update(g,dt,intro,aspect){
    const far=!intro&&this.mode===1, close=!intro&&this.mode===2;
    const p=g.position;
    const row=swell(g.s,g.t);
    const tube=row.curl*smooth(12,8.6,g.q);
    const back=(intro?8.1:far?11.9:close?4.65:7.65)+g.altitude*.4;
    const wall=swell(g.s-back,g.t);
    const xOffset=(intro?.05:far?3.45:close?.63:1.32)-g.dq*.185+.44*sin(.79*g.t)
      +(intro?.39*sin(.45*(g.fluidTime||0)):0);
    const posX=p[0]+xOffset;
    // When deep inside, guide the lens through the tube, clear of the lip.
    const x=mix(posX,wall.shift+5.24,tube*.78);
    const y=p[1]+(intro?2.94:far?4.9:close?1.52:2.71)-g.altitude*.42-(far?2.5:.54)*tube;
    const cam=[x,y,p[2]+back];
    if(!this.eye||dt===0)this.eye=cam;
    this.eye[0]=damp(this.eye[0],x,7.8,dt);
    this.eye[1]=damp(this.eye[1],y,6.7,dt);
    this.eye[2]=cam[2];
    if(!intro)this.eye=clearBoom(p,this.eye,g.t);
    const target=add(p,[intro?-(aspect>1.25?1.68:.37):g.dq*.074,1.24+.19*g.normal[1]+(far&&!intro?.46:0),-.3]);
    const look=unit(sub(target,this.eye));
    const f=dt?1-exp(-dt*11):1;
    this.forward=unit(lerp(this.forward,look,f));
    this.bank=damp(this.bank,g.lean*.057+sin(g.t*1.9)*.004,5,dt);
    this.right=rotate(unit(cross(this.forward,up)),this.forward,this.bank);
    this.up=cross(this.right,this.forward);
    const fov=clamp(55+(g.speed-15)*.7+g.altitude*.44+(close?7:0)+(aspect<1?12:0),51,78);
    const lens=1/Math.tan(fov*PI/360);
    this.lens=[lens/aspect,lens];
  }
}
function pipeline(gl,vs,fs,size,indices){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const u={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const {name}=gl.getActiveUniform(program,i);
    u[name]=gl.getUniformLocation(program,name);
  }
  const vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(let i=0;i<size/3;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,4*size,i*12);
  }
  const ibo=gl.createBuffer();
  function setIndices(data){
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  if(indices)setIndices(indices);
  function bind(cam,t,vertices){
    gl.useProgram(program);gl.bindVertexArray(vao);
    if(vertices){
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
    }
    for(const key of ['eye','right','up','forward'])if(u[key])gl.uniform3fv(u[key],cam[key]);
    gl.uniform2fv(u.lens,cam.lens);
    if(u.time)gl.uniform1f(u.time,t);
    if(u.skyTex)gl.uniform1i(u.skyTex,0);
    if(u.seaTex)gl.uniform1i(u.seaTex,1);
  }
  return {bind,u,setIndices};
}
function makeTexture(gl,unit,image){
  const tex=gl.createTexture(),type=gl.TEXTURE_2D;
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(type,tex);
  if(unit===0)gl.texImage2D(type,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  else gl.texImage2D(type,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(type,gl.TEXTURE_WRAP_S,unit?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(type,gl.TEXTURE_WRAP_T,unit?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.generateMipmap(type);
}
class Renderer {
  constructor(canvas,sky){
    this.canvas=canvas;
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL 2 is unavailable. Open in Chrome or Edge with graphics acceleration enabled.');
    this.camera=new ChaseCamera();
    this.rider=new Rider();
    this.sky=pipeline(gl,skyVS,skyFS,0);
    this.ocean=pipeline(gl,oceanVS,oceanFS,9);
    this.surfer=pipeline(gl,riderVS,riderFS,9);
    this.mist=pipeline(gl,mistVS,mistFS,6);
    const trackIndices=[];
    for(let i=0;i<53;i++)for(let j=0;j<4;j++){
      const k=i*5+j;trackIndices.push(k,k+1,k+5,k+5,k+1,k+6);
    }
    this.track=pipeline(gl,trackVS,trackFS,6,new Uint16Array(trackIndices));
    makeTexture(gl,0,sky);makeTexture(gl,1,waterTexture());
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.quality(1);
  }
  quality(level){
    this.level=level;
    this.mesh=seaMesh([.54,.78,1][level]);
    this.ocean.setIndices(this.mesh.indices);this.resize();
  }
  resize(){
    const scale=min(devicePixelRatio||1,sqrt([520000,1036800,2073600][this.level]/(innerWidth*innerHeight)));
    const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
    this.canvas.width=w;this.canvas.height=h;this.gl.viewport(0,0,w,h);
  }
  draw(game,spray,dt,intro){
    const {gl,camera:cam,mesh,canvas}=this;
    cam.update(game,dt,intro,canvas.width/canvas.height);
    const t=game.fluidTime??game.t;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.ocean.bind(cam,t,mesh.update(game.s,game.t));
    gl.uniform3fv(this.ocean.u.board,game.position);
    gl.uniform3fv(this.ocean.u.boardDir,game.dir);
    gl.uniform1f(this.ocean.u.altitude,game.altitude);
    gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0);
    this.sky.bind(cam,t);gl.drawArrays(gl.TRIANGLES,0,3);
    this.surfer.bind(cam,t,this.rider.update(game));
    gl.uniformMatrix3fv(this.surfer.u.basis,false,this.rider.basis);
    gl.uniform3fv(this.surfer.u.origin,this.rider.origin);
    gl.drawArrays(gl.TRIANGLES,0,this.rider.count);
    spray.build(game,this.level);
    gl.depthMask(false);gl.enable(gl.BLEND);
    if(spray.trackCount>5){
      this.track.bind(cam,t,spray.wake.subarray(0,spray.trackCount*6));
      gl.drawElements(gl.TRIANGLES,(spray.trackCount/5-1)*24,gl.UNSIGNED_SHORT,0);
    }
    this.mist.bind(cam,t,spray.points.subarray(0,spray.pointCount*6));
    gl.uniform1f(this.mist.u.pixels,canvas.height*cam.lens[1]*.5);
    gl.drawArrays(gl.POINTS,0,spray.pointCount);
    gl.disable(gl.BLEND);gl.depthMask(true);
  }
}
