"""Match-move: recover the camera path and the 3D position of features on the ice cream.

Input : 2D positions (1920x1080 pixels) of a few dozen features, read by eye at 19 moments
        of the reference clip.
Output: a camera (position, rotation, focal length) per moment and a 3D point per feature,
        in millimetres, by bundle adjustment (Levenberg-Marquardt, numpy only).
World : x along the pan (left -, right +), y up with 0 at the rim, z towards the operator.
"""
import json, sys
import numpy as np

T = [1.0,1.4,2.0,2.3,2.6,3.2,4.0,5.2,6.2,7.2,8.2,9.2,10.0,11.2,12.4,13.3,14.2,15.0,15.95]
P = {
 'loop':  {1.0:(1161,710),2.0:(1307,928),3.2:(1120,725),4.0:(1165,720),5.2:(1336,742),6.2:(1460,952),7.2:(1134,871),8.2:(884,750),10.0:(1149,686),11.2:(1097,557),12.4:(1060,613)},
 'tip':   {1.0:(1045,657),2.0:(1097,803),3.2:(916,468),4.0:(933,465),5.2:(1056,422),6.2:(1202,642),7.2:(926,645),8.2:(713,544),10.0:(940,452),11.2:(839,368),12.4:(811,411)},
 'line2': {1.0:(1245,718),2.0:(1417,939),3.2:(1270,739),4.0:(1295,758),5.2:(1504,782),6.2:(1626,995),7.2:(1250,907),8.2:(990,778),9.2:(1142,592),10.0:(1283,755),11.2:(1250,589),12.4:(1218,653),13.3:(1142,826),14.2:(1016,710),15.0:(1218,658),15.95:(1307,782)},
 'bulb':  {2.0:(949,926),3.2:(600,678),4.0:(592,694),5.2:(658,702),6.2:(845,920),7.2:(637,868),8.2:(436,758),10.0:(665,589),11.2:(576,532)},
 'drip':  {2.0:(990,1016),3.2:(576,795),4.0:(565,823),5.2:(640,834),6.2:(831,1012),7.2:(626,933),8.2:(424,815),9.2:(642,545),10.0:(702,678),11.2:(645,621),12.4:(581,690),13.3:(419,763),14.2:(476,621),15.0:(790,589),15.95:(855,739)},
 'prow':  {3.2:(379,952),4.0:(368,968),5.2:(408,979),8.2:(261,928),9.2:(497,645),10.0:(573,847),11.2:(545,787),13.3:(265,952)},
 'beak':  {4.0:(734,565),5.2:(834,561),6.2:(1005,794),7.2:(771,771),8.2:(553,661)},
 'end':   {3.2:(1363,463),4.0:(1400,463),5.2:(1597,428),6.2:(1691,658),7.2:(1315,649),8.2:(1057,528),10.0:(1266,403),11.2:(1149,274),12.4:(1126,326)},
 'cross': {8.2:(1347,815),9.2:(1460,649),10.0:(1605,771),11.2:(1549,553),12.4:(1541,624),13.3:(1484,794),14.2:(1312,707),15.0:(1441,674),15.95:(1520,807)},
 'foot':  {8.2:(957,1033),9.2:(1097,803),10.0:(1263,976),11.2:(1231,786),12.4:(1207,871),13.3:(1073,1041),14.2:(968,884),15.0:(1157,795),15.95:(1254,936)},
 'foot2': {8.2:(1062,984),9.2:(1194,779),10.0:(1355,944),11.2:(1344,753),12.4:(1326,842),13.3:(1213,1013),14.2:(1070,868),15.0:(1255,779),15.95:(1347,924)},
 'speck': {4.0:(1194,516),5.2:(1360,487),6.2:(1481,715),7.2:(1149,699),8.2:(908,584)},
 'curl':  {10.0:(557,400),12.4:(374,423),13.3:(236,444),14.2:(371,347),15.0:(735,380),15.95:(790,532)},
 'hook':  {12.4:(1718,548),13.3:(1713,734),14.2:(1504,665),15.0:(1597,650),15.95:(1657,782)},
 'eye':   {10.0:(1788,887),11.2:(1734,648),12.4:(1742,755),13.3:(1699,923),14.2:(1452,831)},
 'cavity':{10.0:(1140,930),11.2:(1089,781),12.4:(1080,866),13.3:(952,1016),14.2:(880,868)},
 'slab':  {11.2:(1629,847),12.4:(1610,955),14.2:(1255,1030),15.0:(1390,915),15.95:(1532,1046)},
 'back':  {11.2:(919,118),12.4:(903,153),13.3:(876,198),14.2:(932,190),15.0:(1173,274),15.95:(1202,440)},
 'vtop':  {13.3:(1030,330),14.2:(1013,331),15.0:(1218,387),15.95:(1274,545)},
 'knot':  {13.3:(1190,721),14.2:(1064,629),15.0:(1242,613),15.95:(1331,739)},
 'wall':  {1.0:(432,374),1.4:(446,376),2.0:(429,407),2.3:(505,540),2.6:(532,416),7.2:(439,198)},
}
# pan: outer rim corners (known shape, 360 x 165 mm)
HL, HW = 180., 82.5
C = {'FL':(-HL,0,HW),'FR':(HL,0,HW),'BR':(HL,0,-HW),'BL':(-HL,0,-HW)}
CO = {'FL':{1.0:(5,605),1.4:(20,616)},'FR':{1.0:(1530,995),1.4:(1580,1052)},'BR':{1.0:(1862,600)},
      'BL':{1.0:(518,372),1.4:(505,374),2.0:(530,385),2.3:(621,514),2.6:(694,385),7.2:(705,112)}}
