"""Shaded maps of the stages the landscape went through, for the details page.   python src/land.py WORKDIR"""
import numpy as np, sys
from PIL import Image
S=sys.argv[1]  # WORKDIR: reads WORKDIR/world, writes WORKDIR/page/t1..t3b.jpg
def load(f,N,k=0): return np.fromfile(f'{S}/world/{f}.bin','<f4')[k*N*N:(k+1)*N*N].reshape(N,N)
def hill(h,cell,box,W,wet=True):
    gy,gx=np.gradient(h,cell); n=np.sqrt(1+gx**2+gy**2); l=np.clip((.55*gx-.45*gy*-1+.62)/n,0,1)
    a=np.clip(h/2600,0,1)[...,None]; lo=np.array([92,122,86]);mi=np.array([168,150,118]);hi=np.array([236,238,242])
    c=np.where(a<.45,lo+(mi-lo)*a/.45,mi+(hi-mi)*(a-.45)/.55); st=np.clip((n-1.25)/.5,0,1)[...,None]; c=c*(1-st)+np.array([140,134,130])*st
    im=c*(.30+.95*l[...,None])
    if wet:
        N=h.shape[0]; x=(np.arange(N)+.5-N/2)*cell; w=160+np.maximum(0,x-900)*.0045-np.maximum(0,-4300-x)*.006; z=(np.arange(N)+.5-N/2)*cell
        m=(h<w[None,:]); 
        im[m]=np.array([38,132,150])
    x0,y0,x1,y1=box; N=h.shape[0]; f=lambda v:int((v/cell)+N/2)
    return Image.fromarray(np.clip(im,0,255).astype('u1')).crop((f(x0),f(y0),f(x1),f(y1))).resize((W,int(W*(y1-y0)/(x1-x0))),Image.LANCZOS)
R=load('rivers',1024); F=load('far',1024); H=load('hero',2048)
hill(R,40,(-12000,-6750,12000,6750),1100,False).save(f'{S}/page/t1.jpg',quality=84)
hill(F,40,(-12000,-6750,12000,6750),1100).save(f'{S}/page/t2.jpg',quality=84)
b=(-4300,-2600,-700,-575); hill(F,40,b,1100).save(f'{S}/page/t3a.jpg',quality=84); hill(H,5,b,1100).save(f'{S}/page/t3b.jpg',quality=86)
