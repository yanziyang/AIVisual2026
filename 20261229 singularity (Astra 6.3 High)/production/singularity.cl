#pragma OPENCL EXTENSION cl_khr_3d_image_writes : enable
// SINGULARITY | OpenCL 1.2
#define PI 3.14159265359f
#define TAU 6.28318530718f
#define V(x,y,z) ((float3)(x,y,z))
#define U(x,y) ((float2)(x,y))
#define sat(x) clamp(x,0.f,1.f)
#define sm(a,b,x) smoothstep((float)(a),(float)(b),(float)(x))
#define rs(a,b,x) (1.f-sm(a,b,x))
#define sq(x) ((x)*(x))
#define expf native_exp
#define powf native_powr
const sampler_t wrap=CLK_NORMALIZED_COORDS_TRUE|CLK_ADDRESS_REPEAT|CLK_FILTER_LINEAR;
const sampler_t edge=CLK_NORMALIZED_COORDS_TRUE|CLK_ADDRESS_CLAMP_TO_EDGE|CLK_FILTER_LINEAR;
const sampler_t pixel=CLK_NORMALIZED_COORDS_FALSE|CLK_ADDRESS_CLAMP_TO_EDGE|CLK_FILTER_LINEAR;
uint hash(uint u){
    u^=u>>16;u*=0x7feb352dU;u^=u>>15;u*=0x846ca68bU;return u^(u>>16);
}
float rand1(uint n){return (hash(n)>>8)*(1.f/16777216.f);}
float h3(int3 i,int m){
    i&=m;
    return rand1(i.x+157u*i.y+27289u*i.z);
}
float noise3(float3 p,int m){
    int3 i=convert_int3(floor(p));
    float3 a=p-floor(p);a=a*a*(3.f-2.f*a);
    return mix(mix(mix(h3(i,m),h3(i+(int3)(1,0,0),m),a.x),mix(h3(i+(int3)(0,1,0),m),h3(i+(int3)(1,1,0),m),a.x),a.y),
        mix(mix(h3(i+(int3)(0,0,1),m),h3(i+(int3)(1,0,1),m),a.x),mix(h3(i+(int3)(0,1,1),m),h3(i+1,m),a.x),a.y),a.z);
}
float4 n4(read_only image3d_t ns,float3 p){return read_imagef(ns,wrap,(float4)(p,0));}
kernel void cloud(write_only image3d_t out){
    int4 id=(int4)(get_global_id(0),get_global_id(1),get_global_id(2),0);
    float3 p=convert_float3(id.xyz)/128.f;
    float4 v=0.f;
    for(int j=0;j<4;j++){
        float3 q=p+V(.127f,.341f,.419f)*j;
        v[j]=(noise3(q*8,7)+.55f*noise3(q*16,15)+.31f*noise3(q*32,31)+.17f*noise3(q*64,63)+.09f*noise3(q*128,127)-1.06f)*3.7f;
    }
    write_imagef(out,id,v);
}
float3 starset(float2 pos,float freq,float density,float power,float radius){
    float2 p=pos*freq;
    uint2 cell=convert_uint2(floor(p));
    uint seed=hash(cell.x+10153*cell.y+23431*(uint)freq);
    float3 c=0;
    if(rand1(seed)<density){
        float2 offset=U(rand1(seed+1),rand1(seed+2))*.72f+.14f;
        float2 diff=(p-floor(p)-offset)*(8192.f/freq);
        float a=rand1(seed+3);
        float r=radius*(.7f+.65f*a);
        float d=dot(diff,diff)/(r*r);
        float f=expf(-d)+.067f*expf(-d*.085f)+.006f*expf(-d*.012f);
        if(power>4.f)f+=.12f*expf(-fabs(diff.x)/6.f-sq(diff.y));
        c=mix(V(.37f,.59f,1.f),V(1.f,.78f,.48f),rand1(seed+4))*power*f*(.11f+.89f*a*a);
    }
    return c;
}
kernel void stars(write_only image2d_t out,read_only image3d_t ns){
    int2 id=(int2)(get_global_id(0),get_global_id(1));
    float2 uv=(convert_float2(id)+.5f)/get_global_size(0);
    float ph=(uv.x-.5f)*TAU,lat=(uv.y-.25f)*TAU;
    float3 d=V(cos(ph)*cos(lat),sin(lat),sin(ph)*cos(lat));
    float3 p=d*1.31f+1.f;
    float4 a=n4(ns,p*.38f),b=n4(ns,p*.97f+.064f*a.xyz);
    float4 f=n4(ns,p*3.9f+.26f*a.zxy+.064f*b.xyz);
    float4 g=n4(ns,p*13.4f+.14f*b.zxy+.032f*f.xyz);
    float4 j=n4(ns,p*58.7f+.14f*g.xyz);
    float4 n=.65f*a+.5f*b+.32f*f+.21f*g+.14f*j;
    float y=dot(d,normalize(V(.35f,.9f,-.45f)))+.063f*n.w;
    float band=expf(-fabs(y)*6.3f);
    float clouds=expf(1.27f*n.x+.51f*f.y+.31f*g.z);
    float dust=expf(-.75f*expf(n.y*1.65f+.37f*f.x)*expf(-fabs(y)*5.f));
    float3 c=V(.0016f,.0032f,.006f)*(.56f+.43f*clouds);
    c+=band*dust*(V(.016f,.042f,.079f)*clouds+V(.095f,.055f,.033f)*expf(-fabs(y)*10.f)*expf(n.z));
    c+=.48f*dust*(starset(uv,1100.f,.175f+.4f*band,.72f,.64f)+starset(uv,430.f,.17f,2.2f,.79f)+starset(uv,117.f,.10f,13.f,1.33f));
    write_imagef(out,id,(float4)(c,1));
}
typedef struct {float r,el,az,fov,roll,sx,sy,ex;} Camera;
Camera setup(float t){
    Camera c;
    if(t<10.f){
        float k=t*.1f;
        c=(Camera){72.f-19.f*k,.115f+.07f*k,.45f+.17f*k,.358f-.044f*k,-.28f+.17f*k,.27f-.24f*k,.18f-.12f*k,.92f};
    }else if(t<22.f){
        float k=(t-10.f)/12.f;
        c=(Camera){19.2f-5.8f*k,.084f+.219f*k,1.1f+.74f*k,.379f-.032f*k,-.14f+.285f*k,.086f-.17f*k,-.055f+.11f*k,1.f};
    }else if(t<31.f){
        float k=(t-22.f)/9.f;
        c=(Camera){21.f-8.f*k,1.28f-.54f*k,1.6f+1.47f*k,.65f-.09f*k,.39f+.91f*k,-.36f+.49f*k,.08f-.14f*k,.68f};
    }else if(t<42.f){
        float k=(t-31.f)/11.f;
        c=(Camera){12.7f-6.3f*k,.084f-.018f*sin(PI*k),2.f+2.35f*k,.88f-.09f*k,-.32f*cos(k*7.4f),.67f-.84f*k,-.49f+.59f*sm(.03,.79,k),.51f};
    }else if(t<54.f){
        float k=(t-42.f)/12.f;
        c=(Camera){7.65f-6.13f*k,.92f-.67f*k,4.8f+1.66f*k,.81f+.33f*k,-.72f+1.78f*k+4.36f*k*k*k,-.67f+.67f*k,.06f-.06f*k,.75f};
    }else{
        float k=sat((t-54.f)/8.f);
        c=(Camera){1.0009f+.4891f*powf(1.f-k,1.55f),.42f+.14f*k,6.4f+.81f*k,.92f+.36f*k,1.71f+1.8f*k,0.f,0.f,1.f};
    }
    return c;
}
// u=Rs/r, phi is measured in the plane of the ray. Integrate d2u/dphi2 = 1.5 u^2 - u
float2 deriv(float2 q){return U(q.y,q.x*(1.5f*q.x-1.f));}
kernel void orbit(write_only image2d_t tab,write_only image2d_t esc,float time){
    int i=get_global_id(0);
    float alpha=(i+.5f)*PI/16384.f;
    float u=1.f/setup(time).r;
    float2 q=U(u,u*cos(alpha)*sqrt(1.f-u)/sin(alpha));
    float h=PI/256.f;
    float stop=-1.f;
    for(int j=0;j<=768;j++){
        write_imagef(tab,(int2)(i,j),(float4)(q.x));
        if(q.x>=0.f&&q.x<1.f){
            float2 a=deriv(q),b=deriv(q+.5f*h*a),c=deriv(q+.5f*h*b),d=deriv(q+h*c);
            float2 r=q+(h/6.f)*(a+2.f*b+2.f*c+d);
            if(r.x<0.f)stop=h*(j+q.x/(q.x-r.x));
            q=r;
        }
    }
    write_imagef(esc,(int2)(i,0),(float4)(stop));
}

