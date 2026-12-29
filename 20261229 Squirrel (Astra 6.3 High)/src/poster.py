from render import *
from cut import *
def cover(t):
    eye,target,lens,focus,ap,roll,sun,b,center,radius,names=opening(t)
    eye=target+v(.61,-.099,3.46)
    target=target+v(-.792,-.186,0)
    return camera(eye,target,.522,.071,v(-.27,.53,-.78),b,center,radius,names,b[5,:3,3]+Z*.092)
if __name__=='__main__':
    r=Renderer(1920)
    r.frame(3.879,cover,312,1).save("work/poster.jpg",quality=95,subsampling=0)
    Image.open("work/poster.jpg").resize((960,540)).save("work/poster-small.jpg",quality=94)
