// The Narrows. 12.288 km square, a 3 metre height sample, sea level at zero.
// Two GPU bakes. Keep the first for displacement and the second for snow and skylight.
LIGHTS.polar = {dir:nrm([-.78,.415,.54]),sun:[13.8,10.5,8.6],sky:[.46,.88,1.5],mist:.00008,amp:1.08,foam:.24,split:.65};
const F_ROCKS = `in vec2 uv;out vec4 o;uniform sampler2D tN;
float n(vec2 q){return textureLod(tN,q,0.).z-.5;}
float ridge(vec2 p){
 float h=0.,a=.55,carry=1.;
 for(int i=0;i<7;i++){
   float u=max(0.,1.-abs(textureLod(tN,p,i<2?4.6:2.8).z-.5)*1.83);
   h+=a*u*u*carry;carry=clamp(1.75*u,0.,1.);
   p=mat2(1.63,1.28,-1.28,1.63)*p+.27;a*=.51;
 }
 return h;
}
void main(){
 vec2 p=(uv-.5)*12288.;
 vec2 wp=p+180.*vec2(n(p/5600.),n(p/4800.+.24))+29.*vec2(n(p/864.),n(p/940.+.53));
 float valley=abs(p.x-105.*sin(p.y*.003)-48.*sin(.007*p.y));
 float bank=valley-(245.+112.*cos(.0026*p.y)+wp.x-p.x+60.*n(wp/1700.));
 float w=smoothstep(-75.,610.,bank);
 float base=smoothstep(440.,3400.,valley);
 float relief=ridge(wp/9870.+.247);
 float spire=textureLod(tN,wp/8800.+.02,5.).z;
 float mass=( .40+.93*spire)*(.195+relief*relief*.86);
 float h=(580.*w+base*1150.)*mass;
 h+=min(0.,bank)*.76+min(bank,150.)*.46;
 h+=w*(28.*n(wp/420.)+13.*n(p/130.)+4.*n(p/56.));
 h=min(h,(valley-95.)*1.82);
 h=mix(h,-250.,smoothstep(5400.,6130.,max(abs(p.x),abs(p.y))));
 o=vec4(h,0,0,1);
}`;
const F_TALUS = `in vec2 uv;out vec4 o;uniform sampler2D tH;uniform vec3 SUN;
float ht(vec2 a){return textureLod(tH,uv+a/12288.,0.).r;}
void main(){
 float h=ht(vec2(0)); vec2 dx=vec2(3,0),dz=dx.yx;
 vec3 n=normalize(vec3(ht(-dx)-ht(dx),6.,ht(-dz)-ht(dz)));
 float occ=0.,shade=1.;
 for(int i=0;i<8;i++){
   float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a));float steep=0.;
   for(float t=6.;t<800.;t*=2.6)steep=max(steep,(ht(t*d)-h)/t);
   occ+=steep*inversesqrt(1.+steep*steep);
 }
 for(float t=7.;t<4700.;t=t*1.103+4.){
    float diff=ht(SUN.xz*t)-h-t*SUN.y;
    shade=min(shade,1.-smoothstep(-.025*t-3.,.016*t+3.,diff));
 }
 o=vec4(.5+.5*n.xz,1.-occ*.125,shade);
}`;
const V_WALL = `layout(location=0) in vec2 p;out vec3 world;uniform mat4 uVP;uniform sampler2D tH;
void main(){world=vec3(p.x,textureLod(tH,p/12288.+.5,0.).r,p.y);gl_Position=uVP*vec4(world,1.);}`;
const F_WALL = `in vec3 world;out vec4 o;uniform vec3 uCam;uniform sampler2D tCliff,tN;
${G_NOISE}${G_LIGHT}
void main(){
 vec3 p=world;if(p.y<0.)discard;
 vec4 a=texture(tCliff,p.xz/12288.+.5);vec2 v=a.xy*2.-1.;
 vec3 N=normalize(vec3(v.x,sqrt(max(.001,1.-dot(v,v))),v.y));
 vec2 uv=vec2(p.x+.65*p.z,p.y-p.z*.18+p.x*.35);
 vec4 b=texture(tN,uv/130.),c=texture(tN,uv/23.),r=texture(tN,p.xz/560.);
 float stria=texture(tN,uv*vec2(.004,.052)+.032*b.z).y;
 float crevice=(b.w*.45+c.w*.25+.30*stria);
 vec3 rock=vec3(.079,.078,.086)*(.23+.92*crevice)*(.55+.9*r.z)*(.52+1.1*b.x);
 float snow=smoothstep(.49,.69,N.y+.42*(b.x-.4)+.33*(c.y-.5)+.19*(stria-.45)+.18*(r.y-.5)+.25*smoothstep(320.,1000.,p.y)-.21*(1.-smoothstep(2.,150.,p.y)));
 snow*=smoothstep(3.,46.,p.y+11.*r.z);
 float ice=smoothstep(.63,.77,b.z+.15*c.x)*.5;
 vec3 albedo=mix(rock,mix(vec3(.78,.89,.97),vec3(.26,.57,.72),ice)*(.76+.30*c.x),snow);
 float light=max(0.,dot(N,SUN)+.26*(stria-.5));
 vec3 sky=mix(vec3(.14,.22,.32),SKYC,.36+.62*N.y);
 vec3 irradiance=sky*(.08+.88*pow(a.z,2.6))+SUNC*.3183*a.w*light;
 vec3 col=albedo*irradiance;
 col+=vec3(.10,.18,.22)*exp(-p.y*1.04)*(.6+.8*c.z);
 float d=length(p-uCam);float fog=exp(-p.y/168.)*(.55+.9*r.z)*.145*smoothstep(15.,900.,d);
 o=vec4(air(mix(col,vec3(.47,.64,.82),fog),uCam,p),d);
}`;
const range = {};
function makeRange(){
 const n=4096;
 range.h=bake(target(n,n,gl.R32F),F_ROCKS,{tN:TX.noise},{strips:16});
 range.a=bake(target(n,n,gl.RGBA8,false,{levels:9,aniso:4}),F_TALUS,{tH:range.h,SUN:LIGHTS.polar.dir},{strips:16,mips:true});
 range.shader=program(V_WALL,F_WALL);
 // Fixed grid, denser along the flight corridor. Cull patches before drawing.
 const rows=1024,cols=704,xyz=[],idx=[],tiles=[];
 const coord=(i,n,k)=>6144*Math.sinh((2*i/n-1)*k)/Math.sinh(k);
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)xyz.push(coord(i,cols,3.7),coord(j,rows,2.7));
 for(let j=0;j<rows;j+=64)for(let i=0;i<cols;i+=64){
    const x=coord(i,cols,3.7),z=coord(j,rows,2.7),X=coord(i+64,cols,3.7),Z=coord(j+64,rows,2.7);
    tiles.push({x,z,X,Z,offset:idx.length*4});
    for(let r=j;r<j+64;r++)for(let s=i;s<i+64;s++){
      const a=r*(cols+1)+s,b=a+cols+1;
      idx.push(a,b,b+1,a,b+1,a+1);
    }
 }
 range.tiles=tiles;range.vao=gl.createVertexArray();gl.bindVertexArray(range.vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(xyz),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW);
 gl.bindVertexArray(null);
}
function drawRange(U){
 use(range.shader,U,{tH:range.h,tCliff:range.a});gl.bindVertexArray(range.vao);
 const m=U.uVP;
 const planes=[];
 for(let i=0;i<2;i++)for(const e of [-1,1])planes.push([0,4,8,12].map(k=>m[k+3]+e*m[k+i]));
 for(const q of range.tiles){
   if(planes.some(([a,b,c,d])=>a*(a>0?q.X:q.x)+max(b*2500,0)+c*(c>0?q.Z:q.z)+d<0))continue;
   gl.drawElements(gl.TRIANGLES,24576,gl.UNSIGNED_INT,q.offset);
 }
}
