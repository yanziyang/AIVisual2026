"""Puts the page about the film together as one file that needs no network.   python src/page/page.py WORKDIR
Pictures come from WORKDIR/page/*.png, are made into JPEG and written into the HTML; {{img:name:width}} says where."""
import base64, io, os, re, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(os.path.dirname(here)); shots = os.path.join(sys.argv[1], 'page'); seen = {}
def data(m):
    name, width = m.group(1), int(m.group(2)); im = Image.open(os.path.join(shots, name + '.png')).convert('RGB')
    if im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=84, optimize=True, progressive=True); seen[name] = b.tell(); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
part = lambda n: open(os.path.join(here, n), encoding='utf8').read()
s = part('page.html').replace('%%BODY%%', part('body.html')); assert '%%' not in s, re.findall('%%[A-Z]+%%', s)
s = re.sub(r'\{\{img:([\w-]+):(\d+)\}\}', data, s)
out = os.path.join(root, 'How it was made.html'); open(out, 'w', encoding='utf8', newline='\n').write(s); print(len(seen), 'pictures,', round(os.path.getsize(out) / 1e6, 2), 'MB')
