from pathlib import Path
import subprocess
Path('book').mkdir(exist_ok=True)
pairs={'poster':'33.2','deer':'26.9','cabin':'43.4','flock':'54.7'}
for k,t in list(pairs.items())+[(v,v) for v in ['8.1c','8.1','33.2c','33.2']]:
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size','1920x1080','-i','view'+t+'.raw','-vf','scale=1600:900:flags=lanczos','-frames:v','1','-q:v','2','book/'+k+'.jpg'],check=True)
