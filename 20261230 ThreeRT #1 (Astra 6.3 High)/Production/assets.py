import numpy as np,cv2, math, random
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
from pathlib import Path
np.random.seed(8)
random.seed(19)
n=1024
def cloud(k):
 a=np.random.rand(k,k).astype(np.float32)
 return cv2.resize(np.pad(a,1,mode='wrap'),((k+2)*n//k,)*2,interpolation=cv2.INTER_CUBIC)[n//k:-n//k,n//k:-n//k]
def fb(k,b=0.54):
 a=sum(cloud(2**i)*b**(i-k) for i in range(k,11))
 return np.clip((a-a.mean())/a.std()*0.16+0.5,0,1)
a=np.zeros((4096,4096,4),np.uint8)
def add(i,p):
 if p.shape[-1]==3:p=np.dstack((p,np.full(p.shape[:2],255,np.uint8)))
 x=i%4*n;y=i//4*n
 a[y:y+n,x:x+n]=np.pad(cv2.resize(p,(960,960),interpolation=cv2.INTER_AREA),((32,32),(32,32),(0,0)),mode='wrap')
for i,s in enumerate(['pine_bark','forest_ground_04','rock_boulder_dry','wood_planks','roof_tiles_14','rock_face_03','aerial_rocks_02','wood_table_001','bark_brown_02']):
 im=np.asarray(Image.open('maps/'+s+'.jpg').convert('RGB'));print(i,s,im.mean(axis=(0,1)).astype(int))
 add(i,im)
# feathered evergreen bough silhouette with individually drawn needle sprays
img=Image.new('RGBA',(n,n),(56,91,59,0));d=ImageDraw.Draw(img)
def limb(x,y,L,angle,w,level,br):
 def point(t):return (x+L*t*math.cos(angle),y+L*t*math.sin(angle)+L*.065*t*t)
 d.line([point(i/10) for i in range(11)],fill=(73,57,34,255),width=w)
 count=[28,13,21][level]
 for j in range(1,count):
  t=(j+random.random()*.8)/count
  for s in [-1,1]:
   X,Y=point(t);b=angle+s*(random.uniform(.46,1.16)*(1-t*.42))
   l=L*(1.18-t)**.56*random.uniform(.16,.34)
   if level:limb(X,Y,l,b,max(1,w//3),level-1,br*random.uniform(.77,1.33))
   else:
    g=br*(.56+t*.64)*random.uniform(.6,1.18)
    d.line([(X,Y),(X+math.cos(b)*l,Y+math.sin(b)*l)],fill=(int(117*g),int(141*g),int(66*g),255),width=3)
limb(8,482,933,-.052,15,2,1)
add(9,np.asarray(img))
add(10,(np.dstack([fb(3),fb(5),fb(7),cloud(1024)])*255).astype('uint8'))
# choppy ripples and detail water normal
b=fb(5,.68)
def norm(b):
 return np.stack([(np.roll(b,-1,i)-np.roll(b,1,i)) for i in [1,0]],-1)
add(11,np.uint8(np.clip(np.concatenate([norm(gaussian_filter(b,2,mode='wrap'))*6,norm(b)*2],-1)*.5+.5,0,1)*255))
im=Image.new('RGBA',(n,n),(151,123,70,0));d=ImageDraw.Draw(im)
for j in range(65):
 x=random.randrange(n);y=random.randrange(360,1040)
 l=random.uniform(80,410);s=random.uniform(-1,1);g=random.uniform(.46,1.25)
 d.polygon([(x-3,y),(x+3,y),(x+s*l*.45+4,y-l*.68),(x+s*l,y-l),(x+s*l*.45-4,y-l*.68)],fill=(int(191*g),int(156*g),int(84*g),255))
add(12,np.asarray(im))
a.tofile('maps/atlas.raw')
Image.fromarray(a).resize((640,640)).save('atlas.png')

