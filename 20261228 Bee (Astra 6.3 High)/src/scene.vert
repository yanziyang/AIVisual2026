#version 430
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 pigment;
layout(location=3) in float id;
layout(location=4) in vec2 tex;
layout(location=5) in float detail;
uniform mat4 vp;
uniform mat3 body;
uniform vec3 pos,eye;
uniform float time,phase,land,splash;
out vec3 P,N,C;
flat out int M;
out vec2 UV;
out float K;
mat2 roll(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float wave(vec2 q){
    float d=length(q+vec2(time>=24.?14.:0.,0.));
    return .03*sin(2.4*q.x+time+sin(q.y*1.5))+.024*cos(3.1*q.y+time*2.1+.5*q.x)+.017*sin(q.x*5.+q.y*4.+time*3.)+
    .146*sin(12.*(d-splash*4.5))*exp(-1.5*abs(d-splash*4.5))*smoothstep(0.,.27,splash);
}
void main(){
    P=p; N=n;C=pigment;M=int(id);UV=tex;K=detail;
    if(M<=8&&M!=0){
        if(M==7||M==8){
            float a=detail*(mix(.32+1.02*sin(phase-.32*abs(p.z)),.055,land));
            P.xz=roll(detail*(.18*cos(phase)*(1.-land)+.93*land))*(P.xz-vec2(.1,.234*detail))+vec2(.1,.234*detail);
            P.yz=roll(-a)*(P.yz-vec2(.322,.234*detail))+vec2(.322,.234*detail);
            N.yz=roll(-a)*N.yz;
        }
        if(M==4) P.z+=.18*(p.x-.83)*sin(time*9.+detail);
        if(M==5||M==6){
            float amt=max(0.,-p.y-.21);
            P.y+=amt*(.092*sin(time*11.+detail*1.8)*(1.-land)-(.16+.54*step(2.5,abs(detail)))*land);
            P.x+=amt*(.1*cos(time*7.+detail)*(1.-land)+(.45-.25*(abs(detail)-1.)+1.36*step(2.5,abs(detail)))*land);
        }
        P=body*P+pos; N=body*N;
    }else if(M==13){
        P.x+=detail*time;
    }else if(M>=20&&M<=26){
        float a=.022*p.y*detail;
        P.x+=a*(sin(time*2.1+.39*p.z+.18*p.x)+.44*sin(time*4.4+.37*p.x));
        P.z+=a*cos(.4*p.x+time*1.73);
    }else if(M==30){
        P.y=wave(p.xz);N=normalize(vec3(P.y-wave(p.xz+vec2(.01,0)),.01,P.y-wave(p.xz+vec2(0,.01))));
    }else if(M==31){
        float t=clamp(splash,0.,1.24),a=tex.x,h=tex.y;
        float radius=.29+1.52*t+(.46*t+.08)*h*h+.052*sin(a*13.+t*5.);
        float rise=max(0.,7.1*t-6.42*t*t);
        float v=1.+.15*sin(a*7.)+.1*cos(11.*a)+.33*pow(.5+.5*sin(16.*a),4.);
        P=vec3(radius*cos(a),rise*h*mix(1.,v,h*h)-.085,radius*sin(a));
        N=normalize(vec3(cos(a),-.72*h*h,sin(a)));
    }else if(M==32){
        float t=splash-tex.x;
        P+=n*t+vec3(0,-6.42*t*t,0);
        if(t<0.||P.y<-.04)P.y=-100.;
        N=p-vec3(tex.y,0.,detail);
    }else if(M==33){
        P.y-=splash*7.; 
    }else if(M==40||M==41){
        if(M==41){
            float t=time-32.11-.74*fract(detail*.502);
            P.xz*=1.+max(0.,t)*(.94+.68*sin(detail));
            P.y+=t*(1.62+1.1*cos(detail*3.28))-.92*t*t;
            P.x+=t*.33;
            if(t<0.||P.y<3.86)P.y=-100.;
        }else
        P+=vec3(.65*sin(detail+.65*time)+time*.32,.57*sin(detail+1.68*time),.48*cos(detail+1.29*time));
        vec3 f=normalize(eye-P),r=normalize(cross(vec3(0,1,0),f));
        P+=n.x*(tex.x*r+tex.y*cross(f,r));
    }
    gl_Position=vp*vec4(P,1.);
}
