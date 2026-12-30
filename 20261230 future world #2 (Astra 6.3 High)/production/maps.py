from PIL import Image, ImageDraw, ImageFont
import numpy as np
from math import *
rng=np.random.default_rng(711)
def noise(n,k):
    a=rng.standard_normal((k,k)).astype('f4')
    p=np.arange(n)*k/n;u=p.astype(int);v=(u+1)%k
    f=p-u;f=f*f*(3.-2*f)
    a=a[:,u]*(1-f)+a[:,v]*f
    return a[u,:]*(1-f[:,None])+a[v,:]*f[:,None]
n=1536
channels=[]
for amp in [.68,.91,.45]:
    a=sum(noise(n,6*2**k)*amp**k for k in range(9))
    channels.append(np.clip(128+44*(a-a.mean())/a.std(),0,255))
scr=Image.new('L',(n,n));d=ImageDraw.Draw(scr)
for i in range(6800):
    x,y=rng.uniform(0,n,2);t=rng.uniform(0,pi*2);a=1+rng.exponential(9)
    d.line([x,y,x+cos(t)*a,y+sin(t)*a],int(rng.uniform(30,245)),1+int(rng.random()**7*3))
channels.append(np.array(scr))
Image.fromarray(np.stack(channels,2).astype('uint8')).save('alloy.png')
atlas=Image.new('RGBA',(2048,2048))
def put(i,lines):
    im=Image.new('RGBA',(512,512));d=ImageDraw.Draw(im)
    for s,box,col,font in lines:
        f=ImageFont.truetype('C:/Windows/Fonts/'+font+'.ttf',220)
        l,u,r,b=f.getbbox(s)
        layer=Image.new('RGBA',(r-l+6,b-u+6));ImageDraw.Draw(layer).text((3-l,3-u),s,font=f,fill=col)
        x,y,w,h=box;im.alpha_composite(layer.resize((w,h),Image.Resampling.LANCZOS),(x,y))
    atlas.paste(im,(i%4*512,i//4*512))
bone='#fff6d9';dark='#101922';ochre='#ffad30'
put(0,[('07',(55,4,350,372),bone,'arialbd'),('P I P    /    C O U R I E R',(88,405,325,58),dark,'consolab'),('||| || | ||',(424,27,82,98),dark,'impact')])
put(1,[('P I P   •   0 7',(8,28,496,438),dark,'arialbd')])
put(2,[('07',(15,25,482,454),bone,'impact')])
put(3,[('VECTOR',(6,50,500,400),bone,'arialbi')])
put(4,[('EXPRESS   /   16',(10,69,492,360),ochre,'consolab')])
put(5,[('C A U T I O N',(15,10,482,236),bone,'arialbd'),('MAGNETIC   FIELD',(14,301,484,176),bone,'consolab')])
put(6,[('H A R B O U R',(7,40,498,391),bone,'arialbd')])
put(7,[('SKYPORT',(5,18,502,304),bone,'arialbd'),('FREIGHT   /   EAST',(10,379,493,108),ochre,'consolab')])
put(8,[('BAY',(7,55,498,378),bone,'arialbd')])
put(9,[('P I P   /   0 7',(7,31,498,448),bone,'arialbd')])
put(10,[('>>>',(4,41,504,422),ochre,'arialbd')])
put(11,[('WESTBOUND',(4,30,504,452),bone,'consolab')])
put(12,[('03',(8,17,496,478),bone,'impact')])
put(13,[('NO STEP',(5,15,502,480),dark,'arialbd')])
put(14,[('V',(25,21,462,470),bone,'arialbi')])
put(15,[('09',(7,30,498,455),bone,'impact')])
atlas.save('print.png')
# City windows with per-floor and per-building variations
h,w=1024,1024
a=np.zeros((h,w,3),np.uint8)
for y in range(0,h,16):
    prob=rng.uniform(.06,.85)
    for x in range(0,w,8):
        if rng.random()<prob:
            col=rng.choice([[255,161,85],[211,224,244],[116,207,251],[255,227,199]])
            a[y:y+rng.integers(5,13),x:x+6]=np.array(col)*rng.uniform(.12,1)
Image.fromarray(a).save('windows.png')