float3 skycol(read_only image2d_t sky,float3 d){
    return read_imagef(sky,wrap,U(.5f+atan2(d.z,d.x)/TAU,.5f+asin(clamp(d.y,-1.f,1.f))/PI)).xyz;
}
float3 fire(float temp){
    float t=sat(temp);
    float3 hot=mix(V(1.f,.066f,.007f),V(1.f,.303f,.072f),sm(.02,.59,t));
    hot=mix(hot,V(1.f,.77f,.485f),sm(.5,.92,t));
    return mix(hot,V(.52f,.78f,1.f),sm(.89,1.24,temp));
}
// Integrate multiple arcs of the ray crossing the emitting layer.
// Bake the co-rotating material at evenly spaced log radii.
kernel void bake(write_only image3d_t field,read_only image3d_t ns,float t){
    int4 id=(int4)(get_global_id(0),get_global_id(1),get_global_id(2),0);
    float3 uvw=(convert_float3(id.xyz)+.5f)/V(get_global_size(0),get_global_size(1),get_global_size(2));
    float theta=TAU*uvw.x;
    float lr=.75f+2.55f*uvw.y;
    float h=(uvw.z-.5f)*.084f;
    float r=expf(lr);
            // Differential rotation, sheared eddies and vertical optical depth
            float2 az=U(cos(theta),sin(theta));
            float4 a=n4(ns,V(.38f*az.x,.38f*az.y,1.94f*lr)+V(h*1.8f,h*.47f,t*.002f));
            float warp=.019f*a.z+.008f*a.w;
            float3 q=V(az.x*.86f,az.y*.86f,lr*6.4f)+V(h*4.f,h*2.f,warp*2.f);
            float4 b=n4(ns,q+.038f*a.xyz);
            float4 f=n4(ns,3.9f*q+.135f*b.xyz+.062f*a.yzx);
            float4 g=n4(ns,12.4f*q+.15f*f.xyz);
            float turb=.74f*a.x+.55f*b.y+.39f*f.z+.23f*g.w;
            float stream=n4(ns,V(az.x*.21f,az.y*.21f,lr*10.8f+.027f*a.w)).x;
            float width=.012f+.002f*a.y;
            float z=(h-.002f*a.w)/fmax(width,.009f);
            float env=sm(2.27,3.58,r+.18f*a.w)*rs(11.f,24.f,r+1.3f*b.z);
            float depth=87.f*env*expf(-z*z*.83f+1.13f*turb+.45f*stream);

    float hot=(1.016f-.471f*(lr-1.2f)+.109f*turb+.054f*stream);
    float emission=.65f*powf(4.2f/r,2.11f)*expf(.86f*turb+.53f*stream+.23f*g.x);
    write_imagef(field,id,(float4)(depth,hot,emission,1.f));
}
float4 disk(read_only image2d_t tab,read_only image3d_t ns,read_only image3d_t field,float ax,float3 n,float3 e,float t,float jitter,int steps){
    float3 color=0;
    float trans=1.f;
    float root=atan2(n.y,-e.y);
    float sini=sqrt(n.y*n.y+e.y*e.y);
    float arc=asin(fmin(.998f,.037f/sini));
    float lz=n.x*e.z-n.z*e.x;
    for(int k=0;k<3;k++){
        float node=root+PI*k;
        float lo=fmax(0.f,node-arc),hi=node+arc;
        float u0=read_imagef(tab,pixel,U(ax,lo*256.f/PI+.5f)).x;
        float u1=read_imagef(tab,pixel,U(ax,hi*256.f/PI+.5f)).x;
        if(u0>=1.f||u0<0.f||trans<.003f)break;
        if(fmin(u0,u1)>.459f||fmax(u0,u1)<.037f)continue;
        int count=k==0?steps:(k==1?max(6,steps/2):max(3,steps/4));
        float step=(hi-lo)/count;
        for(int j=0;j<count;j++){
            float ph=lo+step*(j+jitter);
            float u=read_imagef(tab,pixel,U(ax,ph*256.f/PI+.5f)).x;
            if(u<.039f||u>.456f)continue;
            float r=1.f/u;
            float3 pos=n*cos(ph)+e*sin(ph);
            float h=pos.y;
            float lr=native_log(r);
            float ang=atan2(pos.z,pos.x);
            float vel=2.95f*u*sqrt(u);
            float theta=ang-vel*(t-36.f)-.47f*lr;
            float alpha,heat,emission;
            if(t>=22.f){
                float4 gas=n4(field,V(theta/TAU,(lr-.75f)/2.55f,h/.084f+.5f));
                alpha=1.f-expf(-step*gas.x);
                float doppler=sqrt(1.f-1.38f*u)/(1.f+.60f*lz*sqrt(u));
                heat=gas.y*doppler;
                emission=gas.z*doppler*doppler*doppler;
            }else{
            // Differential rotation, sheared eddies and vertical optical depth
            float2 az=U(cos(theta),sin(theta));
            float4 a=n4(ns,V(.38f*az.x,.38f*az.y,1.94f*lr)+V(h*1.8f,h*.47f,t*.002f));
            float warp=.019f*a.z+.008f*a.w;
            float3 q=V(az.x*.86f,az.y*.86f,lr*6.4f)+V(h*4.f,h*2.f,warp*2.f);
            float4 b=n4(ns,q+.038f*a.xyz);
            float4 f=n4(ns,3.9f*q+.135f*b.xyz+.062f*a.yzx);
            float4 g=n4(ns,12.4f*q+.15f*f.xyz);
            float turb=.74f*a.x+.55f*b.y+.39f*f.z+.23f*g.w;
            float stream=n4(ns,V(az.x*.21f,az.y*.21f,lr*10.8f+.027f*a.w)).x;
            float width=.012f+.002f*a.y;
            float z=(h-.002f*a.w)/fmax(width,.009f);
            float env=sm(2.27,3.58,r+.18f*a.w)*rs(11.f,24.f,r+1.3f*b.z);
            float depth=step*87.f*env*expf(-z*z*.83f+1.13f*turb+.45f*stream);
            alpha=1.f-expf(-depth);
            float doppler=sqrt(1.f-1.38f*u)/(1.f+.60f*lz*sqrt(u));
            heat=(1.016f-.471f*(lr-1.2f)+.109f*turb+.054f*stream)*doppler;
            float bright=powf(4.2f*u,2.11f)*doppler*doppler*doppler;
            emission=.65f*bright*expf(.86f*turb+.53f*stream+.23f*g.x);
            }
            color+=trans*alpha*fire(heat)*emission;
            trans*=1.f-alpha;
            if(trans<.003f)break;
        }
    }
    return (float4)(color,trans);
}
float3 space(read_only image2d_t tab,read_only image2d_t esc,read_only image3d_t ns,read_only image2d_t sky,read_only image3d_t field,Camera c,float2 uv,float t,float j,int steps){
    float3 n=V(cos(c.az)*cos(c.el),sin(c.el),sin(c.az)*cos(c.el));
    float3 right=V(-sin(c.az),0.f,cos(c.az));
    float3 up=cross(right,n);
    float2 p=uv*c.fov;
    float inv=t>=54.f?-1.f:1.f;
    float alpha=atan2(length(p),inv);
    float3 e=normalize(right*p.x+up*p.y);
    float ax=alpha*(16384.f/PI);
    float stop=read_imagef(esc,pixel,U(ax,.5f)).x;
    float3 col=0.f;
    if(stop>0.f){
        float3 ray=n*cos(stop)+e*sin(stop);
        col=skycol(sky,ray);
    }
    float4 gas=disk(tab,ns,field,ax,n,e,t,j,steps);
    col=col*gas.w+gas.xyz;
    float critical=asin(fmin(1.f,2.5980762f*sqrt(1.f-1.f/c.r)/c.r));
    critical=c.r<1.5f?PI-critical:critical;
    float delta=fabs(alpha-critical)/fmax(.1f,sin(critical));
    float3 edgeColor=mix(V(1.f,.38f,.095f),V(1.f,.85f,.68f),sat(.5f+.48f*dot(e,right)));
    col+=gas.w*edgeColor*(2.8f*expf(-delta*620.f)+.058f*expf(-delta*33.f));
    return col*c.ex;
}

