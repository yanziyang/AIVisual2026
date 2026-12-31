// BREAK NORTH / picture edit. Local times in seconds, world coordinates in metres.
// The coast runs along +Z. One stretch of the flight can feed several cameras.
const POLAR={light:'polar',fjord:true,low:[.13,.25,.34],mist:.000115,amp:1.25,foam:.32};
const WINTER={exp:.53,con:.48,split:.78,bloom:.085,ca:.004,tint:[1.03,1.03,1.02]};
const CRIMSON=[.54,.018,.006], BLUE=[.009,.19,.38];
function cut(id,duration,render,env=POLAR,opt={}){
 const f0=SHOTS.reduce((a,b)=>a+b.n,0);
 const weight=({skim:18,pitch:14,sunbreak:14,overrun:14,scissors:14,invert:14,reverse:14,canyon:13,tone:14,rail:14,ride:14,last:14,fracture:10,embers:10,fall:14,whitewater:12,escape:12,quiet:13,return:14,north:14})[id]||16;
 SHOTS.push({id,N:weight,n:round(duration*FPS),at:render,env,f0,t0:f0/FPS,shutter:.41,...opt});
}
function eagle(path,t,o={}){
 const j=fly('eagle',path,t,{ab:.075,tail:CRIMSON,sh:.008,shade:.84,...o});
 j.dirt=1.35;return j;
}
function setup(cam,jets,grade=WINTER,extra={}){return scene(cam,grade,{jets,...extra})}
function low(t){return [33*sin(.74*t),15+4*cos(t*1.12),t*244]}
function two(t){return add(low(t-.104),[20+3*cos(t),7+2*sin(t),0])}
function sea(t){
 const j=eagle(low,t,{g:.26,roll:.13*sin(t*1.2)}),w=eagle(two,t,{g:.21,tail:BLUE});
 return [j,w]
}
function surface(s){
 s.wake=s.jets.map(j=>[j.p[0],j.p[2],j.f[0],j.f[2],smooth(32,10,j.p[1])]);return s
}
function sight(x,t,s,screen){
 const a=s.jets[0],p=s.object?screen(s.object):null;
 x.save();x.translate(960,531);x.scale(.79,.79);x.strokeStyle=x.fillStyle='#69ffbf';x.lineWidth=1.8;x.globalAlpha=.72;
 x.shadowColor='#26fa80';x.shadowBlur=6*RS;
 x.font='22px Consolas,monospace';x.textAlign='center';
 const line=(a,b,c,d)=>{x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke()};
 const ring=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,2*PI);x.stroke()};
 const box=(a,b,w,h)=>x.strokeRect(a-w/2,b-h/2,w,h);
 x.save();x.beginPath();x.rect(-268,-200,536,390);x.clip();
 const roll=atan2(a.X[1],a.u[1]);
 x.rotate(-roll);x.translate(0,a.f[1]*735);
 for(let i=-5;i<=5;i++){
   const y=i*94;for(let d of [-1,1]){line(49*d,y,(i?114:172)*d,y);line(114*d,y,114*d,y+7*sign(i));}
   if(i)x.fillText(String(-5*i),-134,y+7)
 }
 x.restore();ring(0,22,11);line(-36,22,-11,22);line(36,22,11,22);line(0,-2,0,11);
 box(-211,0,76,36);box(211,0,84,36);x.fillText(round(len3(a.v)*1.944),-211,8);x.fillText(round(a.p[1]*3.281),211,8);
 for(let i=-7;i<=7;i++){let X=i*24-atan2(a.f[0],a.f[2])*220;line(X,-146,X,-146-(i%4?7:15));if(i%4==0)x.fillText((360+i/4*10)%360,X,-170)}
 x.font='18px Consolas';x.fillText((a.G).toFixed(1)+' G',-191,63);
 if(p&&p[2]>0){
   const u=(p[0]*1920-960)/.79,v=(549-p[1]*1080)/.79;
   const r=lerp(98,48,smooth(.1,1.45,t));box(u,v,r,r);ring(0,22,136);
   x.fillText(t>1.45?'TRACK':'SRCH',0,167);x.fillText(round(p[2])+' M',173,96)
 }else{ x.fillText('RDR ALT',184,43); x.fillText('NAV',-170,98);if(s.warn&&sin(t*20)>-.25)x.fillText('M S L',0,142) }
 x.restore()
}
function inside(j,t,offset=[0,0,0]){
 j.ctl.pov=true;
 const eye=jig(add(EYE,offset),t,.0016,62,14);
 return camJ(j,eye,add(eye,[0,-.035,1]),76)
}
function makeFilm(){
 cut('sound',4.5,t=>{
   const u=t-3,[j,w]=sea(u),k=ease(-1,5,t),look=add(j.p,[-2+4*k,2.5,-1]);
   const cam=camAt(add(j.p,[-60+46*k,1+3.8*sin(t*1.2),97-68*k]),shake(look,t,.11),21+20*k,.05-.18*k);
   return surface(setup(cam,[j,w],{...WINTER,fade:smooth(-.08,.58,t)}))
 });
 cut('mask',3,t=>{
   const u=t+1.5,[j,w]=sea(u),k=smooth(0,3,t);
   j.ctl.head=[-.05+.67*gate(t,1.05,1.76,.56),.07*wob(t,2)+.045,.04*sin(t*2)];
   const cam=camJ(j,jig(add(EYE,[-.14+.24*k,.024,.59+.21*k]),t,.002),add(EYE,[0,-.05-.035*k,0]),62+4*t);
   return setup({...cam,fd:.5+.21*k,ap:.003},[j,w],{...WINTER,exp:.68},{shr:.54,shc:EYE})
 });
 cut('cross',4.5,t=>{
   const u=t-2.5,[j,w]=sea(u),k=ease(-.45,4.6,t);
   const c=add(j.p,[20+8*k,5.8+3*sin(t),-19+27*k]);
   const cam=camAt(c,shake(add(j.p,[0,0,1.9-3*k]),t,.055),55-9*k,lerp(.27,-.22,k));
   return surface(setup(cam,[j,w],{...WINTER,exp:.76,tint:[1.15,1.06,.93]}))
 });
 cut('warning',2.5,t=>{
    const [j,w]=sea(t-.35);
    return setup(inside(j,t),[j,w],{...WINTER,exp:.81},{warn:t>1,shr:1.32})
 },POLAR,{hud:sight,hudglow:true});
 cut('reheat',2.5,t=>{
   const [j,w]=sea(t-.9),k=ease(.3,2.8,t);
   j.ctl.ab=.01+smooth(.52,.62,t)*(.63+smooth(.6,1.3,t)*.36);
   j.ctl.noz=.16+.84*smooth(.47,1,t);
   const cam=camJ(j,jig([2.4+5*k,.3+2.4*k,-11-7*k],t,.014),[0,.04,-7.6+6*k],52+12*k);
   return setup(cam,[j],{...WINTER,exp:.48-.15*smooth(.55,.8,t),bloom:.14},{shr:2,shc:[0,0,-7]})
 });
 narrows();
}

