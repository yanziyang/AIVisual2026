"""Reuse the production camera and vertex animation with a coordinate grid material."""
from pathlib import Path
import sys
src=Path('render.py').read_text().split("Path('review').mkdir")[0]
src=src.replace("'skin')","'inspection')").replace("'3f 2f 2f','pos','tex','joint'","'3f 2f 2f','pos','tex','joint'")
src=src.replace('    bg(plate=0,noiseMap=1,camera=opts[\'cam\'],time=t,env=env,gain=opts[\'gain\'])','    main.clear(.028,.08,.103,depth=1.)')
src=src.replace(' in opts[\'shoals\']:',' in []:').replace('    dust.render(gl.POINTS)','    pass')
sys.argv=['diagnostic.py','1440']
exec(src)
Image.frombytes('RGB',(W,H),render(25.75)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save('review/grid.jpg',quality=95)
