in vec3 P,N,C;
in vec2 uv;
out vec4 frag;
vec3 water(vec3 d,float sh){
 vec2 p=P.xz;
 vec2 w=texture(randTex,p*vec2(.018,.057)+vec2(.001,t*.007)).rg-.5;
 w+=texture(randTex,p*vec2(.042,.113)-vec2(.002*t,.01*t)).rg*.51-.255;
 w+=texture(randTex,p*.005+vec2(.0003*t,.001*t)).rg*1.8-.9;
 float d0=length(P-eye);
 vec2 bp=P.xz-boat.xz;
 float wake=length(bp-vec2(.0,3.2));
 float a=sin(22.*wake-7.*t)*exp(-.57*wake);
 w+=a*.48*normalize(bp);
 vec3 n=normalize(vec3(w.x*.115,1.,w.y*.095));
 vec3 r=reflect(d,n);
 float f=.22+.74*pow(1.-sat(dot(n,-d)),3.);
 vec2 st=gl_FragCoord.xy*px;
 vec3 ref=texture(mirrorTex,clamp(st+w*vec2(.021,.059)*min(1.,7./d0),.002,.998)).rgb;
 vec3 bed=vec3(.007,.097,.088)*(.5+.66*noise(p*4.)+.28*noise(p*23.));
 bed*=.55+.86*sh;
 float spec=pow(sat(dot(r,normalize(vec3(-.27,.32,1.)))),455.);
 return mix(bed,ref,f)+gold*spec*sh*16.;
}
void main(){
 if(passId==1&&P.y<-.002)discard;
 vec3 c=C;
 vec3 n=normalize(N);vec3 d=normalize(P-eye);
 if(dot(n,d)>0.)n=-n;
 float leaf=0.;float ambient=.30;
 if((kind>=10&&kind<20)||kind==25){
    vec4 v=texture(surface,uv,-.24);
    if(v.a<.41)discard;
    if(passId==2 && (kind==10||kind==16||kind==12) && v.r>v.g*1.03 && fract(dot(floor(P.xz*5.),vec2(.723,.341)))>.50) discard;
    c*=v.rgb;
    leaf=1.;
    float under=smoothstep(.02,.72,uv.y);
    if(kind==11||kind==16||kind==10||kind==13)c*=.49+.56*under;
    if(kind==10||kind==16||kind==12)c*=vec3(1.04,1.01,.99);
    if(kind==15||kind==14||kind==17||kind==18||kind==25)ambient=.48;
 }else if(kind==6||kind==26){
    if(length((uv-.5)*vec2(2.2,1.9))>1.-.24*exp(-abs(uv.x-.5)*21.)*uv.y)discard;
    leaf=1.;ambient=.85;
 }else if(kind==7){
    if(length(uv-.5)>.45)discard;
    frag=vec4(vec3(1.,.88,.58)*(.46+.39*cos(t*2.+P.x*61.)),1.);return;
 }else if(kind==8){
    float a=(uv.x-.5)*2.,b=abs(a);
    float fl=.56*sin(t*5.8+P.z*.86);
    float k=.46+.34*sin(b*2.8)+b*fl;
    if(abs(uv.y-k)>.063*(1.-b*b))discard;
    c=vec3(.119,.124,.1);
 }else if(kind==9){
    if(abs(uv.x-.5)>.5*(1.-uv.y))discard;
    c=vec3(.59,.72,.24)*(.31+.69*uv.y);leaf=1.;
 }else if(kind==0){
    vec3 w=pow(abs(n),vec3(4));w/=max(dot(w,vec3(1)),.001);
    vec3 f=P*.31;
    c*=texture(rock,f.zy).rgb*w.x+texture(rock,f.xz).rgb*w.y+texture(rock,f.xy).rgb*w.z;
    float moss=smoothstep(.38,.94,n.y+.74*(noise(P.xz*6.)-.36))*(1.-cave(P));
    c*=mix(vec3(1),vec3(.75,1.12,.53),moss);
    c*=.48+.52*smoothstep(0.,.41,P.y);
 }else if(kind==3){
    c*=texture(rock,uv.yx).rgb*1.43;
 }else if(kind==2){
    c=texture(earth,uv).rgb;
    float a=noise(P.xz*.89);
    c*=.69+.52*a;
    vec2 contact=(P.xz-vec2(.23,103.2))*vec2(1.,4.8);
    c*=.24+.76*smoothstep(.36,1.1,length(contact));
    float verge=smoothstep(.5,.98,abs(P.x-1.4*sin((P.z-63.)*.2))+.17*noise(P.xz*13.));
    if(P.z>82. && P.y<.29)c*=mix(vec3(1),vec3(.66,.83,.4),verge);
    float under=1.-smoothstep(38.,43.,P.z);
    c*=mix(vec3(1),vec3(.46,.79,.31),under);
    c*=mix(vec3(1),vec3(.63,.77,.84),cave(P));
    if(P.y<.03)c*=.55;
 }else if(kind==4||kind==24){
    c*=.67+.16*cos(uv.y*482.+uv.x*315.)+.14*noise(uv*270.);
 }else if(kind==1||kind==21){
    c*=texture(timber,uv).rgb*1.32;
 }
 if(passId==2){frag=vec4(1);return;}
 float sh=shadow(P+.035*n);
 if(kind==5){
    frag=vec4(haze(water(d,sh),P),1);return;
 }
 float co=cave(P);
 vec3 indirect=vec3(.71,.846,1.05)*ambient*(.66+.37*max(n.y,0.));
 float l=mix(max(dot(n,sun),.0),.72,leaf);
 vec3 direct=vec3(1.,.83,.58)*l*sh*1.28;
 if(kind==10||kind==16||kind==12)direct*=1.14;
 if(kind==0||kind==2){
    float s=pow(sat(dot(reflect(d,n),sun)),24.);
    direct+=sh*s*.15;
    indirect+=vec3(.17,.23,.22)*smoothstep(39.,44.,P.z)*(1.-smoothstep(44.,47.,P.z));
 }
 if(kind==21||kind==24)indirect+=vec3(.061,.052,.046);
 vec3 illum=mix(indirect+direct,vec3(.031,.065,.086)*(.69+.6*n.y)+.12*vec3(.44,.76,.89)*pow(sat(n.z),2.),co);
 if(kind==21||kind==24){
    vec3 l=P-boat;l.xz=rot(heading)*l.xz;
    float ropeAO=smoothstep(.147,.26,length(l.xz-vec2(.01,2.52)));
    illum*=mix(.24,1.,max(ropeAO,smoothstep(.69,.71,l.y)));
    illum*=.4+.56*smoothstep(.34,.85,l.y);
 }
 if(kind==0&&P.z>43.&&P.z<64.){
    float dapple=noise(P.zy*1.41)+.38*noise(P.xz*6.);
    illum+=vec3(.038,.078,.092)*dapple*sq(sat(dot(n,normalize(vec3(-P.x,.02,1.)))));
 }
 c=c*c*illum;
 frag=vec4(haze(c,P),1.);
}
