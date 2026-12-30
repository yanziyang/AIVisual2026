import {T,N,R,tree,tracer,fs,device} from './base.mjs';
const cam=new T.PerspectiveCamera(60,1,.1,200);cam.position.z=4;
const rt=new T.RenderTarget(128,128), scene=new T.Scene(),m=new T.MeshBasicNodeMaterial();
const f=N.wgslFn('fn tint(p:vec3f) -> vec4f {return vec4f(p*0.5+0.5,1.0);}');
m.fragmentNode=f(N.positionWorld);
scene.add(new T.Mesh(new T.BoxGeometry(2,2,2),m));
R.setRenderTarget(rt); R.render(scene,cam);
let pix=await R.readRenderTargetPixelsAsync(rt,0,0,128,128);
console.log(pix.length,pix.slice(32896,32904),R.hybridStats?.reason);
process.exit()
