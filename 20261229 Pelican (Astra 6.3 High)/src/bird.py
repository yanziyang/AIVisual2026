from form import *
from polish import *
plume=mat("fff7e6",.72,0,1)
down=mat("f3ead8",.7,0,1)
chalk=mat("fffffa",.64,0,1)
smoke=mat("acb5bb",.67,0,1)
slate=mat("374458",.55,0,1)
navy=mat("1b2337",.54,0,1)
saffron=mat("ffac2e",.4,0,2)
orange=mat("f77c1e",.45,0,2)
coral=mat("ef552b",.42,0,2)
rust=mat("b63820",.44,0,2)
mouth=mat("581d26",.53)
scarf=mat("db1726",.64,0,3)
fold=mat("a31021",.64,0,3)
gold=mat("ffbf52",.54,0,3)
iris=mat("238c94",.29,0,6)
obsidian=mat("0b1022",.18,0,6)
glint=mat("fffdf8",.12,0,8)
head=v([.085,0,2.805]);hip=v([-.29,0,1.823]);shoulder=v([-.345,0,2.025])
def feather(g,a,b,width,thick,m,ref=Y,bow=0,n=12):
    a=v(a);b=v(b);d=b-a
    ctrl=[a,a+d*.34+Z*bow,a+d*.68+Z*bow,b-.08*d,b-.025*d,b]
    g.tube(ctrl,[.08*width,width,width*.87,width*.56,width*.32,.0003],m,n,15,ref=ref,flat=thick/width)
def face(g):
    with g.part('head'):
        # Round forehead, cheek hollows and nuchal plumes.
        g.loft([(-.423,-.04,0,.006,.006),(-.39,-.045,0,.199,.162),(-.24,-.044,0,.368,.32),(-.11,-.023,0,.443,.4),(.058,0,0,.446,.402),(.218,-.025,0,.397,.365),(.344,-.063,0,.294,.283),(.407,-.074,0,.18,.182),(.442,-.092,0,.006,.006)],plume,76,63)
        fluff(g,17482)
        for s in [-1,1]:
            g.egg((.033,.287*s,-.097),(.237,.143,.173),chalk,ry(.22),44)
            for i in range(3):
                feather(g,(-.22,s*(.13+.055*i),.15-.089*i),(-.57+.035*i,.23*s,.13-.132*i),.113,.071,plume,ref=Y,bow=.016)
            # Warm, bare skin around the eye
            p=v([.21,s*.299,.099])
            g.egg(p,(.211,.126,.2),saffron,rz(-s*.59),48)
            g.egg(p+(.007,.018*s,.015),(.196,.132,.187),mat("543039",.47),rz(-s*.59),48)
            for i in range(3):
                g.egg((.137-.039*i,s*(.412+.012*i),-.121+.034*(i%2)),(.013,.007,.012),mat('df9b73'),n=12)
        for i,(x,y,z,w) in enumerate([(-.64,.119,.422,.099),(-.735,-.013,.533,.139),(-.52,-.182,.47,.085),(-.45,.03,.614,.082)]):
            with g.part('crest'+str(i)):
                g.tube([(-.024,y*.44,.326),(-.218,y*.74,.412),(-.365,y,.435),(.83*x,y*1.15,z-.032),(x,y,z)],[.066,w,w*.79,w*.32,.001],chalk if i%2 else down,18,28,ref=Y,flat=1.21)
        bill(g)
    for s in [-1,1]:
        k=str(s)
        lids(g,s)
        with g.part('eye'+k):
            g.egg((0,0,0),(.169,.167,.173),mat('fffdee',.26,0,6),n=54)
        with g.part('gaze'+k):
            # +X is the optical axis
            g.egg((.127,0,0),(.052,.117,.12),mat('0a1e2c',.24,0,6),n=48)
            g.egg((.132,0,0),(.049,.109,.11),iris,n=48)
            for a in np.arange(42)*tau/42:
                d=v([0,cos(a),sin(a)])
                g.rod(.161*X+d*.074,.151*X+d*(.093+.006*cos(19*a)),.002,mat('59dfbc',.32,0,6),5,caps=False)
            g.egg((.151,0,.006),(.037,.083,.088),obsidian,n=48)
            g.egg((.176,-.033,.049),.026,glint,n=18)
            g.egg((.183,.032,.011),.011,glint,n=14)
        with g.part('brow'+k):
            g.tube([(-.14,-s*.015,-.013),(-.086,0,.015),(.006,.005*s,.029),(.099,0,.009),(.131,-s*.012,-.012)],[.001,.023,.03,.02,.001],navy,14,28)
