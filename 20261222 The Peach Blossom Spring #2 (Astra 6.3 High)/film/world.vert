in vec3 vertex,normal,color;
in vec2 coords;
out vec3 P,N,C;
out vec2 uv;
void main(){
 vec3 p=vertex;N=normal;C=color;uv=coords;
 vec2 q=coords*2.-1.;
 float a=vertex.x*18.72+vertex.z*7.897;
 if(kind==6||kind==26){
    float sz=.009+.015*fract(a);
    if(kind==6){
        p.y=mod(p.y-t*(.28+.093*cos(a)),9.);
        p.x+=sin(t*1.32+a)*.65+.36*cos(.74*t+a);
        p.z+=cos(t*.63+a)*.62;
        if(vertex.z>41.&&vertex.z<64.)p.y=-6.;
        if(fract(a*1.57)<.31 && vertex.z<40.){
            p.y=.013; p.z-=t*.081;
            p.xz+=rot(a)*q*sz;
        }else{
            vec2 w=rot(t*1.73+a)*(q*vec2(1.,.69+.3*sin(a+t*3.)));
            p.xy+=w*sz;p.z+=q.y*.014*sin(t+a);
        }
    }else p.xz+=rot(a)*q*sz;
    C=vec3(1.,.44+.41*fract(a*4.),.63+.27*fract(a*4.));
 }else if(kind==7){
    p+=vec3(sin(a+t*.34),cos(t*.57+a),sin(t*.52+a))*.53;
    p.xy+=q*(.002+.006*fract(a));
 }else if(kind==8){
    p.x+=((t-67.)*3.6-9.);
    p.y+=1.4*sin(t*.5+a)+.28*(t-66.);
    p.xy+=q*vec2(.88,.68);
 }else if(kind==9){
    p.x+=q.x*.015+coords.y*(sin(a)*.12+.082*sin(t*2.+p.z));
    p.y+=coords.y*(.27+.22*fract(a));
 }else if((kind>=10&&kind<=13)||kind==16||kind==19){
    float w=sin(p.z*1.13+p.x*.62+t*1.7)+.43*cos(p.x*2.37+t*2.06);
    p.x+=w*sq(uv.y)*(kind==13?.133:.042);p.y+=sq(uv.y)*w*.016;
 }
 if(kind>=20&&kind!=25){
    p.xy=rot(.016*sin(t*1.65))*p.xy;
    p.xz=rot(-heading)*p.xz;
    p+=boat;
 }
 P=p;
 if(passId==2)gl_Position=light*vec4(p,1);
 else{
    if(passId==1)p.y*=-1.;
    vec3 v=view*(p-eye);
    gl_Position=vec4(v.xy/vec2(fov,fov*.5625)+v.z*jitter,v.z*1.00076-.091,v.z);
 }
}
