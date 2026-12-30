in vec3 wp,wn,lp,ln;
in vec2 uv;
in vec4 paint,mat;
uniform int hero;
uniform mat4 light;
layout(binding=13)uniform sampler2DShadow shadowMap;
layout(location=0)out vec4 color;
float pulse(float t,float a,float w){return exp(-sq((t-a)/w));}
vec3 fres(vec3 f0,float v){return f0+(1.-f0)*pow(1.-sat(v),5.);}
vec3 spec(vec3 n,vec3 v,vec3 l,vec3 f,float rough){
    vec3 h=normalize(l+v);
    float nv=max(.01,dot(n,v)),nl=max(.0,dot(n,l)),nh=max(.0,dot(n,h));
    float a=rough*rough;float a2=a*a;
    float d=a2/(PI*sq(max(.0001,nh*nh*(a2-1.)+1.)));
    float k=sq(rough+1.)*.125;
    return fres(f,max(0.,dot(v,h)))*(nl*d*.25)/((nv*(1.-k)+k)*(nl*(1.-k)+k));
}
vec3 panel(vec3 n,vec3 v,vec3 r,vec3 l,vec3 c,vec3 f,float rough,vec3 base,float w){
    float dist=length(l);l/=dist;
    vec3 nearDir=normalize(l+clamp(r-l,vec3(-w),vec3(w)));
    return c*(base*max(0.,dot(l,n))+.35*spec(n,v,nearDir,f,sqrt(rough*rough+.075)))/(1.+.28*dist*dist);
}
void main(){
    vec3 n=normalize(wn);vec3 v=origin.xyz-wp;float dist=length(v);v/=dist;
    if(dot(n,v)<0.)n=-n;
    vec3 al=paint.rgb;float metal=mat.x;float rough=paint.w;float ao=mat.w;
    int mode=int(mat.z+.1);vec3 lit=mat.y*al;
    vec3 off=wp-centre.xyz;
    float y=wp.y;
    float station=smoothstep(295.,302.,y);
    float dusk=smoothstep(38.,49.,y)*(1.-smoothstep(84.,95.,y))+smoothstep(244.,260.,y)*(1.-station);
    float cabin=smoothstep(3.5,1.25,abs(wp.x))*smoothstep(2.8,-1.,jets.x-y);
    float danger=max(0.,1.-abs(time-10.)*.26);
    if(mode>=10){
        if((mode==16||mode==17)&&mod(floor(y/10.+.5),4.)>0.)discard;
        float m=float(mode-10);
        vec2 coord=(vec2(mod(m,4.),3.-floor(m*.25))+uv)*.25;
        vec4 mark=texture(marks,coord);
        if(mark.a<.49)discard;
        al=pow(mark.rgb,vec3(2.2));lit=al*mat.y;
    }
    if(mode==7){
        lit=texture(city,uv).rgb*2.15;
    }
    if(mode==6){
        lit=mix(lit,vec3(.15,5.,2.4),smoothstep(21.29,21.46,time));
    }
    if(mode==3){
        vec2 a=vec2((lp.x-sign(lp.x)*.125),lp.z-.024)/.05;
        float blink=max(max(pulse(time,6.32,.058),pulse(time,13.25,.066)),max(pulse(time,21.37,.082),pulse(time,22.78,.072)));
        vec2 q=a-vec2(.16*sin(time*2.5)*(1.-smoothstep(19.,21.8,time))+.115*pulse(time,22.45,.48),.08-.19*pulse(time,20.,1.32));
        float rad=length(q);
        float mask=1.-smoothstep(.76,.84,abs(q.y)*(1.+16.*blink+.58*danger));
        float iris=(1.-smoothstep(.48,.56,rad))*mask;
        float rim=1.-smoothstep(.018,.04,abs(rad-.655));
        float seg=.79+.21*cos(atan(q.y,q.x)*42.);
        float pupil=1.-smoothstep(.268,.324,rad);
        lit=vec3(.22,.82,1.)*(iris*(1.-pupil)*seg*1.87+rim*mask*1.04)+iris*vec3(.22,.47,.78)*(1.-pupil);
        lit+=vec3(9.)*(1.-smoothstep(.071,.127,length(q-vec2(.182,.17))))*mask;
        lit+=vec3(.013,.115,.157)*mask*exp(-rad*rad*1.2);
        al*=.24;
    }
    if(mode==4){
        vec2 p=(uv-.5)*vec2(1.94,1.);
        float smile=smoothstep(21.55,22.02,time);
        float mouth=abs(p.y+.1-smile*.81*p.x*p.x);
        float a=(1.-smoothstep(.051,.075,mouth))*(1.-smoothstep(.48,.53,abs(p.x)));
        a*=1.-smoothstep(.31,.48,abs(fract(p.x*7.+.5)-.5));
        a=mix(a,1.-smoothstep(.039,.072,abs(length(p)-.165)),smoothstep(.25,.84,pulse(time,9.9,1.8)));
        lit=vec3(.29,.84,1.)*a*4.5;
    }
    if(mode==1||mode==2||hero==1){
        vec3 p=lp*(hero==1?1.84:.29);
        vec2 tc=p.xy+vec2(.72,.87)*p.z;
        vec4 gr=texture(alloy,tc);vec4 pat=texture(alloy,tc*.41);
        float edge=1.-max(max(abs(ln.x),abs(ln.y)),abs(ln.z));
        float wear=smoothstep(.775,.87,gr.x*.52+gr.y*.16+pat.z*.32+edge*.54+gr.a*.29);
        float stains=gr.z*.45+gr.y*.25+pat.x*.3;
        if(mode==1){
            al=mix(al*(.66+.65*stains),vec3(.057,.05,.052),wear);
            metal=mix(metal,.85,wear);
        }
        rough=clamp(rough+(gr.y-.5)*.12+(pat.r-.5)*.134+gr.a*.17,.055,.94);
        n=normalize(n+vec3(gr.y-.5,pat.y-.5,gr.x-.5)*(mode==2?.007:.032));
    }
    vec3 r=reflect(-v,n);
    float nv=sat(dot(n,v));
    vec3 f=mix(vec3(.047),al,metal);
    vec3 base=al*(1.-.9*metal);
    vec3 ref=vec3(.025,.042,.068)+vec3(.23,.31,.42)*sat(.5+.5*r.z);
    float stripe=abs(fract((y+r.y*2.)*.1+.5)-.5);
    ref+=vec3(1.,.64,.35)*smoothstep(.062,.014,stripe)*sat(2.*r.z);
    vec3 env=mix(vec3(.125,.137,.168),vec3(.49,.682,.98),n.z*.5+.5);
    env+=vec3(.5,.23,.081)*sat(-n.x)*(.4+dusk*1.9);
    float occlusion=1.;
    if(length(off)<1.54){
        vec3 shadowCoord=(light*vec4(wp+n*.00185,1.)).xyz*.5+.5;
        if(all(lessThan(abs(shadowCoord.xy-.5),vec2(.495)))){
            float shadow=texture(shadowMap,shadowCoord-vec3(0.,0.,.00025));
            occlusion=mix(.23,1.,shadow);
        }
    }
    vec3 light=vec3(0.);
    float tick=mod(y+5.,10.)-5.;
    float flux=.73+.27*cos(.6283*y);
    if(hero!=0){
        ref=probe(r,rough);
        env*=mix(.86,.41,danger);
        env+=vec3(.151,.12,.092);
        vec3 key=vec3(-1.66,-.95,2.35)-off;
        light+=panel(n,v,r,key,vec3(1.5,.95,.59)*(.54+flux*.74),f,rough,base,.15);
        light+=panel(n,v,r,vec3(1.55,.96,1.85)-off,vec3(.76,1.31,1.87)*(.64+flux*.45),f,rough,base,.17);
        light+=panel(n,v,r,vec3(.22,-tick,4.07-wp.z),vec3(2.36,3.28,4.3),f,rough,base,.24);
        light+=panel(n,v,r,vec3(-1.41,1.12,-.9)-off,vec3(.68,.26,.12),f,rough,base,.085);
        light+=panel(n,v,r,vec3(1.63,-1.55,.34)-off,vec3(1.31,.46,.17),f,rough,base,.13);
        if(danger>0.)light+=panel(n,v,r,vec3(.74,.05,.43)-vec3(wp.x,off.y,wp.z),vec3(1.6,.41,.05)*jets.z,f,rough,base,.09);
        if(wp.z<.52)ao*=.32+.68*smoothstep(.135,.385,wp.z);
        // cavity at lamp bezels, wing roots, underside and rotor inlets
        float h=length(off.xy);
        ao*=.62+.38*smoothstep(.116,.292,length(off));
        ao*=1.-.31*exp(-sq((abs(off.x)-.288)*12.)-sq(off.y*8.)-sq(off.z*9.));
    }else{
        float under=smoothstep(-.31,1.71,wp.z);
        env*=.32+.46*under+.33*dusk;
        float dlight=exp(-abs(tick)*.58);
        light+=base*(vec3(.28,.47,.66)*dlight*sat(n.z+.6)+vec3(.48,.26,.07)*exp(-abs(wp.z-.62)*2.));
        light+=base*(vec3(1.,.442,.138)*exp(-abs(tick)*.88)*exp(-abs(abs(wp.x)-4.)*.79));
        if(abs(wp.x)<1.03&&wp.z>0.&&wp.z<3.1&&abs(n.x)>.87){
            float smear=exp(-abs(wp.z-.21)*2.);
            ref+=smear*vec3(1.14,.423,.117)+vec3(.134,.314,.42)*exp(-abs(wp.z-1.61)*3.);
            ref+=vec3(1.12,.392,.08)*jets.z*exp(-abs(wp.z-.59)*4.-abs(off.y)*1.12);
        }
        if(mode==2){
            float line=abs(abs(r.z+.2*(wp.z-1.5))-.26);
            ref+=vec3(.7,1.,1.36)*exp(-line*33.)*(.65+.35*cos(y*1.3));
        }
    }
    if(mode==5){
        vec2 x=wp.xy;
        vec4 a=texture(alloy,x*vec2(.27,.19));
        vec4 b=texture(alloy,x*vec2(.058,.34));
        vec4 d=texture(alloy,x*vec2(.19,.021));
        float wet=smoothstep(.26,.68,a.r*.38+b.z*.47+d.r*.15);
        float seam=abs(fract(x.y*.5)-.5);
        float line=1.-smoothstep(.002,.006,seam);
        float side=1.-smoothstep(.003,.008,abs(abs(x.x)-.342));
        vec2 tc=gl_FragCoord.xy/vec2(sx.w,sy.w);
        vec2 offset=vec2(a.g-.5,d.g-.5)*(.009+.024*wet)+vec2(b.x-.5,d.x-.5)*.012;
        ref=textureLod(mirrorTex,clamp(tc+offset,0.,1.),.6+wet*2.2).rgb;
        al=vec3(.044,.057,.066)*(.28+a.r)*(.39+d.g);
        base=al;f=vec3(.122-.061*wet);
        ao*=1.-max(line,side)*.73;
    }
    if(hero==0){
        float fall=max(.02,centre.z-wp.z);
        float shadow=exp(-sq(off.x/(.46+.28*fall))-sq(off.y/(.26+.28*fall)))*min(1.,.49/fall);
        ao*=1.-shadow*.85*step(wp.z,centre.z);
        if(wp.z<.162&&time>19.){
            float nearFoot=length(max(abs(vec2(abs(wp.x)-.143,wp.y-306.295))-vec2(.045,.083),vec2(0.)));
            ao*=1.-.89*exp(-nearFoot*41.)*smoothstep(.49,.403,centre.z);
        }
        if(mode==5||wp.z<.17){
            float lamp=1.-smoothstep(.1,.92,abs(off.x));
            light+=vec3(.4,.09,.016)*lamp*exp(-abs(off.y+.28)*5.-fall*1.7);
        }
    }
    for(int i=0;i<2;i++){
        float j=float(i)*2.-1.;
        vec3 l=vec3(2.37*j,jets[i],.786)-wp;
        float pulse=exp(-.45*length(l));
        light+=pulse*(hero==0?.082:1.)*vec3(2.7,4.32,5.9)*(base+spec(n,v,normalize(l),f,.42));
    }
    vec3 rgb=((base*env+light)*occlusion+ref*fres(f,nv)*(1.-rough*.78)*mix(1.,occlusion,.33))*ao+lit;
    color=vec4(haze(rgb,dist,v),dot(dir.xyz,wp-origin.xyz));
}

