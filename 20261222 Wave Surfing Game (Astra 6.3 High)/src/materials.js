// Seamless noise in four channels: water slope, cloud density and bubble edges.
function waterTexture(){
  const rand=rng(4920), N=512, img=new Uint8Array(N*N*4);
  const field=new Float32Array(N*N),slope=new Float32Array(N*N);
  for(let k=0;k<7;k++){
    let n=4<<k,grid=Float32Array.from({length:n*n},()=>rand()-.5);
    for(let y=0,i=0;y<N;y++){
      const v=y*n/N|0,b=smooth(0,1,y*n/N-v),v1=((v+1)%n)*n,v0=v*n;
      for(let x=0;x<N;x++,i++){
        const u=x*n/N|0,a=smooth(0,1,x*n/N-u),u1=(u+1)%n;
        const f=mix(mix(grid[v0+u],grid[v0+u1],a),mix(grid[v1+u],grid[v1+u1],a),b);
        field[i]+=f*(.68**k)*.67;
        slope[i]+=f*(.59**k);
      }
    }
  }
  const n=22,cells=Float32Array.from({length:n*n*2},rand);
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){
    const dx=slope[y*N+(x+1)%N]-slope[y*N+(x+N-1)%N];
    const dy=slope[((y+1)%N)*N+x]-slope[((y+N-1)%N)*N+x];
    const u=x*n/N+field[i]*1.2,v=y*n/N+field[(i+17995)%(N*N)]*1.2;
    let a=10,b=10;
    for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let l=Math.floor(u)-1;l<=Math.floor(u)+1;l++){
      const idx=2*(((j+n)%n)*n+(l+n)%n);
      const d=(u-l-cells[idx])**2+(v-j-cells[idx+1])**2;
      if(d<a){b=a;a=d}else if(d<b)b=d;
    }
    img[4*i]=clamp(.5+dx*5)*255; img[4*i+1]=clamp(.5+dy*5)*255;
    img[4*i+2]=clamp(.5+field[i])*255; img[4*i+3]=clamp(1-3*(sqrt(b)-sqrt(a)))*255;
  }
  return img;
}

