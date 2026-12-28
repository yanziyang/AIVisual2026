#version 330
uniform vec3 eye,sun;
uniform float time;
uniform sampler2D rock;
uniform mat3 rot;
in vec3 wp,norm,local;
in vec3 thing;
in vec4 now,prev;
layout(location=0)out vec4 color;
layout(location=1)out vec2 vel;
float band(float a,float x,float b){return smoothstep(a-.004,a,x)*(1.-smoothstep(b,b+.004,x));}
void main(){
    vec3 n=normalize(norm),V=normalize(eye-wp);
    if(dot(n,V)<0.)n=-n;
    int m=int(thing.x+.5);
    vec2 uv=thing.yz;
    vec3 black=vec3(.048,.06,.077),orange=vec3(1.,.205,.027),gray=vec3(.126,.15,.18),white=vec3(.91,.93,.905);
    vec3 c=black;
    float x=abs(local.x),z=local.z,u=uv.x,t=uv.y;
    float ao=1.;
    float rough=.13;
    if(m==2){
        c=orange;
        if(z<-.51&&x<.42)c=mix(black,orange,band(-.743,z+.56*(x-.23),-.604));
        if(x>.736)c=mix(black,white,band(.743,x,.775));
        if(x<.28&&z>.18)c=black;
    }
    if(m==3)c=gray;
    if(m==4){
        c=mix(white,black,band(.047,x,.083)+band(.093,x,.101));
        if(x<.03)c=orange;
        if(local.y<.055)c=black;
        rough=.55;
    }
    if(m==5){c=vec3(.068,.105,.14);rough=1.;}
    if(m==6)c=vec3(.24,.225,.21);
    if(m==7){
        float a=u-.34*t;
        c=mix(orange,black,band(.48,a,.56)+band(.66,a,1.2));
        c=mix(c,white,band(.582,a,.636));
        c=mix(c,black,smoothstep(.89,.91,t));
        c*=1.-.33*band(.865,t,.87);
        c+=vec3(.065)*band(.917,t,.923)*smoothstep(.35,.55,sin(u*430.));
        ao*=.68+.32*smoothstep(.029,.21,u);
        ao*=1.-.26*pow(1.-abs(sin(u*28.274)),6.);
    }
    if(m==8){
        float a=abs(u)+.57*t;
        c=mix(orange,black,smoothstep(.85,.87,a));
        c=mix(c,white,band(.73,a,.766));
        if(t>.936)c=black;
        ao*=.66+.34*smoothstep(.11,.61,t);
    }
    if(m==1&&local.y>.235){
        c=vec3(.082,.099,.125);
        c+=vec3(.24,.27,.31)*band(.045,z-abs(local.x)*.79,.052)*band(.03,x,.09);
    }
    if(m==3&&local.y>.15)c*=.85+.15*step(.4,fract(uv.y*5.));
    if(m==4)c+=vec3(.18)*band(.075,local.y,.079);
    vec3 r=reflect(-V,n);
    float fres=pow(1.-abs(dot(n,V)),3.);
    vec3 L=normalize(sun);
    float light=smoothstep(1.92,1.45,time)+smoothstep(5.46,6.15,time)-.84*smoothstep(9.76,10.2,time)*(1.-smoothstep(10.45,10.84,time));
    light*=1.-.8*smoothstep(11.9,12.7,time)*(1.-smoothstep(14.,14.52,time));
    float sp=pow(max(0.,dot(r,L)),50.);
    float wrap=max(0.,dot(n,L)+.095);
    float noise=texture(rock,local.xz*3.+local.y).r-.56;
    ao*=.86+.29*noise;
    vec3 shade=vec3(.52,.66,.81)*(.86+.32*n.y);
    vec3 warm=vec3(1.,.724,.437);
    vec3 amb=mix(vec3(.11,.13,.15),vec3(.62,.79,.91),smoothstep(-.2,.52,r.y));
    c=(c*(shade+warm*light*wrap*.86)+amb*(rough*.19+fres*.18)+warm*light*(rough*sp+.44*fres*wrap))*ao;
    color=vec4(c,1.);
    vel=.5*(now.xy/now.w-prev.xy/prev.w);
}
