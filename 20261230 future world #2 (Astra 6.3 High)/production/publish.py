import sys,time,subprocess
from pathlib import Path
def main():
    for i in range(180):
        if 'Restored 419 576' in Path('retake.log').read_text():break
        time.sleep(10)
    else:raise RuntimeError('Final sequence not ready')
    seq=[Path('frames/%04d.png'%i) for i in range(576)]
    for a,b in zip(seq,seq[1:]):
        if a.stat().st_size==b.stat().st_size:assert a.read_bytes()!=b.read_bytes(),a
    for script in ('finish.py','guide.py','verify.py'):
        print(time.strftime('%H:%M:%S'),script,flush=True)
        subprocess.run([sys.executable,script],check=True)
    print(time.strftime('%H:%M:%S'),'Complete',flush=True)
if __name__=='__main__':main()
