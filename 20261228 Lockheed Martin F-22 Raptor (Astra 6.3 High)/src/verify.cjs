const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const page=fs.readFileSync('../Implementation.html','utf8')
const payload=page.split('data:video/mp4;base64,')[1].split('"',1)[0]
assert(Buffer.from(payload,'base64').equals(fs.readFileSync('../Sundog - F-22 Raptor.mp4')))
assert.equal(page.match(/data:image\/jpeg;base64,/g).length,9)
assert(!/\b(?:src|href)="(?:https?:|file:|\.\/)/.test(page))
const element=()=>({setAttribute(key,value){this[key]=value},addEventListener(key,callback){this[key]=callback}})
const buttons=Array.from(page.matchAll(/data-at="([0-9.]+)"/g),m=>({...element(),dataset:{at:m[1]}}))
assert.equal(buttons.length,8)
const player={...element(),currentTime:0,play(){return Promise.resolve()}}
const fields={video:player,time:element(),'#note':element(),'#needle':element()}
const document={querySelector:key=>fields[key],querySelectorAll:()=>buttons}
vm.runInNewContext(page.split('<script>')[1].split('</script>')[0],{document})
const notes=new Set()
buttons.forEach((button,index)=>{
 button.click()
 assert.equal(player.currentTime,[0,3.5,5.5,8.5,11,13,16,20.25][index])
 player.timeupdate()
 assert.equal(button['aria-pressed'],true)
 notes.add(fields['#note'].textContent)
})
assert.equal(notes.size,8)
console.log('Embedded video byte match, 9 stills, no remote files, 8 chapter callbacks passed.')
