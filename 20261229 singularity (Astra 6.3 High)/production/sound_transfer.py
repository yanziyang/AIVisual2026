import subprocess,sys,time,pathlib
p=pathlib.Path("review/.sound-temp")
for _ in range(120):
    if p.exists():
        time.sleep(.4)
        raw=p.read_bytes()
        p.unlink()
        break
    time.sleep(1)
else: sys.exit(1)
for line in raw.splitlines():
    subprocess.run([sys.executable,'-I',r'C:\Users\DEV\.codex\plugins\cache\openai-curated-remote\audiogen\1.0.25\skills\generate-audio\scripts\save_track.py'],input=line,timeout=75)
