// The camera edit and all animated geometry, evaluated from a single film clock.
const FPS=24, DURATION=54;
const shots=[
  {id:'01', start:0, end:5, name:'The promise', note:'A courier checks a warm seed at the edge of the flying field.'},
  {id:'02', start:5, end:9, name:'Down the runway', note:'A low tracking camera drops away as the glider leaves the cliff.'},
  {id:'03', start:9, end:14, name:'Slate roofs', note:'A bank over a fishing village lets rooftops and a windmill travel beneath the wing.'},
  {id:'04', start:14, end:19, name:'Salt spray', note:'The camera skims the swell as the glider descends to the water.'},
  {id:'05', start:19, end:25, name:'The needles', note:'Stone arches become a slalom course. The camera shifts from chase to profile.'},
  {id:'06', start:25, end:30, name:'Weather closing in', note:'Rain cuts across the lens. The glider threads a narrow passage.'},
  {id:'07', start:30, end:36, name:'The break', note:'A climb out of the squall reveals warm light over the far sea.'},
  {id:'08', start:36, end:41, name:'Landfall', note:'The wind tower appears. The glider approaches the island and touches down.'},
  {id:'09', start:41, end:45, name:'A place for the seed', note:'The light goes quiet as the courier puts the seed into its socket.'},
  {id:'10', start:45, end:51, name:'The garden wakes', note:'A pulse moves from the plinth into the flowers and up to the lantern room.'},
  {id:'11', start:51, end:54, name:'The last sunseed', note:'The camera leaves the courier and holds on the island’s new light.'},
];
const keyframes=[
  [0,[-.29,7.92,-3]],[5,[-.29,7.92,-3]],[6,[.30,8.13,4]],
  [7.5,[.78,8.47,20]],[9,[1.2,14.1,49]],
  [10.5,[-1.2,19.4,80]],[12,[2.4,23,116]],[14,[13.1,22.3,166]],
  [15.8,[6.1,8.4,222]],[17.7,[-.9,2.1,274]],[19,[1,3.2,305]],
  [20.5,[9.2,8.8,334]],[22,[-1.8,11.7,384]],[23.2,[-3.4,12.7,415]],
  [25,[11.9,14.24,464]],[26.5,[3.1,14.6,508]],[28,[.6,18.6,548]],
  [30,[3.8,22.5,595]],[31,[-.7,25,621]],[33,[-8.3,30.7,672]],
  [34.5,[0.1,50.8,707]],[36,[8.6,64.1,755]],[37.5,[7.2,60.2,806]],
  [38.8,[3.8,49.5,842]],[40,[.20,40.18,865]],[41,[-.42,38.78,877]],
  [42,[-.42,38.78,883]],
];
function curve(keys,t){
  if(t<=keys[0][0]) return [...keys[0][1]];
  if(t>=keys.at(-1)[0]) return [...keys.at(-1)[1]];
  const i=keys.findIndex(pair=>pair[0]>t)-1;
  const [l,a]=keys[i],[r,b]=keys[i+1], [pl,p]=keys[Math.max(0,i-1)],[nr,n]=keys[Math.min(keys.length-1,i+2)];
  const u=(t-l)/(r-l), u2=u*u,u3=u2*u;
  const m0=scale(sub(b,p),(r-l)/(r-pl)),m1=scale(sub(n,a),(r-l)/(nr-l));
  return a.map((c,j)=>(2*u3-3*u2+1)*c+(u3-2*u2+u)*m0[j]+(-2*u3+3*u2)*b[j]+(u3-u2)*m1[j]);
}
function route(t){
  const p=curve(keyframes,t);
  if(t<8.1){
    const y=launch.main.at(p[0],p[2]);
    if(Number.isFinite(y))p[1]=mix(y+.986,Math.max(p[1],y+.986),smooth(7.06,7.95,t));
  }
  return p;
}
function trimRoll(t){
  const cue=[[-1,[0]],[5,[.01]],[8,[-.12]],[10,[.16]],[12,[-.28]],[13.6,[-.49]],[16,[.11]],[18,[.13]],[20.2,[-.35]],[22,[.39]],[24.3,[-.46]],[26,[.30]],[27.6,[-.22]],[29,[.27]],[31,[.28]],[32.4,[.39]],[34.7,[-.17]],[36,[-.14]],[38,[.20]],[40,[.04]],[41,[0]]];
  return curve(cue,t)[0]+.017*sine(t*6.9)+.026*sine(t*2.26)*smooth(25,27,t)*(1-smooth(34,36,t));
}
const courierGround=[-.74,launch.main.at(-.74,-6.81)+.047,-6.81];
const deliveryGround=[-.186,meadow.at(-.186,889.63)+.156,889.63];
function cameraFor(t,idx,p){
  let [eye,look,fov,roll]=[[0,0,0],p,48,0];
  const a=shots[idx],u=clamp((t-a.start)/(a.end-a.start));
  switch(idx){
    case 0:
      eye=add(courierGround,lerp([1.76,1.22,2.63],[1.03,1.18,1.93],u));
      look=add(courierGround,lerp([-.08,.78,.11],[.03,.79,.19],u));
      fov=44;break;
    case 1:
      eye=add(p,lerp([4.61,1.24,8.72],[9.4,1.44,5.96],smooth(0,1,u)));
      look=add(p,lerp([-.48,.71,1.46],[-1.41,.48,.95],u));
      fov=50;roll=-.03-.07*u;break;
    case 2:
      eye=add(p,lerp([-12.5,8.6,-15.5],[-8.1,6.6,-9.0],u));
      look=add(p,lerp([1.1,-1.0,10.4],[.18,-1.9,2.9],u));
      fov=53;roll=trimRoll(t)*.22;break;
    case 3:
      eye=add(p,lerp([-8.5,-1.9,12.7],[-4.9,-1.42,9.22],u));
      eye[1]=Math.max(.63,eye[1]);
      look=add(p,lerp([.78,-1.18,-.99],[.95,.06,-.97],u));
      fov=46;roll=mix(.11,-.033,u);break;
    case 4:
      eye=add(p,lerp([4.0,2.70,-10.8],[-9.72,3.11,-9.00],u));
      look=add(p,[.31,-.16,11.1+u*4.66]);
      fov=58;roll=trimRoll(t)*.31;break;
    case 5:
      eye=add(p,lerp([3.99,.91,7.63],[3.48,.80,5.73],u));
      look=add(p,[-.34,.37,.11]);
      fov=57;roll=trimRoll(t)*.58;break;
    case 6:
      eye=add(p,lerp([.7,3.7,-8.6],[-9.6,2.8,-10.2],u));
      look=add(p,lerp([.0,1.6,18.0],[1.2,.66,19.7],u));
      fov=61;roll=-.02+trimRoll(t)*.41;break;
    case 7:
      eye=add(p,lerp([11.6,6.1,-13.8],[10.8,3.38,-11.15],u));
      look=add(p,lerp([-2.8,-4.1,30.3],[-1.05,.7,8.0],u));
      fov=54;roll=-.035;break;
    case 8:
      eye=add(deliveryGround,lerp([1.69,1.63,3.46],[1.34,1.62,2.83],u));
      look=add(deliveryGround,lerp([.37,.79,.21],[.59,.85,.24],u));
      fov=40;roll=.018;break;
    case 9:{
      const r=mix(4.9,27.8,smooth(0,1,u)), a=mix(.44,1.05,u);
      eye=add(pedestal,[r*sine(a),mix(1.44,12.0,u),-r*cosine(a)]);
      look=lerp(add(pedestal,[0,.57,0]),add(towerCenter,[2.6,7.0,-4.8]),smooth(.25,1,u));
      fov=mix(54,50,u);roll=mix(-.026,0,u);break;
    }
    case 10:
      eye=lerp([52,62.8,859],[60,66.5,840],smooth(0,1,u));
      look=lerp([-8.0,50.1,900],[-8.0,50.9,906],u);
      fov=47;roll=.012;break;
  }
  return {camera:eye,look,fov,roll};
}
function palette(t){
  const moods=[
    {t:0,sun:[-.55,.64,.36],z:'#549bbe',h:'#bfdbce',c:'#f2e1c1',key:'#ffe5ad',a:'#accaac',f:'#a8ccd0',w:'#328e9d',power:1.13,fog:.00293,rain:0,night:0},
    {t:12,sun:[-.65,.58,.39],z:'#5a99c4',h:'#b2d4ce',c:'#f7e5cd',key:'#ffdfa7',a:'#adccb4',f:'#a9cad1',w:'#328d9d',power:1.13,fog:.00317,rain:0,night:0},
    {t:19,sun:[-.72,.45,.50],z:'#458eb3',h:'#a4ccc3',c:'#eddcc0',key:'#ffdc9f',a:'#a7c9bc',f:'#9ec1bd',w:'#229398',power:1.18,fog:.00317,rain:0,night:0},
    {t:24,sun:[-.70,.48,.42],z:'#375b81',h:'#89a9ab',c:'#a9bbbd',key:'#d6d5ba',a:'#9cb0b6',f:'#849da8',w:'#357b8a',power:.86,fog:.0053,rain:.22,night:0},
    {t:28,sun:[-.55,.60,.51],z:'#24384f',h:'#577687',c:'#708a98',key:'#abbfca',a:'#677d94',f:'#668394',w:'#235469',power:.64,fog:.0096,rain:1,night:0},
    {t:32,sun:[-.37,.36,.78],z:'#303e62',h:'#688593',c:'#83939f',key:'#bdd2d2',a:'#839daa',f:'#72949c',w:'#347280',power:.77,fog:.0080,rain:.77,night:0},
    {t:35.5,sun:[-.40,.24,.90],z:'#4c6588',h:'#edba99',c:'#e1b59b',key:'#ffba72',a:'#bfc5c3',f:'#ccc0b9',w:'#527b92',power:1.29,fog:.0050,rain:.07,night:0},
    {t:39.5,sun:[-.38,.25,-.89],z:'#516b95',h:'#e4b390',c:'#e1ab94',key:'#ffc27b',a:'#a6b6c8',f:'#bea9ad',w:'#465879',power:1.09,fog:.00405,rain:0,night:.07},
    {t:42.5,sun:[-.32,.31,-.84],z:'#415077',h:'#c99589',c:'#d2ada3',key:'#e39d84',a:'#91a2bf',f:'#ae9caa',w:'#3d506c',power:.82,fog:.0045,rain:0,night:.20},
    {t:45,sun:[-.42,.36,-.78],z:'#293d6e',h:'#a899ac',c:'#b1abbe',key:'#e9b2a2',a:'#788cb4',f:'#8d92af',w:'#364966',power:.75,fog:.0040,rain:0,night:.55},
    {t:48,sun:[-.39,.33,-.84],z:'#263a67',h:'#a395ab',c:'#aba3b6',key:'#ffbd84',a:'#91a3bf',f:'#878ca7',w:'#354764',power:.97,fog:.00403,rain:0,night:.68},
    {t:54,sun:[-.30,.36,-.88],z:'#263663',h:'#a493a6',c:'#a69cab',key:'#efb088',a:'#8599bf',f:'#827f9b',w:'#354563',power:.90,fog:.00417,rain:0,night:.74},
  ];
  const i=clamp(moods.findIndex((a,j)=>a.t<=t&&moods[j+1]?.t>t),0,moods.length-2);
  const a=t>=54?moods.at(-2):moods[i], b=t>=54?moods.at(-1):moods[i+1], u=smooth(a.t,b.t,t);
  const color=(k)=>lerp(rgb(a[k]),rgb(b[k]),u);
  return {sun:unit(lerp(a.sun,b.sun,u)),zenith:color('z'),horizon:color('h'),cloudTint:color('c'),lightColor:color('key'),
    skyColor:color('a'),fogColor:color('f'),waterColor:color('w'),sunPower:mix(a.power,b.power,u),fog:mix(a.fog,b.fog,u),
    storm:mix(a.rain,b.rain,u),night:mix(a.night,b.night,u)};
}
function blink(t,points){
  let n=0;
  for(const a of points)n=Math.max(n,Math.pow(clamp(1-Math.abs(t-a)/.125),1.35));
  return n;
}
function foxPose(t,idx,p,actor){
  const dir=unit(sub(route(t+.035),route(t-.035)));
  const yaw=t>5.02&&t<41.9?Math.atan2(dir[0],dir[2]):0;
  const pitch=t>5.02&&t<41.9?-Math.asin(clamp(dir[1],-1,1))*.85:0;
  const craft=trs(p,[1,1,1],[pitch,yaw,trimRoll(t)]);
  if(idx===0){
    glider(actor,trs([-3.1,launch.main.at(-3.1,-2.58)+.91,-2.58],[1,1,1],[0,.28,.057]),-.061);
  } else if(idx<8 || idx===8&&t<41.2){
    glider(actor,craft, .012*sine(t*7)-.028*sinusoid(t,28,35));
  } else if(idx>=8){
    glider(actor,trs([-3.0,meadow.at(-3.0,881.65)+.89,881.65],[1,1,1],[0,.54,.022]),-.034);
  }
  const eyeBlink=blink(t,[1.13,3.93,5.82,9.57,11.33,15.52,18.78,23.60,26.81,29.02,33.85,36.14,39.23,42.10,44.62,46.20,50.33]);
  let seedAt;
  if(idx===0){
    const m=trs(courierGround,[1,1,1],[0,.34-.24*smooth(2.5,3.43,t),-.03]);
    const raise=.45+.41*smooth(.8,2,t)-.26*smooth(3.60,4.95,t);
    const f={blink:eyeBlink,gaze:.24-.46*smooth(2.9,4.8,t),lift:.17-.19*smooth(2.8,4.9,t),tilt:-.084,
      ear:.12*sine(t*1.6),pupils:.29-.9*smooth(2.66,3.58,t),reach:raise,raise:.11+.12*raise,stance:.68,scarf:.40};
    const held=fox(actor,m,t,f);
    seedAt=seed(actor,held,.101,identity,t,.77);
  } else if(idx<8){
    const m=mul(craft,trs([0,.052,.13],[.83,.83,.83],[0,.11*sine(t*1.96),.033*sine(t*5)]));
    const stress=sinusoid(t,24.6,36);
    fox(actor,m,t,{blink:eyeBlink,gaze:.20*sine(t*1.04),lift:-.03+.22*stress,scarf:1.05,tilt:.07*sine(t*3),reach:.20,worry:stress,
      pupils:.3*sine(t*1.48),ear:.13*stress});
    seedAt=seed(actor,[.27,.18,.74],.083,craft,t,.35);
  } else {
    const planting=smooth(42.0,43.82,t), down=smooth(43.61,44.12,t), step=planting-.65*smooth(44.32,46.11,t);
    const m=trs(add(deliveryGround,[.48*step,.033*sine(step*PI),.09*step]),[1,1,1],
      [0,.67+.548*planting-.66*smooth(45.7,48.03,t),.028]);
    const relax=smooth(44.25,45.53,t);
    const held=fox(actor,m,t,{blink:eyeBlink,gaze:.04+.02*planting-.26*smooth(45,47.5,t),lift:.16-.55*smooth(45.2,48.5,t),
      tilt:.073,scarf:.32,reach:.42+.56*planting-.76*relax,raise:.18+.386*planting-.39*relax,
      stance:.55,worry:.32*(1-smooth(44.21,46.1,t)),pupils:.51-.48*smooth(45.54,47.7,t)});
    const socket=add(pedestal,[0,.61+sinusoid(t,44.06,46.6)*.27,0]);
    seedAt=seed(actor,lerp(held,socket,down),.112,identity,t,.45+sinusoid(t,44.16,48.9)*2.1);
  }
  return seedAt;
}
function sinusoid(t,start,end){return t<start||t>end?0:sine(PI*(t-start)/(end-start));}
function sprite(a,p,s,c,alpha) {a.push(...p,s,...rgb(c),alpha);}
function line(a,p,q,c,u,v) {a.push(...p,0,...rgb(c),u,...q,0,...rgb(c),v);}

