// Build the offline edition using the exact animation curves from the shot.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const get=p=>fs.readFileSync('src/'+p,'utf8');
const track=Function(get('01-math.js')+'\n'+get('08-film.js')+'\nreturn Array.from({length:1801},(_,i)=>[exp(rail(i/30)),bearing(i/30),smooth(25,34,i/30)].map(n=>+n.toFixed(6)))')();
const encode=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'});
const file='Sunvein.mp4';
encode('-i',file,'-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-crf','21','-maxrate','6500k','-bufsize','12M','-preset','medium','-c:a','aac','-b:a','160k','-movflags','+faststart','work/preview.mp4');
for(const t of [7,26,32,50]) encode('-ss',String(t),'-i',file,'-frames:v','1','-q:v','2','work/still'+t+'.jpg');
let html=get('guide.html').replace('@TRACK@',JSON.stringify(track));
html=html.replace(/@FILE\(([^)]+)\)/g,(_,p)=>fs.readFileSync('work/'+p).toString('base64'));
fs.writeFileSync('Inside Sunvein.html',html);
