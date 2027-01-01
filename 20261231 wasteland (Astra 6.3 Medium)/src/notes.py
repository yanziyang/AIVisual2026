"""Regenerate the self-contained production notes from the finished film."""
from base64 import b64encode
from pathlib import Path
from subprocess import check_output

root = Path(__file__).resolve().parent
film = root.parent / 'Wasteland.mp4'
html = (root/'notes.in').read_text(encoding='utf-8')
for index, time in enumerate((1.3, 4.8, 7.6, 12.4, 14.75, 20.3, 16.46)):
    jpeg = check_output([
        'ffmpeg', '-loglevel', 'error', '-ss', str(time), '-i', str(film),
        '-frames:v', '1', '-vf', 'scale=1440:-2' if not index else 'scale=1120:-2',
        '-q:v', '3', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'])
    assert jpeg.startswith(b'\xff\xd8')
    html = html.replace(f'@{index}@', 'data:image/jpeg;base64,' + b64encode(jpeg).decode())
(root.parent/'Making of Wasteland.html').write_text(html, encoding='utf-8')
