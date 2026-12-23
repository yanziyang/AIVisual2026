const fs=require('node:fs')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')

async function main(){
  let shell=read('shell.html')
  for(let asset of ['cover','facade','shops']){
    const f=asset+'.webp'
    if(!fs.existsSync(f)||process.argv.includes('--refresh-images'))await require('sharp')(asset+'.png').webp({quality:asset=='cover'?94:91}).toFile(f)
    shell=shell.replaceAll('@@'+asset,'data:image/webp;base64,'+fs.readFileSync(f).toString('base64'))
  }
  const lib=read('vendor/three.module.min.js')
  const engine=lib.slice(0,lib.lastIndexOf("export{"))+'return {'+lib.split('export{').pop().split('}')[0].replace(/([\w$]+) as (\w+)/g,'$2:$1')+'};'
  const bundle='/*\n'+read('vendor/THREE-LICENSE.txt')+'*/\nconst T=(()=>{'+engine+'})();\n'+['ui','model','city','effects','mission'].map(f=>read(f+'.js')).join('\n')
  new Function(bundle)
  fs.writeFileSync('../Black Transit.html',shell.replace('/*SCRIPT*/',()=>bundle.replaceAll('</script>', '<\\/script>')))
}
main()
