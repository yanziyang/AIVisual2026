from pathlib import Path
import subprocess,sys,time
from PIL import Image
args='--w 1920 --spp 160 --aperture 0.0115 --shutter 0.44 --probe 384 --probes 8 --reflections 16 --out pickup --resume'.split()
if __name__=='__main__':
    dst=Path('pickup')
    for a,b in [(32,46),(419,576)]:
        for i in range(5):
            r=subprocess.run([sys.executable,'shoot.py',*args,'--frames',str(a),str(b)])
            if r.returncode==0:break
            time.sleep(7)
        else:raise RuntimeError('GPU failed repeatedly')
        seq=[dst/f'{i:04d}.png' for i in range(a,b)]
        assert len({f.stat().st_size for f in seq})==len(seq)
        for f in seq:
            with Image.open(f) as pic:
                assert pic.size==(1920,1080);pic.verify()
        for f in seq:f.replace(Path('frames')/f.name)
        print('Restored',a,b,flush=True)
