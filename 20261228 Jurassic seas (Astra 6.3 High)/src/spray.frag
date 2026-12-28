#version 330
in float alpha,gas;
out vec4 col;
void main(){
 vec2 p=gl_PointCoord-.5;
 p.y*=1.+.14*gas;
 float r=length(p);
 float m=1.-smoothstep(.0,.49,r);
 float bubble=.52*exp(-abs(r-.36)*30.)+exp(-length(p+vec2(.12,.24))*12.)*2.4;
 col=vec4(.63,.9,1.,alpha*mix(m,bubble,gas));
}