def bill(g):
    # Custom cross sections. The seam turns up at both ends.
    a=np.linspace(0,1,88)[:,None]
    x=.064+1.479*a
    h=PchipInterpolator([0,.065,.19,.37,.64,.91,1],[-.061,-.104,-.151,-.167,-.159,-.114,-.124])(a)
    w=PchipInterpolator([0,.065,.16,.26,.5,.8,.94,1],[.328,.366,.312,.258,.19,.133,.088,.003])(a)
    t=PchipInterpolator([0,.17,.24,.47,.88,.969,1],[.039,.103,.17,.116,.096,.069,.005])(a)
    b=np.linspace(0,pi,33)[None,:]
    def shell(level,depth,width,color,sgn,paint=None):
        q=np.stack([x+0*b,w*width*np.cos(b),h+level+depth*sgn*np.sin(b)],-1)
        g.grid(q,color,wrap=False,flip=sgn>0,col=paint(q) if paint else None)
    def gradient(q):
        f=(.5-.5*np.cos(b*2))[:,:,None]
        return (1.-.26*a[:,:,None])*(v([1.,.62,.41])*(1.-f)+f*v([1.,1.18,1.45]))
    shell(.009,t,1.,saffron,1,gradient)
    for s in [-1,1]:
        line=np.hstack([x,w*s,h])
        g.tube(line+[0,0,.009],.015,orange,12,ref=Y)
        g.tube(line-[0,0,.009],.012,mouth,12,ref=Y)
        g.egg((.504,s*.18,-.056),(.056,.019,.012),rust,rz(-s*.2)@rx(-s*.58)@ry(.125),24)
    g.tube([(.36,0,-.006),(.65,0,-.017),(1.,0,-.048),(1.367,0,-.028),(1.485,0,-.038),(1.557,0,-.109),(1.55,0,-.178),(1.538,0,-.192)],[.035,.031,.026,.039,.057,.034,.014,.001],orange,18,54,ref=Y,flat=1.23)
    with g.part('pouch'):
        depth=PchipInterpolator([0,.08,.22,.37,.57,.8,.93,1],[.141,.236,.342,.377,.309,.146,.064,.005])(a)
        def pouchcol(q):
            f=np.sin(b)[:,:,None]
            return (v([1.03,1.38,1.])*(1-f)+f*v([.93,.55,.81]))*(1.-.17*a[:,:,None])
        shell(-.022,depth,1.0,orange,-1,pouchcol)
        shell(-.017,.013,1.,mouth,1)
        for s in [-1,1]:
            g.tube(np.hstack([x,w*s,h-.026]),.015,saffron,12,ref=Y)
            for j in (1,2,3,4):
                f=.202*j
                curve=np.hstack([x,w*s*cos(f)*1.004,h-.022-depth*sin(f)])
                g.tube(curve[8:-5],.0028,orange,6,ref=Y)
        g.egg((.843,0,-.167),(.42,.137,.043),coral,ry(-.033),32)
    for s in [-1,1]:
        g.egg((.165,s*.364,-.101),(.043,.023,.034),orange,n=24)
        g.tube([(.126,s*.386,-.091),(.151,s*.386,-.089),(.211,s*.354,-.122),(.278,s*.328,-.14)],[.002,.011,.01,.003],mouth,10,16,ref=Y)
    # palate
    shell(.004,.012,.99,mouth,-1)
