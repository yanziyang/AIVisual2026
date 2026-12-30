import numpy as np,cv2
for k,w in [('world',768),('mirror',384),('light',768),('shadow',1792)]:
 a=np.fromfile(k+'.bin','float16').astype(float).reshape(-1,w,4)
 print(k,a.shape,np.nanpercentile(a,[0,10,50,90,100],axis=(0,1)))
 for x,y in [(.5,.5),(.4,.36),(.25,.88),(.91,.21),(.5,.99)]:print(a[int(y*len(a)),int(x*w)])
 cv2.imwrite(k+'.png',np.uint8(np.clip(a[:,:,2::-1],0,1)**.45*255))
 cv2.imwrite(k+'d.png',np.uint8(np.clip(a[:,:,3]/18,0,1)*255))
