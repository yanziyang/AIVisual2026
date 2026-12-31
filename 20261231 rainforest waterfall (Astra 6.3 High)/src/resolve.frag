#version 430
#common
in vec2 uv;
out vec4 frag;
uniform sampler2D scene,mirror,windowTex;
uniform vec2 span,offset;
uniform float overscan;
uniform mat3 view;
uniform mat4 mirrorVP,windowVP,fullVP;
vec2 project(mat4 m,vec3 p){
    vec4 q=m*vec4(p,1.);
    return q.xy/q.w*.5+.5;
}
vec4 trace(sampler2D tex,vec2 st,vec3 d){
    vec4 s=textureLod(tex,clamp(st,vec2(.0001),vec2(.9999)),0.);
    return s.w>79.9?vec4(sky(d),80.):s;
}
vec3 waterFog(vec3 c,float t){
    vec3 T=exp(-vec3(.49,.246,.268)*t);
    return mix(vec3(.009,.082,.062),c,T);
}
vec3 air(vec3 c,float d){
    return mix(c,vec3(.17,.23,.26),1.-exp(-.007*d));
}
float foam(vec2 p,float distance){
    vec2 r=p-vec2(-.84,1.94);
    r.x-=clamp(r.x,-.85,.85);
    float radius=length(r);
    vec2 dir=r/(radius+.01);
    float ft=fract(time*.39);
    float ft2=fract(time*.39+.5);
    vec2 eddy=textureLod(field,p*.138+time*.027,0.).rg-.5;
    vec2 q=p*.31+.24*eddy;
    vec3 a=textureLod(field,q-dir*.4*ft,0.).rgb;
    vec3 b=textureLod(field,q-dir*.4*ft2,0.).rgb;
    vec3 flow=mix(a,b,abs(2.*ft-1.));
    float sheet=1.-smoothstep(.23,2.95,radius+.79*eddy.x+1.42*flow.x-.64);
    float lace=1.-smoothstep(.015,.13,abs(flow.z-.5));
    return sat(smoothstep(.23,.79,sheet+.55*flow.x-.23)*(.46+.35*lace+.29*flow.y)+
               .76*sheet*sheet+.52*smoothstep(.61,.84,flow.y)*exp(-.43*radius));
}
float contact(vec2 tc,float z){
    float angle=textureLod(rnd,gl_FragCoord.xy/512.,0.).r*6.28;
    float v=0.;
    vec2 stepUV=vec2(.5)/span/overscan;
    vec2 D=vec2(cos(angle),sin(angle));
    for(int i=0;i<12;i++){
        float r=.015+.41*sq((float(i)+.51)/12.);
        vec2 delta=r*stepUV/max(.81,z)*D;
        float l=z-textureLod(scene,tc+delta,0.).a;
        float h=z-textureLod(scene,tc-delta,0.).a;
        float occ=.5*(l/sqrt(l*l+r*r)+h/sqrt(h*h+r*r));
        v+=sat(occ-.13)*(1.-smoothstep(.25,1.24,max(l,h)));
        D=mat2(-.73737,.67549,-.67549,-.73737)*D;
    }
    return 1.-min(.68,v*.114);
}
vec4 river(vec3 d){
    vec2 tc=(uv-.5)/overscan+.5;
    vec4 a=trace(scene,tc,d);
    float t=-eye.y/d.y;
    bool below=eye.y<0.;
    if(t<0. || t>a.a || t>75.){
        a.rgb*=contact(tc,a.a);
        return a;
    }
    vec3 p=eye+d*t;
    float impact=length((p.xz-vec2(-.87,2.))*vec2(.69,1.));
    vec2 delta=normalize(p.xz-vec2(-.87,2.));
    float activeWater=exp(-.48*impact);
    vec2 grad=waveSlope(p.xz)*(.204+.68*activeWater);
    grad+=.068*delta*sin(impact*15.-time*13.)*exp(-.21*impact);
    grad*=mix(1.,.44,smoothstep(6.,36.,t));
    vec3 n=normalize(vec3(grad.x,1.,grad.y))*(below?-1.:1.);
    float cosine=sat(dot(-d,n));
    vec3 bounce=reflect(d,n);
    vec3 bend=refract(d,n,below?1.333:.75);
    bounce.y=below?min(-.012,bounce.y):max(.012,bounce.y);
    vec3 flatDir=vec3(d.x,-d.y,d.z);
    vec4 plane=trace(mirror,project(mirrorVP,p+flatDir*10.),flatDir);
    vec2 mr=project(mirrorVP,p+bounce*max(.02,plane.a-t));
    vec4 m=trace(mirror,mr,bounce);
    float edge=smoothstep(.46,.5,max(abs(mr.x-.5),abs(mr.y-.5)));
    float bad=smoothstep(.31,.62,(m.a-plane.a)/max(1.,plane.a))*(1.-smoothstep(1.,5.,plane.a-t));
    m=mix(m,plane,max(edge,bad));
    if(!below){
        m.rgb=mix(m.rgb,vec3(.039,.079,.048),smoothstep(32.,51.,m.a)*(1.-smoothstep(.15,.37,bounce.y)));
        // Hide disocclusions if the reflection ray exits the reflected view.
        m.rgb=mix(m.rgb,min(m.rgb,vec3(.25)),smoothstep(8.,18.,m.a-t)*(1.-smoothstep(.015,.061,bounce.y))*.73);
    }
    float F=.022+.978*pow(1.-cosine,5.);
    if(below){
        vec3 c=mix(m.rgb,vec3(.005,.065,.088),1.-exp(-.21*max(0.,m.a-t)));
        if(dot(bend,bend)>.1){
            vec4 l=trace(windowTex,project(windowVP,p+bend*13.),bend);
            F=.02+.98*pow(1.-sat(dot(bend,-n)),5.);
            c=mix(air(l.rgb,l.a),c,F);
        }
        return vec4(c,t);
    }
    // A projected secondary ray through the pool. Clamp at silhouettes.
    vec2 tr=project(VP,p+bend*min(1.81,6./max(.25,t)));
    float outOfBounds=smoothstep(.45,.5,max(abs(tr.x-.5),abs(tr.y-.5)));
    vec4 b=trace(scene,mix(tr,tc,outOfBounds),d);
    b=mix(b,a,1.-smoothstep(.0,.48,b.a-t));
    vec3 c=waterFog(b.rgb,max(0.,b.a-t));
    vec3 spec=air(m.rgb,max(0.,m.a-t));
    vec3 halfV=normalize(sun-d);
    vec3 hue=mix(c,spec,F*.88+.066);
    hue+=sunlight*shadow(p)*pow(sat(dot(n,halfV)),930.)*4.;
    if(impact<8.0){
        float white=foam(p.xz,t);
        hue=mix(hue,vec3(.39,.57,.62)*(.72+.56*white+.67*shadow(p)),white);
    }
    return vec4(hue,t);
}
void main(){
    vec2 xy=uv*2.-1.+offset;
    vec3 d=normalize(view*vec3(xy*span,-1.));
    vec4 a=river(d);
    vec4 q=fullVP*vec4(eye+d*max(.046,a.a),1.);
    gl_FragDepth=clamp(.5+.5*q.z/q.w,0.,.999999);
    frag=a;
}
