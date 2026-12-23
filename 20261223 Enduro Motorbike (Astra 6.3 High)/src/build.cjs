// Regenerate the offline file using only Node's standard library.
process.chdir(require('node:path').resolve(__dirname,'..'))
const fs = require('node:fs')
const get = f => fs.readFileSync('src/'+f,'utf8')
const three = get('three.module.min.js')
const n = three.lastIndexOf('export{')
if(n<0)throw Error('Three.js export layout has changed')
const exportsObject = three.slice(n+7,three.lastIndexOf('}')).split(',').map(term=>{
  const [value,key]=term.trim().split(' as ')
  return key?key+':'+value:value
}).join(',')
const lib = '/*\n'+get('THREE-LICENSE.txt')+'\n*/\nconst THREE = (()=>{\n'+three.slice(0,n)+'return {'+exportsObject+'};})();'
let code = ['core','forest','bike','rider','motion','film','post','finish','sound','export','run'].map(f=>'\n// ---- '+f+' ----\n'+get(f+'.js')).join('\n')
if(fs.existsSync('src/trees.webp')){
 const atlas=fs.readFileSync('src/trees.webp').toString('base64')
 code=code.slice(0,code.indexOf('function treeAtlas()'))+
   'const stand=new Image(); stand.src="data:image/webp;base64,'+atlas+'";await stand.decode();\n'+
   'const atlasU=U(tex({canvas:stand},false));atlasU.value.anisotropy=1;\n'+code.slice(code.indexOf('function noiseMap()'))
}
new Function(lib+'\n(async()=>{'+code+'})()')
fs.writeFileSync('Enduro.html',get('page.html').replace('/*THREE*/',()=>lib).replace('/*SCENE*/',()=>code))
console.log('Enduro.html    '+(fs.statSync('Enduro.html').size/1024).toFixed(1)+' KiB')

