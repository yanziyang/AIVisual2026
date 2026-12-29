#version 330
in vec3 P,N,C,M,L;
uniform vec3 eye,sun,hero;
uniform sampler2DShadow shadow,harbor;
uniform mat4 farVP;
uniform sampler2D noiseTex;
uniform mat4 lightVP;
uniform float time;
layout(location=0) out vec4 color;
layout(location=1) out vec4 aux;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 q){return texture(noiseTex,q*(1./512.)).r;}
float sq(float x){return x*x;}
float fifth(float x){return x*sq(sq(x));}
void main(){
 if(P.z< -1.43)discard;
 vec3 n=normalize(N),v=normalize(eye-P),al=C;
 float rou=M.x,met=M.y;
 int id=int(M.z+.5);
 if(dot(n,v)<0.)n=-n;
 float d=length(eye-P);
 float micro=noise(L.xy*517.+L.z*vec2(154.,312.))-.5;
 vec2 uv=vec2(L.x+L.y*.24,L.z+L.y*.6);
 float fleck=noise(uv*109.);
 if(id==1){
    // short, combed marks in the plumage
    float hair=noise(vec2(uv.x*78.,(uv.y-.21*uv.x)*550.+4.*noise(uv*8.)));
    al*=.945+.076*hair+.04*fleck+.035*micro;
    n=normalize(n+.052*vec3(micro,fleck-.5,hair-.5));
 }
 if(id==2){
   al*=.94+.066*fleck+.056*noise(uv*38.);
   n=normalize(n+.047*vec3(micro,fleck-.5,0.));
 }
 if(id==3){
   vec2 st=vec2(L.x+L.y,L.z+.14*L.x);
   al*=.92+.12*noise(st*vec2(220.,45.))+.16*micro;
 }
 if(id==5)al*=1.+.156*micro;
 if(id==9){
   // quarter sawn cedar
   vec2 q=vec2(P.x+.155*P.z,P.y);
   q.x+=.011*noise(q*vec2(5.,1.4))+.004*sin(q.y*2.8+q.x);
   float grain=noise(q*vec2(172.,6.));
   al*=.66+.24*noise(q*vec2(31.,1.5))+.44*grain+.19*micro;
   n=normalize(n+vec3(.091*(grain-.5),.028*micro,.0));
 }
 if(id==10)al*=.805+.23*noise(uv*1.8)+.12*fleck+.16*micro;
 if(id==11){
   al*=.73+.35*noise(uv*8.)+.21*fleck;
   n=normalize(n+.27*vec3(fleck-.5,micro,noise(P.xy*17.)-.5));
 }
 float nv=max(.0001,dot(n,v)),nl=dot(n,sun);
 vec3 H=normalize(v+sun);
 vec3 sc=(lightVP*vec4(P+n*.0035,1.)).xyz*.5+.5;
 float sh=1.;
 float fade=smoothstep(.385,.499,max(abs(sc.x-.5),abs(sc.y-.5)));
 if(fade<1.){
    sh=mix(texture(shadow,sc-vec3(.0,.0,.000048)),1.,fade);
 }
 if(fade>.0){
    vec3 hsc=(farVP*vec4(P+n*.064,1.)).xyz*.5+.5;
    if(all(lessThan(abs(hsc.xy-.5),vec2(.497))))sh-=fade*(1.-texture(harbor,hsc-vec3(.0,.0,.000123)))*.86;
 }
 float sky=n.z*.5+.5;
 float hh=sat((P.z-hero.z)*.49);
 vec3 amb=mix(vec3(.275,.149,.131),vec3(.287,.416,.672),sky)*(.71+.29*hh);
 amb+=vec3(.28,.186,.131)*max(0.,dot(n,vec3(.53,-.82,.19)));
 amb+=vec3(.074,.108,.139)*max(0.,dot(n,vec3(-.66,.68,-.06)));
 float wrap=(id==1||id==2||id==11)?.239:.042;
 float key=max(0.,(nl+wrap)/(1.+wrap));
 vec3 direct=vec3(2.16,1.577,.973)*sh;
 vec3 diff=al*(amb+direct*key);
 float fres=fifth(1.-nv);
 if(id==2||id==1){
    diff+=vec3(1.,.591,.23)*al*(.33*pow(sat(-dot(v,sun)),3.)+.176)*sh*(.37+fres)*sat(1.-nl);
    diff+=vec3(.116,.094,.084)*al;
 }
 vec3 f0=mix(vec3(.038),al,met);
 vec3 F=f0+(1.-f0)*fifth(1.-sat(dot(v,H)));
 float r2=max(.0016,sq(sq(rou)));
 float m=sat(dot(n,H)),a=sq(m)*(r2-1.)+1.;
 float k=sq(rou+1.)*.125;
 vec3 spec=F*(r2/sq(a))*.25*max(0.,nl)/((nv*(1.-k)+k)*(max(0.,nl)*(1.-k)+k))*direct;
 vec3 R=reflect(-v,n);
 vec3 env=mix(vec3(.22,.124,.077),vec3(.094,.217,.295),smoothstep(-.68,-.09,R.z));
 env=mix(env,vec3(1.,1.26,1.49),smoothstep(-.08,.07+rou*.17,R.z));
 env=mix(env,vec3(.138,.345,.655),smoothstep(.04,.94,R.z));
 env+=vec3(1.,.88,.73)*2.6*pow(max(0.,dot(R,normalize(vec3(.32,-.73,.48)))),7./(rou+.06));
 env+=(1.-smoothstep(.0,.05+rou*.35,abs(R.z+.12)))*vec3(1.,.65,.34)*.84;
 vec3 reflected=env*mix(f0,vec3(1.),fres*(1.-rou))*(1.-rou*.68);
 vec3 outc=diff*(1.-met*.89)+reflected+min(spec,vec3(7.5));
 if(id==1||id==3)outc+=vec3(.58,.421,.29)*pow(1.-nv,3.)*sh;
 if(id==6)outc=outc*.8+al*.167;
 if(id==4)outc+=al*.55;
 if(id==8)outc=al*3.;
 if(id==11)outc+=al*.22*max(0.,-nl);
 // proximity below the frame
 vec3 pp=P-hero;
 if(id==9){
    float occ=exp(-sq(pp.y*2.)-.92*sq(pp.x))*.28;
    occ+=exp(-sq(pp.y*12.)-sq((abs(pp.x)-.93)*4.8))*.72;
    outc*=1.-occ;
 }
 float fog=1.-exp(-max(0.,d-5.)*.0056);
 color=vec4(mix(outc,vec3(.714,.986,1.321),fog),1.);
 aux=vec4(n,d);
}
