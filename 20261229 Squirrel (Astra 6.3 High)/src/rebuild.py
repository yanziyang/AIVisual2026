"""From the project root, run python src/rebuild.py with the dependencies described in Implementation.html."""
from pathlib import Path
import sys,os,subprocess as sp
os.chdir(Path(__file__).resolve().parent.parent)
Path("work").mkdir(exist_ok=True)
for name in ("squirrel","skyblue","grove","film","audio","poster","studies","finish"):
    sp.run([sys.executable,"-u","src/"+name+".py"],check=True)
