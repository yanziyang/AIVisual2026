import {spawnSync} from 'node:child_process';
// Use an identical camera, shutter, exposure and moon. Disable the emissive materials and particle draws.
const expression=`
 const shot=SHOTS[0],at=shot.at;
 shot.at=t=>({...at(t),pulse:[0,0,0,0],parts:[]});
 return still("arc",50,128,"base")
`;
const run=spawnSync(process.execPath,['src/render.mjs','eval','work',expression],{stdio:'inherit'});
if(run.status!==0) throw Error("Breakdown render failed");
