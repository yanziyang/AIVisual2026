"""Render the film offline. Needs Python 3, FFmpeg and the .NET 10 SDK."""
from pathlib import Path
import os, subprocess as sp, sys
root=Path(__file__).resolve().parents[1]
os.chdir(root)
work=root/'work'
work.mkdir(exist_ok=True)
os.environ.update(DOTNET_CLI_HOME=str(work), DOTNET_NOLOGO='1')
if '--built' not in sys.argv:
    sp.run(['dotnet','build','src','-c','Release','-o','work/app','-p:NuGetAudit=false'],check=True)
sp.run(['ffmpeg','-v','error','-y','-i','src/valley.png','-vf','scale=2048:1152','-f','rawvideo','-pix_fmt','bgra','work/sky.bin'],check=True)
music=next(Path('src').glob('music*.wav'))
movie='The World Through the Eyes of a Hummingbird.mp4'
size,fps,workers=1920,30,4
with open(work/'progress.log','w') as log:
    with sp.Popen(['dotnet','work/app/Flight.dll',str(size),str(workers),str(fps),'0',str(30*fps)],stdout=sp.PIPE,stderr=log) as frames:
        encode=sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y',
            '-f','rawvideo','-pix_fmt','rgb24','-s',f'{size}x{size*9//16}',
            '-framerate',str(fps),'-i','pipe:0','-i',music,
            '-c:v','libx264','-preset','veryfast','-threads','4','-crf','16',
            '-maxrate','23M','-bufsize','28M','-pix_fmt','yuv420p',
            '-vf','scale=out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
            '-c:a','aac','-b:a','224k','-af','volume=8dB,afade=t=out:st=29:d=1',
            '-metadata','title=The World Through the Eyes of a Hummingbird',
            '-movflags','+faststart','work/flight.mp4'],stdin=frames.stdout)
        frames.stdout.close()
        encode.check_returncode()
        if frames.wait(): raise RuntimeError('Check work/progress.log')
os.replace(work/'flight.mp4',movie)
print(movie)
