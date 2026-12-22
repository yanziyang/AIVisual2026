const riderVS=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 dye;
uniform mat3 basis;
uniform vec3 origin;
out vec3 P,N,col;
void main(){
  P=origin+basis*position;N=basis*normal;col=dye;
  gl_Position=project(P);
}`;
const riderFS=common+`
in vec3 P,N,col;
out vec4 color;
void main(){
  vec3 n=normalize(N),v=normalize(eye-P);
  float shadow=.52+.33*max(0.,n.y)+.37*max(dot(n,sun),0.);
  float rim=pow(1.-abs(dot(n,v)),3.);
  vec3 lit=col*(shadow*vec3(1.06,1.,.93));
  lit+=vec3(.035,.087,.099)*max(0.,-n.y);
  lit+=gold*(rim*(.11+.55*max(0.,dot(n,sun)))+.48*pow(sat(dot(reflect(-v,n),sun)),37.));
  color=vec4(lit,1.);
}`;

// Articulated rider. Cross sections run along each bone, with feet fixed on
// the deck. The trunk counterbalances the rail angle independently.
class Rider{
  constructor(){
    this.data=new Float32Array(9*24000);this.count=0;
    this.circles={};
  }
  ring(c,u,v,rx,ry,k=10,slope=0){
    let circle=this.circles[k];
    if(!circle)this.circles[k]=circle=Array.from({length:k},(_,i)=>[cos(i*TAU/k),sin(i*TAU/k)]);
    const ring=[],a=mul(cross(u,v),slope);
    for(const [x,y] of circle){
      const p=add(c,add(mul(u,rx*x),mul(v,ry*y)));
      const n=add(add(mul(u,x*ry/rx),mul(v,y)),a);
      ring.push([...p,...n]);
    }
    return ring;
  }
  vertex(pt,color){
    const i=this.count++*9,b=this.data;
    b[i]=pt[0];b[i+1]=pt[1];b[i+2]=pt[2];b[i+3]=pt[3];b[i+4]=pt[4];b[i+5]=pt[5];
    b[i+6]=color[0];b[i+7]=color[1];b[i+8]=color[2];
  }
  link(l,r,tint){
    for(let i=0;i<l.length;i++){
      let j=(i+1)%l.length;
      this.vertex(l[i],tint);this.vertex(l[j],tint);this.vertex(r[j],tint);
      this.vertex(l[i],tint);this.vertex(r[i],tint);this.vertex(r[j],tint);
    }
  }
  tube(a,b,r1,r2,tint,k=9){
    const d=unit(sub(b,a)),u=unit(cross(d,abs(d[1])<.9?up:[1,0,0])),v=cross(d,u);
    this.link(this.ring(a,u,v,r1,r1,k),this.ring(b,u,v,r2,r2,k),tint);
  }
  oval(c,rx,ry,rz,tint,k=10,l=6){
    let prev;
    for(let i=0;i<=l;i++){
      const angle=PI*((i+.01)/(l+.02)-.5),r=cos(angle);
      const ring=this.ring(add(c,[0,ry*sin(angle),0]),[1,0,0],[0,0,1],rx*r,rz*r,k,-Math.tan(angle)*rz/ry);
      if(prev)this.link(prev,ring,tint);
      prev=ring;
    }
  }
  update(game){
    this.count=0;
    const X=[1,0,0],Z=[0,0,1], ivory=[1,.968,.866], red=[1,.156,.046], orange=[1,.418,.014],
      black=[.034,.048,.067],navy=[.048,.095,.145],sea=[.004,.7,.68],skin=[.737,.384,.222],dark=[.132,.067,.044];
    const {lean,tuck,air,t,impact}=game;
    const f=rotate(game.dir,game.normal,game.spin);
    const nr=rotate(game.normal,f,lean*(air?.41:.19));
    const side=unit(cross(f,nr));
    this.basis=[...side,...nr,...f];
    this.origin=add(game.position,mul(game.normal,.085+.022*sin(t*12)*game.speed/20));
    let last;
    const rocker=z=>.023*z*z+.107*Math.pow(max(0,z),4);
    for(const [z,w,col] of [
      [-1.04,.026,red],[-1.01,.103,red],[-.91,.17,red],[-.76,.221,orange],[-.71,.23,black],
      [-.68,.234,ivory],[-.47,.265,ivory],[-.04,.293,ivory],[.26,.278,ivory],[.53,.239,ivory],
      [.595,.221,red],[.65,.205,ivory],[.92,.111,red],[1.04,.047,orange],[1.096,.005,orange]
    ]){
      const ring=this.ring([0,rocker(z),z],X,up,w,.052*(1-.46*z*z),16);
      if(last)this.link(last,ring,col);
      last=ring;
    }
    this.oval([0,.05,-.61],.185,.02,.337,black,12,4);
    this.tube([0,.052,-.25],[0,.057,.58],.006,.006,black,4);
    for(const x of [-.126,.126,0]){
      const z=x?-.66:-.86;
      this.tube([x,-.016,z],[x*1.14,-.202,z-.12],.059,.008,black,6);
    }
    const bob=.024*sin(t*5.7)+.013*cos(t*9.7);
    const grab=air?sin(PI*clamp(air/game.airTime)):0;
    const low=clamp(.33*tuck+.4*abs(lean)+impact*.6+.7*grab+(game.barrel?.28:0),0,1.15);
    const level=clamp(-side[1]*.87,-.78,.78);
    const hip=[-.042+level*.34+.09*lean,.76-low*.235+bob,-.082-.072*lean];
    const pivot=[.064+level*.32+lean*.183,.505-low*.075,.215+.10*low];
    const shoulder=add(hip,pivot);
    const twist=.42+lean*.36+grab*.66;
    const across=[-sin(twist),0,cos(twist)];
    const core=unit(pivot),chest=unit(cross(core,across)),span=unit(cross(chest,core));
    const feet=[[-.025,.115,-.505],[.015,.108,.333]];
    for(let i=0;i<2;i++){
      const k=i?1:-1;
      const foot=feet[i],joint=add(hip,mul(across,k*.095));
      const toe=add(foot,[.155-.057*i,-.032,.014+.122*i]);
      const bend=[.178+low*.16+level*.124+lean*.098,.416-low*.133+bob*.48,i?.342:-.355+low*.116];
      const cuff=lerp(joint,bend,.76);
      this.oval(foot,.064,.054,.065,skin,8,4);
      this.tube(foot,toe,.054,.046,skin);
      this.oval(toe,.052,.036,.05,skin,8,4);
      this.tube(foot,lerp(foot,bend,.69),.041,.072,skin);
      this.tube(lerp(foot,bend,.69),bend,.072,.062,skin);
      this.oval(bend,.071,.073,.072,skin,8,5);
      this.tube(bend,joint,.07,.116,skin);
      this.tube(joint,cuff,.133,.103,navy);
      this.tube(cuff,lerp(joint,bend,.82),.103,.103,i?sea:ivory);
      this.tube(lerp(joint,bend,.82),lerp(joint,bend,.92),.103,.099,black);
    }
    this.oval(hip,.166,.128,.198,navy,12);
    for(const [h,w,r,c] of [[-.025,.17,.145,navy],[.17,.163,.123,black],[.23,.153,.118,ivory],
      [.47,.161,.123,red],[.78,.201,.138,red],[.94,.214,.127,red],[1.02,.189,.112,red],[1.09,.076,.075,red]]){
      const ring=this.ring(add(hip,mul(pivot,h)),span,chest,w,r,12);
      if(h>0)this.link(last,ring,c);
      last=ring;
    }
    // White diagonal bars on the back of the competition jersey.
    for(let i=0;i<3;i++){
      const p=add(add(lerp(hip,shoulder,.635),mul(chest,-.135)),mul(span,.032*(i-1)));
      this.tube(p,add(p,add(mul(core,.088),mul(span,.038))),.009,.009,ivory,5);
    }
    for(let i=0;i<2;i++){
      const k=i?1:-1;
      const root=add(shoulder,mul(span,.195*k));
      const elbow=add(root,[i?-.158:.155,-.109-.104*low+.15*k*lean,-.017+k*.24]);
      const wrist=add(elbow,[i?-.139:.208,-.103-.052*low+.125*k*lean+.047*sin(t*3+i),k*.215]);
      const tip=add(wrist,[i?-.07:.11,-.063,k*.073]);
      this.oval(root,.091,.095,.09,red,9,5);
      this.tube(root,elbow,.081,.048,skin);
      this.tube(root,lerp(root,elbow,.63),.093,.073,red);
      this.tube(lerp(root,elbow,.62),lerp(root,elbow,.71),.075,.07,ivory);
      this.oval(elbow,.052,.052,.052,skin,7,4);
      const forearm=lerp(elbow,wrist,.34);
      this.tube(elbow,forearm,.051,.058,skin);
      this.tube(forearm,wrist,.058,.032,skin);
      this.tube(wrist,tip,.041,.026,skin);
      this.oval(tip,.034,.024,.042,skin,7,4);
    }
    const head=add(shoulder,[.056+.05*level,.196,.106]);
    this.tube(shoulder,head,.081,.076,skin);
    this.oval(head,.107,.14,.112,skin,12,7);
    this.oval(add(head,[.01,-.016,.097]),.024,.033,.032,skin,7,4);
    this.oval(add(head,[0,.057,-.035]),.122,.117,.132,dark,12,7);
    this.oval(add(head,[0,.002,-.077]),.09,.088,.085,dark);
    for(let k=0;k<6;k++){
      this.oval(add(head,[.073*cos(k),.126+.015*sin(k*5),.068*sin(k)-.041]),.054,.054,.061,dark,6,4);
    }
    // Ankle leash, slack between the cuff and the tail plug.
    let prev=feet[0];
    for(let i=1;i<=8;i++){
      let u=i/8,pt=lerp(feet[0],[.02,.066,-.996],u);
      pt[0]-=.31*sin(u*PI);pt[1]+=(.043+.022*sin(9*t+u*3))*sin(u*PI);
      this.tube(prev,pt,.007,.007,black,5);prev=pt;
    }
    return this.data.subarray(0,this.count*9);
  }
}
