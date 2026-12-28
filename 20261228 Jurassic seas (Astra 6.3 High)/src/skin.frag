#version 330
uniform sampler2D skin,lightmap;
uniform float time,haze,key;
uniform vec3 water;
uniform int kind;
in vec3 world,local;
in vec2 st;
in float blade;
out vec4 col;
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 v=normalize(-world);
 vec3 c=texture(skin,st).rgb;
 float spec=pow(1.-clamp(dot(n,v),0.,1.),3.);
 vec2 uv=vec2(local.x+.22*local.y,local.z+.46*local.y)*vec2(2.7,2.2);
 float ca=texture(lightmap,uv+vec2(.17,.08)*time).r+texture(lightmap,uv*1.4-vec2(.11,.12)*time).r;
 float diffuse=clamp(n.y*.76+.34,0.,1.);
 float lit=.46+.52*diffuse+(.085+.46*diffuse)*ca;
 lit*=.87+.13*sin(local.x*21.+time*3.);
 if(blade<0.)lit*=.63;
 vec3 base=c*vec3(.72,.99,1.10)*lit;
 base+=vec3(.41,.84,1.)*(.07*diffuse+spec*(.035+.4*diffuse)*(.5+ca));
 float highlight=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.34,.94,-.12)))),20.);
 base+=vec3(.45,.77,.98)*highlight*(.11+.29*ca);
 if(kind!=1 && distance(st,kind==0?vec2(.194,.44):vec2(.205,.254))<.026)base+=max(vec3(0),c-.24)*.48;
 float fog=clamp(haze*(1.-world.z*.009),.015,.98);
 base*=key;
 col=vec4(mix(base,water*(.75+.34*gl_FragCoord.w),fog),1.);
}