// Near-field eclipsing world. Planet radius is one local length unit.
float3 moon(float3 background,float2 uv,read_only image3d_t ns,float t,Camera c){
    float k=t*.1f;
    float3 ray=normalize(V(uv.x*c.fov,uv.y*c.fov,1.f));
    float dist=1.52f+.64f*k;
    float elevation=asin(1.f/dist)-(.244f-.469f*k-.045f*k*k);
    float tilt=-.31f+.14f*k;
    float3 axis=V(sin(tilt),cos(tilt),0.f);
    float3 cen=dist*(V(0,0,cos(elevation))-axis*sin(elevation));
    float hit=dot(cen,ray);
    float3 impact=hit*ray-cen;
    float altitude=length(impact)-1.f;
    if(altitude>.08f||hit<0.f)return background;
    float3 light=normalize(V(-.26f,.25f,1.f));
    float3 nn=normalize(impact);
    float sun=sat(dot(nn,light)+.15f);
    float3 scatter=mix(V(.015f,.078f,.21f),V(.65f,.32f,.09f),sun*sun);
    float3 atmos=scatter*(.29f+1.1f*sun)*expf(-fabs(altitude)*109.f);
    atmos+=V(.47f,.73f,1.f)*(.055f+.5f*sun)*expf(-fabs(altitude)*672.f);
    if(altitude>0.f)return background*(1.f-.69f*expf(-altitude*167.f))+atmos;
    float3 normal=impact-ray*sqrt(fmax(0.f,1.f-dot(impact,impact)));
    float3 p=V(normal.x*cos(.094f*t)+normal.z*sin(.094f*t),normal.y,normal.z*cos(.094f*t)-normal.x*sin(.094f*t));
    float4 a=n4(ns,p*.71f),b=n4(ns,p*1.85f+.071f*a.xzw);
    float4 f=n4(ns,p*6.13f+.13f*b.xyz),g=n4(ns,p*26.4f+.15f*f.xyz);
    float4 m=n4(ns,p*114.5f+.17f*g.zyx);
    float ridges=fabs(a.x+.55f*b.x+.25f*f.y+.11f*g.w+.035f*m.w);
    float land=sm(-.45,.91,a.z+b.w*.56f+f.w*.33f);
    float3 norm=normalize(normal+.05f*(b.xyz+f.xyz+g.xyz+.62f*m.xyz));
    float facing=sat(dot(norm,light)+.025f);
    float3 base=mix(V(.020f,.04f,.074f),V(.132f,.169f,.217f),land)*(.85f+.23f*g.z+.16f*m.x);
    float3 day=V(1.f,.49f,.19f)*base*facing*3.7f;
    float3 night=base*(.023f+.062f*sat(dot(normal,V(-.7f,.4f,-.4f))));
    float fissure=expf(-ridges*50.f)*sm(.32f,1.4f,b.z+.54f*f.y+.4f*g.w);
    float3 cracks=V(1.f,.218f,.036f)*fissure*(.26f+.12f*a.x);
    return day+night+cracks+atmos;
}


