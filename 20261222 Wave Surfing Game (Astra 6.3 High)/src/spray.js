// Two scales of spindrift plus ballistic droplets. The track records water
// coordinates, so the foam left by the board moves with the next swell.
const mistVS=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 props;
out vec3 shape;
uniform float pixels;
void main(){
  gl_Position=project(position);
  gl_PointSize=clamp(pixels*props.x/max(.1,gl_Position.w),1.,200.);
  shape=vec3(props.yz,sat(dot(normalize(position-eye),sun)));
}`;
const mistFS=common+`
in vec3 shape;
out vec4 color;
void main(){
  vec2 uv=gl_PointCoord-.5;
  float r=sat(1.-dot(uv,uv)*4.);
  if(r<.01)discard;
  float n=shape.y<0.?1.:texture(seaTex,uv*.75+shape.y).b;
  float a=r*r*shape.x*smoothstep(.13,.76,n)*1.47;
  color=vec4(mix(vec3(.72,.913,1.),vec3(1.,.942,.81),pow(shape.z,4.))+.08*n,a);
}`;
const trackVS=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 attrib;
out vec3 foam;
void main(){
  gl_Position=project(position);foam=attrib;
}`;
const trackFS=common+`
in vec3 foam;
out vec4 color;
void main(){
  vec2 st=foam.xy;
  vec4 n=texture(seaTex,st*vec2(.26,.34)+vec2(.031*time,.66*time));
  vec4 m=texture(seaTex,st*vec2(.91,.91)+vec2(.0,.72*time));
  float lace=.43*n.b+.34*m.b+.2*n.a+.17*m.a;
  float edge=abs(st.x)+.47*(m.b-.5);
  float a=(1.-smoothstep(.35,1.,edge))*(.33+smoothstep(.34,.72,lace));
  a+=.48*smoothstep(.58,.72,lace)*(1.-smoothstep(.54,.92,edge));
  color=vec4(mix(vec3(.42,.79,.86),vec3(1.,.99,.91),lace+.12),sat(a*foam.z));
}`;
class Spray {
  constructor(){
    this.rand=rng(752398);this.pool=[];this.history=[];
    this.drift=Array.from({length:4200},()=>[this.rand(),this.rand(),this.rand(),this.rand()]);
    this.points=new Float32Array(6*7200);
    this.wake=new Float32Array(6*8*54);
    this.last=-1;this.carry=0;
  }
  update(game,dt){
    const {t,s,q,turn,lean,position,dir,normal,air,splash}=game;
    const random=this.rand;
    if(t-this.last>.033){
      this.history.unshift([t,s,q+(dir[0]*-.63),air?0:1]);
      this.last=t;
      if(this.history.length>54)this.history.pop();
    }
    const active=this.pool;
    let j=0;
    for(const p of active){
      p.age+=dt;
      if(p.age>p.life)continue;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      p.vy-=dt*11.5;
      active[j++]=p;
    }
    active.length=j;
    if(air&&air>.06)return;
    const across=cross(dir,normal),tail=add(position,mul(dir,-.65));
    this.carry+=dt*(930+abs(lean)*630+splash*1500);
    while(this.carry>=1){
      this.carry--;
      const k=random()<.5?-1:1;
      const force=(.58+random()*.76)*(.62+abs(turn)*.76+splash*1.7+.71*max(0,-k*lean));
      const vel=add(mul(across,k*(.8+random()*4.6)*force),mul(normal,force*(.74+random()*3.52)));
      const start=add(tail,add(mul(across,k*(.095+random()*.15)),mul(dir,(random()-.4)*.79)));
      let fine=random()<.64;
      active.push({x:start[0],y:start[1]+.056,z:start[2]+random()*.14,
        vx:vel[0]-dir[0]*1.6,vy:vel[1],vz:vel[2]+random()*3-1.8,
        age:0,life:.31+random()*.56,size:fine?.012+random()*.051:.22+random()*.44,
        seed:fine?-1:random(),alpha:fine?.64:.31});
    }
  }
  build(game,level){
    const {t,s}=game;
    let it=0,ip=0;
    for(let j=0;j<this.history.length;j++){
      const [at,along,q,alpha]=this.history[j],age=t-at;
      const width=.32+age*1.62;
      for(let k=-1;k<=1;k+=.5){
        const p=surface(q+k*width,along-.67,t);
        this.wake.set([p[0]+.012,p[1]+.048,p[2],k,age*3,alpha*clamp(1-age*.61)],it);
        it+=6;
      }
    }
    this.trackCount=it/6;
    // Emitter groups follow the tip and crown independently. Keep the seed
    // anchored to the world to avoid visible swimming between adjacent frames.
    const lip=section(.12),clock=game.fluidTime??t;
    for(let j=0;j<350;j++){
      const id=Math.floor(s*3.5)-48+j, along=id/3.5;
      const row=swell(along,t),b=row.curl;
      const top=section(-2*b),crestY=height(top,row),lipY=height(lip,row);
      const opacity=smooth(s+86,s+50,along);
      const burst=smooth(-.22,.95,sin(along*.83-clock*2.1)+.51*cos(along*1.66-clock*1.7));
      const plunge=smooth(.79,1,b)*smooth(.02,.92,cos(along*.29-clock*.71));
      const base=((id%350+350)%350)*12;
      for(let k=0;k<(level===0?7:12);k++){
        const [u,v,w,z]=this.drift[base+k];
        const a=(v+clock*(.78+.7*w))%1;
        let x,y,size,alpha;
        if(k%4===0){
          x=row.shift+top.q+top.dx*b-a*(.87+1.8*u);
          y=crestY+a*(1.3+3.1*w-1.68*a)+.11*z;
          size=.57+a*2.85;
          alpha=.25*(.28+.72*burst);
        }else{
          x=row.shift+lip.q+lip.dx*b+.45*(w-.5)+a*(1.84*u-.32);
          y=lipY+.3*(w-.4)+a*(.22+.41*w-.66*b-a*(.49+burst*1.8+plunge*lipY));
          size=(.38+.54*u+a*.79)*(1.+.45*burst);
          alpha=(.1+.4*b)*(.55+.56*burst);
          if(k%3===0){size=.028+.09*z;alpha=.81}
        }
        this.points.set([x,y,-along+.48*(z-.5),size,alpha*opacity*(1-a*a),z],ip);ip+=6;
      }
    }
    for(const p of this.pool){
      if(ip>=this.points.length)break;
      const f=p.age/p.life;
      this.points.set([p.x,p.y,p.z,p.size*(p.seed<0?1:.45+2.04*f),p.alpha*(1-f),p.seed],ip);ip+=6;
    }
    this.pointCount=ip/6;
  }
}
