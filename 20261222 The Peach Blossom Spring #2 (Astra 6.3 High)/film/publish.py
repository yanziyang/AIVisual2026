"""Publish an offline edition. Embeds H.264/AAC, notes, timed text, and the production archive."""
from pathlib import Path
import subprocess as sp, base64, html, json, zipfile, sys
P=Path
draft='--draft' in sys.argv
work=P('work')
movie=work/('draft.mp4' if draft else 'web.mp4')
target=(work/'preview.html') if draft else P('../桃花源记 · 电影与制作手记.html')
def enc(b):return base64.b64encode(b).decode('ascii')
def still(t,w):
    return 'data:image/jpeg;base64,'+enc(sp.check_output(['ffmpeg','-loglevel','error','-ss',str(t),'-i',str(movie),'-vf',f'scale={w}:-2','-frames:v','1','-q:v','2','-c:v','mjpeg','-f','image2pipe','pipe:1']))
sections=[
 (3.5,'从水面确定视线','缘溪行，忘路之远近。','先用曲线画出溪道的中心线，让木舟沿它前进。镜头离水约一米四，视线看向前方几米的溪弯。舟身和人的重心各有一点起伏，视线因而不会紧紧锁在船头。'),
 (14,'让花影落进溪里','中无杂树，芳草鲜美，落英缤纷。','两岸错开放置不同树形，立体枝干上再叠加花簇。花瓣各自翻转、下落，另一部分贴水漂流。水面下方的镜像相机渲染出倒影，再根据波纹偏移采样，让花影随水散开。'),
 (33,'从船上走到岸上','林尽水源，便得一山。','接近浅滩时先让船减速，镜头随后升至站立高度，短暂低头看落脚处。船停在浅水里，视线继续往前，起伏也从舟身摇摆过渡到与步幅同步的行走节奏。'),
 (48,'让洞口只剩一点光','初极狭，才通人。','沿着弯曲的上坡路径铺开不规则岩壁，将石灰岩纹理从三个方向投射到表面。洞内降低环境光，前方留下一线亮处。检查试片时抬高了侵入视线的岩块，再沿整条轨迹检查遮挡。'),
 (58,'把远处的村庄留到出洞','复行数十步，豁然开朗。','出口逐渐变宽。镜头从暗处走向光亮，曝光随位置恢复。近景的垂藤与岩石先退出视野，接着是山坡与竹林，最后看清山谷、层层田亩和屋顶。弦乐在约第 57 秒展开。'),
 (75,'顺着田埂走近人家','有良田、美池、桑竹之属。','把水田、泥堤和草坡按高程分开，在田间补上篱笆、幼苗和农人。瓦房、茅舍与院墙采用不同的透明贴图，置于不同距离。走近村庄时，屋舍逐层遮住更远的山。'),
 (91,'停在初见的一刻','见渔人，乃大惊，问所从来。','脚步逐渐慢下来，镜头停在村口。声音分为配乐、溪水、岩洞、村野四轨，按空间交叠淡入淡出。每帧取十二个时空样本，合成 24 帧每秒的连续画面，再封装立体声和可选的原文字幕。')]
steps=[]
for i,(t,title,quote,desc) in enumerate(sections,1):
    steps.append(f'<article class="step"><figure><button data-at="{t}" aria-label="从第 {t} 秒播放"><img loading="lazy" src="{still(t,880)}" alt="{title}"><small>▶　{int(t//60):02d}:{int(t%60):02d}</small></button></figure><div><span class="number">{i:02d}</span><h3>{title}</h3><p>{desc}</p><blockquote>{quote}</blockquote></div></article>')
sources=['scene.py','render.py','common.glsl','world.vert','world.frag','screen.vert','sky.frag','post.glsl','mix.py','master.py','text.json','publish.py','art-direction.md']
extra=['book.html','requirements.txt','README.md']
def read(n):return P(n).read_text(encoding='utf8')
listing=''.join('<details><summary>'+n+'</summary><pre>'+html.escape(read(n))+'</pre></details>' for n in sources)
# Split placeholders before inserting any text that might also contain them.
header,rest=read('book.html').split('@@movie@@')
mid,tail=rest.split('@@zip@@')
header=header.replace('@@text@@',read('text.json')).replace('@@cover@@',still(8.6,1920)).replace('@@vista@@',still(61.5,1560)).replace('@@steps@@',''.join(steps)).replace('@@sources@@',listing)
archive=work/'export.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
    for n in sources+extra:z.write(n)
    for pattern in ('*.png','*.wav'):
        for n in sorted(P('assets').glob(pattern)):z.write(n,compress_type=zipfile.ZIP_STORED if n.suffix=='.png' else zipfile.ZIP_DEFLATED)
def embed(f,name,is_video):
    with name.open('rb') as src:
        while b:=src.read(512*1024):
            f.write('<script class="{}" type="application/octet-stream">'.format('filmdata' if is_video else 'srcdata'))
            f.write(enc(b));f.write('</script>')
            if is_video:f.write('<script>appendPart()</script>')
            f.write('\n')
with target.open('w',encoding='utf8',newline='\n') as f:
    f.write(header);embed(f,movie,True);f.write(mid);embed(f,archive,False);f.write(tail)
print('Offline edition saved (bytes)',target.stat().st_size)