// Near field fragment pass. Cull bounding spheres into 32x32 pixel bins.
#define BIN 128
float2 turn(float2 a,float t){
    return U(cos(t)*a.x-sin(t)*a.y,sin(t)*a.x+cos(t)*a.y);
}
float4 fragment(int i,float time){
    uint s=hash(i+384);
    float k=(time-22.f)/9.f;
    float z=3.f+53.f*rand1(s+3);
    float x=(rand1(s)-.5f)*54.f;
    float y=(rand1(s+1)+rand1(s+2)-1.f)*6.8f+.34f*x+1.3f*sin(z*.29f);
    float r=(.028f+.29f*powf(rand1(s+5),9.f))*(.33f+.67f*rand1(s+6));
    x+=k*(1.4f+1.1f*rand1(s+8));
    if(i<56)r*=3.2f;
    if(i==0){x=-4.8f+1.24f*k;y=-1.18f;z=10.3f;r=2.1f;}
    if(i==1){x=4.2f+.72f*k;y=1.65f;z=20.7f;r=2.23f;}
    if(i==2){x=.97f+k*1.37f;y=-1.8f;z=25.3f;r=1.3f;}
    if(i==3){x=-6.f+1.2f*k;y=2.91f;z=32.f;r=2.53f;}
    if(i==4){x=-1.12f+.16f*k;y=1.37f;z=14.51f;r=.73f;}
    if(i==5){x=.76f+.2f*k;y=-.81f;z=6.12f;r=.49f;}
    if(i>5399){
        float v=(rand1(s+6)-.5f)*6.f;
        x=-4.8f+1.24f*k+v+.86f*rand1(s);
        y=-1.18f+.73f*v+1.3f*(rand1(s+1)-.5f);
        z=10.3f+v+2.f*(rand1(s+2)-.5f);
        r*=.78f;
    }
    if(i>=5200&&i<5400){
        float v=(rand1(s+6)-.5f)*8.f;
        x=4.2f+.72f*k+v+1.26f*(rand1(s)-.5f);
        y=1.65f-.38f*v+2.7f*(rand1(s+1)-.5f);
        z=20.7f+v+3.4f*(rand1(s+2)-.5f);
        r*=.68f;
    }
    z-=k*(20.f+8.f*k);
    float2 center=turn(U(x,y-.55f*k),-.85f*k+.16f);
    return (float4)(center,z,r);
}
kernel void tiles(global int* bins,int w,int h,float t){
    int i=get_global_id(0);
    float4 a=fragment(i,t);
    if(a.z<a.w*.8f)return;
    float range=(a.w*2.9f+.04f);
    float2 center=(U(a.x,-a.y)/a.z+U((float)w/h,1.f))*.5f*h;
    float size=range/fmax(.05f,a.z-a.w)*.5f*h;
    int2 lo=max((int2)0,convert_int2(floor((center-size)/32.f)));
    int2 hi=min((int2)((w-1)/32,(h-1)/32),convert_int2(floor((center+size)/32.f)));
    for(int y=lo.y;y<=hi.y;y++)for(int x=lo.x;x<=hi.x;x++){
        int offset=(x+y*((w+31)/32))*BIN;
        int j=atomic_inc(bins+offset);
        if(j<BIN-1)bins[offset+1+j]=i;
    }
}
float3 rotor(float3 p,float a,float b){
    p.xy=turn(p.xy,a);p.yz=turn(p.yz,b);
    return p;
}
float shape(read_only image3d_t ns,float3 p,float3 seed){
    float4 a=n4(ns,p*.189f+seed);
    float4 b=n4(ns,p*.59f+seed);
    float d=length(p*V(1.07f,1.34f,1.18f))-.814f;
    d=fmax(d,dot(p,V(.36f,-.86f,.36f))-.48f);
    d=fmax(d,dot(p,V(-.66f,.27f,-.69f))-.5f);
    return d+.092f*a.x+.027f*b.y+.008f*n4(ns,p*1.9f+seed).z;
}
float3 rubble(float3 bg,read_only image3d_t ns,float2 uv,global int* bins,float t){
    int ntile=(get_global_size(0)+31)/32;
    int offset=(get_global_id(0)/32+(get_global_id(1)/32)*ntile)*BIN;
    int count=min(BIN-1,bins[offset]);
    float3 ray=normalize(V(uv.x,uv.y,1.f));
    float nearest=100.f;
    float3 c=bg;
    for(int j=0;j<count;j++){
        int i=bins[offset+1+j];
        float4 a=fragment(i,t);
        float center=dot(ray,a.xyz);
        float3 side=(center*ray-a.xyz)/a.w;
        float r2=dot(side,side);
        if(r2>1.f||center<.18f||center-a.w>=nearest)continue;
        float at=-sqrt(1.f-r2);
        uint s=hash(i+2);
        float3 seed=V(rand1(s),rand1(s+1),rand1(s+2));
        float az=seed.x*17.f+(t-22.f)*(.32f+seed.z*.56f);
        float el=seed.y*9.f+(t-22.f)*(.23f-seed.y*.71f);
        float3 rd=rotor(ray,az,el),p0=rotor(side,az,el),p;
        float eps=clamp(.00055f*center/a.w,.002f,.042f);
        bool hit=false;
        for(int k=0;k<31;k++){
            p=p0+rd*at;
            float d=shape(ns,p,seed);
            if(d<eps){hit=true;break;}
            at+=d*.56f;
            if(at>1.f)break;
        }
        if(!hit||center+at*a.w>=nearest)continue;
        nearest=center+at*a.w;
        float2 e=U(fmax(.009f,eps),0.f);
        float3 grad=V(shape(ns,p+e.xyy,seed)-shape(ns,p-e.xyy,seed),shape(ns,p+e.yxy,seed)-shape(ns,p-e.yxy,seed),shape(ns,p+e.yyx,seed)-shape(ns,p-e.yyx,seed));
        float4 b=n4(ns,p*1.94f+seed),f=n4(ns,p*6.3f+seed),g=n4(ns,p*23.f+seed);
        float3 norm=normalize(normalize(grad)+.148f*b.xyz+.087f*f.yzx+.069f*g.zxy);
        float3 L=rotor(normalize(V(-.58f-uv.x*.22f,-.28f-uv.y*.18f,1.f)),az,el);
        float light=sat(dot(norm,L));
        float rim=sq(1.f-sat(-dot(norm,rd)));
        float occlusion=sat(.5f+shape(ns,p+L*.22f,seed)*3.f);
        float rock=.66f+.22f*b.w+.14f*f.y+.08f*g.w;
        float veins=fabs(.76f*n4(ns,p*.53f+seed).x+.24f*b.z+.087f*f.x+.032f*g.x);
        float firelight=expf(-veins*33.f)*sm(.27,1.31,b.w+.19f*g.x);
        c=V(1.f,.44f,.14f)*(1.02f*light*light*occlusion*(.51f+rim)*rock+1.23f*firelight);
        c+=V(.025f,.044f,.074f)*(.1f+.75f*sat(dot(norm,-L)))*rock;
        c+=V(.055f,.018f,.005f)*sm(4.f,45.f,center);
    }
    return c;
}


