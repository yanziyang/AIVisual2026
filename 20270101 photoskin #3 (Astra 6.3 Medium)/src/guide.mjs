import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
process.chdir(import.meta.dirname)
// Read one frame each second, discarding frame zero below. Keep JPEG data in memory.
const bytes=execFileSync('ffmpeg',['-loglevel','error','-i',"../The Mountain That Wasn't.mp4",'-vf','select=not(mod(n\\,24)),crop=1920:900:0:90,scale=1152:540','-fps_mode','vfr','-q:v','3','-f','image2pipe','-c:v','mjpeg','-'],{maxBuffer:30000000})
const frames=[]
let start=0
for(let i=1;i<bytes.length;i++)if(bytes[i-1]===255&&bytes[i]===217){
 frames.push('data:image/jpeg;base64,'+bytes.subarray(start,i+1).toString('base64'));start=i+1
}
if(frames.length!==45)throw Error('Unexpected frame count '+frames.length)
frames.shift()
fs.writeFileSync('../How it was made.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Mountain That Wasn’t · Inside the illusion</title>
<style>
:root{color-scheme:dark;--sand:#f0c184;--line:#534337}
*{box-sizing:border-box}body{margin:0;background:#141414;color:#f9edda;font:17px/1.66 system-ui}main{width:min(1152px,92%);margin:auto}header,footer,.rail,.stats{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}header,footer{padding:28px 0;border-bottom:1px solid var(--line)}small,output,button,header,.stats,footer{font:12px/1.6 ui-monospace,Consolas,monospace;letter-spacing:1.7px;text-transform:uppercase;color:var(--sand)}
h1,h2,h3{margin:0;font:400 clamp(36px,6vw,80px)/1.12 Georgia;letter-spacing:-.038em}h1{margin:38px 0 15px}h2{font-size:clamp(33px,4vw,49px);margin:10px 0 18px}h3{font-size:30px}p{max-width:74ch;color:#d5ccc1;margin:0 0 20px}a{color:var(--sand)}figure{margin:30px 0 0}img{display:block;width:100%;height:auto}input{accent-color:var(--sand);width:100%;margin:12px 0 20px;cursor:ew-resize}button{font-size:12px;cursor:pointer;background:#252422;border:1px solid #514739;padding:10px 15px;letter-spacing:1px}button[aria-pressed=true],button:hover{background:var(--sand);color:#191612}nav{display:flex;gap:5px;flex-wrap:wrap}nav button{flex:auto}.rail{padding-top:15px}figcaption,article,.split{display:grid;grid-template-columns:1fr 1.6fr;gap:38px;padding:28px 0}figcaption{min-height:174px}section{padding:36px 0;border-top:1px solid var(--line)}article{padding:22px 0}article p,figcaption p{margin:0}code,pre{font:15px/1.7 ui-monospace,monospace;color:#f4cd9c}pre{padding:19px;background:#21201e;overflow:auto}footer{border-top:1px solid var(--line);border-bottom:0;letter-spacing:1px}.split{grid-template-columns:1fr 1fr;gap:12px}svg{width:100%;display:block;background:#211e1b;margin:18px 0}#tip{fill:#f7e3bc}#trace{fill:none;stroke:#e6ac69;stroke-width:3} @media(max-width:700px){article,figcaption{display:block;padding:20px 0}h3{margin-bottom:10px}nav button{padding:8px 6px}figcaption{min-height:230px}.stats,header{font-size:11px;letter-spacing:1px}.rail{gap:5px}body{font-size:16px}.split{grid-template-columns:1fr}}
</style></head><body><main>
<header><span>PhotoSkin &nbsp; / &nbsp; Film 03</span><span>Production notes &nbsp; · &nbsp; 45 seconds</span></header>
<h1>The Mountain That Wasn’t</h1>
<p>Watch the tallest peak as the camera rises. It stays in the center of the image long enough for the snow to become grain and the horizon to become a brass rim.</p>
<figure><img id="frame" width="1152" height="540" alt="Mountain range at sunrise">
<div class="rail"><output id="stamp" for="time"></output><small>Drag to explore the shot</small></div>
<input aria-label="Film time in seconds" id="time" type="range" min="1" max="44" value="5" step="1">
<nav aria-label="Jump to a stage"></nav><figcaption><h3 id="chapter"></h3><p id="description"></p></figcaption></figure>
<section><small>01 &nbsp; / &nbsp; Camera</small><h2>One pullback across two scales</h2>
<p>The opening view looks along the face of the carving. As the camera retreats, it swings around to face the carving head-on. The aim point then travels down the king’s stem and shifts toward the falling pawn.</p>
<svg viewBox="0 0 880 206" role="img" aria-label="Camera distance from its moving target on a linear scale over 45 seconds"><path d="M28 25H852M28 94H852M28 163H852" stroke="#4d453b"/><path id="trace"/><path id="cursor" stroke="#f3dbb1" stroke-dasharray="4 4"/><circle id="tip" r="6"/><g fill="#dfcbb0" font-size="15" font-family="monospace"><text x="28" y="190">0s</text><text x="300" y="190">15s</text><text x="575" y="190">30s</text><text x="822" y="190">45s</text></g></svg>
<div class="stats"><span>Distance from camera to target</span><output id="distance"></output></div>
<p style="margin-top:19px">The graph uses the radius of the wooden inlay as its unit. The lens also narrows from 49° to 30°. Move the slider to see where the camera accelerates and where it settles.</p></section>
<section><small>02 &nbsp; / &nbsp; Surface</small><h2>How snow becomes walnut</h2>
<div class="split"><img id="ice" alt="Snow-covered peaks in the opening"><img id="oak" alt="The same relief on the wooden inlay"></div>
<article><h3>Carve the ridges</h3><p>A grid with 631 vertices per side carries the landscape. Seven broad summits set the silhouette. Eight layers of rotated noise cut smaller folds into the slopes. A search toward the light checks whether a higher ridge should cast a shadow.</p></article>
<article><h3>Change the material</h3><p>Between 13.2 and 19.9 seconds the shader reduces the relief and blends the snowy surface into wood. The underlying coordinates stay fixed. A second render of the same view brings the surrounding king into sight from seconds 10 to 16.</p></article>
<article><h3>Read the grain</h3><p>The <a href="https://github.com/EddizEge/photoskin/tree/907570d4a5a5cfeb8bf9918f1e10a491aee131c7/examples/shield">PhotoSkin example</a> contains fitted marks for wooden planks. The unpacker recovers their widths, directions and strengths. The renderer draws a 104 × 104 patch of the third plank, mirrors it and layers it with curved growth rings, fine fibers and dark splits.</p></article></section>
<section><small>03 &nbsp; / &nbsp; Mechanics</small><h2>The last move</h2>
<img id="fall" alt="A pale pawn resting beside the walnut king">
<article><h3>A turned silhouette</h3><p>Curves rotated around a vertical axis form the bases, stems and crown. Rings and 24 small brass ornaments catch the side light. The cross consists of three beveled shapes surrounding the original mountain mesh.</p></article>
<article><h3>Contact and rebound</h3><p>The pawn slides in from the right and accelerates into its fall. Its vertical position follows the lower of the base and the spherical head so it stays close to the board. A decaying bounce starts at 36 seconds. This motion is choreographed analytically.</p></article></section>
<section><small>04 &nbsp; / &nbsp; Reproduction</small><h2>Build the film locally</h2>
<p>Use Node 24, Chrome and FFmpeg with libx264. Start beside the MP4 on Windows. Set CHROME if your browser is installed elsewhere. The last two commands overwrite the local movie and this guide.</p>
<pre>cd src
npm install --no-save --ignore-scripts three@0.174.0 puppeteer-core@24
node render.mjs --film
node guide.mjs</pre>
<p>Three.js renders 1,080 frames in headless Chrome. Node streams them to FFmpeg, which combines the H.264 picture with an original stereo score and a separate wooden impact from Sound. The mix delays the impact clip by 35.56 seconds to align its loudest tap with the pawn landing at 36 seconds. Run <code>node render.mjs</code> without the film option to create previews in work. The preview folder and src/node_modules can be removed after use.</p>
</section><footer><span>PhotoSkin © 2026 Ediz Ege Mercan · MIT</span><span>src/PhotoSkin-LICENSE.txt</span></footer>
</main><script>
const frames=${JSON.stringify(frames)}
const $=s=>document.querySelector(s)
const stages=[
[1,5,'Flight','Above the snow line','The camera starts less than one inlay radius from its target. Warm light grazes the ridges while a layer of drifting mist hides the valley floors.'],
[10,13,'Horizon','The horizon curves','The camera rises. The far edge of the carving starts to come into view. Watch the corners for the first hint of the circular rim.'],
[15,17,'Grain','A change in scale','The cold shadows give way to walnut. Compare the folds in the mountains with the raised pattern that remains on the wood.'],
[20,24,'Inlay','The cross appears','The inlay now fits inside the frame. Its brass setting and the arms of the cross give the first reliable clues to the size of the scene.'],
[27,32,'King','The full silhouette','The camera moves down the king and out over the board. Dark and pale squares establish the final scale of the object.'],
[34,36,'Fall','The pawn tips','The pale pawn falls against the direction of the camera move. Its head approaches the board, rebounds and settles beside the king.'],
[40,42,'End','Every surface contains a world.','The board falls into shadow. The last line holds for a moment as the score fades.']]
function ramp(a,b,t){let u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
function d(t){let v=.372*Math.exp(.038*t+.086*Math.log(1+Math.exp((t-11)*.9))/.9+.165*Math.log(1+Math.exp((t-17)*1.2))/1.2);return v/(1+(v/78)**3)**(1/3)+6*ramp(31,41,t)}
const X=t=>28+t/45*824,Y=t=>163-d(t)*1.62
$('#trace').setAttribute('d',Array.from({length:181},(_,i)=>(i?'L':'M')+X(i/4)+' '+Y(i/4)).join(' '))
function update(t){
 let s=stages.filter(a=>a[0]<=t).at(-1)
 $('#time').value=t;$('#frame').src=frames[t-1];$('#frame').alt=s[3];$('#chapter').textContent=s[3];$('#description').textContent=s[4]
 $('#stamp').textContent='00:'+String(t).padStart(2,'0')+'   /   00:45'
 $('#distance').textContent=d(t).toFixed(2)+' radii';$('#tip').setAttribute('cx',X(t));$('#tip').setAttribute('cy',Y(t));$('#cursor').setAttribute('d','M'+X(t)+' 24V164')
 document.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',stages[i]===s))
}
stages.forEach(s=>{let b=document.createElement('button');b.textContent=s[2];b.onclick=()=>update(s[1]);$('nav').append(b)})
$('#ice').src=frames[8];$('#oak').src=frames[18];$('#fall').src=frames[36];$('#time').oninput=e=>update(+e.target.value);update(5)
</script></body></html>`)
