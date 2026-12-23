import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(new URL('src/'+f,import.meta.url),'utf8')
const three=read('three.module.min.js').replace(/export\s*\{([^}]+)\};?\s*$/,(_,names)=>'return {'+names.split(',').map(pair=>pair.trim().split(/\s+as\s+/).reverse().join(':')).join(',')+'}')
const js='/*\n'+read('THREE-LICENSE.txt')+'\n*/\nconst T=(()=>{'+three+'})();\n'+['renderer','brush','land','hamlet','life','journey','sound','player'].map(f=>read(f+'.js')).join('\n')
const html=read('index.html').replace('/*FILM*/',()=>js)
writeFileSync(new URL('桃花源记.html',import.meta.url),html)
console.log(html.length)

