"""Validate all reels, concatenate without re-encoding and generate a smaller guide proxy."""
from pathlib import Path
import os,subprocess,json
from route import cuts
os.chdir(Path(__file__).parent)
def run(*a):
    subprocess.run(['ffmpeg','-v','error','-y',*map(str,a)],check=True)
def info(path):
    s=subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams','-show_format',str(path)])
    return json.loads(s)
def check(path,count):
    meta=info(path);v=meta['streams'][0]
    assert (v['codec_name'],v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==('h264',1920,1080,'30/1',count),str(path)
    assert abs(float(v['duration'])-count/30)<.0002
    return meta
if __name__=='__main__':
    lines=[];chap=[';FFMETADATA1'];titles=['Ignition','Neon canyon','Viaduct','Lumen','Cooling towers','Harbor','Spool','Launch tube','Upper city','Sky gate','First light']
    starts=[0,10,22,26,34,42,53,56,62,79,86,90]
    for a,b in zip(cuts,cuts[1:]):
        clip=Path(f'film/v{a*30:04d}.mp4')
        check(clip,(b-a)*30)
        lines.append("file '"+clip.as_posix()+"'")
    for title,a,b in zip(titles,starts,starts[1:]):
        chap.extend(['[CHAPTER]','TIMEBASE=1/1000',f'START={a*1000}',f'END={b*1000}',f'title={title}'])
    Path('edit.txt').write_text('\n'.join(lines)+'\n')
    Path('chapters.txt').write_text('\n'.join(chap)+'\n')
    dest=Path('../Night Ascent.mp4')
    run('-f','concat','-safe','0','-i','edit.txt','-i','mix.wav','-i','chapters.txt','-map','0:v','-map','1:a','-map_chapters','2','-metadata','title=Night Ascent','-metadata','comment=Future World | A procedural 3D short film','-c:v','copy','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart','master.tmp.mp4')
    meta=check('master.tmp.mp4',2700)
    assert abs(float(meta['streams'][1]['duration'])-90.)<.001
    Path('master.tmp.mp4').replace(dest)
    print('Master verified',dest.stat().st_size,flush=True)
    run('-i',dest,'-map','0:v','-map','0:a','-map_chapters','-1','-vf','scale=960:540:flags=lanczos','-c:v','libx264','-pix_fmt','yuv420p','-crf','24','-preset','medium','-threads','5','-g','60','-c:a','aac','-b:a','144k','-movflags','+faststart','preview.mp4')
    run('-xerror','-i',dest,'-map','0:v','-map','0:a','-f','null','-')
    print('Decoded through final frame',flush=True)
