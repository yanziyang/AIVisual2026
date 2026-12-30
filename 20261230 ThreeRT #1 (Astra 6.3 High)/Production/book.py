from pathlib import Path
from base64 import b64encode
import json,html
def embed(path,mime='image/jpeg'):
 return 'data:'+mime+';base64,'+b64encode(Path(path).read_bytes()).decode()
shots=[(0,'Pine canopy','A descending camera follows the light between the trunks. The first glimpse of the stag is just above the ridge.'),
(7,'Under the surface','The camera skims the creek. Reflections give way to wet stones as the viewing angle changes.'),
(14,'The meadow','The lens narrows as the camera clears the hill. Watch the wind travel across the grass.'),
(24,'The stag','A short orbit follows the stag’s head turn. Sunlight catches the fine hair at the edge of its ears.'),
(32,'Last light','The camera pulls wide as the sky changes colour and the lights come on in the lodge.'),
(40,'The lodge','A low tracking shot follows the porch around the corner, past the warm windows and toward the lake.'),
(51,'Moon crossing','The camera drifts out over the lake as seven birds pass in front of the moon.')]
textures=['pine_bark','forest_ground_04','rock_boulder_dry','wood_planks','roof_tiles_14','rock_face_03','aerial_rocks_02','wood_table_001','bark_brown_02']
files=['base.mjs','land.mjs','shade.mjs','air.mjs','film.mjs','assets.py','stag.py','render.ps1','audio.ps1','finish.py']
s=Path('book.html').read_text(encoding='utf-8')
def put(key,x):
 global s
 key='@@'+key+'@@'
 assert s.count(key)==1,key
 s=s.replace(key,x)
put('start',shots[0][2])
put('shots',''.join('<button class="cut" data-time="%s"%s><span class="time">00:%02d</span>%s</button>'%(i,' aria-current="true"' if i==0 else '',i,n) for i,n,_ in shots))
put('notes',json.dumps([v[2] for v in shots]))
put('files',''.join('<details><summary>'+f+'</summary><pre tabindex="0">'+html.escape(Path(f).read_text(encoding='utf-8'))+'</pre></details>' for f in files))
put('credits',', '.join('<a href="https://polyhaven.com/a/'+s+'">'+s.replace('_',' ')+'</a>' for s in textures))
for key in ['poster','deer','cabin','flock']:put(key,embed('book/'+key+'.jpg'))
put('frames',json.dumps([embed('book/'+f+'.jpg') for f in ['8.1c','8.1','33.2c','33.2']]))
put('film',embed('screening.mp4','video/mp4'))
assert '@@' not in s
out=Path('../Evenfall - Inside the Film.html')
out.write_text(s,encoding='utf-8')
print(out,out.stat().st_size)
