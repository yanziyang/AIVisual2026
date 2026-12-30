import numpy as np, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
from scipy.ndimage import gaussian_filter
labels=['夜航','雲海','銀河','月台','天際','九龍','星港','雨城','東方','電光','星際','南風','霓虹','旅館','快線','長夜','北辰','光速','雲端','熱茶','食堂','海運','浮世','星空']
eng=['NIGHT LINE','CLOUD SEA','GALAXY','PLATFORM','HORIZON','KOWLOON','STARPORT','RAIN CITY','EAST','ELECTRIC','ORBIT','SOUTH','NEON','HOTEL','EXPRESS','MIDNIGHT','POLARIS','VELOCITY','CLOUD','TEA BAR','KITCHEN','TRANSIT','FLOAT','COSMOS']
def atlas():
    im=Image.new('RGB',(2048,3072));rng=random.Random(34)
    for i,(label,en) in enumerate(zip(labels,eng)):
        panel=Image.new('RGB',(256,1024),(3,5,7));d=ImageDraw.Draw(panel)
        col=rng.choice([(255,32,8),(14,170,211),(216,7,30),(240,117,16),(26,100,214),(11,167,120)])
        ink=(245,222,161) if col[0]>100 else (215,232,248)
        if i%4==1: d.rectangle((7,7,248,1015),fill=tuple(x//3 for x in col))
        for j in (9,17):d.rounded_rectangle((j,j,255-j,1023-j),radius=13,outline=col,width=4 if j==9 else 2)
        font=ImageFont.truetype('C:/Windows/Fonts/'+['msjhbd.ttc','msyhbd.ttc','simkai.ttf'][i%3],205)
        for j,t in enumerate(label):
            y=392+j*260
            if i%3==0:d.ellipse((19,y-110,237,y+110),outline=col,width=4)
            d.text((128,y),t,font=font,anchor='mm',fill=ink if i%5 else col)
        def text(y,t,sz,c):
            d.text((128,y),t,anchor='mm',font=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',sz),fill=c)
        d.rectangle((22,25,233,235),fill=col)
        text(120,'%02d'%(i+1),132,(6,8,12));text(209,'A E R O   /   H K',21,ink)
        text(840,en,29,ink);text(891,'•   •   •',30,col)
        for j in range(11):d.rectangle((35+j*17,930,42+j*17,973),fill=col)
        im.paste(panel,(i%8*256,i//8*1024))
    im.save('signs.png')
def panels():
    r=random.Random(16);im=Image.new('RGB',(2048,2048),(14,16,19));d=ImageDraw.Draw(im)
    for x in range(0,2048,128):
        for y in range(0,2048,128):
            g=r.randint(63,160)
            d.rectangle((x+1,y+1,x+126,y+126),fill=(g,g,g),outline=(195,195,195),width=2)
            for i in range(r.randint(2,7)):
                xx=x+r.randint(6,90); yy=y+r.randint(7,92);w=r.randint(12,121-xx+x);h=r.randint(7,119-yy+y)
                z=r.randint(50,165)
                d.rectangle((xx,yy,xx+w,yy+h),fill=(z,z,z),outline=(35,35,35))
                if r.random()<.25:
                    for k in range(3,h-2,4):d.line((xx+1,yy+k,xx+w-1,yy+k),fill=(24,25,27),width=2)
    im.convert('L').save('panels.png')
    im=Image.new('RGB',(2048,2048),(0,0,0));d=ImageDraw.Draw(im)
    for y in range(0,2048,64):
        col=r.choice([(255,162,75),(185,219,241),(249,218,158),(93,160,201)])
        for x in range(0,2048,64):
            lum=r.choice([.018,.024,.04,.07,.13,.27,.51,.91])**1.25
            for j in range(2):
                xx=x+j*30+3
                rgb=tuple(int(v*lum*r.uniform(.8,1.1)) for v in col)
                d.rectangle((xx,y+9,xx+27,y+49),fill=rgb)
                d.rectangle((xx,y+9,xx+26,y+13),fill=tuple(int(v*1.7) for v in rgb))
                if r.random()<.4:
                    for k in range(16,r.randint(18,48),4):d.line((xx,y+k,xx+26,y+k),fill=tuple(int(v*.45) for v in rgb))
                for k in range(r.randint(1,5)):
                    xp=xx+r.randint(0,19)
                    d.rectangle((xp,y+r.randint(29,48),xp+r.randint(3,9),y+50),fill=tuple(int(v*.13) for v in rgb))
            d.line((x,y+55,x+62,y+55),fill=(13,16,19))
    im.save('lights.png')
def fields():
    r=np.random.default_rng(729)
    def fb(n,d):
        a=r.standard_normal([n]*d,dtype='f')
        f=np.zeros_like(a)
        for i in (1,2,4,8,16,32):
            g=gaussian_filter(a,i*.61,mode='wrap');f+=g/g.std()*i**.45
        return np.uint8(np.clip(128+f/f.std()*42,0,255))
    fb(128,3).tofile('fog.bin')
    a=fb(1024,2)
    drops=Image.new('L',(1024,1024))
    dr=ImageDraw.Draw(drops)
    for _ in range(6200):
        x,y=r.integers(0,1024,2);sz=min(10,1+r.exponential(1.6))
        dr.ellipse((x,y,x+sz,y+sz*1.3),fill=235)
    Image.merge('RGB',(Image.fromarray(a),drops.filter(ImageFilter.GaussianBlur(.68)), Image.fromarray(r.integers(0,256,(1024,1024),dtype='uint8')))).save('noise.png')
if __name__=='__main__':atlas();panels();fields()
