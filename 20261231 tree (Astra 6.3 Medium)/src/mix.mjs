// Delay the orchestral release until the crown lights up. Leave the last seconds to the field.
import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
mkdirSync('work',{recursive:true});
const graph = [
 '[0:a]atempo=0.90,volume=5.1dB,afade=t=out:st=53:d=3[m]',
 '[1:a]highpass=f=55,volume=6dB,afade=t=in:d=1.3,afade=t=out:st=56.5:d=3.5[f]',
 '[m][f]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=0:latency=1,atrim=end=60[out]'
].join(';');
const run=spawnSync('ffmpeg',['-v','error','-y','-i','sound/Score.wav','-i','sound/Meadow.wav','-filter_complex',graph,'-map','[out]','-ar','48000','work/sound.wav'],{stdio:'inherit'});
if(run.status!==0) throw Error('audio mix failed');
