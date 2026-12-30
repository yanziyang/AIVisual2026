from mesh import *
# All dimensions in metres. Each fan has an independent gimbal, rotor and guard.
def bolt(o,c,rot=I,r=.005):
    o.cyl(c,r,.0028,steel,.0007,rot,12)
    o.cyl(np.array(c)+rot[:,2]*.0014,r*.55,.00045,tire,rot=rot,k=6)
def body():
    o=Mesh();box=o.box
    box((0,0,0),(.504,.368,.326),tire,.087,k=9)
    box((0,0,.01),(.518,.377,.118),ink,.035,k=5)
    box((0,0,.077),(.531,.39,.213),orange,.083,k=10)
    box((0,0,-.103),(.514,.373,.144),orange,.062,k=9)
    # inset circumferential gasket, panel lips
    box((0,0,-.034),(.514,.374,.016),rubber,.007)
    box((0,0,-.071),(.516,.373,.008),red,.003)
    # front visor
    for y,w,h,d,b,m in [(.165,.491,.249,.143,.070,red),(.183,.48,.235,.131,.065,rubber),(.193,.466,.219,.13,.064,titan),(.199,.454,.206,.126,.062,steel),(.205,.45,.202,.123,.061,ink),(.217,.431,.185,.116,.057,glass)]:
        box((0,y,.018),(w,d,h),m,b,k=10)
    for j in [-1,1]:
        # optical stack
        for y,r,h,m in [(.271,.073,.013,ink),(.278,.067,.006,titan),(.282,.064,.005,tire),(.286,.059,.008,steel),(.29,.056,.004,glass)]:
            o.cyl((j*.125,y,.024),r,h,m,.0015,F,80)
        o.ring((j*.125,.292,.024),.053,.002,.002,chrome,.0004,F)
        o.ball((j*.125,.292,.024),(.050,.014,.050),M('142e3e',.09,.25,0,3),k=72)
        for i in range(12):
            a=i*pi/6
            box((j*.125+.061*sin(a),.285,.024+.061*cos(a)),(.0015,.001,.003),steel,rot=R(0,30*i,0))
        for i in range(3):
            box((j*(.069+i*.011),.275,-.025),(.006,.002,.0035),gold,.0008)
        for i in [-1,1]:
            bolt(o,(j*.173,.195,i*.119+.019),F,.004)
        box((j*.144,.18,-.113),(.041,.014,.009),ivory,.004)
    # animated phosphor display
    o.sheet((0,.276,.001),(.109,.056),M('07151c',.18,.2,0,4),F)
    box((0,.184,-.121),(.152,.01,.042),red,.004)
    box((0,.191,-.121),(.138,.007,.032),titan,.003)
    for x in range(-7,8):box((x*.008,.195,-.121),(.004,.003,.024),tire,.001)
    o.badge((0,.1956,.151),(.13,.028),1,F)
    # top spindle, lidar and grab rails
    for r,h,z,m in [(.091,.014,.185,tire),(.086,.01,.194,titan),(.077,.006,.202,steel),(.072,.007,.208,orange)]:
        o.cyl((0,-.016,z),r,h,m,.002,k=72)
    o.ring((0,-.016,.212),.056,.004,.002,ink)
    for i in range(5):
        box((0,-.016+.013*(i-2),.212),(.08-abs(i-2)*.012,.006,.001),titan)
    for j in [-1,1]:
        for i in range(7):box((j*.125,.017+i*.011,.184),(.04,.005,.002),rubber,.0008)
        for y in [-.095,.08]:
            box((j*.17,y,.179),(.03,.036,.025),titan,.007)
            bolt(o,(j*.17,y,.192))
        o.rod((j*.17,-.095,.193),(j*.17,.08,.193),.007,steel,20)
        for i in [-1,1]:
            # service panels and umbilicals
            box((j*.238,i*.101,-.012),(.045,.067,.088),titan,.014)
            for z in [-.037,.016]:bolt(o,(j*.261,i*.1,z),R(0,90*j,0))
            o.wire([(j*.211,i*.123,-.101),(j*.315,i*.19,-.14),(j*.265,i*.077,-.101),(j*.358,i*.062,-.015)],.009,rubber)
            o.wire([(j*.213,i*.115,-.101),(j*.287,i*.173,-.131),(j*.259,i*.068,-.09),(j*.351,i*.062,-.008)],.004,brass)
        for x,r,h,m in [(.255,.064,.07,ink),(.285,.058,.033,steel),(.297,.049,.04,rubber),(.314,.047,.026,red)]:
            o.cyl((j*x,0,.006),r,h,m,.004,R(0,90,0))
        box((j*.316,0,.006),(.085,.064,.073),titan,.011)
        for i in range(7):
            box((j*.2655,.012*i-.049,.066),(.002,.006,.05),ink,.0009,rot=R(-18))
        box((j*.256,-.06,.124),(.002,.076,.012),ivory,rot=R(0,14*j))
    # pack and tail lamps
    for y,size,b,m in [(-.17,(.386,.105,.272),.051,red),(-.187,(.365,.09,.249),.044,tire),(-.197,(.348,.085,.235),.042,titan),(-.203,(.326,.08,.217),.039,orange)]:
        box((0,y,.013),size,m,b,k=6)
    o.badge((0,-.2436,.018),(.234,.152),0,B)
    for j in [-1,1]:
        for i in [-1,1]:bolt(o,(j*.123,-.243,.013+i*.076),B,.006)
        box((j*.204,-.17,.01),(.061,.085,.16),rubber,.025,k=4)
        box((j*.204,-.211,.009),(.042,.011,.12),titan,.005)
        for i in range(4):
            box((j*.204,-.2175,.049-.024*i),(.034,.007,.012),stop if i!=3 else gold,.003)
        box((j*.152,-.164,-.128),(.058,.06,.053),ink,.012)
        for i in range(4):box((j*.152,-.195,-.111-.01*i),(.044,.003,.005),steel)
    for i in range(7):box((.014*(i-3),-.18,-.135),(.01,.006,.008),green if i<5 else titan,.002)
    box((0,0,-.161),(.32,.26,.067),rubber,.028)
    for i in range(13):box((.019*(i-6),0,-.196),(.01,.197,.014),titan,.003)
    for i in [-1,1]:
        box((.143*i,0,-.182),(.08,.151,.049),titan,.016)
        o.cyl((.143*i,0,-.203),.032,.028,chrome,.003)
    # antenna base
    for z,r,m in [(.183,.028,red),(.193,.021,titan),(.203,.017,brass)]:
        o.cyl((-.109,-.108,z),r,.013,m,.002)
    return o
