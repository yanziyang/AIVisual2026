#version 430
uniform mat4 VP;
uniform vec3 right,up,eye;
uniform float time,clipSide;
in vec4 seed;
in vec2 corner;
out vec2 uv;
out vec3 P;
flat out vec4 data;
float hash(float f){return fract(437.1*sin(f*120.));}
void main(){
    int i=gl_InstanceID;
    float x=seed.x,y=seed.y,z=seed.z,w=seed.w;
    float life=1.34;
    float age=fract(w+time/life)*life;
    vec3 velocity=vec3(0.,1.,0.);
    float width,alpha,aspect=1.,mode=0.;
    float a=x*6.283185;
    if(i<36500){
        // Time of launch is constant over a single ballistic trajectory.
        float t=time-age;
        float speed=1.6+.21*sin(t*7.+x*20.)+.39*y;
        float jitter=hash(x*3.)-.5;
        float dx=(x-.5)*1.96+.085*sin(x*15.+t*8.);
        velocity=vec3(.49*(z-.5)+.109*sin(t*11.+x*7.),-9.81*age,speed);
        P=vec3(-.92+dx,8.52+.05*jitter,-.17+.09*y)+velocity*age+vec3(0.,4.905*age*age,0.);
        P.xz+=age*age*vec2(jitter,.52*hash(y))*.42;
        width=.0014+.008*pow(y,3.);
        aspect=2.+age*2.1;
        alpha=(.04+.156*z)*smoothstep(0.,.32,age);
    }else if(i<58200){
        life=.19+.68*pow(z,1.7);
        age=fract(w+time/life)*life;
        float v0=4.905*life;
        velocity=vec3(cos(a)*(1.+y*2.86),v0,sin(a)*(1.+y*2.86));
        P=vec3(-.83+(hash(y)-.5)*2.35,.03,1.92+.54*(hash(z)-.5))+velocity*age-vec3(0,4.905*age*age,0);
        velocity.y-=9.81*age;
        width=.0021+.011*pow(hash(w),2.);
        aspect=1.+length(velocity)*.23;
        alpha=.58*(1.-age/life);
    }else if(i<59000){
        // Advected clouds of spray with a short lift, then a lateral drift.
        mode=1.;
        life=1.3+2.4*y;
        float t=fract(w+time/life);
        float r=(.16+z*1.42)*sqrt(t);
        P=vec3(-.82+cos(a)*r+(hash(z)-.5)*2.24,.07+t*(.11+1.48*pow(y,2.)),2.16+sin(a)*r+t*.83);
        width=.115+.61*t+.11*x;
        alpha=.055*pow(1.-t,.9)*smoothstep(0.,.092,t);
    }else if(i<60500){
        mode=1.;
        life=1.305;
        age=fract(w+time/life)*life;
        P=vec3(-.88+1.24*cos(a)+.35*(y-.5),8.55-4.905*age*age,.04+age*(1.61+.62*z)+.52*sin(a)*age);
        width=.057+(.17+y*.38)*age;
        alpha=.018*smoothstep(.09,.66,age);
    }else if(i<73000){
        mode=2.;
        P=vec3((x-.5)*10.,fract(y-time*(.016+.024*z))*12.,z*39.);
        P+=vec3(.33*sin(time*.92+11.*w),.163*sin(x+time*2.),.21*cos(time*.91+y*11.));
        width=.0016+.0071*pow(w,4.);alpha=.30;
    }else if(i<83500){
        mode=3.;
        P=vec3((x-.5)*9.,-3.2*fract(y-time*(.018+.012*w)),8.+z*22.);
        P.x+=.13*sin(time*1.2+w*16.);
        width=.001+.004*pow(w,4.);alpha=.27;
    }else{
        mode=4.;
        float t=fract(w+time*(.34+.23*z));
        P=vec3(.26+(x-.5)*4.,-2.31*(1.-t),21.8+5.*(y-.5));
        P.xz+=.108*vec2(cos(time*4.+17.*y),sin(time*6.+12.*x));
        width=.0018+.015*pow(z,3.);
        alpha=(.4+.53*z)*smoothstep(0.,.15,t)*smoothstep(0.,.09,1.-t)*smoothstep(5.35,5.86,time)*(1.-smoothstep(6.9,8.2,time));
    }
    float dist=length(P-eye);
    alpha*=smoothstep(.13,.76,dist);
    uv=corner;
    vec2 dir=normalize(vec2(dot(velocity,right),dot(velocity,up))+.0001);
    vec2 screen=width*(vec2(dir.y,-dir.x)*corner.x+dir*corner.y*aspect);
    vec3 point=P+right*screen.x+up*screen.y;
    data=vec4(mode,alpha,z,w);
    gl_Position=VP*vec4(point,1.);
    if(alpha<.001||P.y*clipSide<0. || (mode<2. && P.y<0.))gl_Position=vec4(-2.,0.,0.,1.);
}
