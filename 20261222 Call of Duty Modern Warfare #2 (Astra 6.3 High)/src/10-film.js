const SHOTS=[],tr=(...a)=>M4.trs(...a), mm=(a,b)=>M4.mul(a,b),pt=(a,b)=>M4.pt(a,b);
const night={zen:[.019,.044,.091],hor:[.162,.244,.32],sunD:[-.3,.22,-1],sunG:[.18,.184,.17],amb:[.032,.044,.062],grd:[.017,.024,.03],fog:[.013,.084,.0025],fogA:[.045,.077,.093],fogN:.41,wet:.03,rain:.76,exp:1.39,sat:.94,con:.46,grain:.019,hand:.28,ap:6,ca:.19};
const camera=(p,to,roll=0,shake=0,focus=dist(p,to))=>({p,to,roll,shake,focus});
const glow=(p,c,size,l=1)=>sprite(S_GLOW,p,size,mul(c,l),1);
function city(t,E,go=true){
 E.sun([-.21,.48,-1],[.4,.55,.76],[0,4,0],52);
 for(let s of S2)for(let i=-3;i<=3;i++){
  let p=[s*7.94,go?3.14:4,48*i-2.579],col=go?signal:[1,.008,.002];
  E.prop(go?ST.green:ST.red,tr(p));glow(add(p,[0,0,.079]),col,1.31,.41);
  if(abs(i)<1)E.point(add(p,[0,0,.225]),mul(col,1.6))
 }
 for(let s of S2)for(let i=-7;i<=7;i++)glow([s*7.5,6.45,16*i+7],gold,2.3,.25);
}
function ambulance(t,E,x,z,v=14,yaw=0,lights=true){
 const M=tr([x,0,z],yaw,.003*wob(t*4,4),.006*wob(t*2,16));
 E.van=[x,z,cos(yaw),-sin(yaw)];E.prop(ST.medic,M);
 for(let s of S2){
  for(let a of S2){
   let q=pt(M,[s*.925,.38,a*1.867]);E.prop(ST.tire,tr(q,yaw,-v*t/.38));
   if(v>2)smoke(t,{p:[q[0],.09,q[2]+.19],rate:24,life:.46,v:[s*.45,.66,v*.82],r0:.19,r1:.94,col:[.224,.29,.37],spread:.14,a:.28,seed:a*10+s})
  }
  const p=pt(M,[s*.807,.963,-3.005]);
  glow(p,ice,1.12,.89);
  if(lights)E.spot(p,pt(M,[s*1.52,.1,-16]),[45,61,73],20,.75,{near:.08});
  let f=(t*1.65+(s>0?.5:0))%1;
  if(f<0)f+=1;
  if(f<.38){
    for(let [y,j] of [[2.388,-1.217],[2.587,2.63]]){
     const P=[s*.547,y,j];E.prop(ST.strobe,mm(M,tr(P)));
     let q=pt(M,[P[0],y+.07,j+sign(j)*.224]);glow(q,marine,2.17,1.09);E.point(q,[.13,1.93,9.84],.461)
    }
  }
  glow(pt(M,[s*1.01,1.46,2.981]),[1,.013,.005],.91,.63)
 }
}
function chopper(t,E,p,yaw,bank,target,scale=1){
 const m=tr(p,yaw,-.072+.018*wob(t*1.35,6),bank,scale);E.prop(PM.heli,m).prop(ST.airkit,m);
 for(let a of S2)E.prop(PM.rotor,mm(m,tr([0,2.73+.398*a,0],t*34*a)));
 let h=pt(m,[0,-1.24,-4.31]);E.spot(h,target,[753,1040,1431],10,.69);glow(h,ice,4,1);
 if(cos(t*6.9)>.51)glow(pt(m,[0,2.4,8.85]),[1,.038,.012],2.2,2.14)
}
function quad(t,E,p,yaw=0,tilt=-.23,bank=0){
 let M=tr(p,yaw,tilt+.031*sin(t*12),bank+.048*sin(t*9));
 E.prop(ST.drone,M);
 for(let s of S2)for(let j of S2)E.prop(ST.blades,mm(M,tr([s*.642,.118,j*.558],s*j*t*138)));
 let h=pt(M,[0,-.19,-.531]);glow(h,[1,.016,.002],.682,.998);
 E.point(pt(M,[0,-.229,-.542]),[.46,.012,.001],.06);
 return h
}
function kaboom(t,E,p,s=1){
 if(t<0)return;
 explosion(t,{p,s});let a=boom(t,0);E.point(p,mul([980,311,59],a*s),2.5);
 if(a>.025)E.spot(p,add(p,[0,-12,-5]),mul([1307,458,92],a*s),76,.54);
 for(let j=0;j<5;j++)sparks(t,{p,n:64,sp:s*(12+j),dir:[sin(j*4),.34+sin(j*1.9),cos(j*4)],cone:1.49,life:1.5,seed:37+j,w:.016});
 smoke(t,{p,t0:0,t1:.69,rate:45,r0:1.28*s,r1:5.2*s,life:5.4,v:[1.45,2.51,.66],a:.78,col:[.093,.088,.088]});
 for(let i=0;i<38;i++){
  let r=hash(i,6),q=ballistic(p,[sin(i*3.78)*22*r,(hash(i,7)-.29)*11,cos(i*3.78)*21*r],t,9.81,.64);
  if(q[1]>0)E.prop(ST.shard,tr(q,i+t*13,t*17*r,i*2,.33+.75*hash(i,2)))
 }
}
const roofLook={rain:.54,wet:.012,amb:[.036,.051,.066],fog:[.009,.121,.0018],fogA:[.052,.093,.138],sunG:[.278,.166,.098],sunD:[-.38,.112,-1],zen:[.018,.043,.077],hor:[.137,.201,.249],exp:1.39,con:.48};
function rooftop(t,E){
 E.sun([-.32,.22,-1],[.431,.37,.29],[0,1.4,0],17);
 E.spot([-3,3,-5],[0,1,0],[31,69,113],53,.72);
 E.spot([3.2,2.6,2.6],[0,1,-1],[49,22,6.9],51,.71);
 E.point([-1.6,.76,.9],[.08,.549,1.87],.4);
 for(let [x,y,z,r] of [[-21,-7,-48,1],[24,-9,-62,1.54],[-62,-8,-106,1.98]]){
  smoke(t,{p:[x,y,z],rate:4,life:18,r0:2,r1:10*r,v:[.71,1.99,.13],wind:9,col:[.154,.155,.167],a:.446,seed:x});
  glow([x,y+4,z],[1,.238,.039],9,.76)
 }
}
function packageScene(t,E,steady=false){
 E.prop(ST.case).prop(ST.cabin).prop(ST.screen,tr([-.39,1.64,-.562],.307,-.078));
 E.spot([.36,2.41,-.69],[0,1,0],[2.46,2.82,2.97],42,.58,{near:.066});
 E.spot([-1,2.18,.182],[0,1,0],[.29,.78,1.36],42,.77,{near:.05});
 E.point([.51,1.48,1.2],steady?[1.14,.864,.42]:[1.72,1.266,.733]);
 if(!steady)E.point([.834,1.26,.342],mul([.017,.23,1.68],.12+pow(.5+.5*cos(t*10.43),4)),.23);
 E.point([-.33,1.59,-.297],[.009,.076,.054])
}
function operator(t,E,p,aim,yaw,ap,shots=[],other={}){
 const rec=recoilAt(t,shots),h=E.man({t,p,yaw,aim,ap,rec,...other},other.look||'lead');
 for(let [mesh,bone] of [['mask',3],['carrier',2],['belt',0],['patch1',4],['patch-1',7]])E.prop(ST[mesh],h.bones.subarray(bone*16,bone*16+16));
 let f=flashAt(t,shots,.059),q=muzzleOf(h.gun),d=fwdOf(h.gun);
 if(f>0){
  E.point(q,mul([5,2.36,.48],f),.183);
  sprite(S_FLASH,add(q,d,.063),.238,[3.72,1.721,.229],1,{seed:floor(t*53)});
  glow(q,[1,.255,.05],1.01,.29)
 }
 for(let [j,a] of shots.entries()){
  let b=t-a;if(b<0||b>1.41)continue;
  if(j%2===0)tracer(t,a,q,add(q,d,78),[22,9,2],198);
  smoke(t,{t0:a,t1:a+.09,p:q,r0:.048,r1:.33,spread:.046,v:[.427,.439,-.63],rate:31,a:.34,life:1.14,seed:j,col:[.27,.3,.32]});
  let shell=ballistic(pt(h.gun,[.031,.065,-.028]),[1.87+hash(j),1.04+hash(j,7),.38+hash(j,3)],b);
  if(shell[1]>.1)E.prop(ST.brass,tr(shell,b*31,b*21,j+b*27))
 }
 return h
}
function makeShots(){
 ST.brass=new Mesh().mat(PAINT,.93,.67,.22,.33,.61).cyl(0,-.022,0,.022,.006,.006,8).upload();
 const arr=(...keys)=>keys.map(k=>({mesh:ST[k]}));
 const street=arr('ground','block','street','far'),skyline=arr('horizon'),roof=arr('roof','horizon'),bridge=arr('ground','bridge');
 const tower=(set,p,s)=>set.push({mesh:ST.tower,m:tr(p,.27,0,0,s)});
 tower(street,[12,0,-245],.275);tower(roof,[-31,-23,-174],.34);tower(skyline,[-33,-25,-169],.337);tower(bridge,[93,0,-186],.41);
 for(let s of S2)for(let j=-9;j<10;j++)if(hash(j,s,5)>.3)street.push({mesh:ST['car'+floor(hash(j,s)*4)],m:tr([s*(6.841+.155*wob(j,7)),0,j*8+4],(s>0?0:PI)+.028*wob(j,4))});
 const addShot=(id,dur,set,look,scene,cam,opts={})=>SHOTS.push({id,dur,set,look:{...night,...look},scene,cam,...opts});
 const dry={noRefl:true},inside={rain:0,amb:[.015,.023,.026],grd:[.006,.012,.019],skyK:0,hor:[.011,.018,.026],zen:[.014,.016,.021],fog:[.003,.01,.002],fogA:[.008,.017,.021],hand:.35,con:.321,exp:1.04};
 // 00:00. The blackout. Camera clears the roofs as the search light passes.
 addShot('01',6,skyline,{...roofLook,lens:20,hand:.14,rain:.33,sunG:[.118,.111,.096]},(t,E)=>{
  rooftop(t,E);chopper(t,E,[37-9.95*t,18.51+2.25*sin(t*.593),-20-3.3*t],.912,-.17+.044*t,[-20+.83*t,-21,-45+5*t]);
 },t=>camera([14-2.44*t,13.1+1.54*t,41.3-3.82*t],[-6+.61*t,26.67-.82*t,-78],-.025+.006*t,0,116),{...dry,fade:[1.3,0],text:[{t:[1.43,5.17],k:'place',s:'PARIS   /   05:14\nLEFT BANK'}]});
 // 06:00. Unit Twelve.
 addShot('02',4.5,street,{lens:24,hand:.44},(t,E)=>{
  city(t,E,false);ambulance(t,E,1.47,29-12*t,12);E.spot([-7.6,6.32,7],[1,0,1],[89,44,16],59,.7)
 },t=>{let z=29-12*t;return camera([6.21-.25*t,.49+.17*t,z-14.61+1.84*t],[1.07,1.35,z-.428],-.059+.021*t,.039)});
 // 10:12. Cargo.
 addShot('03',4.5,[],{...inside,lens:23,ap:5.9},(t,E)=>packageScene(t,E),t=>camera([.513-.134*t,1.82-.099*t,1.793-.071*t],[.008,1.157-.02*t,.072],-.049+.012*t,.054,1.73-.079*t),dry);
 // 15:00. Night watch.
 addShot('04',3.5,roof,{...roofLook,lens:28,ap:8.6},(t,E)=>{
   rooftop(t,E);operator(t,E,[0,0,-1.48],.22,-.27,-.29,[],{hy:-.32+.42*smooth(.82,2.6,t),hp:.04*sin(t*2)});
   operator(t,E,[-2.3,0,-1.87],.7,-.1,-.28,[],{kneel:1,look:'op'})
 },t=>camera([.43+.295*t,1.33+.145*t,.86-.286*t],[-.38,1.492,-1.68],.021,.021,2.46-.204*t),dry);
 // 18:12. Control switches the lights.
 addShot('05',3.5,street,{lens:35,ap:11.6,hand:.14},(t,E)=>{
  city(t,E,t>1.275);ambulance(t,E,1.47,45-11.5*t,11.5)
 },t=>camera([6.44+.146*t,3.36+.08*t,1.819-.227*t],[7.766,3.623-.12*smooth(1,2.6,t),-2.42],.01,0,4.617-.266*t));
 // 22:00. Moving through the lights.
 addShot('06',4,street,{lens:19,ap:4,hand:.22},(t,E)=>{
  city(t,E);ambulance(t,E,1.57,35-17*t,17)
 },t=>{let z=35-17*t;return camera([-2.6+1.09*t,1.01+t*t*.544,z+7.622+1.57*t],[1.9,1.452,z-2.2*t],.063-.021*t,.046)});
 // 26:00. Air cover.
 addShot('07',4,skyline,{...roofLook,lens:19,hand:.378},(t,E)=>{
  rooftop(t,E);chopper(t,E,[10-4.2*t,11.5+1.39*sin(1.6*t),-4*t],.49,-.227-.078*sin(t),[-12,-21,-67+9*t])
 },t=>camera([29.3-5.29*t,14.2-.87*t,6-8.3*t],[9-4.2*t,11.5,-4*t],.098-.07*t,.064),dry);
 // 30:00. They are not alone.
 const enemy=(t,E)=>{city(t,E);let z=28-12*t;
  quad(t,E,[-1+.78*sin(t),10.83-1.73*t,z],.072,-.235,-.21*sin(2*t));
  quad(t,E,[2.61+.46*sin(2*t),11.26-1.32*t,z+3.7-.85*t],-.036,-.294,.2);
  E.spot([-3,13,z-4.79],[-1,8,z],[68,39,19],46,.75)};
 addShot('08',4,street,{lens:24,ap:5,hand:.383},enemy,t=>{
  let z=28-12*t;return camera([-2.6+.488*t,9.843-1.585*t,z-7.6+.851*t],[-.55+.61*sin(t),10.92-1.716*t,z],-.148+.059*t,.036)});
 // 34:00. Running to the edge.
 addShot('09',4,roof,{...roofLook,lens:20,hand:.76},(t,E)=>{
  rooftop(t,E);for(let s of S2){
   const u=t+.29*s,d=2.7*u-.77*sq(max(0,u-2.56)),v=max(0,2.7-1.54*max(0,u-2.56));
   operator(t,E,[s*1.39,0,7.2-d],.28+.36*smooth(2.81,4,t),0,-.165,[],{d,v,ph:.21*s,crouch:.22,look:s>0?'lead':'op'})
  }
 },t=>camera([3.96-.48*t,.401+.28*t,8.64-2.07*t],[.423,1.127,6.51-2.49*t+.81*sq(max(0,t-2.84))],-.075+.012*t,.159),dry);
 // 38:00. Descending on the van.
 addShot('10',3.5,street,{lens:18,hand:.41},(t,E)=>{
  city(t,E);let z=31-16*t;ambulance(t,E,1.65,z,16);quad(t,E,[-.96+.56*t,8.63-.95*t,z+17-2.94*t],-.114,-.33,-.086);
  quad(t,E,[4.96,8.611-.67*t,z+12-2*t],.08,-.27,.154)
 },t=>{let z=31-16*t;return camera([-.97+.62*t,9.39-.92*t,z+19.5-2.94*t],[1.348,3.36,z+1.01],.11-.046*t,.05,4+t*2.23)});
 // 41:12. Acquire.
 addShot('11',2.5,roof,{...roofLook,lens:25,ap:7},(t,E)=>{
  rooftop(t,E);operator(t,E,[1.39,0,-1.541],.35+.65*smooth(.23,1.68,t),.142,-.21,[],{ay:.13-.12*t,crouch:.317});
  operator(t,E,[-1.39,0,-1.48],.74,-.05,-.236,[],{kneel:.6,look:'op'})
 },t=>camera([2.79-.31*t,1.354+.042*t,-2.88],[1.29,1.388,-1.91],-.043,.062),dry);
 // 44:00. Over the barrel.
 const fireA=bursts([[.47,4],[1.61,6]],635);
 addShot('12',3,roof,{...roofLook,lens:21,ap:6.1,hand:.466},(t,E)=>{
  rooftop(t,E);operator(t,E,[0,0,-1.49],1,.125,-.21,fireA,{ay:.16*t-.284,crouch:.164});
  operator(t,E,[-2.46,0,-1.63],1,.25,-.216,[],{kneel:.43,look:'op'})
 },t=>camera([1.32-.185*t,1.228+.087*t,-2.267-.18*t],[.025,1.402,-1.951],.043,.061+.29*recoilAt(t,fireA),1.366-.07*t),dry);
 // 47:00. Sparks track across the first airframe.
 const fireB=bursts([[.345,5],[1.86,5]],681);
 addShot('13',3,street,{lens:31,hand:.674},(t,E)=>{
  city(t,E);let z=25-14*t,p=[-.62,7.81-.41*t,z];quad(t,E,p,.08,-.19,-.3+.24*t);
  for(let [i,a] of fireB.entries()){
   let d=t-a,e=[-.62+.83*wob(i,8),7.81-.41*a,25-14*a];
   tracer(t,a-.115,[-14,21,0],e,[26,12,4],dist([-14,21,0],e)/.115);
   if(d>=0&&i%3!==1){sparks(d,{p:e,n:31,dir:[1,.35,2.2],sp:8,life:.56,w:.013,seed:i});E.point(e,mul([8,3,1],exp(-d*21)))}
  }
 },t=>camera([2.16+.304*t,7.14-.44*t,20.5-13.6*t],[-.62,7.612-.41*t,25-14*t],-.07*t,.091+.132*recoilAt(t,fireB)));
 // 50:00. First kill.
 addShot('14',3,street,{lens:26,hand:.485},(t,E)=>{
  city(t,E);let u=(t-.58)*.56;if(u<0)quad(t,E,[-.611,6.54,-u*14],0,-.32,-.42);
  kaboom(u,E,[-.611,6.54,0],.95);ambulance(t,E,1.7,-11-9*t,9)
 },t=>camera([-5.66+.39*t,2.16+.47*t,-13.6-1.91*t],[-.43,6.267+.46*t,.16],-.117+.057*t,.043+1.281*boom(t,.58,.56)));
 // 53:00. Search.
 addShot('15',3,roof,{...roofLook,lens:29,ap:7},(t,E)=>{
  rooftop(t,E);operator(t,E,[0,0,-1.49],1,.233,-.168,[],{crouch:.271,hy:-.716*smooth(.41,1.36,t)+.958*smooth(1.62,2.86,t),ay:.146-.22*t,hp:.112});
  E.point([-.6,1.28,-2.84],mul([4.7,1.83,.49],exp(-t*1.59)))
 },t=>camera([1.51-.051*t,1.51+.027*t,-1.19-.49*t],[.021,1.535,-1.75],-.044,.065),dry);
 // 56:00. Street pass.
 addShot('16',3,street,{lens:16,hand:.16},(t,E)=>{
  city(t,E);ambulance(t,E,1.79,28-17*t,17)
 },t=>camera([4.271,.332+.092*t,-2.442],[1.29,1.564,7.7-17.5*smooth(.73,2.64,t)],.028,.049+.18*exp(-sq((t-1.79)*4))));
 // 59:00. Last pursuer.
 addShot('17',3,street,{lens:25,hand:.396},(t,E)=>{
  city(t,E);let z=24-17*t;ambulance(t,E,1.73,z,17);quad(t,E,[2.17+.487*sin(t*2.2),4.24-.315*t,z+12-2.29*t],.013,-.269,-.18);
 },t=>{let z=24-17*t;return camera([1.97,2.95,z+3.05],[2.28,4.216-.338*t,z+11.58-2.29*t],-.081+.052*t,.135)});
 // 62:00. The searchlight finds it.
 addShot('18',2.5,street,{lens:15,hand:.52},(t,E)=>{
  city(t,E);let z=23-18*t;ambulance(t,E,1,z,18);quad(t,E,[1.6,4.13,z+7.5-.53*t],.015,-.3,.341);
  chopper(t,E,[-3.41,13.56,z+22],-.223,.18,[1.3,2,z+5.11])
 },t=>camera([-3.98+.97*t,5.16+1.32*t,11-18*t],[1.16,6.07,26-18*t],-.142+.094*t,.107));
 // 64:12. Crossfire.
 const last=bursts([[.21,6],[1.394,7]],690);
 addShot('19',2.5,roof,{...roofLook,lens:24,hand:.67},(t,E)=>{
  rooftop(t,E);operator(t,E,[0,0,-1.55],1,-.115,-.418,last,{ay:.22*t-.218,crouch:.207});
  operator(t,E,[1.88,0,-1.49],1,-.2,-.41,last.map(x=>x+.16),{look:'op',crouch:.411})
 },t=>camera([-.71-.279*t,1.146+.052*t,-2.876-.26*t],[.22,1.36,-1.948],.06,.095+.35*recoilAt(t,last)),dry);
 // 67:00. Slow time.
 addShot('20',2.75,street,{lens:25,ap:6.4,hand:.47},(t,E)=>{
  city(t,E);let z=8-4*t;ambulance(t,E,1.23,z-5.23,4);quad(t,E,[1.85,3.92-.192*t,z],.048,-.259,-.146*t);
  let p=[1.42,3.83-.192*1.68,8-4*1.68];
  tracer(t,1.12,[-13,19,8],p,[24,9,2],dist([-13,19,8],p)/.56);sparks(t*.4,{p,t0:1.68*.4,n:99,sp:8,dir:[1,0,1],life:1.45,w:.011});
  E.point(p,mul([4,1.191,.258],boom(t,1.68)));
  smoke(t,{p,rate:23,t0:1.71,r0:.086,r1:.51,life:1.3,v:[.19,.32,.43],spread:.085,a:.57,col:[.14,.14,.159]})
 },t=>camera([3.978-.556*t,3.384-.083*t,5.543-3.787*t],[1.72,3.783-.186*t,8-4*t],.18-.117*t,.046+.19*boom(t,1.68)));
 // 69:18. Detonation behind the ambulance.
 addShot('21',4.25,street,{lens:23,hand:.344},(t,E)=>{
  city(t,E);let u=(t-.25)*.42;
  if(u<0)quad(t,E,[1.811,3.506,-u*18],0,-.22,-.4);
  kaboom(u,E,[1.811,3.506,0],1.67);
  ambulance(t,E,1.32,-4.3-18*u,7.56);
  for(let j=0;j<2;j++)sparks(u,{p:[-1+j*4,.19,0],t0:.173,n:121,sp:20,life:1.94,col:[35,10,1.5],dir:[-1+2*j,.391,-1],w:.016})
 },t=>camera([-4.64-.23*t,.742+.082*t,-16.67-3.97*t-6.12*smooth(2.2,4.25,t)],[1.49,2.397+.257*t-1.749*smooth(2.49,4.21,t),-3.461-4.829*t-6.6*smooth(2.5,4.26,t)],-.043+.027*t,.031+1.388*boom(t,.25,.47)));
 // 74:00. Dead air.
 addShot('22',4,street,{lens:38,ap:11,hand:.28},(t,E)=>{
  city(t,E);kaboom(1.35+.527*t,E,[1.8,3.46,0],1.63);
  smoke(t,{p:[1.66,2.52,-.261],v:[1,.811,0],spread:2.4,r0:3,r1:5.8,life:8,rate:5,col:[.08,.075,.074],a:.61});
  shower(t,{p:[.8,5.68,0],sp:9,rate:102,life:1.69});E.point([.32,.76,-.413],mul([51,13,2],.99+.23*wob(t*4,3)))
 },t=>camera([4.73-.86*t,.48+.073*t,17.212-.863*t],[1.5,1.736,0],.022,.02));
 // 78:00. The hospital lights.
 const dawn={...night,hor:[.214,.231,.252],zen:[.057,.114,.196],sunD:[.23,.119,-1],sunG:[1.06,.57,.271],fogA:[.072,.107,.14],rain:.32,con:.392};
 addShot('23',5,bridge,{...dawn,lens:29},(t,E)=>{
  E.sun([.26,.31,-1],[1.25,.724,.327]);ambulance(t,E,.6,15-14.9*t+1.25*sq(max(0,t-3)),14.9);
  for(let a of S2)E.spot([a*5,4.94,-69],[a*2.5,0,-65],[61,91,121],59,.6)
 },t=>{let z=15-14.9*t+1.25*sq(max(0,t-3));return camera([-3.6+.637*t,2.369+.38*t,z+13.15+.42*t],[.367,1.774,z-2.54],.043-.014*t,.054)});
 // 83:00. Lower the rifle.
 addShot('24',4,roof,{...roofLook,...dawn,lens:32,ap:8.72},(t,E)=>{
  rooftop(t,E);operator(t,E,[0,0,-1.48],1-.97*smooth(.431,2.65,t),.403,-.19,[],{hy:.18*smooth(.42,3.7,t),hp:-.197+.164*sin(t*1.84)});
  operator(t,E,[-2.5,0,-1.849],.1,-.05,-.27,[],{look:'op'})
 },t=>camera([1.09+.126*t,1.52+.077*t,-.838+.401*t],[0,1.512,-1.698],-.025,.024),dry);
 // 87:00. Cold chain intact.
 addShot('25',5,[],{...inside,lens:22,hand:.1,ap:5.61},(t,E)=>packageScene(t,E,true),t=>camera([.282-.14*t,1.94+.029*t,1.509-.143*t],[-.107-.044*t,1.279+.085*t,-.102-.066*t],.041-.012*t,.008,1.35-.148*t+.742*smooth(1.38,4,t)),dry);
 // 92:00. The last channel closes.
 addShot('26',8,skyline,{...roofLook,...dawn,lens:23,hand:.119,sunD:[-.05,.175,-1],sunG:[1.387,.713,.237],rain:.075},(t,E)=>{
  rooftop(t,E);chopper(t,E,[11+3.68*t,18+1.94*t,-13-10*t],-.305,.127,[-9,-24,-61])
 },t=>camera([4+1.81*t,12.1+1.636*t,45-2.081*t],[-5,27,-105],-.015+.002*t,0,164),{...dry,fade:[0,1.42],text:[{k:'title',s:'GREEN WAVE',t:[93.15-92,7.48],e:.86}]});
}
