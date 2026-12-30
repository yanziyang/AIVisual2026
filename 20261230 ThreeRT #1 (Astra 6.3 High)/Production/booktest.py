from pathlib import Path
import subprocess as sp
from finish import run
run('-i','shots/take0000.mp4','-i','mix.wav','-map','0:v','-map','1:a','-t','4','-vf','fps=30,scale=1280:720','-preset','ultrafast','-crf','22','-threads','2','-c:v','libx264','-c:a','aac','-movflags','+faststart','book/check.mp4')
s=Path('book.py').read_text(encoding='utf-8').replace('screening.mp4','book/check.mp4').replace('../Evenfall - Inside the Film.html','book/check.html')
exec(s)

