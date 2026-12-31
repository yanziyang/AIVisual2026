"""Diagnostic renders for the offline companion. No effect on film frames."""
from render import *
def studies():
    folder=Path("work/studies");folder.mkdir(exist_ok=True)
    r=Render(1536,864,4096)
    t=(435.5)/24
    c=r.c
    r.sample(t,(0,0),(0,0))
    raw=np.frombuffer(r.lab.read(components=4,dtype="f2"),np.float16).reshape(r.h,r.w,4).astype('f')
    # Render again with the water geometry omitted to isolate the transmitted image.
    vp,eye,focus,blur=camera(t);sun,dusk=sunlight(t)
    ob=r.batch(*action(t))
    c.enable_only(gl.DEPTH_TEST)
    r.main.use();r.main.clear(.04,.07,.055,18.)
    r.set(r.model,vp=vp,eye=eye,mode=0)
    r.static[0].render();ob[0].render()
    def save_color(name):
        x=np.frombuffer(r.main.read(components=4,dtype='f2'),np.float16).reshape(r.h,r.w,4).astype('f')[:,:,:3]
        x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
        Image.fromarray((np.sqrt(x[::-1].clip(0,1))*255).astype('uint8')).save(folder/(name+'.jpg'),quality=94)
    save_color('bed')
    pr=c.program(vertex_shader=source('common.glsl')+source("model.vert"),fragment_shader="""#version 330
    in vec3 N,V;
    uniform int style;
    out vec4 frag;
    void main(){
        vec3 n=normalize(N);
        if(n.z<0.)n=-n;
        vec3 colors=vec3(.49,.51,.47)+.49*n;
        if(style==0)colors=vec3(.026,.049,.054)*(.25+.75*max(0.,dot(n,normalize(vec3(.75,.5,1.)))));
        if(style==1)colors=V.x>=10.?vec3(.75,.47,.17):vec3(.12,.32,.34);
        frag=vec4(colors,1.);
    }""")
    r.set(pr,vp=vp,eye=eye,mode=0,time=clock(t))
    def batch(b):
        return c.vertex_array(pr,[(b[-2],"3f 3f 12x 3f","pos","normal","params")],b[-1])
    batches=[batch(b) for b in [r.static,ob]]
    for style in [2,0,1]:
        r.set(pr,style=style)
        if style!=1:r.main.clear(0.,0.,0.)
        c.wireframe=style==1
        c.depth_func='<='
        if style==1:
            c.depth_func='<='
            mat=vp.copy();mat[2]-=.00012*vp[3]
            r.set(pr,vp=mat)
        for b in batches:b.render()
        if style==2:save_color('normals')
    save_color('wire')
    c.wireframe=False
    print("Study time",t)
if __name__=='__main__':studies()