// Pursuit. The first missile burns out in front of the camera. Time changes
// speed continuously so that the same separation reads in a long lens and a wide one.
const raider=(path,t,o={})=>fly('bandit',path,t,{ab:.83,sh:.012,...o});
function iceTrail(s,j,P,u,life=.4){
 for(const e of [-1,1]){
   const wing=t=>{
     const other=j.hull==='bandit',q=other?raider(P,t,{sh:0}):eagle(P,t,{sh:0});
     return at(q,e*(other?7:6.66),.33,-4.6)
   };
   trail(s.puffs,wing,u,{r0:.13,dt:.0015,grow:.56,jit:.28,a:.078,life,seed:e*7})
 }
}
function motor(s,m,k){
 if(m)s.pl={p:at(m,0,0,-1.6),r:3.2,c:mul([16,6.4,1.1],k)}
}
function narrows(){
 const chase=t=>[21*sin(t*1.15),29+3*sin(1.72*t),245*(t-1.8)];
 const pursuer=t=>[17*cos(1.08*t),54+11*cos(t*.87)-5*t,269*(t-1.8)-146];
 cut('six',3.5,t=>{
    const j=eagle(chase,t,{ab:.94,g:.64,roll:.18*sin(1.6*t)}),b=raider(pursuer,t,{g:.36});
    const k=ease(.1,3.9,t);
    const camera=camJ(j,jig([2.89+1.7*k,2.35+.66*k,4.3-6*k],t,.019,13),[1+3*k,3.2+.9*k,-13],59-32*k,-.07);
    const lock=nrm(sub(b.p,camera.p)),z=nrm(mix3(camera.m[2],lock,.34+.59*k));
    const x=nrm(cross(z,camera.m[1]));camera.m=[x,cross(x,z),z];
    return surface(setup(camera,[j,b],{...WINTER,exp:.72}))
 });
 const T=warp([[0,.85],[.38,.26],[1.03,.17],[1.68,.33],[2,.8]]);
 const release=T(.56),Q=t=>[.25*t,54+.3*t,t*282],dart=t=>{
   const a=t-release;return add(Q(t),[-3.12,-1.05-5.3*a,1+155*a*a])
 };
 cut('drop',2,t=>{
   const u=T(t),b=raider(Q,u,{ab:.73,roll:.025}),k=ease(.1,2.35,t);
   const cam=camJ(b,jig([-6.4-1.3*k,-3.4-.9*k,3.35-6*k],t,.013),[-1,-.9,1+6*k],71+11*k,.16);
   const s=setup(cam,[b],{...WINTER,exp:.79,bloom:.12});
   motor(s,shoot(s,'heater',dart,u,release,{from:-1,len:1.46}),smooth(release,release+.03,u));return s
 },POLAR,{shutter:.27});
 const flypast=warp([[0,1],[.62,.72],[.9,.14],[1.19,.12],[1.41,.76],[2,1]]),near=flypast(1.04);
 const past=t=>[2+3*t,16+4*t,269*t];
 cut('skim',2,t=>{
   const u=flypast(t)-near,j=eagle(past,u,{ab:1,roll:-.14,vap:.13,tip:.32});
   const cam=camAt(jig([-12.6,5.2,0],t,.045,14),shake(add(j.p,[0,-.8,-1.3]),t,.27),35+31*gate(t,.81,1.26,.65),-.11+.17*smooth(1,1.45,t));
   const s=surface(setup(cam,[j],{...WINTER,exp:.62}));
   shoot(s,'heater',x=>[6,24-15*x,x*365-83],u,-1.4,{len:1.46});return s
 },POLAR,{shutter:.30});
 const P=t=>[12-18*t-19*t*t,39+6*t+17*t*t,251*t];
 const rocket=t=>[14+3*t,33-9*t,391*t+1];
 const burst=[-.42,-.414,-.31,-.30,-.20,-.19,-.09,-.084,.013,.02,.11,.12,.23,.24];
 function dodge(u){
   const j=eagle(P,u,{ab:.65,vap:.42,tip:.93,head:[-.72,.15,-.13]});
   const s=setup(null,[j],{...WINTER,exp:.60,bloom:.123});
   if(u<.67)motor(s,shoot(s,'heater',rocket,u,-3.25,{len:1.45,tr:{life:1.3,grow:2.5}}),.85);
   flares(s,P,u,burst,{up:-8});iceTrail(s,j,P,u,.32);return s
 }
 cut('inbound',2.5,t=>{
    const u=-1.17+.36*t,s=dodge(u),j=s.jets[0];
    s.cam=camJ(j,jig([-7.2,.97,-2.5],t,.015),[1,0,-15],70,.055);
    return s
 });
 const fall=warp([[0,.35],[.6,.088],[2.7,.077],[3.1,.136],[3.85,.76],[4,1]]);
 cut('break',4,t=>{
    const u=fall(t)-.27,s=dodge(u),j=s.jets[0],k=smooth(-.4,4.5,t);
    const cp=add(j.p,[-13-23*k,8-11*k,38-49*k]);
    s.cam=camAt(cp,shake(add(j.p,[2.1,0,-4+6*k]),t,.066),47-6*k,.14-.32*k);return s
 },POLAR,{shutter:.35});
 // Climbing out. The vapor on the wing builds as the load comes on.
 const climb=t=>[4*sin(1.8*t),26+11*t+32*t*t,244*t-2.9*t*t*t-400];
 cut('pitch',3,t=>{
    const k=smooth(.2,2,t),j=eagle(climb,t,{ab:1,g:.5,roll:.42*(1-k),vap:.22+.64*k,tip:1,head:[0,.36,0]});
    const cam=camJ(j,jig([10-9.7*k,3.7+2*k,-14.8-10*k],t,.09),[0,1+k*2,0],58-14*k,.12*sin(t*1.56));
    const s=setup(cam,[j],{...WINTER,exp:.66,white:.98*smooth(2.27,3,t)});
    iceTrail(s,j,climb,t,.65);return s
 },{...POLAR,cl:[.225,304,1350,0],off:[510,-1100],mist:.00028,far:4800},{shutter:.34});
 highPass();
}

