import fs from 'node:fs';
const read=name=>fs.readFileSync('src/'+name,'utf8');
const three=read('three.module.min.js').replace(/export\s*\{([^}]+)\};?\s*$/,(_,s)=>'return {'+s.split(',').map(pair=>pair.split(' as ').reverse().join(':')).join(',')+'};');
if(!three.includes('return {')||three.includes('export{'))throw Error("Three module format");
const app=['engine','model','landscape','camera','score','interface'].map(k=>read(k+'.js')).join('\n');
const script='/*!\n'+read('THREE-LICENSE.txt')+'*/\nconst T=(()=>{'+three+'})();\n'+app;
new Function(script);
fs.writeFileSync('B-2 Spirit.html',read('shell.html').replace('/* film */',()=>script.replace(/<\/script/gi,'<\\/script')));
