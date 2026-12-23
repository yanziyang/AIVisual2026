const cloth=mat(0x1c2635,15,0x0c0d10),suit=mat(0xec390d,22,0x121214),bone=mat(0xe3dfd2,21,0x171715),leather=mat(0x18191f,23,0x151313)
const rider=group(bike),body=group(rider),head=group(rider),shell=group(head),arms=[],legs=[]
const probeMap=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
const probe=new T.CubeCamera(.05,119,probeMap)
const lookQ=U(new T.Matrix3()),env=U(probeMap.texture)
const glass=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{env,lookQ,noiseTex:noiseU},
 vertexShader:`varying vec3 n,p;varying vec2 st;void main(){st=uv;p=(modelMatrix*vec4(position,1.)).xyz;
 n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform samplerCube env;uniform mat3 lookQ;uniform sampler2D noiseTex;varying vec3 n,p;varying vec2 st;
 void main(){vec3 N=normalize(n),I=normalize(p-cameraPosition);
 vec2 uv=st*vec2(1.,.36);
 vec3 r=lookQ*reflect(I,N);float fall=abs(dot(I,N));
 vec3 sky=textureCube(env,r).rgb;
 float dirt=texture2D(noiseTex,uv*1.3).b;
 vec3 tint=mix(vec3(.6,.1,.06),vec3(1.34,.73,.18),smoothstep(.42,.96,fall));
 vec3 c=sky*tint+pow(sky,vec3(3.))*vec3(.46,.57,.36)+vec3(.087,.033,.063);
 c+=vec3(.01,.07,.13)*pow(1.-fall,2.)+(dirt-.5)*.036;
 c*=.64+.36*smoothstep(.01,.23,min(st.y,1.-st.y));
 gl_FragColor=vec4(c,1.);}`
})
// Motocross shell, peak, eye port, vents and double gasket
hull(shell,white,[[-.134,0,.034,.075,.067],[-.093,0,.025,.125,.117],[-.039,0,.024,.148,.129],[.057,0,.015,.153,.155],[.108,0,.015,.134,.137],[.145,0,.018,.093,.102],[.16,0,.018,.052,.058],[.166,0,.019,.001,.001]],48,.91)
hull(shell,black,[[-.129,0,.015,.108,.101],[-.048,0,-.004,.145,.149],[.036,0,-.007,.156,.167],[.071,0,-.014,.142,.156]],44,.84)
hull(shell,red,[[-.147,0,-.134,.03,.05],[-.132,0,-.079,.086,.134],[-.092,0,-.067,.127,.156],[-.061,0,-.072,.129,.138],[-.041,0,-.069,.124,.102]],36,.65)
for(let s of both){
 side(shell,red,s,.131,[[.081,.067],[.036,.108],[-.041,.096],[-.088,.057],[-.097,-.061],[-.025,-.105],[.06,-.058]],.009,.004)
 side(shell,deep,s,.144,[[.074,.056],[-.042,.072],[-.069,.056],[-.072,-.031],[.036,-.063]])
 side(shell,white,s,.129,[[-.051,-.034],[-.1,-.064],[-.161,-.099],[-.126,-.112],[-.016,-.075]],.01,.002)
 atX(shell,black,s*.146,.064,-.052,.026,.023)
 atX(shell,steel,s*.163,.064,-.052,.009,.013)
 atX(shell,black,s*.17,.064,-.052,.003,.006,6)
 for(let i=0;i<3;i++)tube(shell,black,[V(s*(.086+i*.012),-.108,-.19+i*.014),V(s*(.088+i*.012),-.075,-.191+i*.014)],.004)
 let strap=mesh(shell,sheet(48,4,(u,v)=>{let a=u*2.11-.42;return V(s*.161*cos(a),-.022+.054*v,.009+.157*sin(a))}),deep)
 deep.side=T.DoubleSide
 label(shell,brand,s*.163,.005,.018,.108,.041,s*PI/2)
 for(let i=0;i<3;i++)rounded(shell,lime,s*.159,.005,-.071-i*.009,.011,.049,.004,.001).rotation.x=.24
 tube(shell,red,[V(s*.093,.099,.111),V(s*.096,.133,.017),V(s*.086,.128,-.061),V(s*.069,.116,-.132)],.014)
 tube(shell,black,[V(s*.056,.108,.127),V(s*.064,.153,.016),V(s*.058,.142,-.075),V(s*.044,.108,-.132)],.009)
}
function peak(u,v){let a=u*2-1;return V(a*(.156-.033*v),.081+.049*v-.031*a*a+.005*cos(a*8)*v,-.043-.219*v+.045*a*a*v)}
for(let [h,m] of [[0,black],[.007,red]]){m.side=T.DoubleSide;mesh(shell,sheet(36,10,(u,v)=>peak(u,v).add(V(0,h,0))),m)}
tube(shell,red,Array.from({length:27},(_,i)=>peak(i/26,1)),.005)
for(let s of both){
 tube(shell,white,[peak(.5+s*.455,.04),peak(.5+s*.457,.6),peak(.5+s*.456,1)],.006)
 tube(shell,lime,[peak(.5+s*.311,.08).add(V(0,.007,0)),peak(.5+s*.355,1).add(V(0,.007,0))],.004)
}
rounded(shell,black,0,-.096,-.217,.108,.064,.019,.009)
for(let i=-3;i<=3;i++)rounded(shell,steel,.012*i,-.096,-.228,.0025,.041,.003,.001).rotation.z=-i*.095
function lensPoint(u,v,d=0){
 let a=(2*u-1),t=a*(1.087-.064*(2*v-1)**4),corner=abs(a)**8
 let y=.002+.109*(v-.5)*(1-.27*corner)+.029*exp(-a*a*48)*(1-v)**2+.005*a*a
 return V(.164*sin(t),y,-.018-(.181+d)*cos(t)+.014*(2*v-1)**2)
}
const goggles=mesh(head,sheet(60,22,lensPoint),glass)
for(let v of [0,1])for(let [r,m,d] of [[.018,black,-.013],[.008,red,-.001],[.004,deep,.005]]){
 tube(shell,m,Array.from({length:41},(_,i)=>lensPoint(i/40,v,d)),r,10,66)
}
for(let u of [0,1]){
 tube(shell,red,[lensPoint(u,0),lensPoint(u,.5),lensPoint(u,1)],.012)
 let a=lensPoint(u,.5,.009);sphere(shell,alloy,...a,.004)
}
const wetBeads=mat(0x66432a,150,0xffffff,{transparent:true,opacity:.63})
let dr=rng(9)
for(let i=0;i<303;i++){
 let x=dr(),y=dr(),pt=lensPoint(x,y,.00078),r=.00032+.0016*dr()**4
 sphere(shell,wetBeads,...pt,r,r*1.32,r,6)
}
weld(shell)
// Articulated racing kit. Sections are cut through measured joint positions.
function segment(p,rows,cols,detail=24){
 for(let i=1;i<rows.length;i++){
  let [u,w,d]=rows[i-1],[v,w2,d2]=rows[i]
  hull(p,cols[i-1],[[u,0,0,w,d],[v,0,0,w2,d2]],detail,.88)
 }
}
hull(body,cloth,[[-.1,0,.0,.098,.083],[0,0,0,.167,.127],[.154,0,-.029,.156,.115],[.287,0,-.064,.202,.126],[.4,0,-.1,.228,.126],[.46,0,-.108,.197,.109],[.498,0,-.112,.092,.076]],32,.83)
hull(body,suit,[[.232,0,-.054,.193,.126],[.38,0,-.096,.229,.134],[.432,0,-.1,.231,.124],[.479,0,-.112,.19,.094],[.5,0,-.12,.099,.087]],32,.83)
hull(body,black,[[.402,0,-.097,.086,.086],[.579,0,-.135,.081,.081]],28)
rounded(body,leather,0,.3,.059,.292,.362,.075,.036).rotation.x=-.25
rounded(body,deep,0,.32,.091,.231,.305,.056,.028).rotation.x=-.25
label(body,numberW,0,.322,.124,.203,.139,0,-.25)
label(body,brand,0,.423,.097,.17,.052,0,-.25)
for(let s of both){
 tube(body,black,[V(s*.092,.146,.077),V(s*.156,.364,.018),V(s*.148,.485,-.067),V(s*.149,.46,-.183),V(s*.151,.356,-.222),V(s*.092,.202,-.179)],.022)
 for(let i=0;i<3;i++)tube(body,i==0?white:suit,[V(s*.149,.135-i*.024,.021),V(s*.159,.182-i*.023,-.076),V(s*.111,.21-i*.02,-.157)],.008)
}
label(body,brand,0,.327,-.224,.233,.085,PI,-.244)
weld(body)
for(let s of both){
 let up=group(rider),low=group(rider),glove=group(steer,s*.346,1.175,-.331)
 segment(up,[[0,.079,.083],[.15,.088,.091],[.27,.078,.088],[.35,.075,.08],[.43,.076,.073],[.58,.069,.072],[.63,.07,.074],[.72,.068,.07],[.81,.059,.067],[1,.058,.058]],[suit,suit,bone,deep,suit,bone,suit,cloth,cloth])
 sphere(up,suit,0,.034,0,.082,.114,.083)
 sphere(up,cloth,0,.986,0,.059,.161,.059)
 segment(low,[[0,.061,.062],[.1,.068,.068],[.24,.072,.073],[.37,.068,.071],[.39,.069,.07],[.62,.058,.061],[.68,.058,.057],[.74,.054,.053],[.89,.044,.046],[1,.042,.04]],[cloth,leather,deep,white,suit,suit,white,leather,black])
 for(let j=0;j<3;j++)sphere(low,iron,0,.16+j*.081,.052,.053,.047,.026)
 sphere(glove,black,0,.013,0,.058,.048,.063)
 rounded(glove,suit,0,.041,-.012,.099,.038,.082,.019)
 for(let j=0;j<4;j++){
  let x=(j-1.5)*.024
  tube(glove,leather,[V(x,.034,-.031),V(x,.012,-.064),V(x,-.026,-.051),V(x,-.032,-.02)],.011)
  rounded(glove,iron,x,.048,-.041,.021,.022,.03,.009)
 }
 sphere(glove,black,-s*.042,-.011,.018,.024,.034,.048)
 label(glove,brand,0,.061,0,.079,.035,0,-PI/2)
 arms.push({s,up:weld(up),low:weld(low),glove:weld(glove)})
 let thigh=group(rider),shin=group(rider),boot=group(rider,s*.172,.452,.055)
 segment(thigh,[[0,.102,.104],[.18,.1,.103],[.4,.093,.101],[.56,.089,.096],[.66,.086,.094],[.76,.082,.083],[1,.069,.074]],[cloth,cloth,deep,suit,bone,leather])
 sphere(thigh,cloth,0,.016,0,.1,.238,.101)
 sphere(thigh,leather,0,.985,0,.075,.175,.071)
 segment(shin,[[0,.069,.072],[.14,.073,.08],[.23,.071,.078],[.26,.072,.076],[.41,.075,.078],[.55,.071,.071],[.7,.063,.065],[.87,.055,.061],[1,.056,.054]],[leather,black,suit,bone,white,bone,bone,black])
 for(let j=0;j<3;j++){rounded(shin,black,s*.059,.35+j*.174,0,.029,.059,.136,.012);rounded(shin,steel,s*.075,.35+j*.174,-.02,.012,.044,.067,.005)}
 rounded(boot,black,0,.004,-.052,.123,.039,.279,.017)
 rounded(boot,white,0,.047,-.049,.12,.087,.265,.041)
 rounded(boot,leather,0,.036,-.143,.125,.062,.098,.031)
 rounded(boot,black,0,.088,.013,.117,.116,.138,.04)
 legs.push({s,thigh:weld(thigh),shin:weld(shin),boot:weld(boot)})
}
function fit(o,a,b){let ab=b.clone().sub(a);o.position.copy(a);o.scale.y=ab.length();o.quaternion.setFromUnitVectors(yAxis,ab.normalize())}

