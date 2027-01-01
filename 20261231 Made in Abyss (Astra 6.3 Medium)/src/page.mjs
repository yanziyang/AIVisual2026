import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
let work=process.argv[2]||'master',test=process.argv.includes('--test')
const read=f=>fs.readFileSync('src/'+f,'utf8'),file=f=>path.join(work,f),b64=f=>fs.readFileSync(file(f)).toString('base64'),img=f=>'data:image/jpeg;base64,'+b64(f)
const ff=(...args)=>{if(spawnSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y',...args],{stdio:'inherit'}).status)throw Error('FFmpeg')}
let video='Bathyal.mp4'
if(!test)ff('-i',video,'-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-preset','medium','-b:v','3600k','-maxrate','5000k','-bufsize','10M','-c:a','aac','-b:a','160k','-movflags','+faststart',file('offline.mp4'))
const still=(sec,w=1440)=>{
 if(test)return img('sheet-016.jpg')
 const f='still-'+sec+'-'+w+'.jpg'
 ff('-ss',String(sec),'-i',video,'-frames:v','1','-vf','scale='+w+':-1','-q:v','2',file(f));return img(f)}
let page=read('notes.html'),set=(token,value)=>page=page.replace('@'+token+'@',()=>value)
for(let [key,t] of Object.entries({HERO:36.1,POSTER:8.1,MODEL:8.7,BELLS:38.8,RAY:63.4,GATE:14.3}))set(key,still(t))
set('MOVIE',test?'':b64('offline.mp4'))
let names=['Descent','Glass','Passage','Profile','Overhead','Wake','Threshold','Bloom','Drift','Look up','Shadow','Wings','Convoy','Distance']
set('STRIP',[0,6,12,17,22,26,30,34,40,46,51,56,61,68].map((t,i)=>`<button data-t="${t}"><img src="${still(t+1.7,320)}" alt="">${Math.floor(t/60)}:${String(t%60).padStart(2,'0')} ${names[i]}</button>`).join(''))
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
set('SOURCE',fs.readdirSync('src').filter(f=>/^\d+-|^mix|^render/.test(f)).sort().map(f=>'<details><summary>'+f+'</summary><pre>'+esc(read(f))+'</pre></details>').join(''))
let core=read('01-sea.js').slice(read('01-sea.js').indexOf('const {sin')).replace(/let scene=target.*\n/,'').replace("g.drawElements(g.TRIANGLES","g.drawElements($('lines').checked?g.LINES:g.TRIANGLES")
let light=read('02-light.js').replace('3072,3072','16,16').replace('light*=mix(.26+.74*shadow,1.,smoothstep(27.,34.,max(abs(sc.x),abs(sc.y))));','').replace('frag=vec4(absorb(col,d,t),1.);','col=absorb(col,d,t)*1.4;frag=vec4(pow(col/(col+.51),vec3(.51)),1.);')
let hull=read('03-cast.js').split('function medusa')[0].replace('[0,0,1.88]',"[0,0,$('explode').checked?3.3:1.88]")
set('VIEWER',read('viewer.js').replace('@ENGINE@',()=>core+'\n'+light).replace('@HULL@',()=>hull))
if(/@[A-Z]+@/.test(page))throw Error('missing page content')
new Function(page.split('<script>')[1].split('</script>')[0])
fs.writeFileSync(test?file('test.html'):'Inside Bathyal.html',page)

