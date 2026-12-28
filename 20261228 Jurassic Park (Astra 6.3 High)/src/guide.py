"""Package a 1080p playback copy, scene notes, stills and source listings in one offline file."""
from pathlib import Path
import base64, subprocess, html, json
root=Path(__file__).resolve().parent.parent
def b64(data):return base64.b64encode(data).decode('ascii')
def still(n,width):
    return b64(subprocess.check_output(['ffmpeg','-loglevel','error','-ss',str(n/24),'-i',str(root/'Caldera.mp4'),'-frames:v','1','-vf',f'scale={width}:-2','-q:v','2','-f','image2pipe','-c:v','mjpeg','-']))
shots=[
(0,34,'Landfall','The wide shot places the volcano on the right. The lens moves toward it while the first low note gives way to birds. Tiny winged silhouettes give the peaks scale.'),
(68,109,'Through the pass','Thirty-six pterosaurs fly through a projected 3D space. The six nearest the camera cross the lens in succession. Four time samples per frame soften the fastest wingbeats.'),
(130,163,'The crossing','A slow push follows the long necks to the right. Light ripples in the brightest parts of the river as the brass opens up.'),
(199,224,'First light','The camera settles on a hatchling at the height of its shell. Warm flecks move at different speeds according to their distance from the lens.'),
(242,264,'The pupil','The cut finds another amber eye at a radically different scale. A moving shadow clears the iris, then a dark circular mask contracts over the pupil.'),
(282,305,'Rupture','The blast lands on the cut. More than a thousand hot fragments launch at staggered times. Gravity bends their trajectories back toward the cone.'),
(324,334,'Impact','The frame kicks back. A low, slowed fragment of the eruption and a short splash give the foot its weight. The camera settles as the spray rises.'),
(341,360,'Stampede','The camera tracks right and pushes toward the lead animal. Streaking ash and a short radial blur reinforce the direction of the charge.'),
(378,420,'The signal','The camera tilts from the flare toward the shape in the mist. The red glow shifts with the sparks while a low growl moves forward in the mix.'),
(431,440,'Recognition','The flare carries across the cut as a reflection in the scientist’s eyes. The hold lasts just 21 frames.'),
(452,464,'Pursuit','A quick pullback widens the gap between the runner and the edge of the frame. Water spray and ash cross the field of view at different speeds.'),
(478,485,'Closing distance','The preceding image returns in a tight crop for 13 frames. The fast push toward the jaws peaks with the creature call.'),
(491,505,'The leap','The camera swings across the waterfall and rolls a few degrees. A slowed wing pass becomes the rush of air before impact.'),
(518,545,'Submerged','The percussion drops away. More than two thousand bubbles rise at different rates as the camera pulls back. The last frames fall to black.'),
(595,646,'Caldera','A low brass hit brings up the title. A moving highlight passes over gold lettering while embers drift through the foreground.')]
data=[]
for i,(start,thumb,title,note) in enumerate(shots):
    data.append(dict(start=start,end=shots[i+1][0] if i+1<len(shots) else 720,thumb=thumb,title=title,note=note,image=still(thumb,352)))
files=['Render.ps1','src/Cinema.cs','src/Effects.cs','src/Mix.ps1','src/Caldera.csproj','src/art/Prompts.txt']
listings=''.join('<details><summary>'+html.escape(f)+'</summary><pre>'+html.escape((root/f).read_text(encoding='utf8'))+'</pre></details>' for f in files)
template=(root/'src/guide-template.html').read_text(encoding='utf8')
page=template.replace('@@SHOTS@@',json.dumps(data)).replace('@@SOURCE@@',listings).replace('@@POSTER@@',still(34,1536)).replace('@@MOVIE@@',b64((root/'work/inline.mp4').read_bytes()))
(root/'Implementation.html').write_text(page,encoding='utf8')