// Magnetically confined plasma loops, evaluated in a local tangent frame.
float3 prominences(float3 bg,read_only image3d_t ns,float2 p,Camera cam,float t,float jitter){
    float3 ray=normalize(V(p.x*cam.fov,p.y*cam.fov,1.f));
    float height=cam.r*sin(cam.el);
    float maxd=ray.y<-.001f?height/-ray.y:14.f;
    float3 c=bg;
    for(int k=0;k<9;k++){
        float s=rand1(k+541);
        float r=.36f+.95f*s;
        float x=(k%2==0?-1.f:1.f)*(1.4f+s*1.73f);
        float z=3.5f+2.62f*k-2.18f*(t-31.f);
        float orient=.42f+rand1(k+73)*2.1f;
        if(k==0){x=1.8f;r=1.28f;orient=.8f;}
        if(k==2){x=-.86f;r=1.61f;orient=-.49f;}
        if(k==4){x=.63f;r=1.08f;orient=.44f;}
        if(k==6){x=-.49f;r=1.14f;orient=-.33f;}
        if(k==7){x=2.3f;r=1.72f;orient=1.27f;}
        float3 center=V(x,-height,z);
        float dist=dot(center,ray);
        float3 side=(dist*ray-center)/r;
        float m=1.88f-dot(side,side);
        if(m<0.f||dist-r*1.38f>maxd||dist+r*1.38f<0.f)continue;
        float end=fmin(sqrt(m),(maxd-dist)/r);
        float at=fmax(-sqrt(m),(.045f-dist)/r);
        float3 v=ray;
        v.xz=turn(v.xz,orient);
        side.xz=turn(side.xz,orient);
        float weight=rs(6.f,14.f,dist)*(.56f+.43f*cos(t*2.1f+k));
        float3 emission=0.f;
        for(int ii=0;ii<64&&at<end;ii++){
            float3 pt=side+at*v;
            float2 section=U(length(pt.xy)-1.f,pt.z);
            float rim=length(section);
            float stride=fmax(.021f,.62f*(rim-.21f));
            if(rim<.34f){
                float a=atan2(pt.y,pt.x);
                float2 crosssec=turn(section,2.3f*a-t*1.46f);
                float3 q=V(crosssec.x*1.22f,crosssec.y*1.22f,a*.142f+t*.138f)+s;
                float4 A=n4(ns,q);
                float4 B=n4(ns,q*4.56f+.148f*A.xyz);
                float4 C=n4(ns,q*13.7f+.24f*B.zxy);
                float density=expf(-rim*rim*45.f+.99f*A.x+.64f*B.z+.49f*C.w);
                float strand=expf(-15.f*fabs(A.y+.19f*B.x+.065f*C.x));
                float intensity=density*(.122f+strand*2.26f)*(.23f+1.38f*sm(-.91,.97,A.w+B.y*.35f))*sm(-.05,.16,pt.y);
                emission+=intensity*fire(.27f+.15f*A.z+.29f*strand+.13f*B.y)*stride*15.f;
            }
            at+=stride;
        }
        c+=emission*weight;
    }
    return c;
}