const TOP={light:'day',deck:[1550,540,450,1],cl:[.423,990,5400,0],low:[1.03,1.17,1.38],off:[1480,1650],sig:.034,far:23500};
const HIGHLIGHT={exp:.372,con:.53,bloom:.084,ca:.004,split:.57,tint:[1.01,1.065,1.02]};
function cue(s,t,position){
 const j=s.jets[0],p=position;
 for(let i=0;i<4;i++){
   const q=add(p,[0,.03*i,0]);
   s.streaks.push({a:q,b:q,c:[.88,.66,.35],i:1.7*exp(-t*t*12),w:2+i*2});
 }
}
function highPass(){
 // The attacker carries its speed over the top. The Eagle trades speed for height.
 const crest=t=>[0,1800+221*t-13*t*t,136*t+10*t*t-470];
 cut('sunbreak',5.5,t=>{
   const k=smooth(-.25,5.7,t),q=smooth(0,1.3,t),roll=.68-.91*k;
   const j=eagle(crest,t,{up:W3,roll,pitch:-.045,ab:1-.68*k,shade:.28+.72*q,tip:.86,vap:.54*(1-k)});
   const a=.18+1.84*k,c=add(j.p,[sin(a)*(35+14*k),-2+15*k,-cos(a)*(32+18*k)]);
   const cam=camAt(c,shake(add(j.p,[0,-.4,0]),t,.035,4),59-21*k,-.35+.59*k);
   const s=setup(cam,[j],{...HIGHLIGHT,exp:.52-.15*q,white:.98*(1-smooth(0,.88,t)),flare:.75});
   iceTrail(s,j,crest,t,2.4);return s
 },{...TOP,cl:[.461,1120,6030,0],off:[-800,3100]});
 const head=t=>[2*sin(t),2750+18*t-1.8*t*t,223*t-200];
 const rival=t=>[20-3.6*t,2713+8*t,315*t-427];
 cut('overrun',3.5,t=>{
    const j=eagle(head,t,{ab:.03,head:[.62-.53*smooth(1.7,3.1,t),-.25,0],roll:.55*smooth(.2,2.9,t)});
    const b=raider(rival,t,{roll:.5-.97*smooth(.8,2.7,t)});
    const k=ease(.4,3.75,t),cam=camAt(add(j.p,[26+14*k,10+13*k,-5-33*k]),jig(add(j.p,[1,-2-12*k,-1+5*k]),t,.082),52+17*k,.18+.26*k);
    return setup(cam,[j,b],{...HIGHLIGHT,exp:.52});
 },TOP);
 // Time-dilated pass from below, first the pursuer then the Eagle above.
 const over=warp([[0,1],[.6,.52],[1.1,.18],[2.2,.21],[2.9,.87]]);
 const crossAt=over(1.5);
 cut('scissors',3,t=>{
   const u=over(t)-crossAt+2.47,j=eagle(head,u,{roll:.45+.22*t,ab:.04}),b=raider(rival,u,{roll:-.38,ab:.96});
   const c=add(b.p,[-22.6+1.7*t,-7.5,-14+8*t]);
   const cam=camAt(c,jig(add(b.p,[0,2-.92*t,0]),t,.042),59+6*t,.24);
   return setup(cam,[j,b],{...HIGHLIGHT,exp:.54})
 },TOP,{shutter:.32});
 const dive=t=>[0,2824-8*t-18*max(0,t-1.5)**2,241*t-480];
 const overturn=t=>-PI*ease(.38,2.78,t);
 cut('invert',3,t=>{
   const j=eagle(dive,t,{up:W3,roll:overturn(t),head:[.60-.83*smooth(.3,1.7,t),.32*gate(t,.7,2.15,.62),-.15*sin(t*1.4)],ab:.35,ail:.36*sin(PI*t/3)});
   const cam=camJ(j,jig(add(EYE,[.19-.26*smooth(-.4,3.6,t),-.068,.83-.26*smooth(.3,3.8,t)]),t,.003,21,10),add(EYE,[.015,-.085,0]),71,.035*wob(t,8));
   return setup({...cam,ap:.004,fd:.695-.22*smooth(.3,3.8,t)},[j],{...HIGHLIGHT,exp:.56,flare:.7},{shr:.53,shc:EYE});
 },TOP);
 const spiral=t=>[19*t*t,2765-64*t-18*t*t,226*t-554];
 const ahead=t=>add(spiral(t+.78),[-10+6*t,-45+9*t,5]);
 const canyon={...TOP,cl:[.416,960,6180,0],can:[0,1000,420,2440],off:[-1600,1150],far:17000};
 cut('reverse',3,t=>{
    const j=eagle(spiral,t,{up:W3,roll:-PI+2.44*ease(.24,2.76,t),ab:.85,tip:.79,vap:.36,ail:-.21});
    const b=raider(ahead,t,{roll:.31,ab:.74,tip:.71});
    const c=camJ(j,[1.43,3.61,-12.5],[-.15,-.23,7.3],59-.8*t);
    const s=setup(c,[j,b],{...HIGHLIGHT,exp:.485});
    iceTrail(s,b,ahead,t,.78);return s
 },canyon);
 const chase=t=>[-17*t*t+59*t,2280-68*t+15.4*t*t,260*t-544];
 const foe=t=>add(chase(t+.34),[18-7*t,4,12]);
 cut('canyon',4,t=>{
    const j=eagle(chase,t,{ab:1,tip:1,vap:.58,roll:.29*sin(t*1.7)}),b=raider(foe,t,{roll:-.24,tip:.9,ab:.77});
    const k=ease(-.5,4.5,t),cam=camJ(j,jig([-11+16*k,7-3*k,-26-7*k],t,.045),[2-4*k,.57,8],51-7*k,-.26+.38*k);
    const s=setup(cam,[j,b],HIGHLIGHT);
    iceTrail(s,b,foe,t,.55);iceTrail(s,j,chase,t,.44);return s
 },{...canyon,can:[115,610,230,2270],cl:[.386,1080,6350,0],off:[1550,-3150]});
 finishChase()
}


