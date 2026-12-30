import {T,N} from './base.mjs'
import {H} from './land.mjs'
const draw=N.wgslFn(`fn mote(p:vec3f, data:vec4f, uv:vec2f, sun:vec4f, X:vec3f, Y:vec3f, eye:vec3f)->vec3f{
 let a=data.x;let t=sun.w;
 var q=p;
 let smoke=data.w>1.;
 let fire=data.w>.5&&!smoke;
 var size=data.y;
 if(smoke){
  let life=fract(t*.2+a);
  q+=vec3f(life*life*1.76,life*2.96,sin(a*76.+t)*.124);
  size*=.22+life;
 }else{
  let amp=select(.54,1.,fire);
  q+=amp*vec3f(.41*sin(t*.978+a*13.)+.56*cos(t*.71+a*6.),.38*sin(t*1.44+a*15.)+.16*sin(t*.97+a*3.),.62*cos(t*1.38+a));
  size*=1.+.071*distance(q,eye);
 }
 return q+(normalize(X)*uv.x+normalize(Y)*uv.y)*size;
}`)
const sparkle=N.wgslFn(`fn sparkle(p:vec3f,data:vec4f,corner:vec2f,eye:vec3f,sun:vec4f,state:vec4f,uv:vec2f,world:texture_2d<f32>,S:sampler)->vec4f{
 let depth=textureSampleLevel(world,S,uv,0.).a;
 let r=length(corner);let d=distance(p,eye);let a=data.x;let t=sun.w;
 if(r>1. || (depth>.001 && depth<d) || d<.12){discard;}
 if(data.w>1.){
  let life=fract(t*.2+a);
  let cloud=exp(-r*r*3.18)*(1.-smoothstep(.2,1.,life))*smoothstep(.0,.13,life);
  return vec4f(vec3f(.29,.33,.403)*mix(1.,.42,state.x),cloud*.094*state.w);
 }
 let fire=data.w>.5;
 let pulse=pow(max(0.,sin(t*data.z+31.4*a)),2.);
 let band=select((.26+.74*pulse)*(1.-state.x)*smoothstep(.0,4.,p.y)*.48,pulse*state.w,fire);
 let light=select(vec3f(2.1,1.54,.627),vec3f(2.27,2.14,.467),fire);
 let kernel=exp(-r*r*7.3)*.18+exp(-r*r*113.)*2.41;
 return vec4f(light,clamp(kernel*band*smoothstep(.13,1.,d)*(1.-smoothstep(8.,22.,d)),0.,1.));
}`)
export function atmosphere(U){
 let s=new T.Scene(),seed=31
 function r(){seed=Math.imul(seed,16807)>>>0;return seed/4294967296}
 for(let layer=0;layer<3;layer++){
  let P=[],A=[],B=[],I=[],n=[860,245,67][layer]
  for(let i=0;i<n;i++){
   let x=r()*21-11,z=r()*33-8,y=H(x,z)+.41+r()**2*(layer?1.92:5.4)
   let p=layer===2?[6.685,7.286,-3.41]:[x,Math.max(.47,y),z],a=[r(),[.013,.033,.63][layer]*(.42+r()),r()*2+1.32,layer]
   for(let j of [-1,1])for(let k of [-1,1]){P.push(...p);A.push(...a);B.push(j,k)}
   let h=i*4;I.push(h,h+1,h+2,h+2,h+1,h+3)
  }
  let g=new T.BufferGeometry(),mat=new T.MeshBasicNodeMaterial({transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:layer===2?T.OneMinusSrcAlphaFactor:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  mat.forceSinglePass=true
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('seed',new T.Float32BufferAttribute(A,4));g.setAttribute('corner',new T.Float32BufferAttribute(B,2));g.setIndex(I)
  let a=N.attribute('seed','vec4'),b=N.attribute('corner','vec2')
  mat.positionNode=draw(N.positionLocal,a,b,U.sun,U.X,U.Y,U.eye)
  mat.fragmentNode=sparkle(N.positionWorld,a,b,U.eye,U.sun,U.state,N.screenUV,U.world,N.sampler(U.world))
  let m=new T.Mesh(g,mat);m.frustumCulled=false;s.add(m)
 }
 return s
}
