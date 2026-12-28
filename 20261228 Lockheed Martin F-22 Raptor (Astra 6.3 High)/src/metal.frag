#version 330
in vec3 p,n,wp;
in vec4 clip,prior;
flat in int m;
uniform vec3 eye,sun;
uniform mat4 shade;
uniform mat3 R;
uniform sampler2D sky;
uniform sampler2DShadow shadow;
uniform sampler3D noiseTex;
uniform float time,heat;
layout(location=0)out vec4 color;
layout(location=1)out vec2 flow;
float stripe(float x,float w){return 1.-smoothstep(w,w+max(.002,fwidth(x)),abs(x));}
float seam(float a,float b){return stripe(a-b,.007);}
float sampleN(vec3 a){return texture(noiseTex,a/96.).r;}
void main(){
    flow=clamp((clip.xy/clip.w-prior.xy/prior.w)*.5,vec2(-.12),vec2(.12));
    vec3 V=normalize(eye-wp),N=normalize(n);if(dot(N,V)<0.) N=-N;
    float x=abs(p.x),z=p.z,y=p.y;
    float nl=max(dot(N,sun),0.);
    vec3 pos=(shade*vec4(wp+N*.022+sun*.018,1.)).xyz*.5+.5;
    float vis=texture(shadow,pos);
    float rim=pow(1.-max(0.,dot(V,N)),4.);
    float nm=sampleN(p*1.21)+.39*sampleN(p*3.8);
    float camo=smoothstep(.21,.62,sin(z*1.61-x*1.33)+.71*cos(z*2.2+x*1.9)+nm*1.25-.8);
    vec3 base=mix(vec3(.47,.516,.557),vec3(.326,.367,.406),camo);
    float panel=0.;
    if(m==1)base=vec3(.56,.58,.58);
    if(m==2)base=vec3(.115,.133,.15);
    if(m==4){
        float a=z+3.48-(x-2.1)*1.11,b=5.2-(x-2.61)*.47-z;
        if(z>5.21 || (x<2.6 && z>4.75)){a=z-4.51-(x-2.39)*.935;b=9.22-(x-2.39)*.48-z;}
        if(a<.27||b<.155||x>6.56)base=vec3(.61,.64,.65);
        panel=seam(a,.29)+seam(a,.63)+seam(b,.19)+seam(b,.86)+seam(x,4.67)+seam(x,2.77)+seam(x,6.53);
        if(b<.86)base*=.86;
        if(b<.83&&abs(x-4.74)<.04)base*=.38;
        if(abs(x-5.91)<.03&&a<1.)base*=.69;
        vec2 mark=vec2(x-3.85,z-1.61);
        if(p.x<0. && (length(mark)<.37 || (abs(mark.x)<.71&&abs(mark.y)<.143))){
            base*=.42;
            float ang=atan(mark.x,-mark.y);
            if(length(mark)<.205+.076*cos(ang*5.)||(abs(mark.x)>.367&&abs(mark.y)<.091&&abs(mark.x)<.636))base+=.29;
        }
    }
    if(m==5){
        float a=z-2.13-1.11*y;
        panel=seam(a,.18)+seam(z,6.62)+seam(y,3.37);
        if(a<.18||y>3.48)base=vec3(.66,.67,.62);
        if(y>3.29&&y<3.47)base=vec3(.138,.16,.18);
        // paired tail letters, outlined serial and formation strip
        vec2 f=vec2((z-5.89)*sign(p.x),y-2.25);
        float L=max(stripe(f.x+.32,.056),stripe(f.y+.21,.055)*step(f.x,-.02));
        float T=max(stripe(f.x-.224,.054),stripe(f.y-.21,.055)*step(.01,f.x));
        if(abs(f.y)<.26&&abs(f.x)<.453)base*=1.-.77*(f.x<0.?L:T);
        if(abs(y-1.73)<.094 && abs(z-5.93)<.31 && fract(z*13.)<.64)base*=.35;
        if(abs(y-1.18)<.048 && abs(z-5.62)<.51)base=vec3(.86,.84,.58);
    }
    if(m==0 || m==1){
        panel=seam(z,-7.05)+seam(z,-3.48)+seam(z,-2.04)+seam(z,4.86)+seam(z,6.22)+seam(x,.78)+seam(x,1.77);
        if(z>-.9&&z<4.7)panel+=seam(x,.44)+seam(z,1.81)+seam(z,3.34);
        if(y<-.61 && abs(z+1.02)<2.19 && x<.72){base*=.61;panel+=seam(x,.09)+seam(x,.66);}
        if(x<.34&&abs(z+.19)<.51)base*=.76;
        if(y>.15&&x>1.13&&x<1.64&&z>-.73&&z<.13&&fract(z*14.)<.47)base*=.42;
        if(z< -4.1 && z> -5.9 && abs(y-.16)<.045 && x>.7)base=vec3(.78,.71,.46);
    }
    if(m==7){base=vec3(.188,.19,.2)*(.61+.48*fract(x*8.));panel=seam(fract(x*8.),.08);}
    if(m==9||m==10){
        base=mix(vec3(.16,.19,.22),vec3(.32,.345,.36),step(.2,sin(z*1.6+x)+nm-.62));
        if(y>2.8||x>4.42||(z>3.81&&z<4.12))base=vec3(.74,.088,.034);
        panel=seam(z,3.6)+seam(x,2.44)+seam(z,1.7);
    }
    if(m==13){base=vec3(.83,.85,.83);if(abs(z+1.)<.066||abs(z-.77)<.057)base=vec3(.7,.36,.06);}
    base*=1.-.254*min(1.,panel);
    base*=.86+.105*sampleN(p*7.)+.18*sampleN(p*67.);
    vec3 ref=reflect(-V,N);
    vec3 env=textureLod(sky,vec2(.5+ref.x*.45,clamp(.54-ref.y*.67,.03,.97)),m==3?1.4:4.).rgb;
    float sp=max(0.,dot(normalize(sun+V),N));
    float ao=clamp(.74+N.y*.29,.44,1.)*(1.-.32*(1.-vis));
    vec3 c=base*(vec3(.64,.786,.923)*ao+vec3(1.1,.843,.596)*vis*nl);
    c+=env*(.058+.25*rim)+vec3(1.,.787,.515)*vis*(.43*pow(sp,78.)+1.67*pow(sp,495.));
    if(m==3){
        c=vec3(.126,.082,.052)+env*env*vec3(1.37,.86,.43)*(.78+.59*rim)+vec3(.2,.123,.048)*rim;
        c+=vec3(4.,3.,1.77)*pow(sp,486.);
    }
    if(m==6)c=vec3(.022,.033,.042);
    if(m==8)c=vec3(1.92,.85,.3)*heat*(1.+.16*sin(time*164.));
    if(m==11)c=vec3(4.,.11,.04);
    if(m==12)c=vec3(.03,3.,1.78);
    c+=vec3(1.,.44,.13)*max(0.,heat-1.)*smoothstep(3.,8.,z);
    float haze=1.-exp(-max(0.,length(eye-wp)-23.)*.002);
    color=vec4(mix(c,vec3(.63,.691,.72),haze),1.);
}

