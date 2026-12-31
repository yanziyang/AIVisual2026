#version 430
uniform mat4 VP;
uniform float time;
in vec3 st;
in vec4 seed;
out vec3 P,N;
out vec2 body;
flat out vec2 kind;
void main(){
    float i=float(gl_InstanceID);
    float stage=time-7.5;
    float j=seed.w;
    float speed=.94+.24*j;
    float phase=4.*seed.z+time*(15.+5.*seed.w);
    float heading=-.37-.31*sin(stage*1.3+j*.95);
    vec3 forward=vec3(cos(heading),.036*cos(stage*1.6+i),sin(heading));
    vec3 up=vec3(0,1,0),across=cross(forward,up);
    vec3 center=vec3(-.17+stage*speed+2.61*(seed.x-.5),
                     -1.23+(seed.y-.5)*.98+.13*sin(i+stage*1.6),
                     18.69-.37*stage+1.67*(seed.z-.5)+.24*cos(stage*1.3+j*.95));
    float s=st.x;
    float angle=st.y*6.283185;
    float depth=sin(3.14159*s);
    float h=pow(max(0.,depth),.59)*(.168-.056*s)+.009+.035*smoothstep(.68,1.,s);
    float a=s*.79;
    float y=h*sin(angle),z=h*.517*cos(angle);
    vec3 n=normalize(up*sin(angle)+across*1.9*cos(angle)+(.36-s*.65)*forward);
    if(st.z==1.){
        // two triangular lobes with a forked trailing edge
        float v=st.y*2.-1.;
        a=.728+s*(.154+.118*abs(v));
        y=(.043+.132*s)*v;
        z=0.;
        n=across;
    }
    if(st.z==2. || st.z==3.){
        a=.318+s*.27+.134*st.y;
        y=(.064+.138*st.y*(1.-.57*s))*(st.z==2.?1.:-1.);
        z=.009;
        n=across;
    }
    if(st.z>=4.){
        a=.21+.15*st.y+.078*s;
        y=-.028-.056*st.y+.034*s;
        z=(.046+.13*st.y)*(st.z==5.?1.:-1.);
        n=up;
    }
    z+=(.016+.151*a*a)*sin(phase-6.1*a);
    n=normalize(n+forward*(.061+.43*a*a)*cos(phase-6.1*a));
    P=center+(.169+.182*j)*(forward*(.4-a)+across*z+up*y);
    N=n;
    body=vec2(a,y);
    kind=vec2(st.z,j);
    gl_Position=VP*vec4(P,1.);
}
