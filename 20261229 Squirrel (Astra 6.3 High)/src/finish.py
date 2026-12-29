"""Master the 1080p film, validate both streams and assemble the portable screening page."""
from pathlib import Path
import subprocess as sp,sys,os,json,base64,io
from PIL import Image
home=Path(__file__).resolve().parent
os.chdir(home.parent)
work=Path('work')
frames=work/'frames'
movie=Path('Squirrel - The Last Acorn.mp4')
guide=Path('Implementation.html')
def frame(i):return frames/f'{i:04d}.png'
def encode():
    assert all(frame(i).is_file() for i in range(864))
    out=work/'master.mp4'
    sp.run(['ffmpeg','-v','warning','-stats','-y','-framerate','24','-start_number','0','-i',str(frames/'%04d.png'),
        '-i',str(work/'mix.wav'),'-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=t=out:st=35.69:d=0.27',
        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
        '-c:v','libx264','-preset','slow','-crf','15','-maxrate','21M','-bufsize','32M','-g','48',
        '-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',
        '-metadata','title=Squirrel | The Last Acorn','-metadata','comment=Original animated short. Procedural 3D models, animation and rendering in Python and OpenGL.',str(out)],check=True)
    spec=json.loads(sp.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',str(out)]))['streams']
    vid,aud=spec
    assert (vid['width'],vid['height'],vid['codec_name'],vid['r_frame_rate'],vid['nb_read_frames'])==(1920,1080,'h264','24/1','864')
    assert aud['codec_name']=='aac' and aud['channels']==2
    assert all(abs(float(s['duration'])-36)<.025 for s in spec)
    sp.run(['ffmpeg','-v','error','-xerror','-i',str(out),'-f','null','-'],check=True)
    out.replace(movie)
    print('Validated',movie,movie.stat().st_size,flush=True)
def data(f,width=None):
    if width:
        im=Image.open(f).convert('RGB').resize((width,9*width//16),Image.Resampling.LANCZOS)
        dst=io.BytesIO()
        im.save(dst,format='JPEG',quality=92,subsampling=0)
        buf=dst.getvalue()
    else:buf=Path(f).read_bytes()
    return 'data:image/jpeg;base64,'+base64.b64encode(buf).decode()
def assemble(preview=False):
    template=(home/'guide.html').read_text(encoding='utf-8')
    thumbs=[43,108,237,297,448,511,698,832]
    replacements=['hi3.75','hi4.52','hi9.25','hi14.3','hi18.65','hi21.3','hi30.2','hi35.75']
    def get(n,i):
        return work/(replacements[i]+'.png') if preview else frame(n)
    labels=['The lookout','Blue wings','The chase','Full stride','Takeoff','In flight','The catch','A visitor']
    chapters=''
    for i,(t,n,name) in enumerate(zip([0,4.5,7.5,12,15.5,19,23.5,30.5],thumbs,labels)):
        img=data(get(n,i),352)
        chapters+=f'<button class="clip" data-start="{t}"><div class="still"><img src="{img}" alt=""><span class="stamp">00:{int(t):02d}{" .5".strip() if t%1 else ""}</span></div><span class="name">{name}</span></button>'
    studies=[[n,data(work/f'form{n}.jpg'),data(get(n,i),1280)] for i,n in zip([0,1,2,5],[92,109,237,511])]
    source=work/'draft.mp4' if preview else movie
    page=template.replace('@POSTER@',data(work/'poster.jpg')).replace('@CHAPTERS@',chapters).replace('@STUDIES@',json.dumps(studies))
    page=page.replace('@MP4@',base64.b64encode(source.read_bytes()).decode())
    dest=work/'draft.html' if preview else guide
    tmp=work/'portable.tmp'
    tmp.write_text(page,encoding='utf8')
    tmp.replace(dest)
    print('Assembled',dest,dest.stat().st_size,flush=True)
if __name__=='__main__':
    if '--preview' in sys.argv:assemble(True)
    else:
        if '--html' not in sys.argv:encode()
        assemble()
