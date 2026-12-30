from flight import *
import pip7
models={key:build().data()[0][:,:3].astype(float) for key,build in [('body',pip7.body),('whip',pip7.antenna),('foot',pip7.foot),('rotor',pip7.impeller),('fan1',lambda:pip7.fan(1)),('fan-1',lambda:pip7.fan(-1))]}
best={}
for i in range(576):
    t=i/24
    root,e,g,roll,angle=plan(t)
    d=unit(g-e);r=unit(np.cross(d,I[2]));u=np.cross(r,d)
    dr=r*cos(radians(roll))+u*sin(radians(roll));du=np.cross(dr,d)
    def check(key,v):
        if key not in best or best[key][0]>v:best[key]=(float(v),t)
    for name,tr in cast(t):
        pts=models[name][::4]@tr[:3,:3].T+tr[:3,3]
        check('floor',pts[:,2].min()-(.14 if run(t)>pad-.8 else 0))
        q=pts-e
        norm=(q@d)*tan(radians(angle)/2)
        check('frame x',1-np.max(abs((q@dr)/norm))*.5625)
        check('frame y',1-np.max(abs((q@du)/norm)))
        for j,n in [(-1,100),(1,360)]:
            l=(train(t,j)-run(t))*j
            if -n-1<l<1:
                check('gap '+str(j),.803-np.max(j*pts[:,0]))
                check('camera '+str(j),.803-e[0]*j)
print(best)
