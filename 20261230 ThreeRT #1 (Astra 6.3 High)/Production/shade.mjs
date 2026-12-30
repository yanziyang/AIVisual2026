import {T,N} from './base.mjs'
import {stagP} from './land.mjs'
const vert=N.wgslFn(`fn breeze(p:vec3f, c:vec4f, d:vec4f, sun:vec4f)->vec3f{
 let time=sun.w;
 var q=p;
 if(c.w>39.){
  let f=abs(d.x);
  let angle=time*16.3+d.y-.92*f;
  let phase=sin(angle)*.9;
  q.x-=8.37*(time-55.);
  q.y+=.123*sin(time*2.1+d.y)+f*sin(phase)+.064*cos(angle);
  q.z+=1.45*(time-55.)+d.x*(cos(phase)-1.);
 }else if (c.w>=19.9 && c.w<23.0){
  let o=vec3f(${stagP.join(',')});var a=p-o;
  let h=smoothstep(1.21,1.88,a.y)*smoothstep(.0,.5,-a.x);
  let l=(.14*sin(time*.72)+.548*smoothstep(21.,26.,time)-.82*smoothstep(30.,34.,time))*h;
  let tilt=(.056*sin(time*.94)-.074+.54*(1.-smoothstep(18.,23.7,time))+.3*smoothstep(30.5,34.,time))*h;
  if(c.w>20.5 && c.w<22.5 && a.x> -1.16){let blink=pow(abs(sin(1.073*time+.341)),213.);a.y=mix(a.y,1.942,blink);a.z*=1.-blink*.17;}
  let axis=vec3f(-.73,1.51,0.);
  var b=a-axis;
  b=vec3f(b.x*cos(tilt)-b.y*sin(tilt),b.x*sin(tilt)+b.y*cos(tilt),b.z);
  b=vec3f(b.x*cos(l)+b.z*sin(l),b.y,b.z*cos(l)-b.x*sin(l));
  b.z+=sign(a.z)*smoothstep(.85,1.3,a.y)*.009*sin(time*2.3);
  b.y+=.011*sin(time*2.3)*smoothstep(.55,1.12,a.y);
  if(a.y>1.91 && a.y<2.19 && a.x>-.94){b.z+=sign(a.z)*smoothstep(.14,.34,abs(a.z))*.036*pow(abs(sin(time*1.27)),16.);}
  q=o+b+axis;
 }else if(c.w==9.0 || c.w==11.0 || c.w==13.0){
  let gust=.54+.39*sin(p.z*2.1+p.x*1.4-time*2.84)+.27*sin(p.x*4.2-p.z*1.8-time*3.81)+.14*sin(time*6.7+p.x*11.3);
  q+=vec3f(gust,-.21*gust*gust,.31*sin(time*2.2+p.z))*d.w;
 }
 return q;
}`)
const surface=`
fn lookup(tex:texture_2d<f32>,s:sampler, slot:f32, uv:vec2f,level:f32)->vec4f{
 let tile=vec2f(slot-4.*floor(slot*.25),floor(slot*.25));
 return textureSampleLevel(tex,s,(tile+.03125+fract(uv)*.9375)*.25,level);
}
fn visibility(tex:texture_2d<f32>,s:sampler, pos:vec4f, bias:f32)->f32{
 let uv=pos.xy*vec2f(.5,-.5)+.5;
 if(any(uv<=vec2f(0.))||any(uv>=vec2f(1.))){return 1.;}
 var vis=0.;
 for(var i=0;i<8;i++){
 let theta=f32(i)*2.4;
 let off=vec2f(cos(theta),sin(theta))*.000237*sqrt(f32(i));
 let occ=textureSampleLevel(tex,s,uv+off,0.).r;
 vis+=smoothstep(pos.z-bias-.00054,pos.z-bias+.00006,occ);
 }
 return vis*.125;
}
`
const depth=N.wgslFn(`fn depthWrite(p:vec3f,c:vec4f,d:vec4f,M:mat4x4f,atlas:texture_2d<f32>,S:sampler)->vec4f{
 if(round(c.w)==9. && lookup(atlas,S,9.,d.xy,1.3).a<.39){discard;}
 return vec4f((M*vec4f(p,1.)).zzz,1.);
}`+surface)
const shade=N.wgslFn(`fn direct(p:vec3f,n:vec3f,c:vec4f,d:vec4f,eye:vec3f,sun:vec4f,state:vec4f,M:mat4x4f,atlas:texture_2d<f32>,S:sampler,sha:texture_2d<f32>,V:sampler)->vec4f{
 let k=round(c.w);let night=state.x;let dusk=state.y;let L=sun.xyz;let view=normalize(eye-p);let dist=distance(eye,p);
 var base=c.xyz;
 let dd=max(length(dpdx(d.xy)),length(dpdy(d.xy)));
 let lod=clamp(log2(max(.001,dd)*800.),0.,5.);
 var N=normalize(n);
 if(eye.y<0. && p.y<-.008){discard;}
 let foliage=k==11.||k==9.||k==13.;
 if(k>=0. && k<=9.){
  let t=lookup(atlas,S,k,d.xy,lod);
  if(k==9. && t.a<.43){discard;}
  base*=t.rgb;
  if(k!=9.){
   let a=lookup(atlas,S,k,d.xy+vec2f(.002,0.),lod).r-t.r;
   let b=lookup(atlas,S,k,d.xy+vec2f(0.,.002),lod).r-t.r;
   N=normalize(N+vec3f(a,b,-b)*1.41);
  }
  if(k==2. || k==6.){base*=mix(.61,1.,smoothstep(.0,.21,p.y));}
 }
 if(k==15.){let q=lookup(atlas,S,10.,p.xy*.167,.4);if(q.g<.256){discard;}}
 if(k==14.){
  let a=lookup(atlas,S,5.,d.xy,1.);
  base*=.43+.986*a.r;
 }
 if(k==20.){
  let grain=lookup(atlas,S,10.,vec2f(p.x*1.7+p.z,p.y*.37),.7).a;
  base*=.786+.434*grain;
 }
 let sp=M*vec4f(p,1.);
 let ndl=dot(N,L);
 let shade=select(visibility(sha,V,sp,.00039+.00071*(1.-abs(ndl))),1.,k==14.||state.z>.5);
 let back=max(0.,dot(L,-view));let rim=pow(max(.001,1.-abs(dot(N,view))),3.);
 let albedo=base*base;
 let lit=mix(mix(vec3f(2.37,1.887,1.19),vec3f(3.34,1.163,.32),dusk),vec3f(.262,.46,.876),night);
 var ambient=mix(mix(vec3f(.365,.481,.66),vec3f(.369,.281,.369),dusk),vec3f(.052,.103,.221),night);
 ambient*=.71+.31*N.y;
 var directLight=max(0.,ndl);
 if(foliage){
  directLight=.215+abs(ndl)*.68+back*back*.55;
  if(k==9.){directLight*=.78;}else{directLight*=.74;}
 }
 var col=albedo*(ambient*d.z+lit*directLight*shade*pow(d.z,1.54));
 if(foliage){
  col+=vec3f(1.,.75,.35)*lit*.104*pow(back,6.)*shade*pow(d.z,4.);
 }
 if(k==20. || k==21.){
  col+=albedo*vec3f(.136,.096,.082)*(.66+.34*N.y);
  col+=lit*rim*(.072+.341*back*back)*(.27+.73*shade)*vec3f(1.,.735,.455);
 }
 if(k==22.){col=vec3f(1.9);}
 if(k==2.||k==6.||k==21.){
  let spec=pow(max(0.,dot(reflect(-L,N),view)),64.);
  col+=lit*spec*shade*.56;
 }
 if(k>=30. && k<32.){
  let curtainX=p.x+p.z;
  let curtains=(.98+.16*sin(curtainX*35.)+.07*sin(curtainX*85.))*(.53+.51*smoothstep(1.99,3.46,p.y))*(.77+.25*noiseGlass(p,atlas,S));
  col=c.rgb*c.rgb*(.081+state.w*curtains*select(3.6,9.,k>30.));
 }else if(state.w>0. && dist<50.){
  var glow=0.;
  for(var i=0;i<5;i++){
   var lamp=vec3f(5.+select(-1.83,1.83,i==1),2.81,-.214);
   if(i>=2){lamp=vec3f(1.97,2.72,-2.7+select(-1.05,1.05,i==3));}
   if(i==4){lamp=vec3f(5.,3.28,.134);}
   let off=lamp-p;
   glow+=max(.12,dot(normalize(off),N)) / (.215+dot(off,off)*dot(off,off));
  }
  col+=state.w*glow*(albedo+.043)*vec3f(3.,1.02,.202);
 }
 if(p.y<0.){
  let w1=lookup(atlas,S,10.,p.xz*.083+sun.w*vec2f(.052,.012),.95);
  let w2=lookup(atlas,S,10.,p.xz*.17-sun.w*vec2f(.087,.014),.95);
  let caustic=pow(max(0.,1.-abs(w1.g+w2.g-1.)),9.);
  col*=vec3f(.71,.96,.92)*exp(p.y*1.4)*(1.+1.6*caustic);
 }
 return vec4f(col,dist);
}
fn noiseGlass(p:vec3f,t:texture_2d<f32>,s:sampler)->f32{
return lookup(t,s,10.,vec2f(p.x+p.z,p.y)*.43,1.).r;
}`+surface)
export function makeWorld(U){
 const {sun,state,M,atlas,shadow}=U
 const c=N.attribute('tint','vec4'),d=N.attribute('data4','vec4')
 function mat(frag){
  let m=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  m.positionNode=vert(N.positionLocal,c,d,sun)
  m.fragmentNode=frag;m.toneMapped=false
  return m
 }
 let p=N.positionWorld,n=N.attribute('normal','vec3')
 return [mat(depth(p,c,d,M,atlas,N.sampler(atlas))),mat(shade(p,n,c,d,N.cameraPosition,sun,state,M,atlas,N.sampler(atlas),shadow,N.sampler(shadow)))]
}
const post=N.wgslFn(`fn lake(uv:vec2f,eye:vec3f,F:vec3f,X:vec3f,Y:vec3f,sun:vec4f,state:vec4f,M:mat4x4f,buf:texture_2d<f32>,B:sampler,refl:texture_2d<f32>,R:sampler,atlas:texture_2d<f32>,S:sampler,sha:texture_2d<f32>,V:sampler)->vec4f{
 let a=uv*2.-1.;
 let D=normalize(F+X*a.x-Y*a.y);
 let raw=textureSampleLevel(buf,B,uv,0.);
 let L=sun.xyz;let t=sun.w;let night=state.x;let dusk=state.y;
 let blue=mix(mix(vec3f(.273,.562,1.04),vec3f(.216,.186,.462),dusk),vec3f(.006,.025,.104),night);
 let white=mix(mix(vec3f(1.69,1.62,1.35),vec3f(2.21,.636,.254),dusk),vec3f(.201,.301,.489),night);
 let tint=mix(mix(vec3f(1.,.82,.51),vec3f(1.,.406,.126),dusk),vec3f(.373,.612,1.),night);
 var dist=select(raw.a,4000.,raw.a<=.001);
 var col=raw.rgb;
 let wdist=-eye.y/min(-.00001,D.y);
 let water=wdist<dist && wdist<1800.;
 var sky=dist>3600.;
 let p=eye+wdist*D;
 let path=wdist*.028;let flow=select(.019,.21,p.z>12.);
 let n1=lookup(atlas,S,11.,p.xz*vec2f(.083,.126)-vec2f(t*flow,t*.016),clamp(path,0.,4.));
 let n2=lookup(atlas,S,11.,p.xz*vec2f(.258,.523)+vec2f(-t*flow*.54,t*.02),clamp(path*1.86,0.,5.));
 let nn=(n1.rg+n2.rg-1.)+.27*(n2.ba-.5);
 let W=normalize(vec3f(nn.x*.216,1.,nn.y*.214));
 var sd=D;var reflectDist=0.;var fr=1.;var body=vec3f(0.);
 if(water){
  dist=wdist;
  let reflectionDir=reflect(D,W);
  sd=normalize(vec3f(reflectionDir.x,abs(reflectionDir.y),reflectionDir.z));
  let off=nn*vec2f(.041,.068)*(.4+.6*abs(D.y));
  let ruv=vec2f(uv.x,1.-uv.y)+off;
  let mirror=textureSampleLevel(refl,R,ruv,0.);
  reflectDist=mirror.a;
  sky=mirror.a<.01||any(ruv<vec2f(0.))||any(ruv>vec2f(1.));
  col=mirror.rgb;
  fr=.041+.94*pow(1.-clamp(dot(-D,W),0.,1.),4.2);
  let under=textureSampleLevel(buf,B,uv-off*.39,0.);
  let deep=max(0.,select(21.,under.a-dist,under.a>.01));
  body=mix(vec3f(.012,.091,.097)*(1.-.88*night),under.rgb,exp(-deep*.846));
 }
 let mu=max(0.,dot(sd,L));let elevation=max(.0,sd.y);
 let horizon=mix(white,blue,1.-exp(-elevation*4.9));
 if(sky){
  col=horizon;
  let coord=sd.xz/(.081+elevation)*vec2f(.091,.058)+vec2f(t*.0018,.36);
  let n=lookup(atlas,S,10.,coord,.65);let m=lookup(atlas,S,10.,coord*2.51-vec2f(.003*t,0.),1.);
  let cl=n.r*.72+n.g*.18+m.r*.28;
  let cloud=smoothstep(.554,.795,cl)*smoothstep(.016,.183,elevation);
  let highlight=pow(mu,9.);
  let blush=mix(mix(vec3f(1.57,1.416,1.19),vec3f(1.42,.447,.188),dusk),vec3f(.141,.19,.296),night);
  let mist=mix(blush*(.88+highlight*.79),blue*.72,smoothstep(.61,1.012,cl));
  col=mix(col,mist,cloud*.89);
  if(night>.01){
   let u=vec2f(atan2(sd.x,-sd.z),asin(sd.y))*291.;
   let st=hash(floor(u));
   let b=1.-smoothstep(.0,.28,length(fract(u)-.5));
   col+=vec3f(b*step(.978,st)*(.5+.44*sin(t*1.73+st*1691.))*night*(1.-cloud)*smoothstep(.057,.32,sd.y));
  }
  let radius=distance(sd,L);
  let disk=1.-smoothstep(.015,.0166,radius);
  col+=tint*(1.-smoothstep(34.2,35.9,t)+smoothstep(36.52,40.,t))*((1.-cloud*.71)*(disk*mix(16.,4.,night)+.51*pow(mu,25.)+1.51*pow(mu,421.)+1.64*pow(mu,2100.)))*mix(1.,.48,night);
 }else{
  let depth=select(dist,reflectDist,water);
  let fog=1.-exp(-depth*(.00127+exp(-depth*.031)*.009));
  let farCol=mix(blue*.46,white*.665,smoothstep(5.,919.,depth));
  col=mix(col,farCol+tint*pow(mu,8.)*.317,fog*.92);
  col+=tint*.087*exp(-abs(sd.y)*24.)*smoothstep(9.,148.,depth);
  col+=tint*pow(mu,45.)*smoothstep(2.,108.,depth)*.28;
 }
 if(water){
  let lit=visibility(sha,V,M*vec4f(p,1.),.00051);
  let shine=pow(mu,1940.)*9.+pow(mu,124.)*.341;
  col=mix(body,col,fr*(1.-state.z))+tint*shine*mix(1.,.38,night)*lit;
  col=mix(col,white*.35,1.-exp(-dist*.0032));
 }
 let facing=max(dot(D,L),0.);
 let jitter=fract(52.982*fract(dot(uv*vec2f(1920.,1080.),vec2f(.06711056,.00583715))));
 if(t<19.){
  var light=0.;let length=min(33.,dist);
  for(var i=0;i<18;i++){
   let pt=eye+D*(length*(f32(i)+jitter)/18.);
   let q=M*vec4f(pt,1.);let coords=q.xy*vec2f(.5,-.5)+.5;
   let hit=textureSampleLevel(sha,V,coords,0.).r;
   light+=smoothstep(q.z-.001,q.z+.001,hit)*exp(-max(pt.y,0.)*.182);
  }
  col+=light/18.*length*.021*tint*(.162+1.59*pow(facing,8.))*(1.-smoothstep(11.,19.,t));
 }
 col+=tint*pow(facing,21.)*.081*(1.-.73*night);
 return vec4f(col,dist);
}
fn hash(p:vec2f)->f32{
 let p3=fract(vec3f(p.xyx)*.1031);let q=p3+dot(p3,p3.yzx+33.33);return fract((q.x+q.y)*q.z);
}
`+surface)
const final=N.wgslFn(`fn film(uv:vec2f,buf:texture_2d<f32>,B:sampler,info:vec4f,sun:vec4f,night:vec4f)->vec4f{
 let raw=textureSampleLevel(buf,B,uv,0.);
 let a=uv*2.-1.;var col=raw.rgb;
 var glow=vec3f(0.);
 let coc=clamp(abs(1./max(.12,raw.a)-1./info.x)*info.y,0.,16.);
 if(coc>1.){
  var weight=1.;
  for(var i=0;i<16;i++){
   let theta=f32(i)*2.39996;
   let off=vec2f(cos(theta),sin(theta))*sqrt(f32(i)+.5)*.25*coc/vec2f(1920.,1080.);
   let px=textureSampleLevel(buf,B,uv+off,clamp(log2(coc)-2.2,0.,2.));
   let w=select(1.,.085,px.a<raw.a*.7);
   col+=px.rgb*w;weight+=w;
  }
  col/=weight;
 }
 for(var i=1;i<=6;i++){
   let c=textureSampleLevel(buf,B,uv,f32(i)+.48).rgb;
   glow+=max(vec3f(0.),c-.371)*.034;
 }
 col=col+glow*vec3f(1.,.921,.816);
 col*=info.z*(1.-.193*dot(a,a));
 let A=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
 col=pow(max(vec3f(0.),A),vec3f(.477));
 col=mix(vec3f(dot(col,vec3f(.2126,.7152,.0722))),col,1.103);
 let noise=fract(52.982*fract(dot(floor(uv*vec2f(1920.,1080.))+floor(sun.w*24.),vec2f(.06711056,.00583715))));
 col+=.008*(noise-.5);
 return vec4f(col*info.w,1.);
}`)
export function pipeline(U){
 const {sun,state,eye,F,X,Y,M,atlas,shadow,world,mirror,light,info}=U
 let a=new T.MeshBasicNodeMaterial(),b=new T.MeshBasicNodeMaterial()
 a.fragmentNode=post(N.screenUV,eye,F,X,Y,sun,state,M,world,N.sampler(world),mirror,N.sampler(mirror),atlas,N.sampler(atlas),shadow,N.sampler(shadow))
 b.fragmentNode=final(N.screenUV,light,N.sampler(light),info,sun,state)
 return [new T.QuadMesh(a),new T.QuadMesh(b)]
}
