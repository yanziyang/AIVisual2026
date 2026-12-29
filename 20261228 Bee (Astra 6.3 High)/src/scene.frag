#version 430
in vec3 P,N,C;
flat in int M;
in vec2 UV;
in float K;
layout(location=0)out vec4 frag;
uniform vec3 eye,light,pos;
uniform float time,world,splash;
uniform mat4 sunMat,refVP;
uniform sampler2DShadow depth;
uniform sampler2D refl,backplate;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 f=fract(p); f=f*f*(3.-2.*f);p=floor(p);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
vec3 sunlight=vec3(1.5,1.18,.746);
vec3 atmosphere(vec3 r){
    float s=sat(dot(r,light));
    return mix(vec3(.53,.68,.77),vec3(1.37,.83,.48),pow(s,4.))+vec3(1.,.6,.24)*pow(s,30.);
}
vec3 sky(vec3 r){
    float h=sat(r.y),s=sat(dot(light,r));
    vec3 c=mix(atmosphere(r),mix(vec3(.135,.483,.88),vec3(.035,.134,.38),h),smoothstep(.0,.79,h));
    vec2 a=2.2*r.xz/(.08+h)+time*.009;
    float cl=noise(a)*.6+.25*noise(a*2.5)+.1*noise(a*6.4)+.05*noise(a*13.);
    c=mix(c,vec3(1.13,1.06,.97)+vec3(1,.58,.24)*pow(s,7.),smoothstep(.5,.71,cl)*smoothstep(.01,.32,h));
    return c+vec3(1.,.68,.31)*(2.*pow(s,90.)+6.*pow(s,680.)+40.*smoothstep(.99958,.9997,s));
}
float visibility(vec3 x,vec3 n){
    vec3 u=(sunMat*vec4(x,1)).xyz*.5+.5;
    if(any(greaterThan(abs(u.xy-.5),vec2(.498))))return 1.;
    u.z-=.000048+.000144*(1.-sat(dot(n,light)));
    vec2 h=vec2(.00024,.00009);
    float v=texture(depth,u);
    v+=texture(depth,u+vec3(h,0))+texture(depth,u-vec3(h,0))+texture(depth,u+vec3(h.y,-h.x,0))+texture(depth,u-vec3(h.y,-h.x,0));
    return mix(v*.2,1.,smoothstep(.4,.498,max(abs(u.x-.5),abs(u.y-.5))));
}
vec3 env(vec3 r){
    float m=sat(dot(r,light));
    vec3 c=mix(vec3(.026,.041,.046),vec3(.48,.86,1.28),smoothstep(-.33,.5,r.y));
    return c+vec3(1,.58,.25)*(2.9*pow(m,34.)+33.*pow(m,550.));
}
void main(){
    vec3 v=normalize(eye-P),n=normalize(N),base=C;
    float d=distance(eye,P),alpha=1.,shine=.04,gloss=54.,trans=0.,occ=1.;
    vec3 add=vec3(0.);
    if((M==31||M==32)&&splash<=0.)discard;
    if(M==40||M==41){
        float rr=dot(UV,UV);if(rr>1.)discard;
        frag=vec4(C*(.83+.43*sin(K+time*4.))*(.66+4.*pow(sat(dot(-v,light)),5.)),(1.-rr*rr)*smoothstep(0.,1.4,d));return;
    }
    if(M==7||M==8||M>=20) n=faceforward(n,-v,n);
    vec3 ray=reflect(-v,n);
    float rim=1.-sat(dot(n,v));
    if(M==1){
        vec2 xy=UV*53.;xy.x+=.5*mod(floor(xy.y),2.);
        vec2 p=fract(xy)-.5;
        n=normalize(n+vec3(.063*p.x,.063*p.y,.017*p.x));
        base*=1.+.33*dot(p,p);shine=1.;gloss=370.;
        add+=env(reflect(-v,n))*(.083+.41*pow(rim,3.));
        add+=vec3(.47,.76,1.)*(.35*smoothstep(.14,.15,ray.y)*smoothstep(.5,.48,ray.y)*smoothstep(.5,.49,abs(ray.x+.07))+.23*exp(-sq(16.*(ray.y-.06))));
        add+=vec3(.92,.98,1.)*2.4*smoothstep(.989,.996,dot(ray,normalize(vec3(.54,.76,.27))));
    }
    if(M==2){shine=.008;gloss=10.;trans=.07;}
    if(M==3||M==4||M==5){shine=.22;add=env(ray)*(.027+.1*rim*rim);}
    if(M==6){base*=.49+.83*hash(floor(P.xy*292.));shine=.12;}
    if(M==7){
        base*=.28;alpha=.13+.35*rim;
        add=env(ray)*(.43+rim*rim)+(.5+.5*cos(vec3(0.,2.,4.)+UV.x*17.+UV.y*3.+rim*9.))*.39;
        shine=1.;gloss=120.;trans=.48;
    }
    if(M==8){alpha=.72;shine=.44;trans=.33;}
    if(M==10&&abs(n.y)<.1){
        vec2 st=vec2(dot(P,vec3(n.z,0.,-n.x)),P.y);
        vec2 b=st/vec2(1.32,1.79);
        vec2 cell=floor(b),uv=fract(b);
        float rnd=hash(cell+K),band=K<.5?.065:.19;
        vec3 r=ray;r.y+=.04*(rnd-.5)+.06*(uv.y-.5);
        vec3 glass=mix(vec3(.014,.037,.072),vec3(.098,.29,.44),smoothstep(-.52,.55,r.y));
        float other=hash(floor(vec2(atan(r.x,r.z)*11.+K,1.)));
        glass+=mix(vec3(.02,.046,.081),env(r)*.46,smoothstep(other*.54-.32,other*.54-.29,r.y));
        glass*=.42+.59*rnd;
        if(rnd>.91)glass+=vec3(1.,.58,.24)*(.44+2.*hash(cell));
        if(uv.x>band&&uv.y>.14&&uv.y<.94&&abs(uv.x-.54)>.014){
            base*=.024;add=glass;gloss=380.;shine=2.;
        }else {base*=.56+.44*smoothstep(.0,.1,uv.y);shine=.18;}
    }
    if(M==11){shine=.22;}
    if(M==12){base*=.74+.25*noise(P.xz*5.);if(abs(P.z)<.08|| (abs(fract(P.z/2.8)-.5)<.019&&fract(P.x*.18)<.47))base+=.45;}
    if(M==13){shine=.64;gloss=180.;add=env(ray)*(.048+.32*pow(rim,3.));if(C.r>1.3)add+=C; if(C.r<.015)add*=.32;}
    if(M==20||M==21){
        trans=.56;gloss=28.;shine=.13;occ=.19+.81*smoothstep(.0,4.,P.y);
        base*=.65+.34*UV.y+.12*cos(UV.x*34.)+.18*exp(-abs(UV.x)*32.);
    }
    if(M==22){
        trans=.58;shine=.09;gloss=43.;
        float t=UV.y,x=UV.x;
        float vein=.76+.084*cos(x*38.+sin(x*15.)*2.+t*6.)+.052*cos(x*86.+t*4.)+.063*cos(x*140.);
        base*=vein*(.53+.73*t);base=mix(base,base*.53+vec3(.31,.046,.003),1.-smoothstep(.03,.44,t));
        base+=vec3(.14,.09,.055)*t*t;occ=.63+.37*t;
    }
    if(M==23){trans=.21;shine=.12;base*=.75+.39*noise(P.xz*192.);}
    if(M==24){shine=.09;trans=.51;occ=.68;}
    if(M==25||M>=30){
        if(M==30){
            vec2 q=P.xz*4.+time*.66;
            n=normalize(n+vec3(noise(q)-.5,0,noise(q+9.)-.5)*.083);ray=reflect(-v,n);
            vec4 pr=refVP*vec4(P,1.);vec2 u=pr.xy/pr.w*.5+.5+n.xz*.046;
            vec3 glint=texture(refl,clamp(u,0.,1.)).rgb;
            float f=.17+.74*pow(1.-sat(dot(v,n)),2.4);
            float caustics=pow(sat(1.-abs(noise(q*.48)+noise(q*.65+12.)-1.)*4.),3.);
            float rd=length(P.xz+vec2(time>=24.?14.:0.,0.));
            base=vec3(.013,.196,.21)*(.53+.28*caustics);
            add=glint*f+env(ray)*.056;
            if(splash>0.)add+=vec3(.46,.75,.84)*smoothstep(.37,.81,noise(P.xz*22.+time))*exp(-4.*abs(rd-2.95*splash));
            shine=4.;gloss=680.;
        }else{
            if(M==31){
                vec3 facet=normalize(cross(dFdx(P),dFdy(P)));
                n=normalize(facet*.68+n*.32+.19*vec3(sin(23.*P.y+5.*UV.x),cos(24.*UV.x+P.y*7.),sin(11.*P.x+9.*P.z)));
                ray=reflect(-v,n);rim=1.-sat(dot(n,v));
            }
            float lg=pow(sat(dot(ray,light)),151.);
            vec3 envcol=env(ray)+vec3(1.,.74,.41)*12.*lg;
            float f=.038+.92*pow(rim,3.);
            vec2 screen=gl_FragCoord.xy/(2.*vec2(textureSize(backplate,0)));
            vec2 bent=screen+vec2(-n.x,n.y)*(.082+.11*rim);
            vec3 glass;
            if(M==25)glass=mix(vec3(.018,.15,.18),vec3(.41,.76,.85),smoothstep(-.4,.2,-n.y));
            else glass=texture(backplate,clamp(bent,0.,1.)).rgb;
            glass*=vec3(.59,.94,1.08)*(.57+.51*smoothstep(-.05,.02,-n.y));
            float caustic=pow(sat(dot(n,normalize(v-light))),26.);
            float white=pow(sat(dot(ray,normalize(vec3(.33,.68,.53)))),70.);
            float edge=pow(sat(dot(ray,normalize(vec3(-.52,.8,.64)))),175.);
            add=mix(glass,envcol,f)+vec3(.47,.85,1.)*(.48*caustic+.32*rim*rim)+vec3(1.,.97,.84)*(3.*white+5.*edge);
            if(M==31){
                float lip=smoothstep(.963,.995,UV.y);
                add+=lip*vec3(.27,.51,.59)*(.66+.5*sin(48.*UV.x));
                alpha=.69+.28*lip;
            }else alpha=.965;
            base=vec3(.004,.019,.027);
            shine=4.;gloss=250.;
        }
    }
    float vis=visibility(P,n);
    float nl=dot(n,light);
    vec3 fill=mix(vec3(.193,.124,.092),vec3(.42,.57,.82),.5+.5*n.y)+vec3(.105,.063,.034)*sat(dot(n,normalize(vec3(.7,.1,.6))));
    if(M<7&&M!=0)fill+=vec3(.21,.161,.115)*sat(dot(n,v));
    float spec=pow(sat(dot(n,normalize(light+v))),gloss)*shine;
    vec3 c=base*(fill*occ+sunlight*(sat(nl)+trans*sat(-nl))*vis)+add+spec*sunlight*vis*3.;
    if(M==2)c+=(.19*base+vec3(.12,.059,.022))*rim*rim+sunlight*(base*.5+vec3(.24,.12,.05))*vis*pow(rim,2.4)*(.37+2.6*pow(sat(dot(-v,light)),4.));
    if(M==7)c+=.7*pow(rim,3.);
    if(M==26)c=C;
    if((M==22||M==23)&&world==3.) c*=1.-.66*exp(-3.1*dot(P-pos,P-pos)+.57);
    float f=world==0.?.0061:.020;
    float fog=1.-exp(-max(0.,d-4.5)*f);
    if(M<9&&M!=0)fog*=.15;
    c=mix(c,atmosphere(-v),fog);
    frag=vec4(c,alpha);
}
