"""Produce model turntable stills and a shaded wireframe for the offline guide."""
from film import *
from shots import shot

def studies():
    c=gl.create_standalone_context(require=430)
    body,wing=bee()
    # Front layer depth prepass for the wire view.
    vs=(home/'scene.vert').read_text()
    ps="""#version 430
    in vec3 N,P,C;
    flat in int M;
    uniform vec3 eye;
    uniform int stepID;
    out vec4 frag;
    void main(){
        if(M==2 && stepID<3)discard;
        if(M==7 && stepID<2)discard;
        vec3 normal=normalize(N),view=normalize(eye-P);
        float light=.45+.53*dot(normal,normalize(vec3(.55,.87,.35)));
        float edge=pow(1.-abs(dot(normal,view)),2.);
        float shine=pow(max(0.,dot(normal,normalize(vec3(.43,.98,.37)+view))),48.);
        vec3 outColor;
        if(stepID==0)outColor=vec3(.058,.137,.153)*(.38+light)+vec3(.02,.04,.055);
        else if(stepID==1)outColor=vec3(.61,.93,.86)*(.51+.43*light)+vec3(.4,.11,0.)*edge;
        else if(stepID==2)outColor=vec3(.83,.69,.51)*(.21+.75*light)+vec3(.21,.27,.33)*edge+shine*.17;
        else outColor=pow(C,vec3(.46))*(.51+.54*light)+vec3(.07,.078,.12)*edge+.05*shine;
        if(stepID==3&&M==1){
            vec3 r=reflect(-view,normal);
            outColor+=vec3(.09,.23,.32)*smoothstep(-.24,.8,r.y)+vec3(.98)*smoothstep(.982,.998,dot(r,normalize(vec3(.44,.86,.42))));
        }
        if(stepID==3&&M<7)outColor+=vec3(.22,.28,.31)*edge;
        float alpha=1.;
        if(M==7)alpha=.31;
        if(M==8&&stepID==1)outColor=vec3(1.,.72,.28);
        frag=vec4(outColor,alpha);
    }"""
    program=c.program(vertex_shader=vs,fragment_shader=ps)
    def upload(mesh):
        a,b=mesh.data()
        return c.vertex_array(program,[(c.buffer(a),'3f 3f 3f 1f 2f 1f','p','n','pigment','id','tex','detail')],c.buffer(b),skip_errors=True)
    b=upload(body);w=upload(wing)
    target=c.simple_framebuffer((4800,2700))
    for idx in [1,2,3]:
        for j in ([0] if idx!=3 else range(24)):
            a=(j/24)*2*pi+.88
            eye=V(4.5*cos(a),1.39,4.5*sin(a))
            vp=camera(eye,view(eye,V(0,.145,0)),.475)
            target.use();target.clear(.036,.085,.098)
            c.enable_only(gl.DEPTH_TEST)
            uniform(program,body=rot(0),vp=vp,pos=V(0,0,0),eye=eye,time=1.8,phase=.54,land=0.,stepID=idx)
            if idx==1:
                uniform(program,stepID=0)
                c.polygon_offset=(2.,2.)
                b.render();w.render()
                c.polygon_offset=(0.,0.)
                c.wireframe=True
                uniform(program,stepID=1)
            b.render()
            c.enable(gl.BLEND);c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
            w.render()
            c.wireframe=False
            im=Image.frombytes('RGB',target.size,target.read(components=3,alignment=1)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            im.thumbnail((1280,720) if idx!=3 else (992,558),Image.Resampling.LANCZOS)
            im.save(f'work/study{idx}-{j}.webp',quality=90,method=4)
            print(idx,j,flush=True)
if __name__=='__main__':studies()
