in vec3 point, surfaceNormal;
out vec4 frag;
void main(){
    vec3 n=normalize(surfaceNormal);
    vec3 view=normalize(eye-point);
    float facing=sat(dot(n,view));
    vec3 r=reflect(-view,n);
    vec3 inside=refract(-view,n,1./1.333);
    vec3 exitNormal=normalize(n-2.*dot(inside,n)*inside);
    vec3 t=refract(inside,-exitNormal,1.333);
    float fresnel=.0204+.9796*pow(1.-facing,5.);
    vec3 earth=mix(vec3(.012,.036,.008),vec3(.16,.24,.028),noise(t.xz*38.+t.y*3.));
    float stems=smoothstep(.40,.64,noise(vec2(t.x*41.+t.y*8.,t.z*5.+t.y*3.)));
    float grassHorizon=-.04+.084*noise(vec2(t.x*42.+t.z*27.,.57))+.126*stems;
    float glassHorizon=smoothstep(grassHorizon-.010,grassHorizon+.026,t.y);
    vec3 through=mix(earth*(.50+.95*stems),skyBase(t)*.62,glassHorizon);
    vec3 outside=mix(earth,skyBase(r),smoothstep(-.08,.29,r.y));
    vec3 c=mix(through,outside,fresnel);
    float glint=pow(sat(dot(r,sun)),660.);
    float broad=pow(sat(dot(r,sun)),130.);
    c+=vec3(22.,12.,5.8)*(glint+.09*broad);
    c+=vec3(.31,.48,.17)*pow(sat(dot(t,-sun)),52.)*.7;
    c+=vec3(.81,.89,.99)*pow(sat(dot(r,normalize(vec3(-.73,.48,.32)))),96.)*.9;
    c*=.83+.17*smoothstep(.0,.3,facing);
    frag=vec4(c,1.);
}