const airNoise=Array.from({length:1050},(_,i)=>{
  const r=rng(984+i*53);return [r(),r(),r(),r(),r(),r()];
});
const featherWing=grid(14,9,(u,v)=>{
  const z=(1.-v)*(.32*(1-u)+.09)-.31*u*u;
  return [u,.06*sine(v*PI)*sine(u*PI)-u*.045,z-v*(.50-.36*u)];
});
function gulls(actor,t){
  for(let i=0;i<8;i++){
    const [a,b,c,d]=airNoise[i];
    const x=17+5*a-sine(1.2+i*.7)*7, z=100+(t-10.2)*(6+b*4)+14*c, y=9+6*d+.62*sine(t*2+i*2);
    const m=trs([x,y,z],[.54,.54,.54],[0,.13+.21*sine(t+3*i),.22*sine(t*2.1+i)]);
    ell(actor,[0,0,0],[.106,.102,.284],'#f7edd1',0,[0,0,0],m,berry);
    ell(actor,[0,.022,.222],[.082,.072,.102],'#f7edd1',0,[0,0,0],m,berry);
    ell(actor,[0,0,-.268],[.100,.026,.18],'#c6cec0',0,[0,0,0],m,berry);
    for(const side of [-1,1]){
      const flap=.34*sine(t*(i%2?7.1:6.3)+i)+.16;
      actor.shape(featherWing,[0,0,0],[side,1,1],'#e6dfc8',0,[0,0,side*flap],m);
    }
  }
}
function atmosphere(t,idx,p,seedAt,screen,env,actor,particles,lines){
  const {camera,look}=screen, dir=unit(sub(look,camera));
  if(idx===0 || idx===8 || idx===9){
    const center=idx===0?courierGround:deliveryGround;
    for(let i=0;i<52;i++){
      const [a,b,c,d,f]=airNoise[i], phase=t*(.3+c*.30)+TAU*f;
      sprite(particles,add(center,[a*5-2.5+.20*sine(phase),.15+3*b+.12*sine(phase*2.02),c*6-3+.28*cosine(phase)]),
        .017+d*.054,'#ffebae',(.17+d*.60)*(idx===0?.64:.56));
    }
  }
  for(let i=0;i<7;i++){
    const a=airNoise[i], theta=t*(2.1+a[0])+a[2]*TAU, r=.11+.22*a[1];
    sprite(particles,add(seedAt,[r*cosine(theta),.064+.18*a[3]+sine(theta*1.11)*.059,r*sine(theta)]),
      .025+a[4]*.024,'#ffc869',.65+a[5]*.40);
  }
  if(t>5&&t<9){
    for(let i=0;i<90;i++){
      const [a,b,c,d,e]=airNoise[i], y=(t*.31*d+a)%1, last=route(Math.max(5,t-y*.60));
      if(last[2]>19)continue;
      const v=[last[0]+(b-.5)*(1+y*3),last[1]-.60+y*y*.68,last[2]-y*.68];
      sprite(particles,v,.087+e*.24*y,'#ccbc8d',.44*(1-y));
    }
  }
  if(t>14.7&&t<20.3){
    const drive=smooth(11,2.4,p[1]);
    for(let i=0;i<275;i++){
      const [a,b,c,d,e,f]=airNoise[i], life=(a+t*(.49+.18*e))%1;
      const tail=route(t-life*.82-.060), s=(b-.50)*life*7.0;
      const y=.0+sine(life*PI)*(.19+c*.92)*drive;
      sprite(particles,[tail[0]+s,y,tail[2]+(d-.5)*4.9],
        (.20+e*.48)*(1-f*.69),'#c5eee1',drive*(1-life)*.52);
      if(i%6===0) line(lines,[tail[0]+s,y,tail[2]],[tail[0]+s+.09,y-.1,tail[2]-1.01],'#b6ded7',.17*drive,0);
    }
  }
  if(t>23.8&&t<35.9){
    const count=Math.floor(970*env.storm);
    const origin=add(camera,scale(dir,14));
    for(let i=0;i<count;i++){
      const [a,b,c,d,e,f]=airNoise[i];
      const reset=(b+t*(.91+f*.46))%1;
      const q=add(origin,[(a-.5)*39+reset*7,(.5-reset)*30,(c-.5)*35]);
      const r=add(q,[.16+d*.35,-.42-d*.82,-.08-e*.34]);
      line(lines,q,r,'#a8dae2',0,env.storm*(.13+e*.51));
    }
    const gust=sinusoid(t,29,35.9);
    for(let i=0;i<55;i++){
      const [a,b,c,d,e]=airNoise[i];
      const p2=[p[0]+(a-.5)*44+sine(t+b*9)*8,p[1]+(c-.5)*13,p[2]+(d-.5)*39];
      sprite(particles,p2,5+e*7,'#5e7b98',gust*.057);
    }
  }
  if(idx===1||idx===3||idx===6){
    for(const d of [-1,1]){
      for(let i=0;i<57;i++){
        const a=airNoise[i],life=(a[0]+t*.58)%1, past=route(t-.85*life);
        const st=idx===6?.34:idx===3?.19:.11;
        sprite(particles,add(past,[d*(4.35+life*.71)+(a[1]-.5)*.4,1.83-life*.31+a[2]*.54,(a[3]-.5)*1.38]),
          .08+a[4]*.14,'#e4ece4',st*(1-life));
      }
    }
  }
  if(idx<4){
    const pole=launch.pole;
    const flag=mul(identity,trs(add(pole,[.020,3.96,0]),[1,1,1],[0,.40+sine(t*2.4)*.12,0]));
    let a=[0,0,0];
    for(let i=1;i<=13;i++){
      const u=i/13, q=[-.82*u,.11*sine(u*8+t*5.5)*u-.167*u*u,.095*sine(u*7+t*6)*u];
      ell(actor,lerp(a,q,.5),[.047,.095*(1-.54*u),.026],u>.71?'#f5bd7e':C.red,2,[0,0,u*.29],flag,berry);
      a=q;
    }
  }
}