# points seen somewhere along a known pan line: (axis point, direction)
LN = {
 'front_out':((0,0,HW),(1,0,0),{2.0:[(0,745),(600,985)],6.2:[(0,790),(230,1080)],10.0:[(0,600),(430,1080)],11.2:[(0,690),(660,1080)],12.4:[(0,800),(400,1050)],14.2:[(0,790),(230,1080)],15.0:[(200,440),(740,1080)],15.95:[(0,280),(850,1080)]}),
 'back_out':((0,0,-HW),(1,0,0),{2.0:[(900,480),(1600,625)],2.3:[(1000,630),(1700,850)],3.2:[(1000,35),(1900,300)],6.2:[(1100,60),(1900,340)],7.2:[(1000,215),(1600,440)],8.2:[(1000,190),(1900,480)],10.0:[(1300,0),(1900,290)],14.2:[(1200,0),(1900,430)],15.0:[(1300,0),(1900,430)],15.95:[(900,0),(1900,620)]}),
 'left_out':((-HL,0,0),(0,0,1),{2.0:[(230,520)],2.3:[(200,650)],2.6:[(150,530)],7.2:[(250,215)]}),
}
names=list(P); nT=len(T); nP=len(names); iT={t:i for i,t in enumerate(T)}
def rot(r):
    # columns: yaw, pitch, roll
    y,p,l=r[...,0],r[...,1],r[...,2]
    cy,sy,cp,sp,cl,sl=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(l),np.sin(l)
    f=np.stack([sy*cp,sp,-cy*cp],-1); s=np.stack([cy,0*y,sy],-1); u=np.cross(s,f)
    return np.stack([s*cl[...,None]+u*sl[...,None], u*cl[...,None]-s*sl[...,None], f],-2)
obs=[];
for n in names:
    for t,uv in P[n].items(): obs.append((iT[t],names.index(n),uv,1.0))
kobs=[(iT[t],C[n],uv) for n in C for t,uv in CO[n].items() if n in CO]
lobs=[(iT[t],a,d,uv) for a,d,m in LN.values() for t,l in m.items() for uv in l]
oi=np.array([o[0] for o in obs]);op=np.array([o[1] for o in obs]);ou=np.array([o[2] for o in obs],float)
ki=np.array([o[0] for o in kobs]);kp=np.array([o[1] for o in kobs],float);ku=np.array([o[2] for o in kobs],float)
li=np.array([o[0] for o in lobs]);la=np.array([o[1] for o in lobs],float);ld=np.array([o[2] for o in lobs],float);lu=np.array([o[3] for o in lobs],float)
def proj(cam,f,X):
    R=rot(cam[...,3:6]); q=np.einsum('...ij,...j->...i',R,X-cam[...,:3])
    z=np.maximum(q[...,2],5.)
    return np.stack([960+f*q[...,0]/z,540-f*q[...,1]/z],-1)
