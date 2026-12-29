"""Turn the solved key cameras into one camera every 4 frames (6 a second).

Between two key moments every feature is carried forward from the earlier one and backward from
the later one with the measured frame-to-frame motion (motion.txt), the two are blended, and a
camera is fitted to the result. That keeps the operator's real hand movement.
usage: python camera_path.py cam.json camera.json
"""
import json, sys, os
import numpy as np
import solve_camera as s
here=os.path.dirname(os.path.abspath(__file__))
D=json.load(open(sys.argv[1])); KT=np.array(D['t']); KC=np.array(D['cam']); KF=np.array(D['f'])
X=np.array(list(D['pts'].values())+[[-180,0,-60],[-180,0,-82],[20,0,-82],[180,0,-82],[180,0,82],[0,0,82],[-90,-10,-82],[-180,0,82]],float)
st=np.array([[float(v) for v in q.split(',')] for q in open(os.path.join(here,'motion.txt')).read().split()])
N=len(st)+1; tk=(np.arange(N)*4+.5)/24
fw=[]
for tx,ty,ls,an in st:
    z=np.exp(ls*1e-4)*np.exp(1j*an*1e-4); fw.append((z,complex(tx,ty)))
def carry(uv,a,b):                      # move picture points from time a to time b
    z=uv[...,0]-960+1j*(uv[...,1]-540); ka,kb=a*6-.125,b*6-.125; d=1 if kb>ka else -1; k=ka
    if kb==ka: return uv
    while abs(kb-k)>1e-6:
        i=int(np.floor(k+1e-9)) if d>0 else int(np.ceil(k-1e-9))-1
        e=min(kb,i+1) if d>0 else max(kb,i); w=e-k; i=min(max(i,0),len(fw)-1); m,t=fw[i]
        z=z*np.exp(np.log(m)*w)+t*w; k=e
    return np.stack([z.real+960,z.imag+540],-1)
from numpy import interp
cams=[];fs=[];E=[]
for t in tk:
    j=int(np.clip(np.searchsorted(KT,t)-1,0,len(KT)-2)); a,b=KT[j],KT[j+1]; w=np.clip((t-a)/(b-a),0,1); ws=w*w*(3-2*w)
    f=np.exp((1-w)*np.log(KF[j])+w*np.log(KF[j+1])); c0=(1-ws)*KC[j]+ws*KC[j+1]
    pa,pb=s.proj(KC[j],KF[j],X),s.proj(KC[j+1],KF[j+1],X)
    tgt=carry(pa,a,t) if t<a else (1-ws)*carry(pa,a,t)+ws*carry(pb,b,t)
    inb=np.maximum(np.abs(tgt[:,0]-960)/1100,np.abs(tgt[:,1]-540)/700); wt=1/(1+inb**4); c=c0.copy()
    sig=np.array([12,12,12,.2,.2,.1])
    def R(c): return np.concatenate([(np.clip(s.proj(c,f,X)-tgt,-150,150)*wt[:,None]).ravel()/6,(c-c0)/sig])
    r=R(c)
    for _ in range(15):
        J=np.stack([(R(c+np.eye(6)[q]*1e-4*[100,100,100,1,1,1][q])-r)/(1e-4*[100,100,100,1,1,1][q]) for q in range(6)],1)
        c=c-np.linalg.solve(J.T@J+1e-6*np.eye(6),J.T@r); r=R(c)
    cams.append(c);fs.append(f);E.append(np.median(np.linalg.norm(s.proj(c,f,X)-tgt,axis=1)))
cams=np.array(cams);fs=np.array(fs)
def sm(a): b=a.copy(); b[1:-1]=.25*a[:-2]+.5*a[1:-1]+.25*a[2:]; return b
pos=cams[:,:3]
# position is poorly known along the view, so smooth it more, then refit the angles to keep the framing
P2=pos.copy()
for _ in range(6): P2=sm(P2)
for i in range(N):
    tg=s.proj(cams[i],fs[i],X); inb=np.maximum(np.abs(tg[:,0]-960)/1000,np.abs(tg[:,1]-540)/600); wt=1/(1+inb**4); c=cams[i].copy(); c[:3]=P2[i]; f=fs[i]
    for _ in range(12):
        R=lambda q:((np.clip(s.proj(np.r_[c[:3],q[:3]],f*np.exp(q[3]),X)-tg,-200,200))*wt[:,None]).ravel()
        q=np.r_[c[3:],0.]; r=R(q); J=np.stack([(R(q+np.eye(4)[k]*1e-5)-r)/1e-5 for k in range(4)],1); A=J.T@J; A[3,3]+=4e6; A+=np.eye(4)*1e-3; d=np.linalg.solve(A,J.T@r); q-=d; c[3:]=q[:3]; f*=np.exp(q[3])
    cams[i]=c; fs[i]=f
print('median carry error px',np.round(np.median(E),1),np.round(np.max(E),1))
print('biggest step mm',np.round(np.abs(np.diff(cams[:,:3],axis=0)).max(0),1),'deg',np.round(np.degrees(np.abs(np.diff(cams[:,3:],axis=0)).max(0)),1))
json.dump({'t':np.round(tk,4).tolist(),'cam':[[round(float(v),5 if k>2 else 2) for k,v in enumerate(c)]+[round(float(g),1)] for c,g in zip(cams,fs)]},open(sys.argv[2],'w'))
for i in range(0,N,6): print(round(tk[i],2),np.round(cams[i,:3]),np.round(np.degrees(cams[i,3:]),1),round(fs[i]))