// Thin motes in a local space swept by the camera.
float3 motes(float2 p,float t,float roll){
    float speed=t<42.f?2.65f:1.45f+.064f*sq(t-42.f);
    float travel=t<42.f?(t-31.f)*speed:1.45f*(t-42.f)+.02133f*sq(t-42.f)*(t-42.f);
    float3 c=0;
    float2 dir=turn(p,roll*.64f);
    int start=(int)floor(travel);
    for(int k=0;k<12;k++){
        int z=start+k;
        float depth=z+.51f-travel;
        if(depth<.2f)continue;
        float2 uv=dir*depth+U(t*.35f,-.11f*t);
        int2 cell=convert_int2(floor(uv));
        uint h=hash(cell.x*397u+cell.y*2471u+z*55457u);
        float2 xy=uv-floor(uv)-(.16f+.68f*U(rand1(h),rand1(h+1)));
        float omega=t<42.f?.21527f*sin((t-31.f)*.672727f):.14833f+.00757f*sq(t-42.f);
        float2 velocity=-speed*dir+depth*.64f*omega*U(-dir.y,dir.x)+U(.35f,-.11f);
        float2 trail=normalize(velocity);
        float along=dot(trail,xy);
        float across=dot(U(-trail.y,trail.x),xy);
        float size=.002f+.008f*rand1(h+2);
        float tail=fmin(.11f,.005f+.006f*length(velocity))*(.55f+.45f*rand1(h+4));
        float weight=expf(-sq(across/size)-sq(along/tail))*rs(6.f,11.f,depth)*sm(.28,.89,depth);
        c+=V(1.f,.32f,.056f)*weight*(.09f+1.74f*rand1(h+3))*sm(.19f,.91f,rand1(h+5));
    }
    return c*rs(51.9f,53.91f,t);
}

