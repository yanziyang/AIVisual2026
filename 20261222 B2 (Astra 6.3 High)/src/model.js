// Dimensions in metres. The internal arrangement is an illustrative cutaway.
const sides=[-1,1],span=26.06,front=x=>abs(x)*.685;
const edge=[[0,20.56],[4,17.82],[7.08,19.93],[13.46,15.55],[21.95,20.90],[span,18.08]];
function back(x){
 x=abs(x);
 for(let i=1;i<edge.length;i++){let [a,b]=edge[i-1],[c,d]=edge[i];if(x<=c)return mix(b,d,(x-a)/(c-a))}
 return 18.08
}
const chord=(x,u)=>mix(front(x),back(x),u),gauss=x=>exp(-x*x);
function middle(x){return 3.04+.24*pow(abs(x)/span,2)}
function foil(x,d){
 const u=clamp((d-front(x))/(back(x)-front(x)));
 return pow(max(0,sin(PI*u)),.56)*(1.23-.63*u)
}
function skin(x,d,top=true){
 let X=abs(x),y=middle(x),w=foil(X,d),t=.49-.33*X/span+.52*gauss(X/7.45);
 let cap=(.08+.92*ramp(0,2,back(X)-front(X)));
 if(!top)return y-.026-w*cap*(t*.83+.46*gauss(X/4.6)+.14*gauss((X-5)/2));
 let cockpit=1.34*gauss(pow(X/2.18,2))*ramp(.65,4.95,d)*(1-ramp(5,16,d));
 let engine=.40*gauss((X-4.84)/1.76)*ramp(3,7,d)*(1-ramp(11,16,d));
 return y+.026+w*cap*t+cockpit+engine
}
const aluminium=0xadb6b7,steel=0x65727a,alloy=0x8d999c,bright=0xdbe1de,carbon=0x242c31,dark=0x13191f,black=0x0d1012;
const olive=0xa3a15d,zinc=0xbfc177,brass=0xbe9052,copper=0xc16e38,amber=0xf3ae3e;
function undercarriage(){
 begin(0,0,.55);
 for(let s of [0,-1,1]){
  let nose=!s,x=s*5.24,z=nose?6.42:-1.54,r=nose?.396:.603,w=nose?.285:.427,y=r+.017,base=4.3+(nose?0:s<0?.16:.28);
  arrive(base,[s*2,4,1]);
  cyl([x,2.16,z],.14,1.31,aluminium,up,16);cyl([x,1.34,z],.094,1.11,bright,up,16,.06);
  for(let h of [1.53,1.68,2.29,2.5])cyl([x,h,z],.177,.079,steel,up,16,.18);
  for(let a of sides){
   rod([x,1.45,z],[x+a*.48,2.64,z-.61],.055,aluminium,9,.09);
   rod([x,2.42,z],[x+a*.44,2.66,z+.47],.061,steel,8,.14);
   box([x+a*.48,2.57,z-.6],[.26,.3,.31],steel);
   tube([[x+.12*a,2.64,z],[x+.17*a,1.59,z+.15],[x+.18*a,.93,z+.16],[x+.14*a,y,z]],.021,dark,.25,9);
   rod([x+a*.09,1.56,z],[x+a*.11,1.14,z+.28],.04,steel);
   rod([x+a*.11,1.14,z+.28],[x+a*.08,y,z],.042,alloy)
  }
  beam([x,y,z-.62],[x,y,z+.62],.23,.23,steel);
  for(let side of sides){
   cyl([x+side*.142,2.08,z],.053,.657,steel,up,8,.08);
   cyl([x+side*.142,1.835,z],.064,.072,bright,up,8,.106);
   rod([x+side*.086,2.68,z],[x+side*.47,2.607,z-.577],.037,bright,6,.082);
   box([x+side*.173,1.681,z+.096],[.097,.066,.088],brass,identity,.116)
  }
  if(nose){box([x,1.86,z+.163],[.47,.245,.118],steel);for(let a of sides)cyl([x+a*.116,1.86,z+.23],.093,.06,bright,axisZ,14)}
  for(let b of nose?[0]:sides){
   let zz=z+b*.65;
   cyl([x,y,zz],r*.27,w*2.81,steel,axisX,16,.18);
   for(let a of sides){
    let xx=x+a*w*.93;
    arrive(base+.37+(b+1)*.074,[a*3,1.6,b*.48]);
    rolling=[y,zz,r];
    let tire=surface(32,12,(u,v)=>{
     let h=(v-.5)*2,rr=r*(1-.27*pow(abs(h),5));
     return [h*w*.5,cos(TAU*u)*rr,sin(TAU*u)*rr]
    });
    add(tire,0x191a1c,[xx,y,zz]);
    for(let k of [-1,0,1])ring([xx+k*w*.21,y,zz],r,.008,black,axisX,32,4);
    for(let k of sides)ring([xx+k*w*.429,y,zz],r*.63,w*.167,0x1b1c1e,axisX,28,8);
    cyl([xx,y,zz],r*.556,w*1.02,steel,axisX,24,.085);
    let hub=xx+w*.51*a;ring([hub,y,zz],r*.515,r*.038,bright,axisX,24,6,.1);
    cyl([hub,y,zz],r*.394,.037,aluminium,axisX,20,.12);
    cyl([hub+.034*a,y,zz],r*.168,.12,steel,axisX,12,.15);
    for(let k=0;k<8;k++){
     let a1=k*TAU/8;
     cyl([hub+.091*a,y+cos(a1)*.115*r,zz+sin(a1)*.115*r],.019,.025,bright,axisX,6,.186)
    }
    for(let k=0;k<10;k++){
     let ay=cos(TAU*k/10)*r,az=sin(TAU*k/10)*r;
     cyl([hub+.022*a,y+ay*.306,zz+az*.306],r*.069,.026,carbon,axisX,7,.17);
     cyl([hub+.027*a,y+ay*.446,zz+az*.446],r*.027,.038,bright,axisX,6,.19)
    }
    rolling=null;
   }
  }
 }
}
// A rib is built from a ruled metal web with open, flanged holes and two edge caps.
function web(A,B,h1,h2,c,t,offset,scale=1){
 arrive(t,offset);
 let len=V(...A).distanceTo(V(...B)),h=(h1+h2)/2;
 if(len<.15||h<.06)return;
 let count=max(1,Math.round(len/(h*.73+.19)*scale));
 let dx=(B[0]-A[0])/len,dz=(B[2]-A[2])/len;
 const loc=(u,v,w=0)=>[mix(A[0],B[0],u)-dz*w,mix(A[1],B[1],u)+mix(h1,h2,u)*v,mix(A[2],B[2],u)+dx*w];
 const verts=[],ind=[];
 function band(p,q,r,s){
  let k=verts.length/3;verts.push(...p,...q,...r,...s);ind.push(k,k+1,k+2,k,k+2,k+3)
 }
 for(let i=0;i<count;i++){
  let u=(i+.5)/count,hh=mix(h1,h2,u),radius=min(hh*.363,len/count*.388);
  function arc(j){
   let a=j*TAU/16,cs=cos(a),sn=sin(a),m=max(abs(cs),abs(sn));
   let p=u+cs*radius/len,v=sn*radius/hh;
   return [loc(u+cs*.5/m/count,sn*.5/m),loc(p,v),loc(p,v,.043)]
  }
  let prev=arc(0);
  for(let j=1;j<=16;j++){
   let next=arc(j);band(prev[0],next[0],next[1],prev[1]);band(prev[1],next[1],next[2],prev[2]);prev=next;
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ind);g.computeVertexNormals();add(g,c);
 for(let a of sides)beam(loc(0,a*.5),loc(1,a*.5),.113,.036,c===olive?zinc:alloy,.045);
 for(let j=0;j<=count;j+=2){
  let u=j/count;
  beam(loc(u,-.5),loc(u,.5),.044,.046,c,.079);
  for(let a of sides)cyl(loc(u,a*.508),.022,.044,steel,up,6,.11)
 }
}
function frame(){
 begin(1,2,.71);
 for(let s of sides){
  for(let [x,f,b,h] of [[.1,5.3,18.7,1.98],[2.54,3.26,16.62,1.81],[3.14,3.45,16.64,1.64],[6.55,5.81,18.38,1.21]]){
   web([s*x,3.01,10-f],[s*x,3.01,-2.38],h*.83,h,x<3?alloy:olive,5.17+x*.087,[s*5,5,range(-2,2)]);
   web([s*x,3.01,-2.38],[s*x,3.01,10-b],h,h*.46,olive,5.61+x*.059,[s*4,6,-3])
  }
  for(let [i,d] of [2.87,5.16,14.44,16.1,17.4].entries()){
   let x=d<4?2.54:d<6?3.12:6.55;
   web([0,3.05,10-d],[s*x,3.05,10-d],d<15?1.73:1.05,d<6?1.05:d<16?1.14:.66,olive,5.5+i*.143,[s*2,5,2])
  }
  for(let k=0;k<7;k++){
   arrive(6.424+k*.083,[s*2.4,3,-1]);
   let xx=s*(.465+k*.89);
   beam([xx,2.91,-4.57],[xx,3.56,-5.846],.08,.08,zinc)
  }
  for(let i=0;i<23;i++){
   let x=6.86+i*.835,l=back(x)-front(x),y=middle(x),h=min(1.06-.035*(x-6.86),l*.39);
   let t=5.84+i*.065+range(-.24,.04);
   web([x*s,y,10-chord(x,.065)],[x*s,y,10-chord(x,.62)],h*.53,h,olive,t,[s*3,range(3,7),range(-3,3)]);
   web([x*s,y,10-chord(x,.62)],[x*s,y,10-chord(x,.925)],h,h*.31,olive,t+.09,[s*4,4,-3]);
   for(let f of [.125,.288,.397,.52,.741]){
    let q=chord(x,f);
    box([s*x,3.05+(middle(x)-3.04)+h*(f<.62?.23+.414*f:.33),10-q],[.161,.051,.141],alloy,identity,.091)
   }
  }
  let xx=[6.57,9.67,13.46,17.5,21.95,24.6,25.72];
  for(let i=1;i<xx.length;i++){
   let a=xx[i-1],b=xx[i];
   for(let f of [.08,.32,.62,.915]){
    const p=x=>[s*x,middle(x),10-chord(x,f)],height=x=>min(.99-.032*(x-6.6),(back(x)-front(x))*.21)*(.43+.55*sin(f*PI));
    web(p(a),p(b),height(a),height(b),f<.5?olive:steel,5.21+.21*i+f*.24,[s*5,5,range(-4,4)])
   }
   for(let k=0;k<5;k++){
    let f=.1+k*.198;arrive(6.27+.16*i,[s*2,3,1]);
    const p=x=>[s*x,middle(x)+.61*foil(x,chord(x,f))*(1.24-x*.04),10-chord(x,f)];
    beam(p(a),p(b),.042,.038,zinc)
   }
  }
  for(let i=0;i<9;i++){
   let d=4.84+i*1.18;arrive(6.1+i*.094,[s*4,3,2]);
   beam([s*2.6,2.54,10-d],[s*3.1,3.64,9.45-d],.067,.071,steel)
  }
 }
}
function cockpit(){
 begin(2,3,.59);
 arrive(7.63,[0,5,3]);box([0,3.34,6.11],[3.69,.18,3.26],steel);
 for(let s of sides){
  arrive(7.8,[s*2,4,1]);
  box([s*1.74,3.59,6],[.148,.53,2.71],carbon);
  for(let x of [.22,1.36]){
   arrive(8.15+.19*x,[s,3,1]);box([x*s,3.65,6.08],[.34,.55,1.58],carbon);
   for(let j=0;j<11;j++)for(let k of [-1,0,1]){
    let z=5.46+j*.12;
    box([s*x+k*.088,3.94,z],[.044,.057,.046],pick([steel,bright,aluminium,amber]),identity,.14+rand()*.19)
   }
  }
  let x=.795*s;arrive(8.76+s*.12,[1.65*s,4,-.4]);
  box([x,3.59,5.89],[.822,.31,.91],carbon);
  box([x,4.015,5.57],[.85,1.15,.215],steel,rotation(.15,0,0));
  box([x,3.832,5.97],[.785,.165,.818],0x6f7248);
  box([x,4.24,5.73],[.73,.84,.178],0x666e4a,rotation(.15,0,0));
  box([x,4.725,5.52],[.53,.343,.344],carbon);
  for(let a of sides){
   box([x+a*.36,4,5.965],[.093,.13,.655],dark);
   box([x+a*.316,4.705,5.5],[.058,.29,.362],amber);
   tube([[x+a*.251,4.68,5.66],[x+a*.24,4.46,5.89],[x+a*.11,3.99,5.969],[x,3.95,6.079]],.042,0xb6a773,.16);
   rod([x,3.78,6.4],[x+a*.19,4.127,6.34],.034,black);
   rod([x+a*.19,4.095,6.34],[x+a*.19,4.236,6.33],.044,carbon)
  }
  for(let a of sides)for(let k=0;k<6;k++){
   let yy=4.013+k*.102;
   box([x+a*(.103+.025*k),yy,5.992-k*.046],[.099,.026,.066],k===2?bright:0x948055,rotation(.14,0,.131*a),.198)
  }
  box([x,3.986,6.08],[.196,.046,.14],aluminium);
  arrive(8.57,[s*2,4,1]);
  box([x,3.894,7.025],[1.535,.704,.382],carbon,rotation(-.23,0,0));
  for(let j of [-1,0,1]){
   let xx=x+j*.482;
   box([xx,3.973,6.798],[.446,.389,.063],black);
   for(let d of sides){
    for(let k=0;k<6;k++)box([xx+d*.207,3.841+k*.052,6.75],[.021,.025,.023],k%2?bright:steel,identity,.061);
    box([xx+d*.104,4.2,6.763],[.109,.026,.021],d===1?amber:0x76d6ac)
   }
   for(let n=0;n<10;n++){
    let az=TAU*n/10;
    box([xx+.134*cos(az),3.968+.128*sin(az),6.732],[.022,.009,.009],0x75d6b1,rotation(0,0,az),.15)
   }
   box([xx,3.974,6.76],[.369,.316,.016],j===0?0x407a78:0x1c4152);
   for(let k=0;k<7;k++){
    box([xx+range(-.05,.05),3.864+k*.035,6.742],[range(.056,.251),.012,.01],pick([0x52cf9b,0x90e6ef,amber]));
    box([xx-.181+k*.06,3.74,6.793],[.026,.032,.044],aluminium)
   }
  }
  for(let j=0;j<4;j++){
   arrive(9.365+j*.109,[s*2.4,3.21,-3.41]);
   let p=[s*(.46+(j%2)*1.066),3.22,4.22-floor(j/2)*.84];
   box(p,[.89,1.24,.743],steel);
   for(let k=0;k<9;k++)box([p[0]+(k-4)*.081,3.848,p[2]],[.04,.017,.449],carbon,identity,.068);
   for(let k=0;k<7;k++){
    let y=2.71+k*.169;box([p[0],y,p[2]],[.94,.14,.808],carbon);
    box([p[0],y,p[2]-.41],[.68,.046,.049],alloy);
    box([p[0]+.37,y,p[2]-.412],[.04,.05,.03],amber);
   }
  }
  arrive(8.217,[s*2.22,3.8,1.2]);for(let k=0;k<6;k++)tube([[s*.95,3,4],[s*(1.6+k*.069),3.32,4.65],[s*(1.89+k*.06),3.32,5.77],[s*1.5,3.17,7.23]],.028,k%2?copper:carbon,.15)
 }
 arrive(9.85,[0,3,3]);cyl([0,3.166,8.45],.628,.149,steel,axisZ,24);cyl([0,3.166,8.538],.572,.056,brass,axisZ,32);
 for(let k=-5;k<=5;k++)box([k*.092,3.166,8.576],[.024,1.04*cos(k*.182),.027],aluminium)
}
function bays(){
 begin(3,3,.69);
 for(let a of sides){
  let x=a*1.36,y=2.91,z=-.93,t=10.89+(a>0?.93:0);
  arrive(t,[a*1.7,7,-1.74]);
  for(let b of sides){
   let zz=z+3.27*b;
   box([x,2.862,zz],[2.23,1.63,.138],steel);
   for(let u of sides)beam([x+u*1.04,2.14,zz],[x+u*1.04,3.74,zz],.095,.12,aluminium);
   cyl([x,y,zz],.56,.35,carbon,axisZ,24,.095);
   ring([x,y,zz-b*.223],.43,.06,bright,axisZ,24,6,.13)
  }
  arrive(t+.317,[a*1.45,5,1.5]);
  box([x,2.115,z],[2.035,.058,6.383],steel);
  for(let b of sides)for(let k=0;k<16;k++){
   let angle=k*TAU/16;
   cyl([x+.48*cos(angle),y+.48*sin(angle),z+3.063*b],.036,.08,bright,axisZ,6,.155);
   box([x+b*1.069,3.619,z-3.03+k*.398],[.11,.109,.117],k%4?aluminium:brass,identity,.188)
  }
  cyl([x,y,z],.327,6.38,alloy,axisZ,16);
  for(let k=0;k<7;k++){
   let zz=z+(k-3)*.91;cyl([x,y,zz],.538,.138,steel,axisZ,16,.108);
   ring([x,y,zz],.52,.041,aluminium,axisZ,20,5,.203)
  }
  for(let j=0;j<8;j++){
   let ang=j*PI/4,p=r=>[x+r*sin(ang),y+r*cos(ang),z],q=rotation(0,0,-ang);
   arrive(t+.39+j*.129,[sin(ang)*1.45,4.8+cos(ang),.6]);
   box(p(.554),[.17,.176,5.84],aluminium,q);
   box(p(.654),[.085,.042,5.86],steel,q,.043);
   for(let k=0;k<7;k++){
    let d=p(.639);d[2]+=(k-3)*.91;
    box(d,[.255,.139,.253],carbon,q,.058);
    box([d[0],d[1],d[2]+.125],[.261,.15,.05],bright,q,.14)
   }
  }
 }
}
function engines(){
 begin(4,3,.86);
 for(let s of sides)for(let index=0;index<2;index++){
  let x=s*(3.978+index*1.64),y=3.222,z=-.288,t=14.19+(s<0?.02:1.59)+index*.733;
  arrive(t,[s*3.47,6.6,-2.7]);
  // Stacked compressor rings, individual vanes, accessory housings and supply lines.
  for(let j=0;j<9;j++){
   let rr=[.44,.527,.54,.582,.63,.68,.676,.735,.749][j],zz=z+(j-4)*.532;
   cyl([x,y,zz],rr,.544,j%3==1?0x907e69:j%3==2?0x65696a:0x999a93,axisZ,28,.02*j,.96);
   ring([x,y,zz-.252],rr,.042,steel,axisZ,28,6,.049*j);
   ring([x,y,zz+.154],rr,.018,bright,axisZ,28,5,.049*j);
   for(let k=0;k<12;k++){
    let a=k*TAU/12;
    cyl([x+(rr+.018)*cos(a),y+(rr+.018)*sin(a),zz-.21],.034,.087,aluminium,axisZ,5,.06*j)
   }
  }
  // Casement lugs, cable clips and exhaust petals.
  for(let j=0;j<8;j++)for(let k=0;k<16;k++){
   let a=k*TAU/16,rr=[.458,.536,.552,.593,.649,.692,.685,.742][j];
   box([x+sin(a)*rr,y+cos(a)*rr,z+(j-4)*.532+.139],[.081,.071,.06],k%4?alloy:brass,rotation(0,0,-a),.031*j+.064)
  }
  for(let j=0;j<32;j++){
   let a=j*TAU/32;
   box([x+.493*sin(a),y+.493*cos(a),-2.59],[.085,.049,.301],j%2?steel:alloy,rotation(0,0,-a),.319)
  }
  ring([x,y,-2.486],.488,.024,brass,axisZ,26,5,.414);
  cyl([x,y,z+2.433],.709,.08,black,axisZ,32,.18);
  ring([x,y,z+2.492],.715,.063,bright,axisZ,36,8,.28);
  for(let j=0;j<34;j++){
   let a=j*TAU/34;
   box([x+.39*sin(a),y+.39*cos(a),z+2.503],[.068,.552,.089],j%2?steel:alloy,rotation(0,0,-a-.1).multiply(rotation(0,.53,.06)),.206+j*.011)
  }
  cyl([x,y,z+2.58],.137,.246,aluminium,axisZ,16,.496,1.76);
  for(let j=0;j<8;j++){
   let a=-1.33+j*.383;
   const path=(z,r,angle)=>[x+sin(angle)*r,y+cos(angle)*r,z];
   tube([path(-2.27,.483,a),path(-1.54,.645,a),path(-.84,.692,a+.23),path(.44,.76,a+.23),path(.774,.752,a),path(1.47,.774,a)],.022,j%3===0?brass:bright,.294+j*.044)
  }
  for(let j=0;j<6;j++){
   let a=j*.41-1.061;
   box([x+.705*sin(a),y+.705*cos(a),-.314+(j%2)*.69],[.236,.201,.516],j%2?steel:0x93714d,rotation(0,0,-a),.524+j*.047)
  }
  arrive(t+.87,[s*2,5.9,3]);
  const duct=(u,v)=>{
   let a=u*TAU;
   return [x+sin(a)*mix(.759,.779,v),mix(y,4.131,ease(v))+cos(a)*mix(.765,.374,v),z+2.53+v*(2.44-index*.298)-.153*abs(sin(a))*v]
  };
  add(surface(26,16,duct),0xaf976e);
  for(let j=1;j<=6;j++)add(surface(26,1,(u,v)=>{
   let p=duct(u,(j-.54+v*.15)/6.1);p[0]+=.027*sin(TAU*u);p[1]+=.027*cos(TAU*u);return p
  }),steel,undefined,undefined,undefined,.03*j);
  arrive(t+.732,[s*3,5,-3]);
  add(surface(24,9,(u,v)=>[x+sin(u*TAU)*(.456+v*.28),y+.46*ease(v)+cos(u*TAU)*(.498-v*.32),-2.55-v*2.16]),0x484540);
  for(let j=0;j<13;j++)box([x+(j-6)*.111,3.648,-4.58],[.055,.218,.48],steel,identity,.215)
 }
}
function tanks(){
 begin(5,3,.72);
 for(let s of sides){
  for(let i=0;i<17;i++){
   let a=6.954+i*.835,b=a+.69;
   for(let j=0;j<2;j++){
    arrive(18.57+i*.122+j*.16,[s*2,range(4,7),j?1:-2]);
    let lo=j?.344:.103,hi=j?.592:.3;
    const tankPoint=(u,v)=>{
     let x=mix(a,b,v),f=mix(lo,hi,.5+.49*Math.sign(sin(u*TAU))*pow(abs(sin(u*TAU)),.27)),d=chord(x,f);
     return [s*x,middle(x)+.65*foam(x,d)*Math.sign(cos(u*TAU))*pow(abs(cos(u*TAU)),.37),10-d]
    };
    function foam(x,d){return foil(x,d)*(.58-.012*x)}
    add(surface(20,2,tankPoint),j?0xb87a37:0xcd994e);
    for(let u of [0,1])add(surface(20,1,(k,r)=>{
     let p=tankPoint(k,u),x=mix(a,b,u);return [p[0],mix(middle(x),p[1],r),mix(10-chord(x,(lo+hi)/2),p[2],r)]
    }),0xa66835);
    let x=(a+b)/2,mid=chord(x,(lo+hi)/2);
    cyl([x*s,middle(x)+.65*foam(x,mid),10-mid],.098,.048,steel,up,10,.068)
   }
  }
  for(let i=0;i<6;i++){
   arrive(19.29+.16*i,[s*3,4,2]);
   let path=[[s*1.57,3.35,4.79],[s*2.86,3.88,5.66],[s*4,3.75,6.37],[s*6.38,3.36,5.119]];
   for(let j=0;j<20;j++){
    let x=7+j*.84,d=chord(x,.095+i*.036);
    path.push([s*x,skin(x,d)-.054,10-d])
   }
   tube(path,.026,[copper,0xb7ada2,0x364b5e,amber,steel,carbon][i],0,42)
  }
  for(let i=0;i<18;i++){
   let x=7.017+i*.836;
   arrive(19.827+i*.049,[s*2,3,1]);
   for(let f of [.141,.231]){
    let d=chord(x,f);
    box([s*x,skin(x,d)-.076,10-d],[.067,.075,.327],aluminium,identity,.041)
   }
  }
  for(let i=0;i<10;i++){
   arrive(19.11+i*.126,[s*2,5,-2]);let x=s*(2.635+.044*i);
   tube([[x,3.88,5.51],[x,3.61,3.63],[x,3.75,-3.15],[x,3.584,-4.63],[s*5,3.737,-5.65-i*.039],[s*7.43,3.27,-5.87]],.024,i%2?brass:carbon)
  }
 }
}
function stencil(){
 const g=marks;
 g.scale(4096/53,1664/21.53);g.translate(26.5,.28);g.lineJoin='round';g.lineCap='round';
 const seam='rgba(8,14,22,.62)',light='rgba(206,212,208,.38)';
 function line(points,w=.019,c=seam){
  g.lineWidth=w;g.strokeStyle=c;g.beginPath();for(let p of points)g.lineTo(...p);g.stroke()
 }
 function disk(x,y,r,w=.021,c=seam){g.beginPath();g.arc(x,y,r,0,TAU);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
 function hatch(x,y,w,h,r){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);g.lineWidth=.016;g.strokeStyle=seam;g.stroke();
  for(let a of sides)for(let b of sides)disk(x+a*(w*.5-.059),y+b*(h*.5-.059),.012,.009)
 }
 for(let s of sides){
  g.save();g.scale(s,1);
  for(let f of [.049,.127,.372,.693,.782,.954]){
   let pts=[];
   for(let i=0;i<=265;i++){let x=i*span/265;pts.push([x,chord(x,f)])}
   line(pts,f===.782?.044:.015);line(pts.map(p=>[p[0],p[1]+.03]),.009,light)
  }
  for(let x of cuts.slice(1,-1)){
   line([[x,front(x)],[x,back(x)]],.016);
   line([[x,chord(x,.781)],[x,back(x)]],.035);
   if(x>6.3){
    let v=chord(x,.55);hatch(x+.38,v,.41,.54,.063);disk(x+.38,v,.081);
    for(let i=0;i<13;i++)disk(x+.047,chord(x,.792+.015*i),.009,.01,light)
   }
  }
  for(let i=0;i<7;i++)hatch(2.71,6.29+i*1.162,.38,.71,.03);
  for(let i=0;i<5;i++)disk(7.8+2.35*i,front(7.8+2.35*i)+.66,.095);
  for(let i=0;i<12;i++){
   let x=3.62+i*.209;
   line([[x,14.06],[x,15.23]],.093,'rgba(9,14,19,.75)')
  }
  line([[1.5,2.37],[2.47,3.06],[2.54,3.8]],.044,'#aa4939');
  line([[3.3,4.73],[4.78,4.59],[6.38,5.28]],.042,'#bd5f42');
  for(let i=0;i<2;i++){
   g.save();g.translate(2.183,3.45+i*.19);g.rotate(.64);g.fillStyle='#afb3ae';g.fillRect(-.235,0,.48,.048);g.restore()
  }
  g.restore()
 }
 hatch(0,8.73,1.35,1.06,.11);disk(0,8.73,.353);
 for(let x of [-.65,.65])line([[x,9.57],[x,12.61],[x*.41,12.95]],.054,light);
 // Low-visibility wing markings.
 g.save();g.translate(11,11.48);g.rotate(-.01);g.fillStyle='rgba(188,199,200,.46)';
 disk(0,0,.719,.066,light);
 for(let a of sides){line([[.69*a,-.237],[1.44*a,-.237],[1.44*a,.24],[.69*a,.24]],.055,light);line([[.809*a,0],[1.43*a,0]],.093,light)}
 g.beginPath();for(let j=0;j<10;j++){let r=j%2?.254:.617;g.lineTo(sin(j*PI/5)*r,-cos(j*PI/5)*r)}g.fill();g.restore();
 g.fillStyle='rgba(191,201,203,.43)';g.font='bold .54px Arial';g.textAlign='center';g.save();g.translate(-11,11.42);g.scale(1,-1);g.fillText('U S A F',0,.21);g.restore();
 markTex.needsUpdate=true
}
const cuts=[0,1.81,3.11,4,5.54,7.08,8.84,10.41,11.95,13.46,15.24,17,18.66,20.3,21.95,23.61,24.91,span];
function shell(){
 stencil();
 for(let top of [false,true]){
  begin(6,top?4:1,1.04,'skin');
  for(let s of sides)for(let i=1;i<cuts.length;i++){
   let a=cuts[i-1],b=cuts[i];
   const panels=[0,.127,.372,.693,.782,1];
   for(let j=0;j<panels.length-1;j++){
    let l=panels[j],r=panels[j+1],x=(a+b)/2;
    let t=(top?22.095:20.95)+i*.104+range(-.265,.24)+(j===4?.753:j===0?.405:.15);
    if(x<3.11&&top)t=24.03+(4-j)*.25+i*.092;
    arrive(t,[s*range(2,6),top?range(4,10):range(-1,-.4),range(-6,6)]);
    let pos=(u,v)=>{
     let x=mix(a,b,u)*s,d=chord(x,mix(l,r,v));
     return [x,skin(x,d,top),10-d]
    };
    let normal=(u,v)=>{
     let [x,y,z]=pos(u,v),d=10-z,e=.003;
     return V(skin(x-e,d,top)-skin(x+e,d,top),2*e,skin(x,d+e,top)-skin(x,d-e,top)).normalize().multiplyScalar(top?1:-1).toArray()
    };
    let g=surface(x<8?12:5,x<8?18:7,pos,normal);
    if((s<0)===top){let arr=g.index.array;for(let k=0;k<arr.length;k+=3)[arr[k],arr[k+1]]=[arr[k+1],arr[k]]}
    add(g,C(top?0x424d58:0x333a43).multiplyScalar(range(.902,1.061)*(j===4?.907:1)))
   }
   for(let rear of [false,true]){
    if(!top)continue;
    arrive(23.16+i*.085,[s*2,2,rear?-2:2]);
    add(surface(6,1,(u,v)=>{let x=s*mix(a,b,u),d=rear?back(x):front(x);return [x,skin(x,d,!!v),10-d]}),0x303942)
   }
  }
 }
 begin(6,1,.73,'skin');
 for(let s of sides){
  arrive(24.91,[s*4,1.4,-1]);
  box([s*6.215,1.68,-1.62],[.063,1.329,2.61],0x363e48,rotation(0,0,s*.239));
  box([s*.432,1.894,6.479],[.052,.938,1.329],0x323d4b,rotation(0,0,s*.16));
  for(let k=0;k<3;k++)add(surface(10,10,(u,v)=>{let x=s*(.079+2.47*u),d=7.83+k*2.03+v*1.995;return [x,skin(x,d,false)-.021,10-d]}),0x303945)
 }
 begin(6,4,1.04,'skin');
 for(let s of sides){
  arrive(23.73+(s>0?.355:0),[s*3,8,-2]);
  const hood=(u,v)=>{
   let a=u*2-1,x=s*(4.895+a*(1.79+.27*sin(v*PI)-.47*v)),d=5.02+.497*abs(a)+.204*a+v*(8.85-.406*abs(a));
   let wall=pow(max(0,1-a*a),.61),h=(.968+.194*sin(v*PI))*(1-ramp(.115,1.04,v));
   return [x,skin(x,d)+wall*h-.014,10-d]
  };
  add(surface(44,34,hood),0x404b56);
  const intake=(u,v)=>{
   let [x,y,z]=hood(u,0);return [x,mix(skin(x,10-z)-.022,y,v),z+.024*(1-v)]
  };
  add(surface(48,3,intake),0x070a0d);
  add(surface(24,4,(u,v)=>{
   let p=hood(u,v*.034);p[1]+=.035;p[2]+=.039;return p
  }),0x515b63);
  for(let u of [.5,.222,.778]){
   let p=intake(u,0),q=intake(u,1);
   beam([p[0],p[1],p[2]+.049],[q[0],q[1],q[2]+.05],u===.5?.074:.025,.049,0x44494c)
  }
  arrive(24.575,[s*2,5,-3]);
  add(surface(24,8,(u,v)=>{let x=s*(3.42+u*2.83),d=13.86+.337*abs(u*2-1)+v*.93;return [x,skin(x,d)+.034+.12*(1-v),10-d]}),0x171b20)
 }
 begin(7,4,.66,'glass');
 for(let s of sides){
  for(let i=0;i<3;i++){
   let corners=[[[.05,2.08],[1.22,2.45],[.053,3.606],[1.079,3.795]],[[1.314,2.539],[1.914,3.54],[1.161,3.848],[1.755,4.298]],[[1.943,3.72],[2.082,4.866],[1.804,4.405],[1.934,5.17]]][i];
   let pos=(u,v)=>{
    let [a,b,c,d]=corners;
    let point=k=>mix(mix(a[k],b[k],u),mix(c[k],d[k],u),v);
    let x=point(0)*s,f=point(1);
    return [x,skin(x,f)+.029,10-f]
   };
   arrive(25.864+i*.211+.154*s,[s*1.56,4,3.398]);
   add(surface(16,18,pos),0x0b1922);
   for(let k of [0,1])for(let a of [0,1]){
    tube(Array.from({length:12},(_,j)=>a?pos(j/11,k):pos(k,j/11)),.022,0x555e63,0,12)
   }
  }
 }
}
undercarriage();frame();cockpit();bays();engines();tanks();shell();
batches.forEach(bake);stageTimes.forEach(a=>a.sort((a,b)=>a-b));
const pieceCount=stageTimes.reduce((sum,a)=>sum+a.length,0);
