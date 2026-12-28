#version 330
in vec4 seed;
uniform float time,scale,drift,run,bubbles;
out float alpha,gas;
void main(){
 float big=step(.77,seed.w);
 float z=fract(seed.z-run*.39)*.96+.04;
 float t=seed.w*72.;
 float x=fract(seed.x+drift*.22+sin(time*.87+t)*.019)-.5;
 float y=fract(seed.y+time*(.016+.02*seed.w+.23*bubbles*big)+.022*sin(time+t))-.5;
 vec2 pos=vec2(x,y)*2.5/(.28+z);
 float s=.6+2.*seed.w*seed.w;
 float bubble=big*bubbles;
 gl_PointSize=clamp(scale*s*(1.+bubble*3.)/(z+.07),1.,94.);
 gl_Position=vec4(pos,1.-.2/(z*15.),1.);
 alpha=(.14+.36*seed.w)*smoothstep(.04,.15,z)*(1.-smoothstep(.62,1.,z));
 gas=bubble;
}
