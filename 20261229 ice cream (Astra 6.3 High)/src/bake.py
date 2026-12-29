"""Bake diffuse occlusion in mesh space, and capture the support for the liquid."""
from model import *
import moderngl as gl
import time
from PIL import Image
def matrix(direction,span=38,center=(0,0,6),depth=84):
    f=unit(np.array(direction,dtype=float))
    r=unit(np.cross([0,1,0],f))
    up=np.cross(f,r)
    a=np.array([r*2/span,up*2/span,-f*2/depth])
    return np.block([[a,-a@np.array(center).reshape(3,1)], [np.array([0,0,0,1.])]]).astype('f4')
def setmat(program,name,m):
    program[name].write(m.T.astype('f4').tobytes())
shadowV="""#version 430
in vec3 pos;
uniform mat4 light;
void main(){gl_Position=light*vec4(pos,1);}
"""
shadowF="""#version 430
void main(){}
"""
def bake(ctx):
    start=time.time()
    v,i=make()
    vb=ctx.buffer(v); ib=ctx.buffer(i)
    prog=ctx.program(vertex_shader=shadowV,fragment_shader=shadowF)
    obj=ctx.vertex_array(prog,[(vb,"3f 24x","pos")],ib)
    def target(n):
        dep=ctx.depth_texture((n,n))
        dep.repeat_x=dep.repeat_y=False
        fb=ctx.framebuffer(depth_attachment=dep)
        return fb,dep
    fb,dep=target(2048)
    def depth(m):
        ctx.enable_only(gl.DEPTH_TEST)
        fb.use()
        fb.clear(depth=1.)
        setmat(prog,'light',m)
        obj.render()
    depth(matrix([0,0,1],32,(0,0,0),64))
    height=32-64*np.frombuffer(dep.read(),dtype='f4').reshape(2048,2048)
    Image.fromarray(np.uint8(np.clip((height[512:1536][::-1]-3)*28,0,255))).resize((1024,512)).save('work/top.png')
    n=1024
    out=ctx.texture((n,n),4,dtype='f4')
    ofb=ctx.framebuffer([out])
    ofb.clear()
    b=ctx.program(vertex_shader="""#version 430
    in vec3 pos,nrm;
    uniform vec3 dir;
    uniform mat4 light;
    uniform sampler2DShadow sm;
    out vec4 occ;
    void main(){
        gl_Position=vec4((vec2(gl_VertexID%1024,gl_VertexID/1024)+.5)/512.-1.,0,1);
        float nd=max(0,dot(nrm,dir));
        vec3 q=(light*vec4(pos+nrm*.019,1)).xyz*.5+.5;
        float vis=textureLod(sm,vec3(q.xy,q.z-.000095),0);
        float key=pow(max(0,dot(dir,normalize(vec3(.24,.36,.91)))),5);
        occ=vec4(nd*vis,nd,nd*key*vis,nd*key);
    }""",fragment_shader="""#version 430
    in vec4 occ; out vec4 frag;
    void main(){frag=occ;}""")
    verts=ctx.vertex_array(b,[(vb,"3f 3f 12x","pos","nrm")])
    dep.compare_func='<='
    count=216
    for k in range(count):
        z=1-2*(k+.5)/count
        d=xyz(np.sqrt(1-z*z)*cos(k*2.399963),np.sqrt(1-z*z)*sin(k*2.399963),z)
        light=matrix(d,38,(0,0,6),88)
        depth(light)
        ofb.use()
        ctx.enable_only(gl.BLEND)
        ctx.blend_func=gl.ONE,gl.ONE
        dep.use(0)
        setmat(b,'light',light)
        b['dir'].value=tuple(d)
        verts.render(gl.POINTS)
        if k%24==0:
            ctx.finish()
            print('Visibility',k,round(time.time()-start,2),ctx.error,flush=True)
    x=np.frombuffer(out.read(),dtype='f4').reshape(-1,4)[:len(v)]
    v[:,8]=x[:,0]/np.maximum(x[:,1],.001)
    v[:,7]=x[:,2]/np.maximum(x[:,3],.1)
    print('ao',v[:,7:].mean(0),time.time()-start)
    np.savez('work/base.npz',v=v,i=i,height=height)
    ctx.enable_only(gl.DEPTH_TEST)
if __name__=='__main__':bake(gl.create_standalone_context(require=430))
