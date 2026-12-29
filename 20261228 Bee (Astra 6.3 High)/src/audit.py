"""Check each image and make a full-film contact sheet for visual inspection."""
import sys, os, subprocess as sp, json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
os.chdir(Path(__file__).resolve().parent.parent)
def inspect(start,end,name):
    frames=Path('work/frames');thumb=None
    stats=[];per_row=5
    stride=max(1,(end-start)//30)
    selected=list(range(start,end,stride))[:30]
    sheet=Image.new("RGB",(per_row*310,6*182),(8,15,18))
    for k in range(start,end):
        with Image.open(frames/f'{k:04d}.png') as im:
            assert im.size==(1920,1080)
            im.load()
            a=np.asarray(im.resize((96,54)),float)
            diff=float(abs(a-thumb).mean()) if thumb is not None else 0
            stats.append((k,round(float(a.mean()),2),round(float(a.std()),2),round(diff,3)))
            thumb=a
            if k in selected:
                j=selected.index(k)
                tile=im.resize((308,173),Image.Resampling.LANCZOS)
                ImageDraw.Draw(tile).text((6,6),f'{(k+.5)/24:.2f} s',fill='white',stroke_width=1,stroke_fill='#071013')
                sheet.paste(tile,(j%per_row*310,j//per_row*182))
    print('range',start,end,'darkest',min(stats,key=lambda x:x[1]),'brightest',max(stats,key=lambda x:x[1]),'lowest frame difference',min(stats[1:],key=lambda x:x[3]),'largest changes',sorted(stats[1:],key=lambda x:-x[3])[:6],flush=True)
    sheet.save('work/'+name+'.jpg',quality=90)
    Path('work/'+name+'.json').write_text(json.dumps(stats))
if __name__=='__main__':inspect(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3])
