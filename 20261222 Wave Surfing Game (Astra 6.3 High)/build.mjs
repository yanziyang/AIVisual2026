// Single-file export, including the environment texture, for offline file:// use.
import {readFileSync,writeFileSync} from 'node:fs';
const read = (name,enc='utf8')=>readFileSync(new URL('src/'+name,import.meta.url),enc);
const javascript=['sea','ride','materials','rider','spray','renderer','audio','main'].map(name=>read(name+'.js')).join('\n\n');
const html=read('shell.html').replace('/* STYLE */',()=>read('style.css'))
  .replace('/* CODE */',()=>javascript)
  .replace('PANORAMA',()=>read('coast.png','base64'));
writeFileSync(new URL('Riptide.html',import.meta.url),html);
console.log('Riptide.html  '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');
