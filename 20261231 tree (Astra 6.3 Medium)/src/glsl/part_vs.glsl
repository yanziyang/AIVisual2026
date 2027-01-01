// Things in the air: dust, rain, snow, petals. Each lives in a box that wraps around a centre.
uniform mat4 uVP;uniform vec3 uCam,uRt,uUp,uPC;uniform vec4 uPart,uPart2,uWind;uniform float uPT;out vec2 vQ;out vec3 vP,vN;out vec4 vK;
// uPart: kind, size, box, fall speed | uPart2: streak seconds, near fade, seed, swirl
void main(){float i=float(gl_InstanceID)+uPart2.z;vec3 h=h33(vec3(i*.73,i*.317,uPart.x*7.+1.)),k=h33(vec3(i*.19,uPart.x+2.,i*.57));vec2 c=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.);vec3 vel=vec3(uWind.x,0.,uWind.y)*(.8+.5*k.x)*uPart2.w-vec3(0.,uPart.w*(.75+.5*k.y),0.);
 vec3 p=h*2.*uPart.z+vel*uPT;vec3 sw=vec3(sin(uPT*(1.1+k.x)+k.z*30.),.5*sin(uPT*(.9+k.y)+k.x*30.),cos(uPT*(1.3+k.z)+k.y*30.));p+=sw*(uPart.x<.5?uPart.z*.05:uPart.x>1.5?.12:0.);p=mod(p-(uPC-uPart.z),2.*uPart.z)+uPC-uPart.z;
 float s=uPart.y*(.5+k.x);vQ=c*2.-1.;vK=vec4(k,uPart.x);vN=-normalize(p-uCam);
 if(uPart.x>3.5){
 float t=uPT;
 if(uPart.x<4.5){
   float age=fract(h.x+t*.074);
   float ang=age*9.+floor(k.x*3.)*2.094+t*.39+.22*sw.x+.27*(h.z-.5);
   float rad=(1.3+2.45*sin(age*3.14))*(.8+.42*h.y)+.36*sw.z;
   p=vec3(rad*cos(ang),age*10.+.42*sw.y,rad*sin(ang));
   s*=smoothstep(0.,.2,age)*smoothstep(1.,.76,age)*smoothstep(42.,49.,t+age);
 }else{
   p=vec3((h.x-.5)*32.,.32+h.y*h.y*3.,(h.z-.5)*32.)+sw*.52;
 }
 vK.x=.09+pow(.5+.5*sin(k.y*60.+t*(1.4+k.z)),5.);
 vP=p+(uRt*vQ.x+uUp*vQ.y)*s;
}
else if(uPart.x>.5&&uPart.x<1.5){vec3 d=vel*uPart2.x,sd=normalize(cross(d,p-uCam));vP=p+d*(c.y-.5)+sd*(c.x-.5)*s;}
 else if(uPart.x>2.5){float a=uPT*(2.+3.*k.x)+k.y*30.,b=uPT*(1.4+2.*k.z)+k.x*20.;vec3 u=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)),w=normalize(cross(u,vec3(sin(a*.7),cos(a*.6),.3)));vN=cross(u,w);vP=p+(u*(c.x-.5)*.8+w*(c.y-.5)+vN*(c.x-.5)*(c.x-.5)*.7)*s;}
 else vP=p+(uRt*(c.x-.5)+uUp*(c.y-.5))*s;
 gl_Position=uVP*vec4(vP,1.);if(distance(p,uCam)<uPart2.y)gl_Position=vec4(2.,2.,2.,1.);}

