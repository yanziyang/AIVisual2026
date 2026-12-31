#version 430
#common
#cut
in vec3 P,N;
in vec4 A;
flat in float K;
out vec4 frag;
vec4 tri(sampler2D tex,vec3 p,vec3 w){
    return texture(tex,p.zy)*w.x+texture(tex,p.xz)*w.y+texture(tex,p.xy)*w.z;
}
vec3 bump(vec3 p,vec3 w){
    vec2 a=texture(slope,p.zy).rg-.5;
    vec2 b=texture(slope,p.xz).rg-.5;
    vec2 c=texture(slope,p.xy).rg-.5;
    return vec3(0,a.yx)*w.x+vec3(b.x,0,b.y)*w.y+vec3(c,0)*w.z;
}
void main(){
    if(P.y*clipSide<-.035 || cutout(A,K))discard;
    vec3 v=eye-P;
    float dist=length(v);
    v/=dist;
    vec3 n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    vec3 macro=n;
    vec3 color;
    float rough=.68,gloss=.022,ao=1.,trans=0.,wet=1.-smoothstep(.05,1.35,P.y);
    bool leaf=A.z>=4.;
    if(A.z<1.5){
        vec3 w=pow(abs(n),vec3(4.));
        w/=dot(w,vec3(1));
        vec3 q=P*vec3(.243,.355,.243);
        vec4 a=tri(mineral,q,w);
        vec4 b=tri(mineral,q*3.34+.33,w);
        vec4 c=tri(mineral,q*11.62,w);
        vec4 fine=tri(mineral,q*29.31,w);
        float m=.47*a.x+.25*b.x+.18*c.x+.10*fine.x;
        vec3 dn=bump(q,w)+.67*bump(q*3.34+.33,w)+.43*bump(q*11.62,w)+.36*bump(q*29.31,w);
        n=normalize(n-1.56*dn);
        float fleck=pow(sat(c.z+.17),2.);
        vec3 slate=mix(vec3(.078,.071,.068),vec3(.32,.258,.172),sat(a.y*1.63-.39));
        color=slate*(.16+m*1.27)*(.32+1.04*a.w)*(.67+.49*b.y);
        float moss=smoothstep(.42,.68,.36*a.z+.28*b.y+.20*c.z+.16*a.x+.33*macro.y-.024)*smoothstep(.06,.51,P.y);
        if(A.z==1.){
            color=mix(vec3(.169,.117,.069),vec3(.69,.54,.30),.53*a.z+.47*m)*(.53+.81*c.x);
            moss*=.44;
        }
        else if(K==1.){
            color*=.48+1.12*A.w;
            moss*=.63;
        }
        vec3 velvet=mix(vec3(.038,.070,.011),vec3(.195,.263,.021),sat(.63*a.y+.59*b.z+.58*c.y-.40))*(.38+.91*fleck+.27*c.w);
        color=mix(color,velvet,moss)*(.62+.63*fine.z+.15*fine.w);
        wet=max(wet,1.-smoothstep(1.,3.4,abs(P.x+.8)+.13*P.z));
        color*=1.-.53*wet;
        rough=mix(.37,.15,wet);
        gloss=mix(.023,.078,wet)*(1.-.92*moss);
        ao=.74+.47*m-.21*abs(n.y-macro.y);
    }else if(A.z<3.5){
        vec4 a=texture(bark,vec2(A.x,A.y*1.7)+A.w*3.);
        float l=.27+a.r*.7+.26*a.a;
        n=normalize(n+.43*(a.g-.5)*vec3(n.z,0,-n.x));
        color=vec3(.127,.074,.044)*l*l;
        float moss=smoothstep(.49,.86,a.b+.31*n.y+.12*A.w);
        color=mix(color,vec3(.115,.163,.032)*l,moss);
        if(A.z==3.)color=vec3(.14,.229,.026);
        ao=.72+.25*l;
    }else{
        float h=A.x*2.-1.,x=abs(h),t=A.y;
        float seed=A.w;
        vec4 f=texture(field,A.xy*vec2(.24,.51)+seed);
        float veinPhase=(t-.24*x-.037*x*x)*(11.+floor(seed*7.));
        float rib=1.-smoothstep(.012,.047,x);
        float v1=1.-smoothstep(.0,.08,abs(fract(veinPhase)-.5));
        float lines=.52*rib+.16*v1;
        float thread=sin(veinPhase*18.85+.36*f.z);
        lines+=.039*thread;
        vec3 base=mix(vec3(.014,.092,.038),vec3(.154,.284,.028),pow(seed,1.9));
        if(K==1.)base*=vec3(.61,.69,1.);
        if(K==5.)base=mix(vec3(.028,.124,.044),vec3(.23,.366,.065),seed);
        if(K==9.)base=mix(vec3(.053,.086,.007),vec3(.27,.365,.034),seed);
        if(K==6.)base=mix(vec3(.022,.125,.067),vec3(.20,.306,.033),seed);
        if(A.z==5.)base=mix(vec3(.027,.113,.047),vec3(.134,.29,.047),seed);
        color=base*(.59+.43*f.x+.31*f.z+.26*t);
        if(A.z==5.){
            float filaments=sin(h*24.+t*130.+f.z*1.83);
            float furrow=pow(1.-x,8.);
            color*=.79+.21*abs(h)+.09*filaments+.17*furrow;
            n=normalize(n+vec3(.15,.032,.07)*h+.021*filaments*vec3(.6,.3,.5));
            lines=.3*rib+.044*v1;
        }
        color=mix(color,vec3(.29,.39,.061),lines);
        n=normalize(n+vec3(.11,.04,.05)*(sin(veinPhase*6.28)*.38+f.x-.5)+.15*h*vec3(1.,.5,.8));
        trans=.55;rough=.269;gloss=.037;
        ao=.49+.51*smoothstep(.0,.74,t);
        if(A.z==6.){
            color=mix(vec3(.92,.026,.009),vec3(1.,.56,.019),smoothstep(.57,.92,t));
            n=macro;ao=.93;
        }
    }
    vec4 occ=openness(P+macro*.21);
    float sh=shadow(P+macro*(leaf?.007:.023));
    float dome=.5+.48*n.y;
    float heaven=sqrt(occ.x+.068*occ.a);
    float local=.12+1.06*smoothstep(.11,.91,occ.y);
    vec3 ambient=(vec3(.052,.069,.052)+vec3(.136,.164,.202)*dome
                 +vec3(.43,.54,.62)*heaven*(.37+.72*dome))*local;
    float ndl=dot(n,sun);
    float back=trans*max(-ndl,0.)*(.84+.97*pow(max(dot(-v,sun),0.),3.));
    vec3 light=sunlight*sh;
    if(P.y<0.){
        float atten=exp(.43*P.y);
        light*=vec3(.7,.96,.91)*atten*caustic(P);
        ambient*=vec3(.54,.98,.99)*(.41+.64*atten);
    }
    vec3 diffuse=color*(ambient*ao+light*(max(ndl,0.)+back));
    vec3 halfV=normalize(v+sun);
    float spec=pow(max(dot(halfV,n),0.),2./sq(rough))*(.19/sq(rough));
    float fresnel=pow(1.-sat(dot(n,v)),4.);
    vec3 R=reflect(-v,n);
    vec3 env=vec3(.43,.58,.66)*(.23+heaven)*smoothstep(-.1,.87,R.y);
    vec3 radiance=diffuse+gloss*(1.+5.*fresnel)*(light*spec*sat(ndl*4.)+env*ao);
    frag=vec4(radiance,dist);
}
