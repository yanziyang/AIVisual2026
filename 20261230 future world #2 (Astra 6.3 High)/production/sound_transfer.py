from pathlib import Path
import subprocess,sys
p=Path('.sound-temp')
raw=p.read_bytes()
p.unlink()
for line in raw.splitlines():
    subprocess.run([sys.executable,'-I',r'C:\Users\DEV\.codex\plugins\cache\openai-curated-remote\audiogen\1.0.25\skills\generate-audio\scripts\save_track.py'],input=line,timeout=85)