// Speculative interior, after the shrinking last view of the sky.
// The camera travels through nested, twisted caustic sheets in a turbulent volume.
float3 interior(float2 uv,read_only image3d_t ns,float t,float jitter,int steps){
    float time=t-62.f;
    float x=sat(time/5.5f);
    float cut=1.f-sm(67.26,67.58,t);
    float pulse=sm(61.86,62.31,t)*rs(67.18,67.57,t);
    float echo=sm(68.28,68.92,t)*rs(69.08,71.54,t);
    float r=length(uv);
    float3 col=0.f;
    float3 cold=V(.113f,.421f,1.f),warm=V(1.f,.42f,.096f);
    float3 tint=mix(cold,V(1.f,.64f,.3f),x);
    float scale=(.42f+2.2f*x*x+6.7f*sm(.84,1.f,x));
    float core=expf(-r*48.f/scale)*1.18f+5.7f*expf(-sq(r*170.f/scale));
    float spike=expf(-fabs(uv.y)*308.f/scale-fabs(uv.x)*5.2f/scale);
    col+=pulse*tint*(core+.125f*spike);
    col+=V(.62f,.81f,1.f)*(1.73f*expf(-sq(r*340.f))+.24f*expf(-r*52.f)+.043f*expf(-fabs(uv.y)*403.f-fabs(uv.x)*14.f))*echo;
    if(t<67.58f&&t>=62.f){
        float h=sm(.012f,.27f,x);
        float travel=3.f*x+11.f*x*x+3.f*x*x*x;
        float2 u=turn(uv,.76f*time+.71f*x*x);
        float rad=fmax(.036f,r);
        float center=1.f/rad;
        float start=.34f*center;
        float end=fmin(21.f,1.75f*center);
        int n=steps*2;
        float trans=1.f;
        float dz=(end-start)/n;
        float3 fog=0.f;
        for(int j=0;j<n;j++){
            float z=start+dz*(j+jitter);
            float Z=z+travel;
            float2 q=u*z+U(cos(Z*.83f),sin(Z*1.22f))*.14f;
            q=turn(q,.36f*Z+.13f*sin(Z*.87f));
            float3 coord=V(q.x*.255f,q.y*.255f,Z*.065f);
            float4 a=n4(ns,coord);
            float4 b=n4(ns,coord*3.53f+.068f*a.xyz);
            float4 f=n4(ns,coord*9.91f+.23f*b.zxy+.045f*a.yzw);
            float4 g=n4(ns,coord*30.77f+.15f*f.zxy);
            float d=length(q)-1.f+.19f*a.y+.074f*b.w+.032f*f.z+.011f*g.y;
            float hot=expf(-sq(d*9.3f));
            float caustic=expf(-fabs(d)*46.f)+.38f*expf(-fabs(d-.114f)*39.f);
            float power=expf(.88f*a.z+.73f*b.x+.52f*f.w+.39f*g.w);
            float density=(.018f*expf(-sq(d*3.f))+hot*.15f+caustic*1.29f)*power;
            float3 color=mix(cold,warm,sm(-.83,.64,a.x+.56f*b.y+.15f*f.x+1.06f*(x-.65f)));
            float alpha=1.f-expf(-density*dz*1.75f);
            fog+=trans*alpha*color*(.28f+hot*.24f+caustic*2.48f);
            trans*=1.f-alpha*.57f;
        }
        float3 streams=0;
        // Overlapping depth layers of radially stretched, luminous grains
        for(int i=0;i<11;i++){
            float z0=i+1.f;
            float z=z0+floor(travel)-travel;
            float2 v=u*z*3.9f;
            int2 cell=convert_int2(floor(v));
            uint s=hash(cell.x*2339u+cell.y*539u+(int)(z0+floor(travel))*3947u);
            float2 p=v-floor(v)-.21f-.58f*U(rand1(s),rand1(s+1));
            float across=dot(p,U(u.y,-u.x))/rad;
            float along=dot(p,u)/rad;
            float form=expf(-sq(across/.023f)-sq(along/(.052f+.15f*x)));
            streams+=form*mix(cold,warm,rand1(s+2))*sm(.08,.7,z)*rs(7.f,10.f,z)*rand1(s+3);
        }
        col+=cut*h*(fog*(.47f+x*.68f)+1.36f*streams)*sm(.038f,.135f,r);
    }
    col+=V(.92f,.96f,1.f)*4.3f*expf(-sq((t-67.414f)/.119f))*expf(-r*.96f);
    return col;
}