def antenna():
    o=Mesh()
    o.lathe((0,0,0),[(.015,0),(.013,.025),(.009,.037),(.005,.041),(.003,.135)],ink,k=20)
    o.cyl((0,0,.143),.007,.047,orange,.002,k=20)
    o.cyl((0,0,.164),.0073,.01,titan,k=20)
    o.ball((0,0,.172),.0075,stop,k=16)
    return o
def foot():
    o=Mesh()
    for z,size,b,m in [(0,(.072,.119,.037),.012,ink),(-.02,(.087,.171,.029),.013,orange),(-.036,(.091,.177,.018),.008,rubber)]:
        o.box((0,0,z),size,m,b)
    for j in [-1,1]:
        o.box((0,.085*j,-.019),(.048,.004,.006),white,.001)
        bolt(o,(j*.036,0,0),R(0,j*90))
    return o
def fan(j):
    o=Mesh()
    for r,t,h,z,m in [(.193,.043,.105,0,titan),(.195,.032,.067,0,orange),(.198,.043,.019,.043,ink),(.198,.043,.018,-.044,ink),(.191,.038,.009,.054,steel),(.191,.038,.008,-.055,steel),(.158,.006,.116,0,rubber),(.184,.02,.004,.059,tire)]:
        o.ring((0,0,z),r,t,h,m,.0017,k=96)
    for i in range(12):
        a=radians(i*30);rot=R(0,0,i*30)
        o.box((.194*cos(a),.194*sin(a),0),(.01,.028,.078),ink,.003,rot)
        bolt(o,(.199*cos(a),.199*sin(a),.012),rot@R(0,90),.0045)
        bolt(o,(.172*cos(a),.172*sin(a),.061),r=.0037)
        o.ring((0,0,.062),.189,.004,.001,ivory if i%3 else orange,k=8,angles=(30*i+2,30*i+26))
        if i%2==0:
            o.box((.09*cos(a),.09*sin(a),-.034),(.147,.014,.022),titan,.005,rot)
        o.box((.1948*cos(a+.2),.1948*sin(a+.2),.005),(.003,.016,.008),rubber,.001,rot@R(0,0,11.46))
    for a in [75,255,165 if j<0 else -15]:
        o.ring((0,0,0),.196,.003,.019,ink,.001,k=12,angles=(a+2,a+28))
        o.ring((0,0,0),.197,.002,.01,blue if j==1 else stop,k=12,angles=(a+5,a+25))
    o.cyl((0,0,.002),.047,.108,titan,.006)
    o.cyl((0,0,.055),.033,.013,orange,.003)
    o.ring((0,0,.062),.018,.012,.004,chrome,.001)
    for i in range(3):o.ring((0,0,.052),.072+.032*i,.0014,.002,steel)
    for i in range(6):
        a=i*pi/3;o.rod((.034*cos(a),.034*sin(a),.052),(.158*cos(a+.19),.158*sin(a+.19),.052),.002,ink)
    return o
def impeller():
    o=Mesh()
    for i in range(9):
        a=i*40;o.box((.099*cos(radians(a)),.099*sin(radians(a)),.012),(.102,.032,.005),steel,.0015,R(26,0,a))
        o.box((.142*cos(radians(a)),.142*sin(radians(a)),.013),(.01,.03,.005),ivory,.001,R(26,0,a))
    return o
