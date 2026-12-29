#version 430
uniform sampler2D image;
uniform vec2 pixel;
uniform float frame,exposure;
uniform int mode;
out vec4 col;
vec3 readAt(vec2 p){return textureLod(image,p,0.).rgb;}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 shoulder(vec3 c){
  vec3 t=max(vec3(0.),c-.64);
  return min(c,.64)+t/(1.+t*2.24);
}
void main(){
 if(gl_FragCoord.x<1. && gl_FragCoord.y<1.){
  float i=round(frame);
  col=vec4(mod(i,256.),floor(i/256.),183.,255.)/255.;return;
 }
 vec2 uv=gl_FragCoord.xy*pixel;
 vec2 q=uv-.5;
 float v=dot(q,q);
 vec3 c=readAt(uv);
 if(mode!=0){col=vec4(c,1.);return;}
 vec3 blur=vec3(0),halo=vec3(0);
 for(int i=0;i<12;i++){
    float a=2.40*float(i);
    vec2 off=vec2(cos(a),sin(a))*sqrt(float(i)+.5);
    blur+=readAt(uv+off*pixel*1.05);
    halo+=readAt(uv+off*.0028*vec2(1,1.78));
 }
 c+=.105*(c-blur/12.);
 c=mix(c,halo/12.,.043);
 c*=exposure*(1.036-.51*v-.47*v*v);
 c=shoulder(max(vec3(0),c));
 c=pow(c,vec3(.47));
 c=(c-.36)*1.073+.36;
 c+=vec3(.009,.016,.024)*(1.-smoothstep(.02,.58,c.g));
 c+=vec3(.012,.002,-.007)*smoothstep(.42,.88,c.g);
 float noise=hash(gl_FragCoord.xy+frame*vec2(3.,17.))+hash(gl_FragCoord.yx+frame*vec2(8.,5.))-1.;
 col=vec4(c+noise*.014,1.);
}