// From the pilot's eye to the rail. Hand over the camera from one rigid body
// to another. The carrier removes part nine when the independent mesh takes over.
const ARENA={...TOP,cl:[.438,1080,5810,0],deck:[1590,670,370,1],off:[-3200,750],can:[0,700,305,2520]};
function finishChase(){
 const e=t=>[14*sin(t*1.42),2530+14*sin(t*.86),254*(t-1.8)];
 const d=t=>add(e(t),[11*cos(t*1.42)+22*(1-smooth(0,1.65,t)),8*cos(t*.86)+4-6*sin(t*2),164-13*t]);
 cut('tone',3,t=>{
   const j=eagle(e,t,{ab:.71,g:.19,sh:.013,head:[0,.035,0]}),b=raider(d,t,{ab:.92,g:1.2});
   const eye=inside(j,t);
   eye.fov=1.24-.23*ease(.36,2.85,t);
   const s=setup(eye,[j,b],{...HIGHLIGHT,exp:.39},{shr:.89,shc:EYE,object:b.p});
   return s
 },ARENA,{hud:sight,hudglow:true});
 const dilate=warp([[0,.72],[.55,.22],[1,.088],[1.9,.14],[2.7,.48],[3,1]]);
 const go=dilate(.84),lead=t=>[0,2532+3*t,260*t];
 const rail=at(eagle(lead,0,{sh:0,roll:0}),-3.32,.06,-1.325);
 const flight=t=>add(rail,[.89*t,2*t+5*t*t,260*t+169*t*t]);
 cut('rail',3,t=>{
    const u=dilate(t)-go,k=smooth(.3,2.9,t);
    const j=eagle(lead,u,{ab:.66,fired:u>=0,sh:.002});
    const cam=camJ(j,jig([-5.5-1.12*k,-1.24-.4*k,-.42-4.3*k],t,.005+.01*k),[-3,.14,-1.45+7*k],72+14*k,-.17);
    const s=setup(cam,[j],{...HIGHLIGHT,exp:.56,bloom:.13},{shr:2,shc:[-3.3,0,-1.25]});
    if(u>=0)motor(s,shoot(s,'heater',flight,u,0,{len:1.46}),.32+.42*smooth(.05,.15,u));
    return s
 },ARENA,{shutter:.32});
 // Impact at local time zero. The trajectories meet at a single common point.
 const bandit=t=>[20*t*t,2460-43*t-13*t*t,253*t];
 const seeker=t=>add(bandit(t),[-7*t+14*t*t,-11*t*t,215*t]);
 const rush=warp([[0,.76],[.74,.48],[1.7,.18],[2.95,.12]]),meet=rush(3)+.36;
 function intercept(u,show=true){
    const b=raider(bandit,u,{ab:1,tip:1,vap:.38}),s=setup(null,show?[b]:[],HIGHLIGHT);
    const m=shoot(s,'heater',seeker,u,-4,{len:1.46,tr:{life:1.05,a:.37}});
    flares(s,bandit,u,[-.91,-.90,-.71,-.70,-.52,-.51,-.34,-.33],{up:-4,seed:16});
    return {s,b,m}
 }
 cut('ride',3,t=>{
   const u=rush(t)-meet,{s,m,b}=intercept(u),k=ease(-.5,3.45,t);
   const c=at(m,1.13-1.61*k,.48+.24*k,-2.3-.65*k);
   const to=mix3(at(m,.025,.05,.7),add(c,nrm(sub(b.p,c)),4),.28+.45*k);
   s.cam=camAt(c,jig(to,t,.007,37),55-7*k,-.35+1.12*k);
   return s
 },ARENA,{shutter:.32});
 const close=t=>-.36+.18*t;
 cut('last',2,t=>{
   const u=close(t),{s,b,m}=intercept(u);
   const cam=camAt(add(b.p,[-30+3*t,9-6*t,-51+19*t]),jig(add(b.p,[0,0,-10+4*t]),t,.045,51),52+.55*t,.24-.41*t);
   s.cam=cam;return s
 },ARENA,{shutter:.34});
 const beat=warp([[0,.49],[.24,.092],[2.1,.19],[3,.69]]);
 const anchor=bandit(0),v=[0,-43,253],basisB=raider(bandit,0,{sh:0}).M;
 function explosion(u,s){
    wreck(s,basisB,v,u,{spin:.96});
    blast(s,anchor,v,u,20.5,{seed:15,n:8,arms:14,sparks:440,light:.6,sspeed:.73});
    return s
 }
 cut('fracture',3,t=>{
    const u=beat(t)+.005,k=smooth(0,3.15,t);
    const cp=add(add(anchor,v,.71*u),[-31-31*k,13-11*k,-18+31*k]);
    const cam=camAt(cp,jig(add(anchor,v,.69*u),t,.16+exp(-3*t)*.66,19),53+13*k,-.20+.31*k);
    return explosion(u,setup(cam,[],{...HIGHLIGHT,bloom:.118,exp:.176-.054*gate(t,.15,1.15,.68),white:.64*exp(-t*18)}))
 },ARENA,{shutter:.45});
 const brush=warp([[0,.66],[.62,.42],[1.4,.106],[2.26,.20],[2.92,1.0]]);
 const edge=brush(1.58);
 const buzz=t=>[19+18*t,2451-98*t-15*t*t,113+t*325];
 cut('embers',3,t=>{
   const u=brush(t)-edge,j=eagle(buzz,u,{ab:.92,fired:true,roll:1.12+.52*u,tip:.9,vap:.33,head:[-.61,0,0]});
   const cam=camAt(add(j.p,[19+8*sin(t),4.7,26-7*t]),jig(add(j.p,[-2,0,0]),t,.09,7),54+.8*t,-.22+.19*t);
   const s=setup(cam,[j],{...HIGHLIGHT,bloom:.148,exp:.30,white:.82*smooth(2.67,3,t)});
   if(u>-.56)explosion(.56+u,s);else s.jets.push(raider(bandit,.56+u));
   return s
 },{...ARENA,cl:[.397,1010,6200,0]},{shutter:.29});
 home()
}


