in vec2 uv;out vec4 frag;
uniform float rnd;
// Ambient contact from local depth neighborhoods
float contact(float z,vec3 v){
    if(z>300.)return 1.;
    float rad=clamp(.21*z,.14,3.9);
    vec2 px=vec2(res.y/res.x,1.)*rad/(z*fov*2.);
    vec3 p=v*z;
    vec3 ax=vec3(0.);float oc=0.;
    float a=rnd*6.283+hash(gl_FragCoord.xy)*6.283;
    vec2 dir=vec2(cos(a),sin(a));
    for(int j=0;j<6;++j){
        float rr=.04+.92*sq((float(j)+rnd)/6.);
        vec2 d=px*rr*dir;
        float z1=texture(src,uv+d).a,z2=texture(src,uv-d).a;
        float s=max(.002,rad*rr);
        float o1=(z-z1)/s,o2=(z-z2)/s;
        float g1=o1*inversesqrt(1.+sq(o1)),g2=o2*inversesqrt(1.+sq(o2));
        oc+=max(0.,g1+g2-.074)*(1.-smoothstep(.38,1.45,max(z-z1,z-z2)/rad));
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return exp(-oc*.39);
}
float vapor(vec3 p){
    vec3 a=(p-vec3(2.1,.3,.5)*tm)*.009;
    return textureLod(clouds,a,0.).r*.68+textureLod(clouds,a*3.65,0.).r*.32;
}
float cloudDensity(vec3 p){
    vec3 a=p*vec3(.00125,.0017,.00125)-vec3(.0011,.00035,.0002)*tm;
    float n=textureLod(clouds,a,0.).r*.64+textureLod(clouds,a*3.1,0.).r*.24+textureLod(clouds,a*9.,0.).r*.12;
    return sat((n-.51-(p.y+72.)*.0038)*6.);
}
vec3 cloudLight(vec3 c,vec3 v,float dist,float r){
    float nearZ=max(0.,(eye.y-35.)/max(.0001,-v.y));
    float limit=min(dist,1150.);
    if(nearZ>=limit||min(eye.y,eye.y+v.y*limit)>35.)return c;
    float scatter=pow(sat(dot(v,sun)),8.);
    float ds=(limit-nearZ)/46.;float tr=1.;vec3 col=vec3(0.);
    for(int j=0;j<46;++j){
        float t=nearZ+(float(j)+r)*ds;
        vec3 p=eye+t*v;
        float den=cloudDensity(p);
        if(den>.001){
            float sh=cloudDensity(p+sun*17.);
            float light=sat(.53+1.3*(den-sh)-.42*sh);
            vec3 q=mix(vec3(.146,.238,.398),vec3(1.43,1.22,1.),light)+amber*scatter*(.45+light);
            float a=1.-exp(-den*ds*.039);
            col+=tr*a*mix(q,mist(v),smoothstep(220.,1130.,t)); tr*=1.-a;
            if(tr<.008)break;
        }
    }
    return c*tr+col;
}
vec3 beamLight(vec3 p){
    vec3 q=(p-car)*mat3(model);
    vec3 c=vec3(0);
    if(q.z< -2.57){
        float z=-q.z-2.57;
        vec2 a=vec2(max(abs(q.x)-.59,0.),q.y)*vec2(.86,1.6);
        c+=vec3(.078,.134,.19)*exp(-dot(a,a)/sq(.19+.14*z)-.29*z)*smoothstep(5.,8.,tm);
    }
    if(q.z>2.55){
        float z=q.z-2.55;
        float d=length(vec2(abs(q.x)-.657,q.y+.096));
        c+=vec3(.16,.62,1.)*exp(-sq(d/(.126+.062*z))-z/(.1+boost*1.08))*boost*4.;
        c+=vec3(.41,.002,.001)*exp(-3.5*z-9.*abs(q.y-.2)-4.*max(0.,abs(q.x)-1.))*smoothstep(.29,1.,tm);
    }
    return c;
}
void main(){
    vec4 v0=texture(src,uv);
    vec3 v=ray(uv);float dist=v0.a;
    float r=fract(hash(gl_FragCoord.xy)+rnd);
    vec3 c=v0.rgb;
    c*=mix(contact(dist,v),1.,smoothstep(.61,1.9,max(max(c.r,c.g),c.b)));
    float t0=dot(car-eye,v);float a=max(0.,t0-13.),b=min(dist,t0+11.);
    if(b>a&&length(eye+v*t0-car)<7.){
        vec3 sum=vec3(0.);
        for(int j=0;j<16;j++)sum+=beamLight(eye+v*mix(a,b,(float(j)+r)/16.));
        c+=sum*(b-a)/16.;
    }
    if(zone==5){
        c=cloudLight(c,v,dist,r);
        float a=sat(dot(v,sun));
        vec3 toSun=sun-v;
        float h=dot(toSun,cam[1]),w=dot(toSun,cam[0]);
        float glare=pow(a,28.)*.28+pow(a,234.)*.44+.2*exp(-abs(h)*176.-abs(w)*5.);
        c+=vec3(1.,.491,.135)*glare*smoothstep(5.,173.,dist);
        c*=vec3(1.,.963,.912);
    }
    else if(zone!=4){
        float stepSize=min(dist,117.)/15.;
        vec3 sum=vec3(0);float tr=1.;
        for(int j=0;j<15;++j){
            vec3 p=eye+v*stepSize*(float(j)+r);
            float h=p.y-ground;
            float n=vapor(p);
            float density=smoothstep(.375,.82,n);
            float g=exp(-.47*abs(h));
            vec3 fog=mix(vec3(.085,.18,.26),vec3(.52,.33,.21),.5+.48*sin(.32*p.z));
            if(zone==0)fog=vec3(.32,.43,.5);
            if(zone==3)fog=vec3(.32,.44,.58);
            float d=stepSize*density*(g*(zone==0?.56:(zone==3?.079:.19))+.014);
            if(zone==1||zone==2){
                float jet=length(vec2(abs(p.x)-9.,mod(p.z+6.,26.)-13.));
                d+=stepSize*.32*exp(-.23*jet-.13*abs(p.y+4.))*density;
            }
            if(zone==7){
                float j=floor((p.z+21.)/42.);
                float h=p.y-10.-mod(j,3.)*6.;
                if(h>0.){
                    float rad=length(vec2(abs(p.x-.18*h)-23.,p.z-j*42.));
                    vec3 s=(p-vec3(1.,4.,0.)*tm)*.0044;
                    float f=textureLod(clouds,s,0.).r*.65+textureLod(clouds,s*3.1,0.).r*.35;
                    float steam=smoothstep(.19,.73,f)*exp(-sq(rad/(4.5+h*.27))-.047*h);
                    d+=stepSize*.37*steam;
                    fog+=vec3(.35,.69,.79)*steam+vec3(.18,.71,1.)*exp(-h*.33-rad*.052);
                }
            }
            if(zone==3){
                vec3 q=p-car;
                float wake=smoothstep(1.,4.,q.z)*exp(-abs(q.z)*.094-abs(h)*1.45-sq((abs(q.x)-1.15-abs(q.z)*.21)/1.12));
                d+=stepSize*.59*wake*(.12+n);
                fog+=vec3(.38,.54,.76)*wake;
            }
            float alpha=1.-exp(-d);
            sum+=alpha*tr*fog*(.69+n*.52);tr*=1.-alpha;
        }
        c=c*tr+sum;
    }
    frag=vec4(min(c,vec3(24.)),1.);
}
