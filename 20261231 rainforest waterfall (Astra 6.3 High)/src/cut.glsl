bool cutout(vec4 a,float k){
    float u=abs(a.x*2.-1.),t=a.y;
    if(a.z==4.){
        if(k==5.){
            float width=sin(3.14159*t);
            if(u>pow(max(width,0.),.62))return true;
        }
        if(k==1. || k==0.){
            float slot=fract(t*(8.+floor(6.*a.w))-.17*u+.013*sin(24.*u+a.w));
            if(slot<.071*u && u>.54+.31*sin(floor(t*11.)*29.+a.w*99.))return true;
        }
    }
    if(a.z==5.){
        float x=abs(a.x*2.-1.+.058*sin(6.*t+6.28*a.w));
        float nick=.022*sin(t*131.+a.w*32.);
        float width=.98-.53*exp(-12.*t)-.32*pow(t,7.);
        if(x>width+nick-.14*t)return true;
    }
    return false;
}
