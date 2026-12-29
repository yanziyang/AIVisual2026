"""Embed the film preview, production stills, waveform and renderer in one offline HTML."""
import base64,subprocess,wave,math,json,sys
from array import array
from pathlib import Path
test='--proof' in sys.argv
preview='review/preview.mp4' if not test else 'renders/film_0144_0192.mp4'
src='../Singularity.mp4' if not test else preview
def uri(data,mt):
    return 'data:'+mt+';base64,'+base64.b64encode(data).decode('ascii')
def file(name,mt):
    return uri(Path(name).read_bytes(),mt)
def still(t,w):
    cmd=['ffmpeg','-v','error','-ss',str(.5 if test else t),'-i',src,'-frames:v','1','-vf','scale=%d:-2:flags=lanczos'%w,'-c:v','mjpeg','-q:v','2','-f','image2pipe','-']
    jpg=subprocess.check_output(cmd)
    assert jpg[:2]==b'\xff\xd8'
    return uri(jpg,'image/jpeg')
def waveform():
    rms=[]
    with wave.open(str(next(Path('.').glob('music-72s-*.wav'))),'rb') as w:
        for i in range(400):
            samples=array('h',w.readframes(8640))
            rms.append(math.sqrt(sum(v*v for v in samples)/len(samples)))
    return json.dumps([round((v/max(rms))**.54,3) for v in rms])
def build():
    html=Path('guide.template.html').read_text(encoding='utf-8')
    shots=[]
    for t,frame,name in [(0,5.7,'Eclipse'),(10,12.1,'Far side'),(22,26.6,'Debris'),(31,37.2,'Plasma'),(42,50.4,'Fall'),(54,60.1,'Last sky'),(62,64.1,'One point')]:
        shots.append('<button data-t="%d"><img src="%s" alt=""><span class="stamp">%02d:%02d</span>%s</button>'%(t,still(frame,352),t//60,t%60,name))
    for k,t in {'POSTER':8.35,'GAS':15.65,'ROCK':24.4,'LOOPS':37.08,'END':65.06}.items():
        html=html.replace('@@'+k+'@@',still(t,1920 if k=='POSTER' else 1120))
    html=html.replace('@@AMP@@',waveform()).replace('@@SHOTS@@',''.join(shots))
    html=html.replace('@@CL@@',file('singularity.cl','text/plain')).replace('@@PY@@',file('render.py','text/plain'))
    html=html.replace('@@VIDEO@@',file(preview,'video/mp4'))
    assert '@@' not in html
    out=Path('review/proof.html' if test else '../Singularity - Inside the Render.html')
    out.write_text(html,encoding='utf-8')
    print(out,out.stat().st_size)
if __name__=='__main__':build()
