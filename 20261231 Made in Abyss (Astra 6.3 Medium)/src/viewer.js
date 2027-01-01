function launch(){
const canvas=$('inspect'),g=canvas.getContext('webgl2',{antialias:true,alpha:false})
if(!g)throw Error('WebGL 2 unavailable')
const W=canvas.width,H=canvas.height
@ENGINE@
@HULL@
let yaw=.84,pitch=.22,zoom=5.8,spin=false,downAt=null,raf=null
function render(){
 raf=null
 if(spin)yaw+=.012
 const eye=mul([sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],zoom)
 const cam=basis(mul(eye,-1)),U={eye,cam,ship:zero,axis:[0,0,-1],lens:1.83,jitter:[0,0],time:1,night:.62,flash:0,lightCam:basis([.48,-.84,.32]),shadowPass:0}
 dest(null);g.enable(g.DEPTH_TEST);g.clearColor(.004,.017,.034,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
 use(geo,U);bind('grain',noiseTex);bind('shadowMap',shadows.depth,1)
 boat(zero,I,yaw*.06)
 if(spin)request()
}
function request(){if(!raf)raf=requestAnimationFrame(render)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);downAt=[e.clientX,e.clientY];spin=false;$('turn').textContent='Turntable'}
canvas.onpointerup=canvas.onpointercancel=()=>downAt=null
canvas.onpointermove=e=>{if(!downAt)return;yaw+=(e.clientX-downAt[0])*.012;pitch=max(-1.4,min(1.4,pitch+(e.clientY-downAt[1])*.009));downAt=[e.clientX,e.clientY];request()}
canvas.onwheel=e=>{e.preventDefault();zoom=max(3.2,min(12,zoom*Math.exp(.001*e.deltaY)));request()}
$('reset').onclick=()=>{yaw=.84;pitch=.22;zoom=5.8;spin=false;$('turn').textContent='Turntable';$('lines').checked=$('explode').checked=false;request()}
$('turn').onclick=()=>{spin=!spin;$('turn').textContent=spin?'Pause':'Turntable';request()}
$('lines').onchange=$('explode').onchange=request
render();$('load').hidden=true
}
$('load').onclick=()=>{try{launch()}catch(e){$('help').textContent='The live model requires WebGL 2. The film and notes work without it.';console.error(e)}}
for(let id of ['lines','explode','turn','reset'])$(id).onclick=()=>{if(!$('load').hidden){$('load').click();if($('load').hidden&&id==='turn')$('turn').click()}}

