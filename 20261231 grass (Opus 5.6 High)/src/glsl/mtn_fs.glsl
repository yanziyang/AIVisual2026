// Mountains: meadow, forest, scree, rock and snow by height, slope and hollow
in vec3 vP;layout(location=0)out vec4 o;uniform sampler2D tMt;uniform float uClip,uSnowL;uniform vec3 uGc0,uGc1;
void main(){if(vP.y<uClip)discard;vec3 v=normalize(uCam-vP);vec4 m=texture(tMt,vP.xz/14000.+.5);vec2 s=m.yz;float n1=texture(tN,vP*.0021).r,n2=texture(tN,vP*.011).r,n3=texture(tN,vP*.05).b,n4=texture(tN,vP*.19).r;
 vec3 n=normalize(vec3(s.x,1.,s.y));float st=1.-n.y;vec3 bump=vec3(texture(tN,vP*.013+.3).r-n2,0.,texture(tN,vP*.013+.7).r-n2)+.6*vec3(n3-.5,0.,n4-.5);
 float y=vP.y;vec3 grass=mix(uGc0,uGc1,n1)*.8,wood=mix(vec3(.010,.022,.010),vec3(.026,.042,.016),n3),rock=mix(vec3(.115,.105,.098),vec3(.27,.25,.225),n3*.6+n2*.4);rock*=.72+.5*smoothstep(.35,.65,texture(tN,vec3(vP.xz*.004,y*.030)).r);
 float tl=430.+240.*(n1-.5)*2.-260.*st,w=smoothstep(tl+70.,tl-50.,y+110.*(n2-.5))*smoothstep(.36,.50,n1*.45+n2*.35+.28*smoothstep(20.,140.,y));vec3 a=mix(grass,wood,w);float rk=smoothstep(.26,.44,st+.18*(n2-.5))*(1.-.65*w);rk=max(rk,smoothstep(tl+30.,tl+240.,y));a=mix(a,rock,rk);
 float sn=smoothstep(uSnowL-120.,uSnowL+160.,y+260.*(n2-.5)+170.*(m.a-.5))*smoothstep(.62,.38,st);a=mix(a,vec3(.80,.83,.90),sn);n=normalize(n+bump*(.55*rk*(1.-.7*sn)+.55*w+.05));
 float nl=max(dot(n,uSun),0.),ao=mix(.45,1.,smoothstep(.25,.7,m.a));float sh=1.;{vec3 q=vP;for(int i=1;i<9;i++){q=vP+uSun*float(i*i)*22.;float hh=textureLod(tMt,q.xz/14000.+.5,1.).r+10.;sh=min(sh,1.-smoothstep(-8.,30.,hh-q.y));}}
 vec3 c=a*(uSunC*nl*sh*cloudSh(vP)+mix(uGnd*.6,uSkyA,n.y*.5+.5)*(uFill+uAmb*.75)*ao);o=vec4(c,1.);}