// Coda. A gap in the score carries us from high white cloud to the cold sea.
// Falling fragments kick up a fan of spray, atomised into turbulent mist.
const COAST={...POLAR,off:[640,1190],mist:.00017,amp:1.46,foam:.54};
const SUNSET={light:'gold',deck:[1560,470,250,1],cl:[.447,1100,4510,0],off:[-2300,700],low:[.92,.57,.38],sig:.037};
const AMBER={exp:.51,split:.73,bloom:.12,flare:.64,con:.49,ca:.004,tint:[1,.99,1.04]};
function spray(s,t){
 if(t<0)return;
 const rng=Rng(427);s.splash=t;
 // Expanding whitewater crown
 for(let i=0;i<108;i++){
    const a=2*PI*rng(),speed=rng.r(20,56),vy=rng.r(3,19);
    const pos=u=>[cos(a)*speed*u,max(.0,vy*u-16*u*u),sin(a)*speed*u+18*u];
    trail(s.puffs,pos,t,{t0:0,t1:min(.96,vy/16),life:.74,r0:.39,grow:5.5,dt:.019,seed:300+i,g:.73,a:.38,rise:.3});
 }
 // A faster vertical jet inside the ring.
 for(let i=0;i<43;i++){
    const a=6.283*rng(),speed=rng.r(5,43),vy=rng.r(36,120)-speed*.65;
    const delay=rng.r(0,.14);
    for(let j=0;j<52;j++){
       const k=.02+j/52,age=t-delay-.035*k,x=(1-exp(-1.66*max(age,0)))/1.66;
       const h=max(0,x*k*vy-4.8*age*age);
       const spin=hash(i,j,1),randomWidth=hash(i,j,2),lateral=hash(i,j,3)-.5;
       if(age<=0||h<=0)continue;
       const w=(.24+1.64*(1-k)+1.32*x)*(.38+randomWidth);
       const p=[cos(a)*speed*x*k+w*lateral*2.4,h,sin(a)*speed*x*k+x*k*28];
       s.puffs.push({p,r:w*(1.35+1.2*age),a:.54*smooth(2.1,.47,age),g:.56+.38*k,s:spin+(i%5?1.57:0)})
    }
 }
 // Fine droplets travel farther, with a separate draw for each streak.
 for(let i=0;i<1410;i++){
    const a=rng()*6.283,speed=rng.r(15,82),v=rng.r(22,143)-speed*.55,delay=rng()*.2,age=t-delay,drag=rng.r(.85,2.15);
    const width=rng();const point=x=>{const l=(1-exp(-drag*x))/drag;return [cos(a)*speed*l,v*l-4.9*x*x,28*l+sin(a)*speed*l]};
    if(age>0)s.streaks.push({a:point(age),b:point(max(0,age-.009)),w:.017+.052*width,i:.95*smooth(1.75,.35,age),c:[.8,.87,1]})
 }
 s.wake=[[0,45*t,0,1,2.6]];
}
function credit(x,t){
 x.save();
 const alpha=smooth(.12,1.3,t)*(1-smooth(4,4.96,t));
 x.textAlign='center';x.textBaseline='middle';
 x.shadowBlur=30*RS;x.shadowColor='rgba(0,0,0,.6)';
 x.fillStyle='#fffaf0';x.globalAlpha=alpha;
 x.font='700 158px Bahnschrift,Arial,sans-serif';
 const gap=18+t*3.5;x.letterSpacing=gap+'px';x.fillText('BREAK NORTH',960+gap/2,500);
 x.letterSpacing='10px';x.font='500 31px Bahnschrift,Arial,sans-serif';x.globalAlpha=alpha*smooth(.55,1.7,t);
 x.fillText('McDONNELL DOUGLAS   /   F-15 EAGLE',965,622);x.restore()
}
function home(){
 const fall=t=>[0,430-215*t,-220+110*t];
 function wreckage(s,u){
    const q=fall(u),M=M4.trs(q,-1.38*u,2.41*u,u*5.15);
    s.jets.push({hull:'bandit',M,clip:[0,0,1,1.62],burn:.94,shade:.74});
    trail(s.puffs,fall,u,{dt:.0027,r0:1.3,grow:6.35,a:.61,g:.114,g1:.055,life:2.7,heat:.82,cool:.095,seed:6});
    for(let i=1;i<8;i++){
       const p=add(q,[14*sin(i*13.8)*u,4*i*u,11*cos(i*7.4)*u]);
       s.jets.push({hull:'shard',M:M4.trs(p,6*u,11*u,i,.67),burn:.9});
    }
 }
 cut('fall',2,t=>{
    const c=add(fall(t),[24+3*t,18+43*t,31+17*t]);
    const cam=camAt(c,jig(add(fall(t),[0,9-6*t,0]),t,.13,46),53-.4*t,.46-.28*t);
    const s=setup(cam,[],{...WINTER,white:.86*(1-smooth(0,.55,t)),exp:.62});
    wreckage(s,t);return s
 },{...COAST,cl:[.33,374,1650,0],far:4800});
 const T=warp([[0,.8],[.36,.53],[.70,.24],[2,.35],[3,.76]]),hit=T(.42);
 cut('whitewater',3,t=>{
    const u=T(t)-hit,k=smooth(.1,3,t);
    const cam=camAt(jig([76+9*k,14+2*k,-68+18*k],t,.09+.66*exp(-7*abs(t-.6)),67),[0,11+12*k,6],54+8*k,-.067+.084*k);
    const s=setup(cam,[],{...WINTER,exp:.69});
    if(u<0)wreckage(s,2+u);
    else{
      spray(s,u);
      s.shock={p:[0,1,0],r:5+172*u,k:.018*exp(-u*5)}
    }
    return s
 },COAST,{shutter:.32});
 const pull=t=>[24-6*t,17+37*(t-1.36)**2,288*(t-1.38)];
 cut('escape',3,t=>{
    const j=eagle(pull,t,{ab:.87,fired:true,g:.38,tip:.91,vap:.47,roll:-.32-.32*sin(t*1.78)});
    const cam=camJ(j,jig([-8.7,2.47,-15.5],t,.085,14),[1.48,1,4.6],64,-.12);
    const s=surface(setup(cam,[j],{...WINTER,exp:.72,white:.65*smooth(2.70,3,t)}));
    if(t<1.85)spray(s,.72+.33*t);iceTrail(s,j,pull,t,.53);return s
 },COAST);
 const P=t=>[-36*sin(.39*t),2500+8*t,231*(t-2)];
 const wing=t=>add(P(t),[18,4,-31+t*4.6]);
 cut('quiet',4,t=>{
    const u=t-1,j=eagle(P,u,{ab:0,fired:true,head:[.59*gate(t,1.35,2.65,.74),-.025+.05*cos(t*1.66),.074*sin(t*1.6)],roll:-.22}),w=eagle(wing,u,{tail:BLUE,ab:0,roll:.08});
    const k=ease(-.3,4.2,t),cam=camJ(j,jig(add(EYE,[-.145+.03*k,.1,.72+.25*k]),t,.0016,47,6),add(EYE,[.1,-.09-.027*k,0]),67,.028);
    return setup({...cam,fd:.62+.31*k,ap:.003},[j,w],{...AMBER,exp:.78,white:.67*(1-smooth(0,.54,t))},{shr:.62,shc:EYE})
 },SUNSET);
 cut('return',6,t=>{
    const u=t+3,j=eagle(P,u,{ab:.076,fired:true,roll:-.19}),w=eagle(wing,u,{tail:BLUE,ab:.082,roll:.11});
    const k=ease(-.65,6.75,t),c=add(j.p,[-30+13*k,8-12*k,13-54*k]);
    const cam=camAt(c,jig(add(j.p,[4+5*k,2,-2]),t,.036),59-7*k,.15-.255*k);
    return setup(cam,[j,w],AMBER)
 },SUNSET);
 const final=t=>[32*t+6*t*t,2520+93*t+13*t*t,211*t];
 cut('north',5,t=>{
    const j=eagle(final,t,{ab:.47,fired:true,roll:.09}),w=eagle(u=>add(final(u),[23,5,-13]),t,{tail:BLUE,ab:.47,roll:-.11});
    const cam=camAt([2,2522,-111],[94,2649,390],52,-.03);
    const k=smooth(0,1.7,t);
    const s=setup(cam,[j,w],{...AMBER,exp:.36-.265*k,fade:1-smooth(3.35,4.98,t)});
    for(const q of [j,w])for(const e of [-1,1]){
       const pos=u=>add(final(u),[e*1.03+(q===w?23:0),q===w?5:0,(q===w?-13:0)-9]);
       trail(s.puffs,pos,t,{t0:0,life:4,dt:.0028,r0:.55,grow:2.4,a:.13,g:.78,seed:12*e})
    }
    return s
 },SUNSET,{hud:credit})
}
