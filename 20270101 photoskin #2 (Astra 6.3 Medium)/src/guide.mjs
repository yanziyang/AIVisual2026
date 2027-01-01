import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
process.chdir(import.meta.dirname)
const still=t=>'data:image/jpeg;base64,'+execFileSync('ffmpeg',['-v','error',...(typeof t==='number'?['-ss',String(t),'-i','../The Artifact.mp4']:['-i','../work/'+t+'.jpg']),'-vf','crop=1920:820:0:130,scale=1440:-2','-frames:v','1','-q:v','3','-c:v','mjpeg','-f','image2pipe','-']).toString('base64')
const shots=[
 [3,'Surface contact','A low approach puts a dune in front of the buried wheel. The distant planet is drawn from the viewing direction, so the foreground moves faster than the sky.'],
 [14,'The scan','A plane of cyan light climbs the machine. Each fragment measures its height above the plane. That distance controls both the narrow line of light and the change in corrosion.'],
 [20,'An inscription','The lens tracks a narrow gold channel toward the triangular lock. Three strokes form each mark. Rotating the short bars varies the symbols across the twelve plates.'],
 [26,'Inside the lock','The triangle contracts into the hub. A moving noise contour on an icosahedron produces bright filaments that follow the turning core.'],
 [32,'Mechanical release','Each plate sits on a pivot spaced 30 degrees from its neighbors. Three staggered groups slide out, then tip in alternating directions to clear the opening.'],
 [39.8,'Loss of gravity','A seeded field of 1,150 rocks shares one mesh. Lift falls away with distance from the core. The stones nearest the lens rise less to preserve the sightline.'],
 [44.8,'Transmission','A narrow beam connects the core to the sky. Three rings turn about different axes. A second, smaller canvas softens the brightest regions before the light is added back.'],
 [53,'The answer','The camera climbs above 224 more machines. Their start times depend on distance from the first signal. Shared meshes draw the rims, cores, beams and 2,688 radial fins.']
]
fs.writeFileSync('../How it was made.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Artifact · Field notes</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#090e10;color:#eee8dd;font:17px/1.65 system-ui}main{width:min(1120px,92%);margin:auto}header{display:flex;justify-content:space-between;align-items:center;padding:36px 0 22px;border-bottom:1px solid #354044}header,small,button,label{font:12px/1.6 monospace;letter-spacing:2px;text-transform:uppercase;color:#84e8ea}h1,h2,h3{font-family:Georgia,serif;font-weight:400;margin:0;line-height:1.08}h1{font-size:clamp(49px,9vw,115px);letter-spacing:-.045em;margin:44px 0 12px}h2{font-size:clamp(33px,4vw,55px);margin:12px 0 20px}h3{font-size:30px}p{max-width:69ch;color:#bdc7c7}a{color:#8bdedf}img{display:block;width:100%;height:auto}figure{margin:0}nav{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin:34px 0 6px}button{padding:12px 0;background:#162023;border:0;cursor:pointer}button:hover,button[aria-pressed=true]{background:#91eff1;color:#0b171a}figcaption,.pair{display:grid;grid-template-columns:1fr 1.6fr;gap:38px;margin:26px 0}figcaption p,.pair p{margin:0}section{margin:52px 0;border-top:1px solid #374345;padding-top:40px}#compare{position:relative;--cut:48%;margin-top:29px}#layer{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--cut)) 0 0)}#rule{position:absolute;top:0;bottom:0;left:var(--cut);width:2px;background:#8cfaff;box-shadow:0 0 14px cyan}input{width:100%;accent-color:#92e9ec;cursor:ew-resize;margin:16px 0}label{display:flex;justify-content:space-between}em{color:#f6bd88;font-style:normal}pre{background:#121d20;padding:22px;overflow:auto;font:14px/1.7 monospace;color:#9ee1e2}footer{border-top:1px solid #354044;padding:26px 0 50px;color:#9caaa9;font-size:14px} @media(max-width:650px){nav{grid-template-columns:repeat(4,1fr)}figcaption,.pair{display:block}h3{margin-bottom:10px}header,small,button,label{letter-spacing:1px;font-size:11px}header{gap:24px}}
</style></head><body><main>
<header><span>Survey 07 &nbsp; / &nbsp; Production notes</span><em>60 s · 24 fps · Full HD</em></header>
<h1>The Artifact</h1><small>An alien discovery &nbsp; / &nbsp; Shot breakdown</small>
<p>A buried machine sends a signal. The camera moves from the scale of a landscape to a single engraving, then pulls back far enough to see who answers.</p>
<nav aria-label="Choose a frame from the film">${shots.map(([t,n],i)=>'<button aria-label="'+n+' at '+t+' seconds" aria-pressed="'+(!i)+'">00:'+String(Math.floor(t)).padStart(2,'0')+'</button>').join('')}</nav>
<div aria-live="polite">${shots.map(([t,n,p],i)=>'<figure '+(i?'hidden':'')+'><img alt="'+n+'" src="'+still(t)+'"><figcaption><h3>'+n+'</h3><p>'+p+'</p></figcaption></figure>').join('')}</div>
<section><small>Material study &nbsp; / &nbsp; PhotoSkin</small><h2>What the scanner uncovers</h2>
<p>Drag the slider across two renders from the same camera. The inspection light is disabled here so you can isolate the difference between the weathered face and the metal underneath.</p>
<div id="compare"><img alt="Clean bronze plates" src="${still('clean')}"><img id="layer" alt="The same plates before cleaning" src="${still('buried')}"><div id="rule"></div></div>
<input aria-label="Amount of corroded metal visible" type="range" min="0" max="100" value="48"><label><em>Corroded</em><span>Clean</span></label>
<div class="pair"><h3>From marks to metal</h3><p>The <a href="https://github.com/EddizEge/photoskin/tree/907570d4a5a5cfeb8bf9918f1e10a491aee131c7/examples/shield">PhotoSkin shield example</a> supplies two tables of fitted marks. The unpacker restores each ellipse’s direction, size and strength. The renderer samples a 180 × 180 region of the central iron boss, mirrors the patch and uses it to vary brightness and the angle of reflected light. The bronze tint and scanning effect come from the custom shader in film.mjs.</p></div></section>
<section><small>Scene construction &nbsp; / &nbsp; Three.js</small><h2>A desert under two lights</h2>
<div class="pair"><h3>Warm horizon</h3><p>Overlapping waves displace a grid into dunes and distant ridges. The same height function places the rocks and buried machines. A low warm sun picks out the crests, while distance haze turns the far slopes orange.</p></div>
<div class="pair"><h3>Cold core</h3><p>The shader adds cyan light near the center of the artifact and on the sand below. The camera projects the position of the core into screen coordinates to keep a horizontal flare aligned through the tracking shots.</p></div></section>
<section><small>Reproduction &nbsp; / &nbsp; Windows</small><h2>Render the film</h2>
<p>Use Node 24, Chrome and FFmpeg with libx264. Start beside the MP4. Set CHROME to your browser executable if it is installed outside the default directory. The first pass saves previews and comparison images in work. The film and guide commands replace the corresponding outputs.</p>
<pre>cd src
npm install --no-save --ignore-scripts three@0.174.0 puppeteer-core@24
node render.mjs
node render.mjs --film
node guide.mjs</pre>
<p>The renderer samples 1,440 frames at fixed time steps. FFmpeg receives the frames directly, encodes H.264 video and adds the original Sound score from assets as stereo AAC. After rebuilding the guide you can remove work and src/node_modules.</p></section>
<footer>PhotoSkin © 2026 Ediz Ege Mercan · MIT license in src/PhotoSkin-LICENSE.txt · All images in this guide are embedded for offline viewing.</footer>
</main><script>const buttons=[...document.querySelectorAll('button')],frames=document.querySelectorAll('figure');buttons.forEach((b,i)=>b.onclick=()=>buttons.forEach((el,j)=>{el.setAttribute('aria-pressed',i===j);frames[j].hidden=i!==j}));document.querySelector('input').oninput=e=>document.getElementById('compare').style.setProperty('--cut',e.target.value+'%')</script></body></html>`)