def unpack(x):
    cam=x[:nT*6].reshape(nT,6).copy(); cam[:,:3]*=100
    lf=x[nT*6:nT*7]; f=1920*np.exp(lf)
    X=x[nT*7:].reshape(nP,3)*100
    return cam,f,X
def huber(r,k):
    a=np.abs(r); return np.where(a<k,r,np.sign(r)*np.sqrt(np.maximum(2*k*a-k*k,0)))
PRI=np.array([[40.,-10.,5.]]*nP); PRW=np.array([[90,40,50.]]*nP)
for n,p,w in (('wall',(-172,0,-45),(3,3,40)),): PRI[names.index(n)]=p; PRW[names.index(n)]=w
def resid(x,free_f):
    cam,f,X=unpack(x)
    r=[huber((proj(cam[oi],f[oi],X[op])-ou).ravel()/8,3)]
    r.append(huber((proj(cam[ki],f[ki],kp)-ku).ravel()/8,3))
    a=proj(cam[li],f[li],la); b=proj(cam[li],f[li],la+ld*40); d=b-a; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9
    w=lu-a; r.append(huber((d[:,0]*w[:,1]-d[:,1]*w[:,0])/10,3))
    lf=x[nT*6:nT*7]
    r.append((np.diff(lf))/ (0.10 if free_f else 1e-3)); r.append([(lf.mean()-np.log(1.9))/0.6])
    r.append(((X-PRI)/PRW).ravel()*0.6)
    r.append((np.diff(cam[:,:3],axis=0)/(90*np.sqrt(np.diff(T))[:,None])).ravel()); r.append(cam[:,5]/0.25)
    return np.concatenate([np.ravel(q) for q in r])
def lm(x,it,free_f):
    lam=1e-2; r=resid(x,free_f); c=r@r
    for k in range(it):
        J=np.empty((r.size,x.size)); h=1e-5
        for j in range(x.size):
            y=x.copy(); y[j]+=h; J[:,j]=(resid(y,free_f)-r)/h
        A=J.T@J; g=J.T@r
        for _ in range(8):
            s=np.linalg.solve(A+lam*np.diag(np.diag(A)+1e-6),-g); r2=resid(x+s,free_f); c2=r2@r2
            if c2<c: x=x+s; dc=c-c2; r,c=r2,c2; lam=max(lam*.3,1e-9); break
            lam*=4
        else: break
        if dc<1e-4*c: break
    return x,c
def start():
    x=np.zeros(nT*7+nP*3)
    for i,t in enumerate(T):
        far=t<2.2; hi=t>9
        tgt=np.array([0,-10,0.]) if far else np.array([30,5,10.])
        pos=tgt+(np.array([60,330,560.]) if far else (np.array([90,260,220.]) if hi else np.array([60,140,300.])))
        d=tgt-pos; d/=np.linalg.norm(d)
        x[i*6:i*6+3]=pos/100; x[i*6+3]=np.arctan2(d[0],-d[2]); x[i*6+4]=np.arcsin(d[1])
    x[nT*6:nT*7]=np.log(1.9); x[nT*7:]=PRI.ravel()/100; return x
if __name__=='__main__':
    x=start(); x,c=lm(x,60,False); print('fixed focal cost',c); x,c=lm(x,60,True); print('free focal cost',c)
    cam,f,X=unpack(x)
    e=np.linalg.norm(proj(cam[oi],f[oi],X[op])-ou,axis=1)
    print('point error px: median %.1f  90%% %.1f max %.1f'%(np.median(e),np.percentile(e,90),e.max()))
    ek=np.linalg.norm(proj(cam[ki],f[ki],kp)-ku,axis=1); print('corner err',np.round(ek))
    for i,t in enumerate(T): print(t,np.round(cam[i,:3]),np.round(np.degrees(cam[i,3:]),1),'f',round(f[i]),'err',np.round(np.median(e[oi==i]) if (oi==i).any() else -1,1))
    for n,p in zip(names,X): print(n,np.round(p,1),end='  ')
    json.dump({'t':T,'cam':cam.tolist(),'f':f.tolist(),'pts':{n:p.tolist() for n,p in zip(names,X)}},open(sys.argv[1],'w'))
