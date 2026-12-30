from pathlib import Path
import time,subprocess,sys
while not Path('film/v2580.mp4').exists():
    if time.time()-max(p.stat().st_mtime for p in Path('.').glob('film*.log'))>480:sys.exit("Render stalled")
    time.sleep(12)
for cmd in ('master.py','guide.py','check_motion.py'):
    print(cmd,time.ctime(),flush=True)
    subprocess.run([sys.executable,'-u',cmd],check=True)