function animaTower(t,actor,particles,lines){
  const base=add(towerCenter,[0,14.82,0]);
  const unlock=smooth(45.46,47.09,t);
  const r=smooth(44.59,45.7,t)*.24+unlock*.74;
  if(r>0){
    ell(actor,base,[1.02,1.37,1.02],'#ffd283',9,[0,0,0],identity,ball,2.7*r);
    sprite(particles,base,13,'#ffb95c',r*.61);
    sprite(particles,base,6.5,'#ffe993',r*.82);
    for(let i=0;i<5;i++){
      const a=TAU*i/5+t*.22;
      let prev=base;
      for(let j=1;j<=27;j++){
        const u=j/27, rr=u*(14+r*26);
        const p=add(base,[cosine(a)*rr,-rr*.17,sine(a)*rr]);
        sprite(particles,p, mix(.7,5.3,u),'#ffd888',r*(1-u)*(.19+.08*sine(i*6+t*2)));
        if(j<18)line(lines,prev,p,'#ffd892',r*.099*(1-u),r*.054*(1-u));
        prev=p;
      }
    }
  }
  if(t>=44.55&&t<50.2){
    const age=t-44.55, climb=smooth(0,1.98,age), fade=1-smooth(3.2,5.65,age);
    const path=lerp(add(pedestal,[0,.61,0]),base,climb);
    let previous;
    for(let i=0;i<145;i++){
      const u=i/145,h=clamp(climb-u*.59),power=sine((1-u)*PI*.5)*fade;
      const c=lerp(add(pedestal,[0,.61,0]),base,h), spin=age*3.7+u*TAU*4.0;
      const spread=sine(h*PI)*(.95+u*1.30)+.13;
      const p=add(c,[spread*cosine(spin),sine(u*PI)*.60,spread*sine(spin)]);
      sprite(particles,p,.075+power*.28,'#ffcf7b',power*.60);
      if(previous)line(lines,previous,p,'#ffdaa1',power*.28,power*.48);
      previous=p;
    }
    sprite(particles,path,1.75*fade,'#ffa447',.67*fade);
  }
  if(t>=44.27&&t<49.3){
    const age=t-44.27,k=clamp(age/4.9),rad=2.8+age*11.2;
    for(let i=0;i<216;i++){
      const a=i*TAU/216+age*.21,d=airNoise[i];
      const roll=rad+2*sine(a*6+t*4)+.4*sine(a*16+t*7);
      const x=pedestal[0]+cosine(a)*roll,z=pedestal[2]+sine(a)*roll, yy=meadow.at(x,z);
      if(!Number.isFinite(yy)) continue;
      const p=[x,yy+.1+d[0]*.33,z];
      sprite(particles,p,.21+d[2]*.43,'#ffe9a6',(1-k)*.82);
      if(i%4===0) sprite(particles,[x,yy+d[4]*1.18,z],.08+d[5]*.21,'#ffc565',(1-k)*.5);
    }
    const burst=1-smooth(44.57,47.6,t);
    for(let i=0;i<153;i++){
      const [a,b,c,d,e,f]=airNoise[i], a2=a*TAU+age*.44;
      const radius=.25+age*(.18+2.7*c);
      const p=add(pedestal,[cosine(a2)*radius,.49+age*(.25+b*1.8)-.18*age*age,sine(a2)*radius]);
      sprite(particles,p,.08+e*.21,'#ffce7b',burst*(.41+f*.67));
      if(i%5===0){
        line(lines,add(p,[0,-.14,0]),p,'#ffcf7b',0,burst*.49);
      }
    }
  }
  if(t>45){
    const age=t-45, n=idxFlowers(t);
    for(const f of finaleLocations){
      if(n && f.range>n)continue;
      const wake=smooth(f.range/11.2,f.range/11.2+.48,age+.70);
      if(wake<=.01)continue;
      if(n) bloom(actor,f.p,f.s,f.a,f.c,.28+.72*wake,.60*wake);
      if(f.range<30&&f.a>3.1){
        const phase=t*.81+f.a*11.7, h=.04+.56*sine(phase)*sine(phase);
        sprite(particles,add(f.p,[.22*sine(phase),f.s*(.56+h),.18*cosine(phase)]),.032+f.s*.094,'#ffd996',wake*.72);
      }
    }
  }
  if(t>=47.1){
    const glimmer=smooth(47.1,48.5,t);
    for(let i=0;i<91;i++){
      const [a,b,c,d,e,f]=airNoise[i], phase=(t*.23+d)%1;
      const angle=a*TAU+phase*.42;
      const x=pedestal[0]+cosine(angle)*(5+30*b), z=pedestal[2]+sine(angle)*(5+30*b), y=meadow.at(x,z);
      if(Number.isFinite(y)){
        sprite(particles,[x+sine(t*1.3+c*15)*.71,y+.14+phase*(.61+e*2.97),z+cosine(t+c*18)*.62],
          .04+f*.13,'#ffd674',sine(phase*PI)*glimmer*(.23+.68*c));
      }
    }
  }
}
function idxFlowers(t){return t<49.55?(t-45+.80)*11.3:0;}
function lightning(t){
  return .62*sinusoid(t,25.76,26.17)+.94*sinusoid(t,30.75,31.05)+1.21*sinusoid(t,33.90,34.14);
}
function weatherBolt(lines,t,camera){
  const k=lightning(t);
  if(k<.09)return;
  const r=rng(t<28?18:t<32?515:211);
  for(let b=0;b<2;b++){
    let p=[camera[0]+(b?25:-13),camera[1]+35,camera[2]+94];
    for(let i=0;i<10;i++){
      const q=add(p,[range(r,-6,6),-2.6,range(r,-1.2,1.2)]);
      line(lines,p,q,'#d9efff',k*.54,k*.83);
      if(i===2||i===5){
        const rv=[range(r,-7,7),-5,range(r,-1,1)];
        line(lines,q,add(q,rv),'#c9e2f9',k*.40,0);
      }
      p=q;
    }
  }
}
function frameAt(t, title=true){
  t=clamp(t,0,53.99999);
  const idx=shots.findIndex(s=>t<s.end), p=route(t), screen=cameraFor(t,idx,p), env=palette(t);
  const actor=new Batch(), particles=[], lines=[];
  const seedAt=foxPose(t,idx,p,actor);
  atmosphere(t,idx,p,seedAt,screen,env,actor,particles,lines);
  if(idx<4) windmill(actor,mill,t);
  if(idx===2||idx===3)gulls(actor,t);
  if(idx>=8) animaTower(t,actor,particles,lines);
  if(idx===5||idx===6) weatherBolt(lines,t,screen.camera);
  const batches=idx===0?[ground]:idx===1?[ground,village]:idx===2?[ground,village]:
    idx===3?[village,reef]:idx===4?[reef,stormSet]:idx===5?[stormSet,reef]:idx===6?[stormSet,finale]:[finale];
  const washes=idx>=6?[sea,horizonMountains,ambient,mist]:[sea,horizonMountains,ambient];
  if(idx===3||idx===4)washes.push(shoals);
  if(t>=49.55) batches.push(showFlowers);
  const near=idx===0?courierGround:idx>=8?pedestal:p;
  const radius=idx===0?14:idx===1?45:idx===8?12:idx>=9?57:61;
  const flash=idx<8?lightning(t):sinusoid(t,44.25,45.32)*.57;
  if(flash>0)env.sunPower+=flash*.53;
  const focusDistance=dot(sub(idx===0?add(courierGround,[0,.86,.41]):idx===8?lerp(seedAt,add(deliveryGround,[.4,.91,.35]),.62):p,screen.camera),
    unit(sub(screen.look,screen.camera)));
  const seedLight=idx===0?.19:idx===8?.14+.48*smooth(44.1,44.65,t):idx===9?.55*(1-smooth(47,49,t)):0;
  const blur=idx===0?8.0:idx===8?6.4:idx===1||idx===3||idx===5?2.15:0;
  return {...screen,lightTarget:near,lightRadius:radius,env,batches,washes,actor,particles,lines,time:t,seedAt,seedLight,
    focus:[focusDistance,blur],
    fade:smooth(0,.72,t)*(1-smooth(53.47,54,t)),flash,titleAlpha:title?smooth(51.3,52.17,t)*(1-.52*smooth(53.42,54,t)):0,
    shadows:true};
}
function createSunseed(canvas,options){
  const renderer=new Renderer(canvas,options);
  return {renderer, draw(time,override={}){
    const frame=frameAt(time,override.title??true);
    renderer.frame({...frame,...override});
    return frame;
  }};
}
window.Sunseed={create:createSunseed,shots,FPS,DURATION,route, camera(t){
  t=clamp(t,0,DURATION-.001);
  return cameraFor(t,shots.findIndex(s=>t<s.end),route(t));
}};