const common=`#version 300 es
precision highp float;
uniform vec3 eye,forward,right,up;
uniform vec2 lens;
uniform float time;
uniform sampler2D skyTex,seaTex;
const vec3 sun=vec3(.280,.197,-.9395);
const vec3 gold=vec3(1.,.795,.50);
vec4 project(vec3 p){
  vec3 d=p-eye;
  float w=dot(d,forward);
  return vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,w*1.00008-.12,w);
}
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 envUV(vec3 v){
  float a=atan(v.x,-v.z);
  // The sides of the panorama fold around behind the camera.
  float u=1.-abs(mod(.5+a*.31831,2.)-1.);
  return vec2(u,.882-asin(clamp(v.y,-1.,1.))*.998);
}
vec3 finish(vec3 c){
  return c/(1.+max(c-.83,0.)*.91);
}
`;
const skyVS=common+`
out vec3 ray;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  ray=forward+right*p.x/lens.x+up*p.y/lens.y;
  gl_Position=vec4(p,1.,1.);
}`;
const skyFS=common+`
in vec3 ray;
out vec4 color;
void main(){
  vec3 v=normalize(ray);
  vec2 uv=envUV(v);
  vec3 c=texture(skyTex,vec2(uv.x,clamp(uv.y,.002,.998))).rgb;
  c=mix(c,vec3(.12,.48,.74),smoothstep(.84,1.,v.y));
  c+=gold*(.12*pow(max(0.,dot(v,sun)),80.)+.34*pow(max(0.,dot(v,sun)),1800.));
  color=vec4(c,1.);
}`;
const oceanVS=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 param;
out vec3 P,N,info;
void main(){
  P=position; N=normal; info=param;
  float edge=(1.-smoothstep(.3,3.5,abs(param.x)))*param.y;
  vec2 uv=vec2(param.x*.27+time*.26,P.z*.21);
  float d=textureLod(seaTex,uv,1.).b-.5;
  float chop=(.075+edge*.205)*d;
  P+=N*chop;
  P.y+=edge*(textureLod(seaTex,uv*2.23,1.).b-.5)*.49;
  gl_Position=project(P);
}`;
const oceanFS=common+`
in vec3 P,N,info;
uniform vec3 board,boardDir;
uniform float altitude;
out vec4 color;
void main(){
  vec3 v=eye-P;
  float dist=length(v);
  v/=dist;
  float q=info.x, curl=info.y, h=sat(info.z);
  vec3 n=normalize(N);
  float lip=1.-smoothstep(.25,3.6,abs(q));
  float front=smoothstep(-4.,2.,q);
  float wall=1.-smoothstep(11.,20.,q);
  float shade=curl*front*wall*(1.-smoothstep(5.,10.,q))*(1.-smoothstep(.45,.95,h));
  float face=smoothstep(.05,.55,h);
  float t=time;
  vec2 base=vec2(q+.24*P.x+1.9*h,P.z);
  vec4 a=texture(seaTex,base*vec2(.053,.041)+vec2(.125*t,.011*t));
  vec4 b=texture(seaTex,base*vec2(.131,.104)+vec2(.224*t,-.012*t)+(a.rg-.5)*.021);
  vec4 c=texture(seaTex,base*vec2(.316,.249)+vec2(.57*t,.047*t)+(b.rg-.5)*.033);
  vec4 d=texture(seaTex,base*vec2(.831,.66)+vec2(1.53*t,.084*t));
  float cloud=.43*a.b+.32*b.b+.17*c.b+.08*d.b;
  float white=lip*(.28+.72*curl);
  vec2 slopes=(a.rg-.5)*.34+(b.rg-.5)*.29+(c.rg-.5)*.21+(d.rg-.5)*.14;
  slopes*=1.03+white*1.42-.22*face;
  vec3 side=normalize(vec3(n.y,-n.x,.0001));
  vec3 along=cross(side,n);
  vec3 ns=normalize(n+slopes.x*side+slopes.y*along);
  float nv=sat(dot(ns,v));
  vec3 r=reflect(-v,ns);
  float lit=dot(ns,sun);
  float light=sat(lit*.57+.57);
  float facing=sat(dot(-v,sun));
  float back=pow(facing,4.);
  // Beer-Lambert-inspired deep and shallow colours with a translucent lip.
  float thickness=sat(h*.76+cloud*.44-.18+.31*lip*curl);
  vec3 deep=mix(vec3(.006,.085,.157),vec3(.014,.315,.39),.22+.59*light+.13*P.y*.12+.58*(cloud-.5));
  vec3 aqua=mix(vec3(.0,.292,.375),vec3(.032,.847,.786),sat(.08+.36*light+.4*back+.51*thickness+(cloud-.55)*1.27));
  vec3 water=mix(deep,aqua,thickness*thickness);
  water+=vec3(.0,.087,.106)*max(0.,ns.x)*(.36+cloud);
  water+=vec3(0.,.105,.108)*white*(.5+cloud);
  water*=1.-shade*.52;
  // Reflections above the horizon, and the dark face reflected inside the tube.
  vec3 sampleDir=normalize(vec3(r.x,max(.013,r.y),r.z));
  vec3 env=textureLod(skyTex,envUV(sampleDir),3.1+dist*.006).rgb;
  env=mix(vec3(.027,.181,.246)+water*.35,env,smoothstep(-.07,.14,r.y));
  env=mix(env,vec3(.018,.16,.215)+.26*water,wall*smoothstep(.03,.53,-r.x)*.82);
  float fres=.034+.69*pow(1.-nv,4.2);
  fres*=1.-.47*shade;
  vec3 col=mix(water,env,fres);
  float spec=sat(dot(r,sun));
  float broad=sat(dot(reflect(-v,n),sun));
  float glitter=.075*pow(spec,6.)+.35*pow(spec,55.)+1.3*pow(spec,244.)+4.6*pow(spec,1600.);
  glitter+=.062*pow(broad,7.)+.064*back;
  col+=gold*glitter*(1.-shade*.92)*smoothstep(-.15,.16,lit);
  col+=vec3(.023,.054,.065)*pow(sat(dot(r,normalize(vec3(.3,.85,.4)))),6.);
  // Broken bands of bubbles above the trough, lace along the plunging edge.
  vec4 streak=texture(seaTex,vec2((q+.31*a.b+.13*c.b)*.063+t*.115,P.z*.21+.02*t));
  float edge=smoothstep(.22,1.,white);
  float veins=(.38*b.a+.38*c.a+.24*d.a);
  float foamField=.39*b.b+.29*c.b+.19*d.b+.13*streak.b+.26*veins;
  float foam=smoothstep(.76,1.06,foamField+edge*(.18+.4*d.b));
  foam*=max(lip,.063);
  foam+=.72*smoothstep(.734,.99,foamField+.085*streak.b)*smoothstep(4.,14.,q);
  foam+=smoothstep(.55,.96,streak.b)*smoothstep(.48,.8,cloud)*.49;
  foam+=.23*edge*smoothstep(.23,.87,c.b);
  vec3 froth=mix(vec3(.37,.65,.72),vec3(1.,.99,.89),sat(light*.68+.22*back+.13+.36*(d.b-.5)+edge*.25));
  col=mix(col,froth,sat(foam)*(1.-shade*.44));
  col+=gold*.066*edge;
  vec2 delta=P.xz-board.xz+sun.xz*(altitude*.97+.32);
  vec2 axis=normalize(boardDir.xz);
  float shadow=exp(-sq(dot(delta,axis)*1.12)-sq(dot(delta,vec2(axis.y,-axis.x))*2.8));
  col*=1.-shadow*.62*exp(-altitude*.26);
  float haze=1.-exp(-max(0.,dist-11.)*.0031);
  col=mix(finish(col),mix(vec3(.43,.65,.77),vec3(.99,.827,.56),pow(facing,9.)),haze*.91);
  color=vec4(col,1.);
}`;
