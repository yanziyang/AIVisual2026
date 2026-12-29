#version 430
// Estimate near-field occlusion and scatter light along the lens ray.
in vec2 uv;
out vec4 frag;
uniform sampler2D img,depthTex;
uniform sampler2DShadow farMap;
uniform float weight,lens,iteration;
uniform vec3 eye,sun;
uniform mat4 invVP,farVP;
float zdist(vec2 p){return .020001/(1.00005-texture(depthTex,p).r);}
void main(){
 vec3 color=texture(img,uv).rgb;
 float rnd=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+iteration*.618034));
 float z=zdist(uv);
 float occ=0.;
 float amp=clamp(.102*z,.086,.51);
 float rh=6.283185*rnd;
 vec2 off=vec2(cos(rh),sin(rh));
 if(z<34.){
    for(int i=0;i<8;i++){
      float rad=(float(i)+.5)*.125;
      float r=amp*(rad*rad+.024);
      vec2 uv1=off*vec2(.5,.88889)*r/(z*lens);
      float h=z-zdist(uv+uv1);
      float k=z-zdist(uv-uv1);
      float a=h/sqrt(h*h+r*r);
      float b=k/sqrt(k*k+r*r);
      occ+=max(0.,a*(1.-smoothstep(.26,1.,abs(h)/amp))+b*(1.-smoothstep(.26,1.,abs(k)/amp))-.093);
      off=mat2(-.73737,.67549,-.67549,-.73737)*off;
    }
    color*=exp(-.134*occ);
 }
 vec4 w=invVP*vec4(uv*2.-1.,0,1);
 vec3 ray=normalize(w.xyz/w.w-eye);
 float dist=min(31.,z*sqrt(1.+pow(length((2.*uv-1.)*vec2(1.,.5625))*lens,2.)));
 vec3 a=(farVP*vec4(eye,1)).xyz*.5+.5;
 vec3 b=(farVP*vec4(ray*dist,0)).xyz*.5;
 float light=0.;
 for(int i=0;i<9;i++){
   vec3 p=a+b*((float(i)+rnd)/9.);
   light+=texture(farMap,p);
 }
 float d=max(0.,dot(sun,ray));
 float shaft=light/9.*dist*(.00115+.015*pow(d,6.)+.035*pow(d,32.));
 color+=vec3(1.,.681,.296)*shaft;
 frag=vec4(color*weight,1.);
}
