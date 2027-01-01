// SUNVEIN • one physical dolly, distances in metres.
const SHOTS=[];
const rail=curve([[-3,29],[4,22],[10,19.4],[13,12],[16,2.2],[20,.205],[24,.050],[28,.020],[31,.016],[35,.046],[39,.44],[43,6.3],[46,17.9],[50,20.8],[56,21],[63,28]].map(([t,d])=>[t,Math.log(d)]));
const bearing=curve([[-3,-1.12],[6,-.55],[13,.14],[17,.29],[21,.16],[27,-.16],[32,.28],[39,.10],[43,-.25],[49,-.91],[55,-1.58],[63,-2.12]]);
const altitude=curve([[0,.52],[4,1.1],[9,4.1],[13,5.3],[17,3],[39,3],[43,1.6],[47,.84],[54,2],[61,6]]);
const colorAt=curve([[0,[1,.48,.19]],[12,[1,.57,.26]],[21,[1,.70,.40]],[26,[1,.42,.19]],[29,[.54,.13,.065]],[32,[.055,.09,.23]],[37,[.036,.084,.20]]]);
function makeFilm(){
 const h=TREE.hero, target=h.main, droplets=h.leaves.map((i,j)=>makeDew(i,j===3?104:26,831+j,.021));
 function at(t){
  const D=exp(rail(t)), a=bearing(t), wide=smooth(1,15,D), near=smooth(.25,.03,D);
  const wind=mul([.66,.24,0],.05+.95*smooth(.25,5,D)).slice(0,2);
  const F=leafFrame(target,wind,t), uv=.34+.36*smooth(21,34,t);
  const q=onLeaf(F,.032*sin((t-24)*.75),uv),origin=onLeaf(F,0,.44).p;
  const focus=mix3(q.p,[.22,3.91,0],wide);
  const eyeDir=nrm(mix3([sin(a),.105,cos(a)],nrm(add(q.n,q.D,-.6+.43*sin(t*.54))),near));
  const p=add(focus,eyeDir,D);
  p[1]=lerp(p[1],altitude(t),wide);
  const aim=add(focus,[cos(a),0,-sin(a)],wide*(1.13*cos(.32*t)*smooth(15,21,D)));
  aim[1]-=wide*(1-smooth(0,5,t))*1.55;
  const dist=len3(sub(p,focus)), night=smooth(25,34,t), twilight=sin(PI*night);
  const sunAngle=-1.96+.28*smooth(8,21,t)-1.56*smooth(32,52,t);
  const el=.22+.17*smooth(2,12,t)-.32*smooth(21,29,t)+.24*night;
  const lit=mul(colorAt(t),8.4), sparkle=smooth(32,42,t);
  const look={
    sun:[cos(sunAngle)*cos(el),sin(el),sin(sunAngle)*cos(el)],sunC:lit,
    zen:mix3([.085,.27,.62],[.005,.012,.056],night),
    hor:add(mix3([.93,.64,.49],[.045,.09,.22],night),[.2,-.1,.03],twilight),
    gnd:mix3([.12,.11,.038],[.008,.022,.042],night),
    glow:mix3([2.1,.79,.29],[.03,.15,.32],night),
    grass:[.86,.075,0,1],field:[.15,.14,.036],cloud:[.39-.18*night,1.1,.69+t*.002,0],
    haze:[.009,-7,6,.00039],shaft:[.0017*wide,20,.1,0],star:night,skyN:45,
    lens:65,near:clamp(.035*D,.00055,.06),sat:1.13,exp:.58+.46*night,bloom:.115+.14*night,
    fade:1-smooth(57.8,59.98,t),disc:1-night,shutter:.55,con:.12
  };
  const pulse=[t,night,sparkle,wide];
  const parts=[
   {kind:0,n:2600,at:[0,4,6],box:12,size:.016,fall:-.06,near:.7,tint:[1,.9,.72,.82*(1-night)]},
   {kind:4,n:1950,at:[0,0,0],box:10,size:.091,fall:0,near:.18,tint:[1,.7,.25,sparkle]},
   {kind:5,n:1350,at:[0,0,0],box:18,size:.072,fall:0,near:.1,tint:[1,.68,.22,sparkle]}
  ].filter(o=>o.tint[3]>.001);
  return {cam:lookAt(p,aim,.91-.19*smooth(7,.04,D),.21*sin(.49*t)*smooth(13,.4,D)),focus:dist,
   aper:min(.025,.0047*pow(D,.64)+.000058)+.033*(1-smooth(1,5,t)),center:focus,
   r0:clamp(D*.58,.039,5.6),r1:clamp(D*1.6,3.6,15),rk:clamp(D,.14,8),
   origin,pulse,wind,parts,look,fruit:[0,0,0,0],
   hair:D<1?[target]:null,dew:D<2?h.leaves.flatMap((i,j)=>dewAt(leafFrame(i,wind,t),droplets[j],smooth(2,1,D))):[]};
 }
 SHOTS.push({id:'arc',i:0,f0:0,n:60*FPS,at,look:{}}); SHOTS.total=60*FPS;
}