def bird(g):
    with g.part('body'):
        g.egg(hip,(.73,.457,.507),plume,ry(-.19),60)
        fluff(g,14019,.0019,.021)
        g.egg((-.208,0,1.842),(.618,.445,.486),chalk,ry(-.26),54)
        for i in range(-4,5):
            u=abs(i)/4
            feather(g,(-.61,.06*i,1.83),(-1.405+.215*u,.088*i,2.04-.134*u),.069,.119,slate if u>.6 else navy,Z,.016)
        for i in range(-3,4):
            feather(g,(-.62,.069*i,1.986),(-1.25+.155*abs(i)/3,.095*i,2.146-.128*abs(i)/3),.073,.133,down,Z,.02)
        g.loft([(1.74,.019,0,.276,.287),(1.941,.052,0,.357,.36),(2.128,.042,0,.339,.341),(2.327,-.042,0,.269,.281),(2.491,-.095,0,.232,.243),(2.72,.008,0,.281,.297),(2.82,.053,0,.202,.212)],plume,58,56)
        # double wrapped scarf
        for i in range(3):
            g.egg((-.07,0,2.26+.06*i),(.399-.014*i,.374-.01*i,.14),[fold,scarf,scarf][i],ry(.105*(-1)**i)@rx(.085),n=48)
        g.egg((-.361,-.208,2.368),(.177,.159,.139),fold,ry(.57),26)
        g.egg((-.396,-.228,2.37),(.132,.119,.133),scarf,ry(.46),28)
        for j in [0,1]:
            # Individual skinned cross-sections keep the hem and stripes attached.
            ribbon(g,j,scarf if not j else fold,gold)

    for s in [-1,1]:
        # drumstick and shin, normalized longitudinal coordinate
        with g.part('thigh'+str(s)):
            g.egg((.44,0,0),(.65,.148,.131),down,n=30)
            g.egg((.75,0,0),(.33,.119,.117),plume,n=24)
        with g.part('shin'+str(s)):
            g.rod((.0,0,0),(1.,0,0),.057,orange,22,.043)
            g.egg((.016,0,0),(.154,.071,.071),saffron,n=24)
            for j in range(9):
                g.ring((.5+.049*j,0,0),X,.051-j*.00065,.0035,saffron,18,6)
        with g.part('pedal'+str(s)):
            g.egg((-.061,0,.087),(.117,.089,.054),orange,n=24)
            g.egg((-.103,0,.108),(.064,.062,.072),orange,n=24)
            for i in (-1,0,1):
                g.tube([(-.082,.019*i,.082),(.043,.075*i,.067),(.159-.03*abs(i),.132*i,.065),(.191-.035*abs(i),.145*i,.052)],[.042,.033,.025,.005],saffron,12,16,ref=Z,flat=.82)
            a,b=np.meshgrid(np.linspace(0,1,20),np.linspace(-1,1,21),indexing='ij')
            p=np.stack([-.071+a*(.242-.036*abs(b)-.033*np.sin(pi*b)**2),b*(.041+.104*a),.087-.029*a-.016*np.sin(pi*b)**2],-1)
            g.grid(p,orange,wrap=False)
        wing(g,s)
        flight(g,s,plume,navy,slate,feather)
    face(g)
    g.commit('bird')
def wing(g,s):
    with g.part('arm'+str(s)):
        g.egg((.309,s*.083,-.045),(.483,.145,.216),down,ry(.127),36)
        g.egg((.236,s*.139,.006),(.388,.127,.173),plume,ry(.169),36)
        for i in range(6):
            a=.03+i*.095
            feather(g,(a,.183*s,.02-.014*i),(a-.15+.04*i,.19*s,-.234-.021*i),.076,.044,smoke,Y,.015)
            feather(g,(a,.217*s,.072-.013*i),(a-.126+.035*i,.235*s,-.127-.025*i),.074,.038,chalk,Y,.014)
        for i in range(5):
            a=.06+.092*i
            feather(g,(a,.224*s,.101-.014*i),(a-.062+.019*i,.252*s,-.012-.022*i),.055,.026,plume,Y)
    with g.part('wrist'+str(s)):
        g.egg((.207,.035*s,-.018),(.333,.116,.136),slate,ry(.127),32)
        for i in range(6):
            a=i/5
            feather(g,(.093+.042*i,.065*s,.019-.011*i),(.296+a*.315,(.091-.099*a)*s,-.308+.284*a),.064,.048,navy if i%2 else slate,Y,-.011)
        for i in range(4):
            a=i*.093
            feather(g,(.013+a,.132*s,.058),(.127+1.09*a,.174*s,-.157+.076*a),.065,.047,slate,Y,.014)
        for i in range(3):
            g.tube([(.375,(.084*i-.078)*s,-.022),(.492,(.079*i-.067)*s,-.003),(.547,(.072*i-.067)*s,-.037),(.554,(.067*i-.067)*s,-.107),(.521,(.067*i-.067)*s,-.13)],[.052,.044,.038,.027,.003],navy,14,24,ref=Y)

