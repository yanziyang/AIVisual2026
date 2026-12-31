"""Make comparison plates for the guide without touching film frames."""
from river import *
abspath=work/'guide'
def plates(t=16.9):
    abspath.mkdir(parents=True,exist_ok=True)
    w,h=2560,1440
    eye,B,F=camera(t)
    V=projection(eye,B,F,w/h)
    # Read one mesh buffer at a time so the study can run with the film.
    c=gl.create_standalone_context(require=430)
    p=c.program(vertex_shader=read('set.vert'),fragment_shader=read('study.frag').replace('#cut',read('cut.glsl')))
    values(p,eye=eye,VP=V,sun=sun,sunVP=sunVP,time=t,baking=False,volume=0,solar=1)
    vol=c.texture3d((224,208,368),4,(work/'volume.map').read_bytes())
    vol.repeat_x=vol.repeat_y=vol.repeat_z=False
    vol.use(0)
    dep=np.fromfile(work/'sun.map','u2').astype('f')/65535.
    sm=c.depth_texture((7168,7168),data=dep.tobytes())
    sm.compare_func='<='
    sm.use(1)
    fb=c.framebuffer([c.texture((w,h),3),c.texture((w,h),3)],c.depth_renderbuffer((w,h)))
    fb.use()
    fb.clear(.94,.952,.892)
    c.enable_only(gl.DEPTH_TEST)
    def save(name,attachment):
        a=Image.frombytes('RGB',(w,h),fb.read(attachment=attachment,components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        a.resize((1600,900),Image.Resampling.LANCZOS).save(abspath/(name+'.jpg'),quality=92,subsampling=0)
    for name in sorted(work.glob('*.v'),key=lambda f:f.stem!='earth'):
        v=c.buffer(name.read_bytes());i=c.buffer(name.with_suffix('.i').read_bytes())
        va=c.vertex_array(p,[(v,'3f 3f 4f 1f','pos','normal','attr','species')],i)
        va.render()
        if name.stem=='earth':save('stone',0)
        va.release();v.release();i.release()
    save('canopy',0)
    save('lighting',1)
if __name__=='__main__':plates()
