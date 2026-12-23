import {readFileSync,writeFileSync} from 'node:fs'
const data=(name,enc='utf8')=>readFileSync(new URL('src/'+name,import.meta.url),enc)
const lib=data('three.module.min.js').replace(/export\s*\{([^}]+)\};?\s*$/,(_,names)=>'return {'+names.split(',').map(p=>p.trim().split(/\s+as\s+/).reverse().join(':')).join(',')+'}')
const assets=Object.fromEntries(['grove','bark','fibers'].map(n=>[n,'data:image/jpeg;base64,'+data(n+'.jpg','base64')]))
const js=['/*',data('THREE-LICENSE.txt'),'*/','const T=(()=>{'+lib+'})();','const images='+JSON.stringify(assets)+';',...['render','forest','wall','atoms','player'].map(n=>data(n+'.js'))].join('\n')
writeFileSync(new URL('Redwood.html',import.meta.url),data('index.html').replace('/*embed*/',()=>js))
const stills=Array.from({length:9},(_,i)=>'data:image/jpeg;base64,'+data('frames/'+i+'.jpg','base64'))
const functions=data('player.js').split('const stamp=')[0]
const guide='const {floor,min,max}=Math;const stills='+JSON.stringify(stills)+';\n'+functions
writeFileSync(new URL('Implementation.html',import.meta.url),data('guide.html').replace('/*data*/',()=>guide))

