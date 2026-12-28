"""Cross-sections and paddle coordinates, in thousandths of body length."""
import numpy as np
from scipy.interpolate import PchipInterpolator as curve
from PIL import Image
# stations: longitudinal coordinate, dorsal edge, ventral edge
profiles=[
[(2,200,201),(7,196,205),(42,191,207),(95,185,211),(137,174,216),(187,155,228),(245,137,237),(302,122,253),(365,111,267),(440,105,274),(500,103,271),(562,112,260),(625,128,246),(690,143,232),(760,158,217),(829,171,209),(858,171,209),(890,155,217),(920,124,252),(955,91,294),(967,91,290)],
[(6,133,135),(13,124,142),(32,117,144),(63,107,145),(87,105,144),(128,109,142),(176,111,145),(247,111,151),(324,110,155),(410,104,160),(456,98,167),(500,86,185),(571,68,198),(646,57,204),(710,57,201),(770,65,191),(828,79,174),(890,104,154),(935,124,142),(976,133,137),(989,135,135.4)],
[(5,133,137),(12,119,147),(28,108,159),(60,102,165),(107,96,170),(169,84,182),(225,68,194),(271,56,195),(294,53,194),(331,48,213),(390,36,229),(448,27,240),(520,23,244),(605,28,239),(692,46,221),(770,67,196),(850,93,174),(927,119,151),(985,135,138),(992,136,136.3)]]
# joint and blade, x left/right, y
paddles=[
[[(305,349,223),(309,374,239),(323,394,264),(346,408,297),(375,421,332),(412,436,361),(441,441,373)],[(620,650,238),(633,678,250),(654,694,275),(679,706,300),(713,713,318)]],
[[(517,557,157),(522,584,181),(539,615,207),(572,641,240),(618,663,275),(660,681,304),(687,687,318)],[(764,807,153),(770,838,184),(789,870,215),(823,902,250),(867,924,282),(914,939,306),(942,942,313)]],
[[(362,424,157),(377,463,192),(392,497,230),(421,523,268),(459,545,302),(518,569,340),(588,588,374)],[(683,734,151),(693,772,189),(717,809,225),(750,843,263),(801,871,303),(853,890,333),(903,903,356)]]]
def mesh(k):
    vertices=[];tri=[]
    def grid(x,y,z,u,v,bone=0,h=0):
        x,y,z,u,v,b,h=np.broadcast_arrays(x,y,z,u,v,bone,h)
        n,m=x.shape
        a=np.arange(n*m).reshape(n,m)[:-1,:-1].ravel()+sum(len(q) for q in vertices)
        tri.append(np.stack((a,a+m,a+1,a+1,a+m,a+m+1),axis=-1))
        vertices.append(np.stack([x,y,z,u,v,b,h],-1).reshape(-1,7))
    zero=[190,132,135][k]
    stations,top,base=np.array(profiles[k]).T
    x=np.linspace(stations[0],929 if k==0 else stations[-1],261)[:,None]
    a=np.linspace(0,np.pi*2,77)[None,:]
    t=curve(stations,top)(x);b=curve(stations,base)(x)
    r=(b-t)/2; mid=(b+t)/2
    if k==0:
        # reduce tail to peduncle
        mix=np.clip((x-854)/85,0,1)
        r=r*(1-mix)+mix*5
    y=mid-r*np.cos(a)
    z=r*np.sin(a)*[.93,1.21,1.05][k]
    # Restore the flank under each moving paddle by sampling adjacent skin
    v=y.copy()
    for fin in paddles[k]:
        left,right,root=fin[0];cx=(left+right)*.5
        f=np.clip(1-((x-cx-0.65*(y-root))/(right-left+16))**4,0,1)
        v-=f*np.maximum(0,y-root+16)*.99
    grid(x,zero-y,z,x,v)
    if k==0:
        for outline in [[(451,104,104),(485,96,110),(512,78,115),(551,48,119),(576,36,123),(586,32,126),(588,89,126),(606,116,129),(641,133,133)]]:
            s,p,q=np.array(outline).T
            dx=np.linspace(451,641,91)[:,None];ty=curve(s,p)(dx);by=curve(s,q)(dx)
            yy=(ty+by)/2-(by-ty)/2*np.cos(a)
            grid(dx,zero-yy,.09*(by-ty)*np.sin(a),dx,yy,5)
        for part in [[(851,949,190),(881,952,155),(905,960,126),(939,973,96),(976,990,72),(995,995,66)],[(849,950,191),(894,955,224),(915,961,254),(942,973,286),(970,987,312),(992,992,326)]]:
            l,r,s=np.array(part).T
            if s[0]>s[-1]: l,r,s=l[::-1],r[::-1],s[::-1]
            yy=np.linspace(s[0],s[-1],60)[:,None]
            le=curve(s,l)(yy);ri=curve(s,r)(yy)
            dx=(ri+le)/2+.5*(ri-le)*np.cos(a)
            grid(dx,zero-yy,.075*(ri-le)*np.sin(a),dx,yy,6)
    for i,fin in enumerate(paddles[k]):
        l,r,s=np.array(fin).T
        yy=np.linspace(s[0],s[-1],62)[:,None]
        le=curve(s,l)(yy);ri=curve(s,r)(yy)
        dx=(ri+le)/2+.5*(ri-le)*np.cos(a)
        d=yy-s[0]
        for side in [-1,1]:
            grid(dx,zero-s[0]+(ri-le)*.17*np.sin(a),side*([40,45,67][k] if not i else [29,44,53][k]),dx,yy,side*(1+i),d)
    return np.concatenate(vertices).astype('f'),np.concatenate(tri).astype('i')
def skin(k):
    im=Image.open(['ich','ples','plio'][k]+'.png').convert('RGB')
    c=np.asarray(im).astype('f')
    # Extend edge colours into the chroma key for clean mipmaps
    from scipy.ndimage import distance_transform_edt
    mask=(c[:,:,0]>c[:,:,1]+17)&(c[:,:,2]>c[:,:,1]+25)
    idx=distance_transform_edt(mask,return_distances=False,return_indices=True)
    return im.size,c[tuple(idx)].astype('u1').tobytes()