kernel void trace(global float4 *acc,global int* bins,read_only image2d_t tab,read_only image2d_t esc,read_only image3d_t ns,read_only image2d_t sky,read_only image3d_t field,float t,float dx,float dy,int sample,int steps,int countSamples){
    int x=get_global_id(0),y=get_global_id(1),w=get_global_size(0),h=get_global_size(1);
    int idx=x+y*w;
    float jitter=0.f;
    jitter=.5f+.88f*(((sample*(countSamples==4||countSamples==10?3:5))%countSamples+.33f+.34f*rand1(idx*1237u+sample*234725u))/countSamples-.5f);
    float2 uv=(U(x+.5f+dx,h-y-.5f+dy)-.5f*U(w,h))*2.f/h;
    Camera c=setup(t);
    float2 p=uv+U(c.sx,c.sy);
    p=U(cos(c.roll)*p.x-sin(c.roll)*p.y,sin(c.roll)*p.x+cos(c.roll)*p.y);
    float3 col=t<62.f?space(tab,esc,ns,sky,field,c,p,t,jitter,steps):interior(uv,ns,t,jitter,steps);
    if(t<10.f)col=moon(col,uv,ns,t,c);
    if(t>=22.f&&t<31.f)col=rubble(col,ns,uv,bins,t);
    if(t>=31.f&&t<42.f)col=prominences(col,ns,p,c,t,jitter);
    if(t>=31.f&&t<54.f)col+=motes(uv,t,c.roll);
    acc[idx]=(sample?acc[idx]:(float4)(0))+(float4)(fmin(col,65.f),1.f);
}
kernel void resolve(global float4* acc,write_only image2d_t out,int n){
    int2 id=(int2)(get_global_id(0),get_global_id(1));
    write_imagef(out,id,acc[id.x+id.y*get_global_size(0)]/n);
}
kernel void pyramid(read_only image2d_t src,write_only image2d_t dst){
    int2 id=(int2)(get_global_id(0),get_global_id(1));
    float2 st=(convert_float2(id)+.5f)/convert_float2(get_image_dim(dst));
    float2 dx=1.f/convert_float2(get_image_dim(src));
    float4 col=0;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)
        col+=read_imagef(src,edge,st+U(x,y)*dx*1.37f)*((x?1.f:2.f)*(y?1.f:2.f));
    write_imagef(dst,id,col*.0625f);
}
#define val(im,p) read_imagef(im,edge,p).xyz
float3 tonemap(float3 x){
    x=fmax(0.f,x-.0015f);
    float3 y=(x*(2.51f*x+.03f))/(x*(2.43f*x+.59f)+.14f);
    return pow(sat(y), (float3)(.454545f));
}
kernel void grade(global ushort *out,read_only image2d_t s0,read_only image2d_t s1,read_only image2d_t s2,read_only image2d_t s3,read_only image2d_t s4,read_only image2d_t s5,read_only image2d_t s6,read_only image2d_t s7,float t){
    int2 id=(int2)(get_global_id(0),get_global_id(1));
    int idx=id.x+id.y*get_global_size(0);
    float2 p=(convert_float2(id)+.5f)/convert_float2(get_image_dim(s0));
    float3 col=val(s0,p);
    float3 streak=0.f;
    for(int i=-20;i<=20;i++){
        float2 q=U(i*.0065f,0);
        streak+=fmax(val(s3,p+q)-.72f,0.f)*expf(-fabs(i*.126f));
    }
    col+=streak*V(.0018f,.00108f,.00068f);
    if(t>=62.f&&t<67.6f){
        float2 px=1.f/convert_float2(get_image_dim(s0));
        col=.34f*col+.165f*(val(s0,p+px*.84f)+val(s0,p-px*.84f)+val(s0,p+px*U(.84f,-.84f))+val(s0,p+px*U(-.84f,.84f)));
    }
    float3 bloom=.038f*val(s1,p)+.032f*val(s2,p)+.026f*val(s3,p)+.023f*val(s4,p)+.019f*val(s5,p)+.015f*val(s6,p)+.012f*val(s7,p);
    float2 u=p-.5f;
    col+=bloom*V(1.07f,.78f,.6f);
    if(t<10.f){
        float2 v=(p-U(.396f,.495f))*U(1.77778f,1.f);
        float glint=expf(-sq((t-4.82f)/.51f));
        col+=glint*V(.39f,.186f,.067f)*(expf(-length(v)*15.f)+.39f*expf(-fabs(v.y)*235.f-fabs(v.x)*4.f));
    }
    col*=.85f*expf(-1.17f*dot(u,u));
    col=tonemap(col);
    col*=sm(.04f,1.45f,t);
    col+=(rand1(idx+hash((uint)(t*24)))-.5f)*.009f;
    vstore3(convert_ushort3_sat_rte(col*65535.f),idx,out);
}
