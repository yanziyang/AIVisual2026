import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
process.chdir(import.meta.dirname)
const names=['Bronze','Legion','Great helm','Ironworks','Tactical','Sentinel','Afterfall']
const notes=[
'A long nasal guard divides the face. A row of small brass leaves catches the moving key light above the brow.',
'The raised crest uses 260 individual shafts in two shades of red. A fixed random seed keeps these strands still as the camera moves.',
'A turning profile creates the lower steel shell. Six dark rods on each side suggest vents, divided by a brass spine.',
'Stacked cylinders form the eye housings. Twelve studs around each lens carry the pattern of the original brow rivets down onto the mask.',
'A mounting block interrupts the curve of the crown. Twin filter housings keep the industrial silhouette visible beneath a continuous visor.',
'Pale ceramic panels replace the olive finish. A cyan tube follows the lower visor bevel and a faint halo softens its light.',
'The lenses return. Looped cables, a tilted antenna and a five-second transition to the rust table turn familiar parts into salvage.'
]
function still(t){
 return 'data:image/jpeg;base64,'+execFileSync('ffmpeg',['-v','error','-ss',String(t),'-i','../The Immortal Helmet.mp4','-frames:v','1','-vf','scale=1280:720','-q:v','3','-f','image2pipe','-c:v','mjpeg','-']).toString('base64')
}
fs.writeFileSync('../How it was made.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The Immortal Helmet • Production notes</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b0e12;color:#f3e9db;font:18px/1.64 system-ui}main{margin:auto;width:min(1120px,91%);padding:6vw 0}h1,h2,h3{font:normal  clamp(36px,6.6vw,89px)/1 Georgia;margin:20px 0}h2{font-size:clamp(30px,4vw,52px)}h3{font-size:27px}p{max-width:72ch;color:#c1c6ca}small,a{color:#e4b97f}small{font:600 12px/1.5 system-ui;letter-spacing:3px}nav{display:flex;flex-wrap:wrap;gap:6px;margin:32px 0 12px}button{background:#191e24;color:inherit;padding:13px;border:1px solid #373e46;cursor:pointer;font:15px system-ui;flex:auto}button[aria-pressed=true],button:hover{background:#e4b97f;color:#131519}img{display:block;width:100%;height:auto}figure{margin:0}figcaption{padding:20px 0;max-width:78ch}section{border-top:1px solid #454442;padding:36px 0;margin-top:28px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:30px}code,pre{font:15px/1.7 monospace;color:#edc99c}pre{background:#161b21;padding:18px;overflow:auto}@media(max-width:700px){.pair{display:block}body{font-size:16px}}
</style><main><small>PRODUCTION NOTES &nbsp; / &nbsp; 70 SECONDS &nbsp; / &nbsp; 1080P</small>
<h1>The Immortal Helmet</h1><p>What changes when a warrior’s eyes disappear behind metal, glass and finally a strip of light? Seven designs share a domed crown and a row of rivets. Follow the eye line through the film.</p>
<nav aria-label="Choose a chapter">${names.map((n,i)=>'<button aria-pressed="'+(i===0)+'">'+n+'</button>').join('')}</nav>
<div aria-live="polite">${names.map((n,i)=>'<figure '+(i?'hidden':'')+'><img width="1280" height="720" alt="'+n+' helmet" src="'+still(10*i+5)+'"><figcaption><small>0'+Math.floor(i/6)+':'+String((10*i)%60).padStart(2,'0')+' &nbsp; / &nbsp; '+n.toUpperCase()+'</small><br>'+notes[i]+'</figcaption></figure>').join('')}</div>
<section><small>01 &nbsp; / &nbsp; GEOMETRY</small><h2>One crown, seven profiles</h2>
<div class="pair"><p>In <code>film.mjs</code>, a scaled hemisphere sits on a dark head form. Bent extrusions form cheek guards. Curved tubes trace the edges and cylinders supply pivots, studs and filters. These are stylized interpretations of eras, including an imagined industrial respirator.</p><p>Each chapter starts with the parts briefly spaced apart, except for the opening bronze helmet. The renderer stores each part’s resting position and eases the pieces inward. The farther a pivot sits from the origin, the later it settles.</p></div>
<img src="${still(17.4)}" alt="Roman crest and brass brow detail"></section>
<section><small>02 &nbsp; / &nbsp; PHOTOSKIN</small><h2>How iron becomes a surface</h2>
<p>The film borrows the central iron boss of the <a href="https://github.com/EddizEge/photoskin/tree/907570d4a5a5cfeb8bf9918f1e10a491aee131c7/examples/shield">PhotoSkin shield example</a>. Its clean and rusty tables contain compressed marks. The original unpacker in <code>unpack.mjs</code> recovers their positions, directions, widths and amplitudes.</p>
<div class="pair"><div><img src="${still(27.4)}" alt="Close-up of steel vents"><h3>Reconstructing wear</h3><p>The custom rasterizer accumulates elliptical marks in a 180 × 180 patch. Red stores intensity, green stores a horizontal difference and blue stores seeded grain. Mirrored repeats at two scales break up the finish.</p></div>
<div><img src="${still(57.4)}" alt="Close-up of the illuminated visor"><h3>Shaping light</h3><p>The shader perturbs the surface normal and combines a moving warm key, a cool rim and a broad reflected stripe. The ceramic uses less grain. The cyan accent keeps a constant color as the model turns.</p></div></div>
<p>The underlying material patterns come from the supplied shield data. Color, lighting and the final rust transition are custom. No helmet photographs or new AI texture generations were needed.</p></section>
<section><small>03 &nbsp; / &nbsp; TIMING</small><h2>From frame to film</h2><p>At 24 frames per second, each ten-second chapter occupies 240 frames. Five middle chapters cut to a tilted close-up at 6.65 seconds. The opening and closing chapters reserve that space for typography. The final line appears as the corroded shell fades away.</p>
<p>Headless Chrome renders Three.js into a transparent canvas. A second canvas composites the background, drifting dust and type. Node sends JPEG frames directly to FFmpeg for H.264 encoding with an original 48 kHz stereo Sound score. The render clock advances by frame number, independent of GPU speed.</p>
<h3>Rebuild on Windows</h3><p>Use Node 24, Chrome and FFmpeg with libx264. Start in the project folder beside the video. The src folder contains the model definitions, rendering scripts and material tables. The renderer reads the score from assets and writes preview frames to work when run without --film. Set the CHROME environment variable if Chrome is installed elsewhere. Rendering replaces the local MP4.</p>
<pre>cd src
npm install --no-save --ignore-scripts three@0.174.0 puppeteer-core@24
node render.mjs --film
node guide.mjs</pre>
<p>PhotoSkin © 2026 Ediz Ege Mercan, MIT license. See src/PhotoSkin-LICENSE.txt. This page contains its own frame images and runs offline.</p></section></main>
<script>const buttons=[...document.querySelectorAll('button')];buttons.forEach((b,i)=>b.onclick=()=>buttons.forEach((v,j)=>{v.setAttribute('aria-pressed',i===j);document.querySelectorAll('figure')[j].hidden=i!==j}))</script></html>`)
