"""Mux a clean master with a switchable Chinese text track, then encode the web copy."""
import subprocess as sp, json
from pathlib import Path
def stamp(t):
    ms=round(t*1000)
    return '00:%02d:%02d,%03d'%(ms//60000,ms//1000%60,ms%1000)
if __name__=='__main__':
    cues=json.loads(Path('text.json').read_text('utf8'))['lines']
    Path('work/text.srt').write_text(''.join(f'{i}\n{stamp(a)} --> {stamp(b)}\n{line}\n\n' for i,(a,b,line) in enumerate(cues,1)),encoding='utf8')
    sp.run(['ffmpeg','-v','error','-y','-i','work/picture.mp4','-i','work/mix.wav','-i','work/text.srt','-map','0:v','-map','1:a','-map','2:s','-c:v','copy','-c:a','aac','-b:a','256k','-c:s','mov_text','-metadata:s:s:0','language=zho','-metadata:s:s:0','handler_name=陶渊明 · 原文节选','-disposition:s:0','0','-metadata','title=桃花源记 | The Peach Blossom Spring','-movflags','+faststart','../桃花源记 · 一镜到底.mp4'],check=True)
    sp.run(['ffmpeg','-v','error','-y','-i','../桃花源记 · 一镜到底.mp4','-map','0:v','-map','0:a','-c:v','libx264','-crf','20','-g','48','-preset','medium','-maxrate','13M','-bufsize','21M','-threads','5','-c:a','copy','-movflags','+faststart','work/web.mp4'],check=True)
