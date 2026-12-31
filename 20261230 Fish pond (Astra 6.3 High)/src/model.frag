in vec3 P,N,C,V;
layout(location=0)out vec4 frag;
uniform sampler2DShadow shade;
uniform sampler2D under;
uniform int mode;
const vec2 disk[12]=vec2[12](vec2(.17,.06),vec2(-.26,.24),vec2(.04,-.47),vec2(.33,.43),vec2(-.62,-.11),vec2(.57,-.36),vec2(-.19,.73),vec2(-.36,-.69),vec2(.81,.29),vec2(-.84,.36),vec2(.4,-.87),vec2(.32,.88));
float shadow(vec3 p,float diff){
    vec3 q=(sunVP*vec4(p,1.)).xyz*.5+.5;
    q.z-=.00013+.00044*(1.-diff);
    float sh=0.;
    for(int i=0;i<12;i++){
        sh+=texture(shade,q+vec3(disk[i]*(.00095+.0017*max(0.,-p.z*4.)),0.));
    }
    return sh/12.;
}
float cells(vec2 uv){
    vec2 i=floor(uv);
    float a=5.,b=5.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 g=vec2(x,y);
        vec2 z=g+.74*textureLod(field,vec3((i+g+.5)/96.,.22),0.).rg-fract(uv);
        float k=dot(z,z);b=min(b,max(k,a));a=min(a,k);
    }
    return sqrt(b)-sqrt(a);
}
void main(){
    if(mode==1&&P.z<-.0001)discard;
    vec3 E=normalize(eye-P);
    vec3 n=normalize(N);
    if(dot(n,E)<0.)n=-n;
    vec3 c=C;
    float spec=.05,shine=42.,ao=1.,trans=0.;
    int m=int(V.x+.5);
    if(mode==3&&m!=18)discard;
    if(mode==0&&m==18)discard;
    vec2 uv=V.yz;
    float u=uv.x,v=uv.y;
    if(m==1||m==2||m==3){
        float s=m==2?1.8:1.;
        float coarse=fb(P*13.*s);
        float grit=fb(P*194.*s);
        float fine=noiseVal(P*770.);
        vec3 grain=texture(field,P*2.12*s).rgb-.5;
        c*=.43+.53*coarse+.39*grit+.17*fine;
        c+=vec3(.19,.152,.11)*(noiseVal(P*36.)-.52);
        if(m==1){
            c*=.65+.56*grit+.16*fine;
            c+=.18*smoothstep(.615,.71,fb(P*38.)+.14*(grit-.5));
            c*=1.-.63*smoothstep(.66,.78,grit);
            float lich=smoothstep(.575,.71,fb(8.*P)+.42*(grit-.5));
            c=mix(c,c*vec3(.5,.65,.2),lich);
            c*=.64+.36*smoothstep(.001,.046,P.z+.016*(grit-.5));
            n=normalize(n+.44*grain+.125*(texture(field,P*.42).rgb-.5));
        }else if(m==2){
            c*=.83+.24*grit;
            c+=.084*bell((coarse+.27*P.z-.655)*118.);
            n=normalize(n+.094*grain);
            ao=.25+.75*smoothstep(-.245,-.191,P.z);
            shine=53.;spec=.077;
        }else{
            c*=.71+.66*grit;spec=.012;
            n=normalize(n+.58*grain);
        }
    }else if(m==4||m==5){
        float a=v*6.283185;
        vec3 p=vec3(37.*cos(a),37.*sin(a),u*6.);
        float fiber=noiseVal(p)+.51*noiseVal(p*5.);
        float ring=mod(u+.132,.39);
        c*=.57+.36*fiber+.19*fb(P*144.);
        c*=1.-.56*bell((ring-.053)*539.);
        c+=.082*bell((ring-.041)*312.);
        if(m==5)c*=.89+.07*sin(39.*u)+.21*noiseVal(P*945.);
        if(m==4&&C.r<.4)ao=.075+.66*exp(-47.*u);
        c*=.78+.22*smoothstep(0.,.084,u);
        n=normalize(n+.051*(textureLod(field,p/96.,0.).rgb-.5));
        spec=.144;shine=78.;
    }else if(m>=6&&m<=8){
        float vein=bell(v*31.)+.43*bell(sin(39.*u-abs(v)*2.7)*4.);
        float g=fb(P*118.);
        c*=.68+.39*u+.25*g+.21*vein;
        if(m==7){
            c+=vec3(.18,.19,.072)*(vein*.74+u*.3);c*=.784+.19*u;
            c*=.89+.25*g;
        }
        trans=.47;spec=.064;shine=76.;
        if(m==8){ao=.56+.44*u;spec=.018;}
    }else if(m>=10&&m<=13){
        float a=v*6.283185;
        vec3 f=vec3(u*8.,cos(a),sin(a))+vec3(12.8*float(m),0.,0.);
        float k=fb(f*1.52)+.22*(fb(f*6.)-.5);
        vec3 red=vec3(1.13,.19,.018)*(.91+.13*noiseVal(f*2.7));
        vec3 black=vec3(.073,.082,.078);
        if(m==10){
            c=mix(c,red,smoothstep(.492,.522,k+.19*bell((u-.11)*14.)-.15*bell((u-.218)*29.)));
        }else if(m==11){
            c=mix(vec3(1.17,.347,.029),c,smoothstep(.52,.557,k));
            c=mix(c,black,smoothstep(.562,.592,fb(f*2.1+11.)));
        }else if(m==12){
            c=mix(vec3(1.21,.55,.032),vec3(1.24,.931,.45),k);
        }else{
            c=mix(c,red,smoothstep(.534,.563,k));c=mix(c,black,smoothstep(.495,.522,fb(f*1.1+52.)));
        }
        vec2 tile=vec2(u*38.,v*24.);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 z=fract(tile)-.5;
        float scale=smoothstep(.15,.25,u)*(1.-smoothstep(.71,.8,u));
        float rim=bell((length(z*vec2(.83,1.))-.45)*11.);
        c*=1.-scale*(.206*rim+.088*z.x);
        c*=1.-.19*bell((u-.183+.048*abs(cos(a)))*164.)*(1.-abs(cos(a)));
        spec=.185+scale*.16*rim;shine=67.;
        n=normalize(n+.11*scale*z.x*vec3(1.,.34,0.));
    }else if(m==14){
        c=mix(c,vec3(.98,.875,.69),.26+.3*u);
        c*=.784+.097*sin(138.*v+u)+.067*sin(268.*v)+.15*pow(u,4.);
        spec=.15;trans=.21;
    }else if(m==15){spec=.68;shine=135.;}
    else if(m==16){frag=vec4(3.,2.7,2.3,1./gl_FragCoord.w);return;}
    else if(m==17){
        c*=.86+.32*noiseVal(P*1128.);
        c+=vec3(.017,.088,.145)*pow(1.-sat(dot(n,E)),.9);
        spec=.43;shine=132.;
    }else if(m==18){
        float veins=bell(sin(18.*v+2.*sin(u*7.))*5.);
        float crossbars=bell(sin(89.*u+v*.64)*3.);
        float density=max(max(veins*.65,crossbars*.51),smoothstep(.89,.97,abs(v)));
        vec3 color=textureLod(under,gl_FragCoord.xy/size,0.).rgb;
        vec3 iridescence=.48+.48*cos(vec3(2.2,4.2,6.2)+7.*dot(n,E)+v*.34+u*.88);
        vec3 glint=vec3(.78,.93,1.)*pow(sat(dot(n,normalize(E+sun))),31.)*.77;
        color=mix(color,vec3(.035,.069,.071),density*.81)+.123*iridescence+glint;
        frag=vec4(color,1./gl_FragCoord.w);
        return;
    }
    float diff=max(0.,dot(n,sun));
    vec2 proj=P.xy-P.z*sun.xy/sun.z;
    float tree=fb(vec3(proj*2.61+vec2(.03,.016)*time,4.35));
    float wind=fb(vec3(proj*10.72,8.+.17*time));
    float canopy=smoothstep(.37,.534,tree+.5*(wind-.5)+.17*exp(-2.9*dot(proj,proj)));
    float sh=shadow(P,diff)*(.048+.952*canopy);
    float caustic=1.;
    if(P.z<0.){
        vec2 q=proj*8.+.48*vec2(sin(P.y*22.+time*1.4),cos(P.x*17.-time*1.6))+.19*time;
        q+=.17*vec2(sin(2.1*q.y+time),cos(3.2*q.x-time));
        float line=cells(q);
        float r=length(P.xy-drip.xy);
        caustic=.82+.54*bell(line*15.)+.21*bell(line*31.);
        caustic+=.24*sin(r*95.-age*39.)*bell((r-age*.41)/.18);
        ao*=.29+.71*smoothstep(0.,.142,min(.752-abs(P.x),.682-abs(P.y)));
    }
    vec3 env=mix(vec3(.087,.104,.093),vec3(.295,.373,.454),sat(.58+.46*n.z))*mix(1.,.64,dusk);
    vec3 albedo=c*c;
    float rim=pow(1.-sat(dot(n,E)),4.);
    vec3 halfv=normalize(sun+E);
    float highlight=pow(sat(dot(halfv,n)),shine)*spec;
    vec3 direct=lightcol()*sh*caustic;
    vec3 col=albedo*(env*ao+direct*(diff+trans*max(0.,-dot(n,sun))))+direct*highlight+env*rim*spec*2.;
    float depth=max(0.,-P.z);
    vec3 absorption=exp(-vec3(2.66,1.75,1.32)*depth);
    col=col*absorption+vec3(.011,.073,.069)*(1.-absorption);
    frag=vec4(col,1./gl_FragCoord.w);
}
