"""Offline OpenCL renderer for SINGULARITY. Run from this directory."""
from ctypes import *
import argparse, time, subprocess, os, sys, math
from pathlib import Path
from array import array

cl=WinDLL('OpenCL')
P=c_void_p
I=c_int
F=c_float
S=c_size_t
def check(err):
    if err: raise RuntimeError('OpenCL '+str(err))
def obj(fn,*args):
    e=I()
    f=getattr(cl,'clCreate'+fn)
    f.restype=P
    p=f(*args,byref(e))
    check(e.value)
    return P(p)
platform,dev=P(),P()
check(cl.clGetPlatformIDs(1,byref(platform),None))
check(cl.clGetDeviceIDs(platform,4,1,byref(dev),None))
ctx=obj('Context',None,1,byref(dev),None,None)
q=obj('CommandQueue',ctx,dev,c_ulonglong(0))
def build():
    src=c_char_p(Path('singularity.cl').read_bytes())
    p=obj('ProgramWithSource',ctx,1,byref(src),None)
    er=cl.clBuildProgram(p,1,byref(dev),b'-cl-fast-relaxed-math -cl-std=CL1.2',None,None)
    if er:
        log=create_string_buffer(32768)
        cl.clGetProgramBuildInfo(p,dev,0x1183,S(len(log)),log,None)
        print(log.value.decode())
        check(er)
    return p
def img(w,h,d=0,channels=0x10B5,ty=0x10DD):
    fmt=(I*2)(channels,ty)
    if d:return obj('Image3D',ctx,c_ulonglong(1),fmt,S(w),S(h),S(d),S(),S(),None)
    return obj('Image2D',ctx,c_ulonglong(1),fmt,S(w),S(h),S(),None)
def buf(n): return obj('Buffer',ctx,c_ulonglong(1),S(n),None)
ks={}
def run(name,shape,*args):
    if name not in ks:ks[name]=obj('Kernel',pr,name.encode())
    k=ks[name]
    for i,arg in enumerate(args):
        v=I(arg) if isinstance(arg,int) else F(arg) if isinstance(arg,float) else arg
        check(cl.clSetKernelArg(k,i,S(sizeof(v)),byref(v)))
    check(cl.clEnqueueNDRangeKernel(q,k,len(shape),None,(S*len(shape))(*shape),None,0,None,None))
def finish(): check(cl.clFinish(q))
def read(b,n):
    a=create_string_buffer(n)
    check(cl.clEnqueueReadBuffer(q,b,1,S(),S(n),a,0,None,None))
    return a.raw

ap=argparse.ArgumentParser()
ap.add_argument('--w',type=int,default=1920)
ap.add_argument('--spp',type=int,default=4)
ap.add_argument('--steps',type=int,default=24)
ap.add_argument('--times',nargs='*',type=float)
ap.add_argument('--out',default='test')
ap.add_argument('--start',type=int,default=0)
ap.add_argument('--end',type=int,default=1728)
ap.add_argument('--shutter',type=float,default=.58)
ap.add_argument('--batch',type=int,default=96)
ap.add_argument('--fast',action='store_true')
ap.add_argument('--crf',default='13')
args=ap.parse_args()
# Reuse co-rotating voxels and tune temporal samples per shot on the Iris Xe.
profile={528:(12,28),744:(12,28),1008:(10,26),1296:(12,24),1488:(8,26),1632:(4,12)}
if args.out=='film' and args.start in profile:
    args.spp,args.steps=profile[args.start]
    print('samples, steps',args.spp,args.steps,flush=True)
w,h=args.w,args.w*9//16
size=w*h
start=time.time()
pr=build()
print('built',time.time()-start,flush=True)
nw=128
noise=img(nw,nw,nw)
grid=(1024,1792,10)
field=img(*grid)
last_field=None
run('cloud',(nw,)*3,noise)
sw=4096 if args.fast else 8192
sky=img(sw,sw//2)
run('stars',(sw,sw//2),sky,noise)
paths=img(16384,769,channels=0x10B0,ty=0x10DE)
esc=img(16384,1,channels=0x10B0,ty=0x10DE)
acc=buf(size*16)
binlen=((w+31)//32)*((h+31)//32)*128*4
bins=buf(binlen)
output=buf(size*6)
levels=[img(max(1,w>>i),max(1,h>>i)) for i in range(8)]
finish()
print('textures',time.time()-start,flush=True)
def halton(i,b):
    v=0
    f=1/b
    while i:
        v+=f*(i%b)
        i//=b;f/=b
    return v
def frame(t):
    # Keep time samples inside editorial cuts.
    cuts=[0,10,22,31,42,54,62,68,72]
    a=max(x for x in cuts if x<=t)
    b=min(x for x in cuts if x>t)
    global last_field
    if 22<=t<62 and last_field!=a:
        last_field=a
        run('bake',grid,field,noise,float((a+b)*.5))
    n=args.spp
    for j in range(n):
        ts=max(a+.00001,min(b-.00001,t+(j+.5-n*.5)/n*args.shutter/24))
        if j==0 or (j%4==0 and t<62.):
            tl=max(a+.00001,min(b-.00001,t+(j+min(4,n-j)*.5-n*.5)/n*args.shutter/24))
            run('orbit',(16384,),paths,esc,float(tl))
        dx=(halton(j+1,2)-.5) if n>1 else 0.
        dy=(halton(j+1,3)-.5) if n>1 else 0.
        if 22<=ts<31:
            check(cl.clEnqueueFillBuffer(q,bins,byref(I(0)),S(4),S(0),S(binlen),0,None,None))
            run('tiles',(5600,),bins,w,h,float(ts))
        run('trace',(w,h),acc,bins,paths,esc,noise,sky,field,float(ts),dx,dy,j,args.steps,n)
        if j%8==7: finish()
    run('resolve',(w,h),acc,levels[0],n)
    for i in range(1,8):
        run('pyramid',(max(1,w>>i),max(1,h>>i)),levels[i-1],levels[i])
    run('grade',(w,h),output,*levels,float(t))
    return read(output,size*6)
def save(t,data):
    path='review/%s_%07.3f.png'%(args.out,t)
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{w}x{h}','-i','-','-pix_fmt','rgb24',path],input=data,check=True)
if args.times:
    for t in args.times:
        t0=time.time()
        data=frame(t)
        print('time',t,round(time.time()-t0,3),flush=True)
        save(t,data)
else:
    for first in range(args.start,args.end,args.batch):
        stop=min(first+args.batch,args.end)
        name=f'renders/{args.out}_{first:04d}_{stop:04d}'
        if Path(name+'.mp4').exists():continue
        p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{w}x{h}','-r','24','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','slow','-threads','3','-crf',args.crf,'-tune','film','-g','48',name+'.tmp.mp4'],stdin=subprocess.PIPE)
        t0=time.time()
        for i in range(first,stop):
            pixels=frame((i+.5)/24)
            p.stdin.write(pixels)
            if (i-first)%12==0:
                print(time.strftime('%H:%M:%S'),name,i,'%.3f sec/frame'%((time.time()-t0)/(i-first+1)),flush=True)
        p.stdin.close()
        if p.wait():raise RuntimeError('encode failed')
        os.replace(name+'.tmp.mp4',name+'.mp4')
