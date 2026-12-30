in vec3 P,N,C,L;
in vec2 U;
flat in float M;
out vec4 frag;
vec3 environment(vec3 r,float bias){
    vec3 a=abs(r);vec2 uv;float idx;
    if(a.x>a.y&&a.x>a.z){idx=r.x>0.?0.:1.;uv=vec2(r.x>0.?r.z:-r.z,r.y)/a.x;}
    else if(a.y>a.z){idx=r.y>0.?2.:3.;uv=vec2(r.x,r.y>0.?r.z:-r.z)/a.y;}
    else {idx=r.z>0.?4.:5.;uv=vec2(r.z>0.?-r.x:r.x,r.y)/a.z;}
    uv=clamp(uv*.5+.5,vec2(.004),vec2(.996));
    return textureLod(envMap,(uv+vec2(mod(idx,3.),floor(idx/3.)))/vec2(3,2),bias).rgb;
}
vec3 road(vec3 v,bool water){
    vec2 a=P.xz;
    vec3 b=texture(noiseTex,a*.16).rgb;
    vec2 uv=gl_FragCoord.xy/res;
    float puddles=smoothstep(.32,.64,texture(noiseTex,a*.082).r);
    float grit=(b.b-.5)*.002+(b.r-.5)*.006;
    vec2 o=vec2(grit,(grit+(texture(noiseTex,a*.8).r-.5)*.013)*(1.4-puddles));
    if(water){
        vec2 st=a*vec2(.021,.09);
        o=vec2(texture(noiseTex,st+tm*.021).r-.5,texture(noiseTex,st.yx-tm*.038).r-.5)*vec2(.034,.097)+o*1.9;
    }
    vec3 r=textureLod(mirrorTex,clamp(uv+o,.001,.999),water?1.1:1.8-1.63*puddles).rgb;
    float dash=step(.45,fract(a.y*.135));float lane=1.-smoothstep(.055,.08,abs(abs(a.x)-4.8));
    float line=1.-smoothstep(.005,.02,min(abs(fract(a.x*.25)-.5),abs(fract(a.y*.25)-.5)));
    if(zone==6)lane=max(lane,dash*(1.-smoothstep(.04,.095,abs(a.x))));vec3 c=mix(vec3(.021,.028,.033),vec3(.17,.122,.058),lane)*(1.-line*.85);
    float fr=pow(1.-abs(v.y),3.);
    if(water)c=vec3(.015,.041,.049);
    c+=r*(.13+.42*fr+.22*puddles);
    vec3 q=P-car;
    if(length(q.xz)<14.){
        c*=.26+.74*smoothstep(0.,2.45,length(q.xz*vec2(1,.58)));
        float d=length(abs(q.xz)-vec2(.79,1.67));
        c+=vec3(.064,.3,.436)*exp(-d*1.73)*exp(-abs(q.y)*.41);
        c+=vec3(.61,.021,.008)*exp(-length(q.xz-vec2(0,2.7))*1.52);
    }
    return c*(.74+.36*b.b);
}
void main(){
    if(passID==1&&P.y<ground-.003)discard;
    float dist=length(P-eye);
    vec3 v=(P-eye)/dist,n=normalize(N);if(dot(n,v)>0.)n=-n;
    int m=int(M+.001); vec3 c=C;
    if(m==4||m==5)c=road(v,m==5);
    else if(m==3){
        float ix=floor(fract(M)*32.+.5);
        c=texture(signs,(vec2(mod(ix,8.),floor(ix/8.))+vec2(U.x,1.-U.y))/vec2(8,3)).rgb;
        c=pow(c,vec3(1.55))*2.95*(.91+.09*sin(U.y*1130.));
    }else if(m==2||m==9||m==10||m==14){
        if(m==9)c*=vec3(.51,4.6,2.1)*smoothstep(.22,1.18,tm);
        if(m==10)c*=(.026+smoothstep(2.,5.,tm)*(.61+boost*1.42))*(.38+.015*sin(52.*tm));
        if(m==14)c*=.09+.91*smoothstep(.71,.92,sin(5.*tm+P.z));
    }else if(m==11){
        float edge=pow(1.-abs(dot(v,n)),2.);
        float grid=.78+.22*sin(48.*L.y+6.*tm);
        c=c*(.56+.33*n.y+.19*n.z)*grid+vec3(.24,.78,1.)*edge;
    }else if(m==6||m==7||m==8){
        vec3 an=abs(n); vec2 a=L.xz+.58*L.yy;
        vec3 t=texture(noiseTex,a*.72).rgb;
        float bump=wet*(.032*t.g+.003*t.b);
        vec2 db=vec2(texture(noiseTex,a*.72+vec2(.001,0)).g,texture(noiseTex,a*.72+vec2(0,.001)).g)-t.g;
        n=normalize(n+vec3(db.x,.6*db.y,db.y)*wet*.18+(t.b-.5)*.009);
        vec3 r=reflect(v,n);
        float f=pow(1.-sat(-dot(v,n)),3.);
        float rough=m==7?.28:(m==6?.63:1.58);
        vec3 spec=environment(r,rough+bump*9.);
        float ld=max(0.,dot(n,sun));
        float glint=pow(max(0.,dot(r,sun)),530.);
        vec3 amb=vec3(.075,.127,.19)+vec3(.38,.46,.53)*max(n.y,0.)+day*(vec3(.27)+amber*1.7*ld);
        c=C*amb*(.48+.52*t.r)+spec*(m==7?vec3(.105+.78*f):m==6?vec3(.19+.61*f):.085+C*.54+f*.14);
        c+=amber*day*glint*6.+vec3(.035,.075,.11)*f;
        c*=.57+.43*smoothstep(-.5,.27,L.y);c+=t.g*wet*(.009+spec*.19);
        if(m==7)c*=vec3(.63,.86,1.);
    }else{
        vec3 an=abs(n);vec2 a=an.y>.71?P.xz:vec2(an.z>.69?P.x:P.z,P.y);
        if(m==13)a=vec2(U.x*154.+P.y*.056,P.y*1.43);
        vec3 r=reflect(v,n);
        float panel=texture(panels,a/58.).r;
        float fres=pow(1.-sat(-dot(n,v)),3.);
        float ndl=sat(dot(n,sun));
        vec3 base=C*(.27+1.36*panel)*(.17+.29*n.y+.3*max(0.,n.x)+day*(.52+1.15*ndl*amber));
        base=max(base,C*.04);
        vec3 refl=mix(vec3(.024,.053,.074),vec3(.29,.44,.64),day)*(.65+.49*r.y);
        if(day>.01)refl+=amber*day*(.9*pow(sat(dot(r,sun)),9.)+4.*pow(sat(dot(r,sun)),140.));
        base*=mix(.34,1.,day);c=base+refl*(.104+fres*.32);
        if(m==1||m==13){
            vec3 w=texture(lights,a*vec2(.017,.014)+.41).rgb;
            c=c*.42+refl*(.117+fres*.41)+w*(.56+.41*panel);
            if(m==13){
                float band=1.-smoothstep(.025,.056,abs(fract(P.y*.307)-.5));
                float stripe=1.-smoothstep(.052,.085,abs(fract(U.x*58.)-.5));
                c=c*.46+refl*.104+w*w*.37*vec3(1.,.75,.44);
                c=mix(c,c*.32+.043*ndl,max(band,stripe)*.7);
            }
        }
        if(zone<4&&abs(P.y)<29.){
            float k=.5+.5*cos(P.z*.27);
            c+=.38*C*mix(vec3(.024,.21,.35),vec3(.54,.097,.032),k)*(.42+panel)*max(0.,1.-abs(P.y)*.043);
        }
    }
    frag=vec4(haze(c,v,dist,P),dist);
}
