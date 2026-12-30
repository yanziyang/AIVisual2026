out vec2 tile;
out vec3 heat;
out float depth;
float random(float x){return hash(vec2(x,float(gl_InstanceID)));}
vec3 corner(int id){return vec3((id==0||id==3||id==5)?-1.:1.,(id==0||id==1||id==3)?-1.:1.,0.);}
void main(){
    int i=gl_InstanceID;
    float a=random(3.),b=random(4.),c=random(5.),f=random(6.),z=random(7.);
    float life=.09+.37*f;
    // Constant-acceleration particles, fired from contact shoes beside the guide strip
    float t=centre.w;
    float s=i<750?1.:-1.;
    float age=a*life;
    float interval=fract(t/life+a);
    age=interval*life;
    float birth=t-age;
    float where=22.*birth;
    float hit=0.;
    if(s>0.){
        hit=smoothstep(172.,175.,where)*(1.-smoothstep(181.4,183.6,where));
        hit+=.55*smoothstep(95.,96.,where)*(1.-smoothstep(100.,101.,where));
    }else{
        hit=smoothstep(182.,184.,where)*(1.-smoothstep(188.,189.5,where));
        hit+=.5*smoothstep(164.,166.,where)*(1.-smoothstep(168.5,170.,where));
    }
    float intensity=.57+.43*cos(where*7.87);
    float burst=step(b,hit*(.26+.77*intensity));
    vec3 pos=vec3(s*.782,where+.27,.58);
    vec3 vel=vec3(-s*(.11+4.65*c*c),2.+z*16.,-2.93+9.1*f);
    if(i%4==1){
        pos.z=.29;
        pos.y+=.28;
        vel=vec3(-s*(.35+3.35*f),19.+9.42*z,1.32+5.35*c);
    }
    if(mod(float(i),5.)<.5){
        pos.y+=1.15;pos.z=1.92;vel.z=-vel.z*.86;
    }
    pos+=vel*age;pos.z-=4.905*age*age;
    if(pos.z<.01)pos.z=.01+abs(pos.z-.01)*.49;
    if(abs(pos.x)>.78)pos.x=sign(pos.x)*(1.56-abs(pos.x));
    float size=.0012+.0031*z*z;
    vec3 col=mix(vec3(18.,2.65,.12),vec3(37.,28.,9.),sq(1.-interval));
    col*=burst*max(0.,1.-interval*interval);
    if(i>=1500){
        // Fine particles drifting in the gallery
        pos=vec3((a-.5)*8.,mod(35.*b-centre.y,35.)+centre.y-17.5,3.84*c);
        pos.x+=.14*sin(t*1.5+pos.z);
        pos.z+=.17*cos(2.3*t+pos.y);
        vel=vec3(0.,0.,.14);size=.0012+.0019*z;
        col=mix(vec3(.145,.32,.51),vec3(1.63,1.34,.82),f*f)*(.62+.38*sin(t*2.+a*30.));
        if(abs(pos.x)>.812&&time>7.5&&time<14.)col*=0.;
    }
    tile=corner(gl_VertexID).xy;
    vec3 across=normalize(cross(dir.xyz,vel));
    vec3 shift=across*size*tile.x+normalize(vel)*tile.y*size*mix(1.,9.,f);
    if(i>=1500)shift=size*(normalize(sx.xyz)*tile.x+normalize(sy.xyz)*tile.y);
    gl_Position=VP*vec4(pos+shift,1.);
    depth=gl_Position.w;
    heat=col;
    if(length(col)<.004||depth<.168)gl_Position=vec4(-2.,-2.,2.,1.);
}
