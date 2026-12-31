# Draw the cylindrical albedo atlas at print resolution, then mipmap on GPU.
import sys
sys.path.insert(0,'lib')
from PIL import Image,ImageDraw,ImageFont
from math import *
import random
random.seed(63)
W,H=8192,3072
im=Image.new("RGB",(W,H),"#f7f6f2")
d=ImageDraw.Draw(im)
dark='#20242c';gray='#938f8a';shade='#bab7af'
def rect(cx,cy,w,h,c,edge=None,r=0,t=2):
 d.rounded_rectangle([cx-w/2,cy-h/2,cx+w/2,cy+h/2],r,fill=c,outline=edge,width=t)
def txt(x,y,s,size,c=dark,name="arialbd"):
 d.text((x,y),s,font=ImageFont.truetype('C:/Windows/Fonts/'+name+'.ttf',size),anchor='mm',fill=c)
def flag(x,y,w):
 h=w/1.9
 rect(x,y,w,h,'white',shade)
 for i in range(0,13,2):rect(x,y-h/2+(i+.5)*h/13,w,h/13,'#b42532')
 rect(x-w*.3,y-h*3/13,w*.4,h*7/13,'#20345e')
 for i in range(9):
  for j in range(6-i%2):rect(x-w*.5+w*.4/6*(j+.5+i%2*.5),y-h*.5+h*7/130*(i+1),2.8,2.8,'white')
def mark(x,y):
 # Wide, spaced lettering with a tapered orbital stroke above the X
 for i,c in enumerate("SPACEX"):
  txt(x-290+i*116,y,c,131,'#152432','arialbd')
 pts=[(x+112+i*4,y+56-1.03*i*4+.00133*(i*4)**2) for i in range(103)]
 d.line(pts,fill='#f7f6f2',width=17)
 d.polygon(pts+[(px,py+13*(1-i/103)) for i,(px,py) in reversed(list(enumerate(pts)))],fill='#264967')
for v in [.51,.58,.983,1.888,3.206,3.51]:
 y=v*768;rect(W/2,y,W,2,gray);rect(W/2,y+2,W,2,'white')
for i in range(32):
 x=i*256
 if i%4:
  rect(x,601,1.9,314,shade)
  rect(x,2576,2,225,gray)
 if i%4==2:rect(x,1836,2,1350,shade)
 for k in range(4):
  for y in [415,739,2665]:
   rect(x+29+64*k,y,5,5,gray,r=2)
 if i%4==1:
  rect(x,915,97,76,'#eeeeea',gray,14)
  rect(x,915,55,20,gray,None,4)
  for k in [-1,1]:rect(x+k*36,915,5,5,dark)
 if i%4 in [1,3]:
  rect(x,2288,81,59,None,gray,6)
  rect(x,2272,47,9,'#bd4336')
  for k in range(3):rect(x,2285+6*k,40-k*3,2,gray)
  rect(x,2113,88,158,None,shade,16)
  for k in range(3):rect(x+(-1+k)*22,2105,10,90,dark,None,4)
 if i%8==0:
  for k in [-1,1]:
   xx=x+k*464
   rect(xx,1148,139,272,None,gray,37)
   rect(xx,1192,84,67,shade,gray,8)
   for l in range(3):rect(xx,1175+16*l,62,6,dark)
   rect(xx,1660,3,411,shade)
   for l in range(9):rect(xx+10,1476+l*44,5,5,gray)
for x in [0,4096,8192]:
 mark(x,1790)
 flag(x,2168,298)
 txt(x,2318,'U N I T E D   S T A T E S',23)
 txt(x,1540,'D  R  A  G  O  N',35)
 for k in [-1,1]:
  xx=x+k*313
  rect(xx,2106,80,128,None,shade,19)
  rect(xx,2106,48,73,'#353639',gray,9)
  for j in [-1,1]:rect(xx,2106+j*49,6,6,gray)
  txt(xx,2217,'RCS',14)
  rect(xx,2580,188,48,shade,None,3)
  txt(xx,2580,'NO STEP',21)
im.save('hull.png')
