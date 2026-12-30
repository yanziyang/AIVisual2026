import cv2,sys,numpy as np
from pathlib import Path
frames=[]
w=int(sys.argv[1])
for t in sys.argv[2:]:
 p=Path(f'view{t}.raw')
 if not p.is_file():continue
 a=np.fromfile(p,'uint8').reshape((-1,w,4))[:,:,2::-1].copy()
 cv2.imwrite('v'+t+'.png',a)
 a=cv2.resize(a,(480,270),interpolation=cv2.INTER_AREA);cv2.putText(a,t,(9,26),0,.64,(255,255,255),2)
 frames.append(a)
if frames:
 if len(frames)%2:frames.append(frames[-1])
 cv2.imwrite('sheet.jpg',np.vstack([np.hstack(frames[i:i+2]) for i in range(0,len(frames),2)]))

