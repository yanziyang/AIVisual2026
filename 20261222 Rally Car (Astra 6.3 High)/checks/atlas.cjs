// Optional texture bake. Uses the tree drawing code in forest.js and exports
// the same pixels for quicker startup when building an offline release.
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'C:/Users/DEV/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage()
  const core=fs.readFileSync('src/core.js','utf8'),forest=fs.readFileSync('src/forest.js','utf8')
  const script=core.slice(core.indexOf('const {sin'),core.indexOf('function tex'))+forest.slice(0,forest.indexOf('const atlasU='))
  const start=Date.now()
  const out=await page.evaluate('(()=>{'+script+';function tex(ctx){return {canvas:ctx.canvas}};return treeAtlas().canvas.toDataURL("image/webp",.94)})()')
  const data=Buffer.from(out.split(',')[1],'base64')
  fs.writeFileSync('src/trees.webp',data)
  console.log('Baked',data.length,'bytes in',Date.now()-start,'ms')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
