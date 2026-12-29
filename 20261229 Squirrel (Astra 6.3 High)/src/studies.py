"""Generate matching surface-only and finished renders for the offline process viewer."""
from render import *
from cut import shot
marks=[92,109,237,511]
def studies():
    r=Renderer(1280)
    # The alternate shader retains geometry and shading but strips hair and colour
    # so the underlying surfaces stay readable.
    vs=(home/'world.vert').read_text()
    fs=(home/'world.frag').read_text()
    clay=fs.replace('vec3 n=normalize(N)','if(K==1||K==11)discard;vec3 n=normalize(N)').replace('vec3 result=col*','col=vec3(.43,.397,.357);vec3 result=col*').replace('if(K==2){','if(false){')
    shadow=vs.replace('gl_Position=VP*vec4(P,1.);','gl_Position=K==1?vec4(4.,4.,4.,1.):VP*vec4(P,1.);')
    r.p=r.ctx.program(vertex_shader=vs,fragment_shader=clay)
    r.shadow=r.ctx.program(vertex_shader=shadow,fragment_shader='#version 430\nvoid main(){}')
    setu(r.p,grain=3,closeMap=1,farMap=2)
    for i in marks:
        t=(i+.5)/24
        out=r.frame(t,shot(t),80,10)
        out.save(f'work/form{i}.jpg',quality=92,subsampling=0)
if __name__=='__main__':studies()
