from pathlib import Path
from base64 import b64encode,b64decode
import json,html,wave
import numpy as np
from edit import cuts,names
notes=[
'Two long-necked plesiosaurs glide past the reef. The fish move the other way, giving the eye a measure of their speed.',
'The camera looks up as a plesiosaur banks. Its four paddles pass between the sun and the lens.',
'The first ichthyosaur pushes through a curtain of fish. Five more follow on staggered paths.',
'A pliosaur crosses very close to the camera. Its unlit underside hides the surface light and briefly dwarfs the hunter below.',
'An amber iris fills the frame. A short push toward the pupil holds the predator’s identity back for one more beat.',
'Light from the canyon catches the scarred snout. The camera tracks along the flank as the pliosaur passes.',
'Two shoals part around the ichthyosaur. The nearest fish blur past the lens while the distant school holds its shape.',
'The smaller hunter accelerates. The pliosaur enters on the same diagonal, closing from behind.',
'The camera runs alongside the ichthyosaur. The large eye stays in view while the animal rolls into its turn.',
'Both animals share the frame. The blue opening between the rock walls makes the distance between them easy to read.',
'A tight tracking pass follows the pliosaur’s jaw. The water brightens as the chase turns toward the surface.',
'The ichthyosaur breaks upward and clears the edge of the frame. The heavier pliosaur banks after it.',
'The eye returns for just 15 frames. The tighter crop recalls the earlier pause as the music reaches its peak.',
'The camera rushes toward an open jaw. Bubbles and a brief lift in exposure carry the movement into the cut.',
'The final impact gives way to a drifting title. A narrow highlight travels across the letters as the water falls quiet.']
page=Path('page.html.in').read_text(encoding='utf8')
def jpeg(name):
    return 'data:image/jpeg;base64,'+b64encode(Path('review/'+name+'.jpg').read_bytes()).decode()
strip=''
for j,(a,name) in enumerate(zip(cuts,names),1):
    strip+=f'<button aria-label="Shot {j}, {name}" title="{name}"><img alt="" src="{jpeg(f"shot{j:02}")}"><span>{j:02} · {a:05.2f}</span></button>'
with wave.open('mix.wav') as f:
    x=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(float).reshape(360,-1)
level=np.sqrt(np.mean(x*x,axis=1))
waveform=''.join(f'<i style="height:{max(2,round(100*(h/max(level))**.67))}%"></i>' for h in level)
sections=''
for label,files in [('Shot list and animation cues','edit.py'),('Body construction','anatomy.py'),('Swimming and skin shaders','swim.vert skin.frag'),('Fish, water and particles','shoal.vert shoal.frag sea.frag spray.vert spray.frag'),('Renderer and finishing pass','render.py finish.frag'),('Soundtrack mix','mix.py'),('Image and sound prompts','prompts.json')]:
    sections+='<details><summary>'+label+'</summary>'
    for file in files.split():
        code=Path(file).read_text(encoding='utf8')
        sections+='<code>'+file+'</code><pre>'+html.escape(code)+'</pre>'
    sections+='</details>'
for k,v in dict(FINAL=jpeg('final'),GRID=jpeg('grid'),LIGHT=jpeg('shot09'),STRIP=strip,WAVE=waveform,SOURCES=sections,SHOTS=json.dumps(list(zip(cuts,names,notes)),ensure_ascii=False)).items():
    page=page.replace('@@'+k+'@@',v)
video=Path('../Jurassic Seas.mp4').read_bytes()
output=Path('../Implementation.html')
output.write_bytes(page.replace('@@MOVIE@@',b64encode(video).decode()).encode('utf8'))
raw=output.read_bytes()
assert b64decode(raw.split(b'data:video/mp4;base64,',1)[1].split(b'"',1)[0],validate=True)==video
assert b'@@' not in raw and raw.count(b'<button aria-label="Shot ')==15
print(output,output.stat().st_size,'bytes. Verified embedded MP4.')
