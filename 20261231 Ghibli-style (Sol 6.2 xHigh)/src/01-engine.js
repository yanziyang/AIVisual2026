'use strict';
const PI = Math.PI, TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const sine = Math.sin, cosine = Math.cos;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, k) => a.map(v => v * k);
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = a => scale(a, 1 / (Math.hypot(...a) || 1));
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const range = (r, a, b) => mix(a, b, r());
const choose = (r, a) => a[Math.floor(r() * a.length)];
const colors = new Map();
function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  if (!colors.has(hex)) {
    const n = Number.parseInt(hex.replace('#', ''), 16);
    colors.set(hex, [n >> 16, n >> 8 & 255, n & 255].map(k => Math.pow(k / 255, 2.2)));
  }
  return colors.get(hex);
}
const column = (a, b, c, d) => new Float32Array([...a, 0, ...b, 0, ...c, 0, ...d, 1]);
const identity = column([1,0,0], [0,1,0], [0,0,1], [0,0,0]);
function mul(a, b) {
  const m = new Float32Array(16);
  for (let c = 0; c < 16; c += 4) {
    for (let r = 0; r < 4; r++) {
      m[c+r] = a[r]*b[c] + a[r+4]*b[c+1] + a[r+8]*b[c+2] + a[r+12]*b[c+3];
    }
  }
  return m;
}
function trs(p, s, e = [0,0,0]) {
  const [a,b,c] = e.map(cosine), [x,y,z] = e.map(sine);
  return column(
    scale([b*c,b*z,-y], s[0]),
    scale([x*y*c-a*z,x*y*z+a*c,x*b], s[1]),
    scale([a*y*c+x*z,a*y*z-x*c,a*b], s[2]),
    p,
  );
}
const point = (m, p) => m.slice(12, 15).map((v, i) => v + m[i]*p[0] + m[i+4]*p[1] + m[i+8]*p[2]);
function basis(eye, at, roll = 0) {
  const forward = unit(sub(at, eye)), right = unit(cross(forward, [0,1,0]));
  const up = cross(right, forward);
  return [
    add(scale(right, cosine(roll)), scale(up, sine(roll))),
    add(scale(up, cosine(roll)), scale(right, -sine(roll))),
    forward,
  ];
}
function view(eye, axes) {
  const [r,u,f] = axes;
  return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1]);
}
function projection(fov, aspect, near = .12, far = 1300) {
  const f = 1 / Math.tan(fov * PI / 360);
  return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
}
function ortho(r, near, far) {
  return new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]);
}

function mesh(vertices, normals, indices, tint) {
  const data = [];
  for (let i = 0; i < vertices.length; i++) {
    const c = tint ? tint(vertices[i], i) : [1,1,1];
    data.push(...vertices[i], ...normals[i], ...c);
  }
  return { data: new Float32Array(data), index: new Uint16Array(indices) };
}
function grid(nx, ny, position, options = {}) {
  const vertices = [], normals = [], indices = [];
  const ds = .0007;
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      vertices.push(position(u, v));
      const du = sub(position(u+ds,v), position(u-ds,v));
      const dv = sub(position(u,v+ds), position(u,v-ds));
      const n = options.normal ? options.normal(u,v) : unit(cross(du, dv));
      normals.push(options.flip ? scale(n, -1) : n);
      if (i < nx && j < ny) {
        const a = j*(nx+1)+i, b = a+1, c = a+nx+1, d = c+1;
        indices.push(...(options.flip ? [a,c,b,b,c,d] : [a,b,c,b,d,c]));
      }
    }
  }
  return mesh(vertices, normals, indices, options.tint);
}
function sphere(nx, ny, irregularity = 0) {
  const normal = (u,v) => [sine(v*PI)*cosine(u*TAU), cosine(v*PI), sine(v*PI)*sine(u*TAU)];
  return grid(nx, ny, (u,v) => {
    const [x,y,z] = normal(u,v);
    return scale([x,y,z], 1+irregularity*(sine(x*4.4+y*3.7)*cosine(z*4.0-y*2.6)+.46*cosine((x-z)*9+y*5)));
  }, { normal });
}
function faces(polygons) {
  const vertices = [], normals = [], indices = [];
  for (const vs of polygons) {
    const normal = unit(cross(sub(vs[1],vs[0]), sub(vs[2],vs[0])));
    const base = vertices.length;
    for (const v of vs) { vertices.push(v); normals.push(normal); }
    for (let j = 1; j < vs.length-1; j++) indices.push(base, base+j, base+j+1);
  }
  return mesh(vertices, normals, indices);
}
function cylinder(sides, taper = 1) {
  const side = grid(sides, 1, (u,v) => {
    const a = u * TAU, r = mix(1,taper,v);
    return [sine(a)*r, v-.5, cosine(a)*r];
  });
  const edge = y => Array.from({length:sides}, (_,i) => {
    const a=i*TAU/sides, r=y>0?taper:1;
    return [sine(a)*r,y,cosine(a)*r];
  });
  return mergeMeshes([side,faces([edge(-.5).reverse(),edge(.5)])]);
}
function mergeMeshes(meshes) {
  const data = [], index = [];
  for (const m of meshes) {
    const base = data.length / 9;
    for (const x of m.data) data.push(x);
    for (const i of m.index) index.push(i+base);
  }
  return { data:new Float32Array(data), index:new Uint16Array(index) };
}
const a0 = [-.5,-.5,-.5], a1 = [.5,-.5,-.5], a2 = [.5,.5,-.5], a3 = [-.5,.5,-.5];
const b0 = [-.5,-.5,.5], b1 = [.5,-.5,.5], b2 = [.5,.5,.5], b3 = [-.5,.5,.5];
const box = faces([[a1,a0,a3,a2],[b0,b1,b2,b3],[a0,b0,b3,a3],[b1,a1,a2,b2],[a3,b3,b2,a2],[a0,a1,b1,b0]]);
const ball = sphere(24,16), berry = sphere(12,8), rock = sphere(18,12,.14), twig = cylinder(8,.72), tube = cylinder(14);
const cone = cylinder(11,.05);
function rodMatrix(a, b, radius, depth = radius) {
  const delta = sub(b,a), y = unit(delta);
  const x = unit(cross(y, Math.abs(y[1])>.96 ? [0,0,1]:[0,1,0]));
  return column(scale(x,radius),delta,scale(cross(x,y),depth),lerp(a,b,.5));
}
class Batch {
  constructor() { this.groups = new Map(); }
  add(shape, m, color, mat = 0, glow = 0) {
    if (!this.groups.has(shape)) this.groups.set(shape, []);
    this.groups.get(shape).push(...m, ...rgb(color), mat, glow);
  }
  shape(shape, pos, size, color, mat = 0, rot, parent = identity, glow = 0) {
    this.add(shape, mul(parent,trs(pos,size,rot)), color, mat, glow);
  }
  rod(a,b,r,color,parent=identity,mat=0,shape=twig) {
    this.add(shape,mul(parent,rodMatrix(a,b,r)),color,mat);
  }
}

const simplexGLSL = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z); }
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){mat2 m=mat2(1.72,-1.11,1.11,1.72);return .54*noise(p)+.27*noise(m*p+3.)+.13*noise(m*m*p+8.)+.06*noise(m*m*m*p);}
`;
const meshVertex = `
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 tint;
layout(location=3) in vec4 m0;layout(location=4) in vec4 m1;layout(location=5) in vec4 m2;layout(location=6) in vec4 m3;
layout(location=7) in vec4 pigment;layout(location=8) in float e;
uniform mat4 vp,lightVP;uniform float time;
out vec3 world,normal,base;out vec4 light;flat out float material,emit;
void main(){
  vec4 w=mat4(m0,m1,m2,m3)*vec4(p,1.);
  if(pigment.a==12.){
    float mask=(1.-smoothstep(52.,102.,abs(p.x)))*(1.-smoothstep(94.,136.,abs(p.z)));
    float a=.27*w.x+.84*w.z+1.78*time+sin(w.x*.077)*4.;
    float b=-.63*w.x+.29*w.z-1.13*time;
    w.y+=mask*(.135+.096*sin(a)+.028*sin(b));
  }
  if(pigment.a==13.){
    float gust=sin(time*2.2+.92*w.z+.41*w.x)*.47+sin(time*4.1+.31*w.z-1.1*w.x)*.21;
    float tip=p.y*p.y*length(m1.xyz);
    w.x+=tip*(.135+gust*.205);
    w.z+=tip*(.096+gust*.132);
  }
  vec3 transformed=mat3(m0.xyz/max(dot(m0.xyz,m0.xyz),1.e-8),m1.xyz/max(dot(m1.xyz,m1.xyz),1.e-8),m2.xyz/max(dot(m2.xyz,m2.xyz),1.e-8))*n;
  normal=dot(transformed,transformed)>1.e-8?normalize(transformed):vec3(0.,1.,0.);
  world=w.xyz;light=lightVP*w;gl_Position=vp*w;
  material=pigment.a;emit=e;base=pigment.rgb*tint;
}`;
const meshFragment = `
in vec3 world,normal,base;in vec4 light;flat in float material,emit;
out vec4 frag;
uniform vec3 eye,sun,skyColor,lightColor,fogColor,waterColor;
uniform float time,fog,storm,sunPower,shadowOn,seedLight;
uniform vec3 seedAt;
uniform sampler2DShadow shadowMap;
${simplexGLSL}
float castShadow(vec3 n){
  vec3 p=light.xyz/light.w*.5+.5;
  if(shadowOn<.5 || min(p.x,p.y)<.002 || max(p.x,p.y)>.998 || p.z>1.)return 1.;
  p.z-=.00045+.0011*(1.-max(dot(n,sun),0.));
  vec2 o=vec2(.001,.0);
  return .22*texture(shadowMap,p)+.195*(texture(shadowMap,p+vec3(o,0.))+texture(shadowMap,p-vec3(o,0.))+texture(shadowMap,p+vec3(o.yx,0.))+texture(shadowMap,p-vec3(o.yx,0.)));
}
void main(){
  vec3 n=normalize(normal), v=normalize(eye-world);
  if(!gl_FrontFacing && material==2.) n=-n;
  float dist=length(eye-world);
  vec2 p=world.xz+world.y*vec2(.51,.89);
  float pigment=noise(p*1.55), fiber=noise(p*14.);
  vec3 b=base*(.86+.21*pigment+.079*fiber);
  if(material==1.){
    float ledge=noise(vec2(world.y*3.7+world.x*.22,world.z*.56)+pigment*.65);
    b*=.82+.26*ledge+pigment*.21;
  }
  if(material==2.) b*=.96+.09*sine(world.x*31.+world.y*11.)*sine(world.z*39.);
  if(material==3.) b*=.76+.30*noise(vec2(world.x*8.4+world.z*.88,world.y*.8));
  if(material==4.) b*=.86+.29*noise(p*vec2(3.,.55));
  if(material==10.){
    float moss=fbm(p*.18+.25*vec2(pigment,fiber));
    float strokes=noise(p*vec2(10.3,25.3)+world.y*.17);
    float grains=noise(p*vec2(27.,43.));
    b*=.65+pow(moss,.78)*.62+strokes*.11+grains*.055;
    b=mix(b,b*vec3(1.21,1.073,.72),.77*smoothstep(.60,.78,moss));
  }
  if(material==13.) b*=.90+.21*fiber;
  float key=dot(n,sun), shade=castShadow(n);
  float band=mix(max(key,0.),.31*smoothstep(-.09,.14,key)+.69*smoothstep(.13,.91,key),.58);
  float edge=pow(1.-max(dot(n,v),0.),3.6)*max(.1,key*.66+.35);
  vec3 amb=mix(vec3(.25,.30,.43),skyColor,.58)*mix(.67,1.10,n.y*.5+.5);
  vec3 color=b*(amb+lightColor*band*shade*sunPower)+edge*lightColor*.17*sunPower*sqrt(b);
  if(material==6.){
    float spec=pow(max(dot(n,normalize(v+sun)),0.),33.);
    color+=spec*shade*lightColor*.52*sunPower;
  }
  if(material==7.||material==11.||material==12.){
    vec2 water=world.xz;
    float swell=fbm(water*.072+vec2(-time*.14,time*.09));
    float wind=fbm(water*vec2(.34,.61)+vec2(time*.048,-time*.21));
    float scrape=fbm(water*vec2(.80,2.10)+vec2(-time*.32,time*.32));
    float a1=dot(water,vec2(.237,.89))+time*1.73+swell*6.4+wind*.61;
    float a2=dot(water,vec2(-.39,.53))-time*1.41+wind*3.7;
    float w1=sin(a1), w2=sin(a2);
    float drift=clamp(fwidth(a1)*.87,0.,1.);
    vec3 wn=normalize(vec3(w1*.067+w2*.052+(scrape-.5)*.18,1.,w2*.092+w1*.076+(wind-.5)*.21)*(1.-drift*.45)+vec3(0.,drift*.45,0.));
    float fres=pow(1.-clamp(dot(wn,v),0.,1.),4.2);
    vec3 reflected=reflect(-v,wn);
    float shine=pow(max(dot(reflected,sun),0.),43.);
    float ridge=smoothstep(.751,.975, w1*.51+w2*.19+wind*.32+scrape*.15);
    float whitecap=ridge*smoothstep(.40,.72,swell)*(1.-drift*.91);
    float foamedge=base.r;
    if(material==11.){
      float bubbles=smoothstep(.41,.72,scrape+wind*.27);
      float salt=(smoothstep(.72,.90,foamedge)+smoothstep(.81,.965,cos(foamedge*35.-time*2.4+wind*5.1))*.79)*bubbles;
      whitecap+=.77*salt*smoothstep(.01,.24,foamedge);
    }
    vec3 sea=waterColor*(.71+.53*swell+.16*w1*(1.-drift)+.12*wind);
    color=mix(sea,fogColor*.96+vec3(.024,.041,.054),fres*.88);
    color+=whitecap*mix(vec3(.25,.42,.45),vec3(.73,.82,.70),sunPower*.31)*(.38+.57*(1.-fres));
    color+=lightColor*shine*1.28*sunPower*(.24+wind*.87);
    color*=mix(.81,1.,shade);
  }
  if(material==8.){
    color=b*(.48+sunPower*.51)+lightColor*max(key,0.)*.30;
    color=mix(color,fogColor*.77,.59*(1.-max(n.y,0.)));
  }
  if(material==9.) color=b*.8+lightColor*.06;
  vec3 toSeed=seedAt-world;
  float sd=dot(toSeed,toSeed);
  float warm=seedLight/(.29+sd*4.3);
  if(emit<.1&&seedLight>.008&&sd<4.9){
    color+=max(dot(n,toSeed*inversesqrt(max(sd,.001))),.16)*min(2.,warm)*vec3(1.,.46,.105)*sqrt(b);
  }
  color+=base*emit;
  float haze=1.-exp(-dist*fog*(.77+.25*exp(-max(world.y,0.)*.023)));
  frag=vec4(mix(color,fogColor,haze*.94),1.);
}`.replaceAll('sine(', 'sin(');
const screenVertex = `
out vec2 tex;void main(){tex=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(tex*2.-1.,.9999,1.);}
`;
const skyFragment = `
in vec2 tex;out vec4 frag;
uniform vec3 right,up,forward,eye,sun,zenith,horizon,cloudTint,lightColor;
uniform float aspect,tanFov,time,storm,night;
${simplexGLSL}
void main(){
  vec2 ndc=(tex*2.-1.)*vec2(aspect,1.)*tanFov;
  vec3 d=normalize(forward+right*ndc.x+up*ndc.y);
  float y=max(d.y,0.);
  float s=max(dot(d,sun),0.);
  vec3 col=mix(horizon,zenith,pow(smoothstep(-.06,.68,y),.54));
  col+=lightColor*(pow(s,8.)*.11+pow(s,55.)*.20)*(1.-storm*.76);
  col=mix(col,lightColor*1.8,smoothstep(.99910,.99962,s)*(1.-storm*.76));
  if(d.y>-.035){
    vec2 p=d.xz/(d.y+.23)*1.67+eye.xz*.00095+vec2(time*.013,-time*.008);
    float f=fbm(p+vec2(fbm(p*.71)*.67,0.));
    float edge=mix(.492,.302,storm);
    float cloud=smoothstep(edge,edge+.17,f)*smoothstep(-.032,.12,d.y);
    float lit=clamp((f-fbm(p+vec2(.17,.09)))*7.+.68,0.,1.);
    vec3 top=cloudTint*(.80+lit*.36)+lightColor*.13*lit;
    col=mix(col,top,cloud*.93);
    vec2 st=vec2(atan(d.z,d.x),asin(d.y))*415.;
    float h=hash(floor(st));
    float star=step(.989,h)*(1.-smoothstep(.055,.26,length(fract(st)-.5)));
    col+=vec3(.64,.78,.96)*star*night*(1.-cloud)*smoothstep(.02,.25,y);
  }
  if(storm>.2){
    float veins=pow(max(0.,sin(d.y*4.+d.x*2.+.7)),3.);
    col=mix(col,horizon*(.84+veins*.34),storm*.39);
  }
  frag=vec4(col,1.);
}`;
const particleVertex = `
layout(location=0) in vec4 particle;
layout(location=1) in vec4 shade;
uniform mat4 vp;uniform float pixelScale;
out vec4 color;
void main(){gl_Position=vp*vec4(particle.xyz,1.);gl_PointSize=clamp(particle.w*pixelScale/max(gl_Position.w,.18),1.,184.);color=shade;}
`;
const particleFragment = `
in vec4 color;out vec4 frag;
void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*(1.-smoothstep(.62,1.,r));frag=vec4(color.rgb*a*color.a,a*color.a);}
`;
const lineVertex = `
layout(location=0) in vec4 vertex;layout(location=1) in vec4 shade;
uniform mat4 vp;out vec4 color;
void main(){gl_Position=vp*vec4(vertex.xyz,1.);color=shade;}
`;
const lineFragment = `
in vec4 color;out vec4 frag;void main(){frag=vec4(color.rgb*color.a,color.a);}
`;
const postFragment = `
in vec2 tex;out vec4 frag;
uniform sampler2D scene,glow,titles,depthTex;
uniform vec2 pixel,focus;
uniform float fade,flash,time,titleAlpha;
${simplexGLSL}
float depth(vec2 q){float z=texture(depthTex,q).r;return .12/(1.-z*.9999077);}
float contact(float d){
  if(d>98.)return 0.;
  float size=clamp(15./(1.+d*.12),2.5,11.);
  vec2 grad=clamp(.5*vec2(depth(tex+vec2(pixel.x,0.))-depth(tex-vec2(pixel.x,0.)),
    depth(tex+vec2(0.,pixel.y))-depth(tex-vec2(0.,pixel.y))),vec2(-.055*d),vec2(.055*d));
  float reach=.10+d*.016,total=0.;
  for(int i=0;i<8;i++){
    float a=float(i)*2.3999632, r=mix(.36,1.,sqrt((float(i)+.5)/8.));
    vec2 offset=vec2(cos(a),sin(a))*r*size;
    float delta=d+dot(grad,offset)-depth(tex+offset*pixel);
    total+=smoothstep(.011,reach*.69,delta)*(1.-smoothstep(reach,reach*2.07,abs(delta)));
  }
  return total*.125*(1.-smoothstep(34.,98.,d));
}
void main(){
  vec3 c=texture(scene,tex).rgb;
  float distance=depth(tex);
  if(focus.y>0.){
    float size=clamp(abs(1.-focus.x/max(distance,.1))*focus.y,0.,10.);
    if(size>.75){
      vec3 sum=c*2.;float weight=2.;
      for(int i=0;i<8;i++){
        float a=float(i)*2.3999632, r=sqrt((float(i)+.5)/8.);
        vec2 q=tex+vec2(cos(a),sin(a))*r*size*pixel;
        float d=depth(q);
        float w=1.-smoothstep(.016,.075,abs(1.-d/distance));
        sum+=texture(scene,q).rgb*w;weight+=w;
      }
      c=sum/weight;
    }
  }
  c*=1.-.23*contact(distance);
  c+=texture(glow,tex).rgb*.24;
  c+=flash*vec3(.15,.28,.38);
  c*=1.-.20*pow(length((tex-.5)*vec2(1.14,1.)),1.72);
  c=c*(1.+.17*c)/(1.+.42*c);
  c=pow(max(c,0.),vec3(.455));
  float lum=dot(c,vec3(.22,.68,.10));
  c=clamp((mix(vec3(lum),c,1.11)-.053)*1.08+.043,0.,1.);
  float g=hash(gl_FragCoord.xy+vec2(floor(time*24.)*3.19,0.))-.5;
  c+=g*.018*(.26+.74*clamp(lum,0.,1.));
  vec4 lettering=texture(titles,tex);
  frag=vec4(mix(c,lettering.rgb,lettering.a*titleAlpha)*fade,1.);
}`;
const blurFragment = `
in vec2 tex;out vec4 frag;uniform sampler2D image;uniform vec2 delta;uniform float extract;
vec3 sampleColor(vec2 uv){vec3 c=texture(image,uv).rgb;return mix(c,max(c-vec3(.53),0.),extract);}
void main(){
  vec3 c=sampleColor(tex)*.228;
  c+=(sampleColor(tex+delta*1.4)+sampleColor(tex-delta*1.4))*.222;
  c+=(sampleColor(tex+delta*3.2)+sampleColor(tex-delta*3.2))*.117;
  c+=(sampleColor(tex+delta*5.6)+sampleColor(tex-delta*5.6))*.046;
  frag=vec4(c,1.);
}`;
const exposureFragment = `
in vec2 tex;out vec4 frag;uniform sampler2D a,b;
void main(){
  vec3 x=texture(a,tex).rgb,y=texture(b,tex).rgb;
  frag=vec4(sqrt(.5*(x*x+y*y)),1.);
}`;

class Renderer {
  constructor(canvas, options = {}) {
    this.canvas=canvas;
    const g=this.g=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
    if(!g) throw Error('WebGL 2 is required for the 3D film.');
    const format=this.colorFormat=g.RGBA8;
    const validSamples=g.getInternalformatParameter(g.RENDERBUFFER,format,g.SAMPLES);
    this.samples=Array.from(validSamples).find(n=>n<=(options.samples??4))??0;
    this.width=canvas.width; this.height=canvas.height;
    this.programs={
      mesh:this.program(meshVertex,meshFragment), depth:this.program(meshVertex,'void main(){}'),
      sky:this.program(screenVertex,skyFragment), particles:this.program(particleVertex,particleFragment),
      lines:this.program(lineVertex,lineFragment),
      post:this.program(screenVertex,postFragment), blur:this.program(screenVertex,blurFragment),
      exposure:this.program(screenVertex,exposureFragment),
    };
    this.blank=g.createVertexArray();
    this.shadowSize=options.shadowSize ?? 1536;
    this.shadow=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.shadow);
    g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,this.shadowSize,this.shadowSize);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
    this.shadowFb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.shadowFb);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.shadow,0);
    g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
    this.check();
    this.cached=new WeakMap();this.shapes=new Map();this.dynamic=new Map();
    this.parts=g.createVertexArray();g.bindVertexArray(this.parts);
    this.pv=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.pv);
    for(let i=0;i<2;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,32,i*16);}
    this.titles=g.createTexture();
    g.bindTexture(g.TEXTURE_2D,this.titles);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    this.titleCanvas=document.createElement('canvas');
    this.resize(this.width,this.height);
  }
  letter(){
    const g=this.g, art=this.titleCanvas;
    art.width=this.width;art.height=this.height;
    const ctx=art.getContext('2d');
    ctx.scale(art.width/1920,art.height/1080);
    const spaced=(word,y,font,spacing)=>{
      ctx.font=font;ctx.textAlign='left';
      const letters=[...word], sizes=letters.map(c=>ctx.measureText(c).width);
      let x=960-(sizes.reduce((a,b)=>a+b,0)+(letters.length-1)*spacing)/2;
      for(let i=0;i<letters.length;i++){ctx.fillText(letters[i],x,y);x+=sizes[i]+spacing;}
    };
    ctx.shadowColor='#1c2536';ctx.shadowBlur=art.width/115;
    ctx.fillStyle='#ffeac2';
    spaced('THE LAST SUNSEED',331,'66px Georgia',8);
    ctx.shadowBlur=0;
    ctx.strokeStyle='#f3c881';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(823,365);ctx.lineTo(928,365);
    ctx.moveTo(992,365);ctx.lineTo(1097,365);ctx.stroke();
    ctx.beginPath();ctx.ellipse(960,365,7,11,.7,0,TAU);ctx.fill();
    g.bindTexture(g.TEXTURE_2D,this.titles);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,art);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
  }
  check(){
    const g=this.g, status=g.checkFramebufferStatus(g.FRAMEBUFFER);
    if(status!==g.FRAMEBUFFER_COMPLETE) throw Error('Incomplete render target '+status);
  }
  program(v,f){
    const g=this.g, p=g.createProgram(), head='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
    for(const [kind,body] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
      const s=g.createShader(kind);g.shaderSource(s,head+body);g.compileShader(s);
      if(!g.getShaderParameter(s,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
      g.attachShader(p,s);g.deleteShader(s);
    }
    g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
    const uniforms=new Map();
    for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
      const {name,type}=g.getActiveUniform(p,i);
      uniforms.set(name,[g.getUniformLocation(p,name),type]);
    }
    return {p,uniforms};
  }
  use(program, values){
    const g=this.g, {p,uniforms}=this.programs[program];g.useProgram(p);
    let unit=0;
    for(const [name,[loc,type]] of uniforms){
      const v=values[name];
      if(v===undefined) continue;
      switch(type){
        case g.FLOAT: g.uniform1f(loc,v);break;
        case g.FLOAT_VEC2: g.uniform2fv(loc,v);break;
        case g.FLOAT_VEC3: g.uniform3fv(loc,v);break;
        case g.FLOAT_MAT4: g.uniformMatrix4fv(loc,false,v);break;
        case g.SAMPLER_2D: case g.SAMPLER_2D_SHADOW:
          g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,v);g.uniform1i(loc,unit++);break;
      }
    }
  }
  target(w,h, format=this.colorFormat){
    const g=this.g, tex=g.createTexture(), fb=g.createFramebuffer();
    g.bindTexture(g.TEXTURE_2D,tex);g.texStorage2D(g.TEXTURE_2D,1,format,w,h);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
    this.check();return {w,h,tex,fb};
  }
  resize(w,h){
    const g=this.g;
    if(this.sceneTarget && this.width===w && this.height===h) return;
    if(this.sceneTarget){
      for(const {tex,fb} of [this.sceneTarget,this.blurA,this.blurB]){g.deleteTexture(tex);g.deleteFramebuffer(fb);}
      if(this.exposureTargets){
        for(const {tex,fb} of this.exposureTargets){g.deleteTexture(tex);g.deleteFramebuffer(fb);}
        this.exposureTargets=null;
      }
      g.deleteFramebuffer(this.msaa);g.deleteRenderbuffer(this.colorBuffer);g.deleteRenderbuffer(this.depthBuffer);
      g.deleteTexture(this.depthTex);
    }
    this.canvas.width=this.width=w;
    this.canvas.height=this.height=h;
    this.sceneTarget=this.target(w,h);
    this.depthTex=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.depthTex);
    g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,w,h);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.depthTex,0);
    this.check();
    this.blurA=this.target(Math.ceil(w/6),Math.ceil(h/6));this.blurB=this.target(this.blurA.w,this.blurA.h);
    this.msaa=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.msaa);
    this.colorBuffer=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,this.colorBuffer);
    g.renderbufferStorageMultisample(g.RENDERBUFFER,this.samples,this.colorFormat,w,h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,this.colorBuffer);
    this.depthBuffer=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,this.depthBuffer);
    g.renderbufferStorageMultisample(g.RENDERBUFFER,this.samples,g.DEPTH_COMPONENT24,w,h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.depthBuffer);
    this.check();this.letter();
  }
  geometry(shape) {
    if(this.shapes.has(shape)) return this.shapes.get(shape);
    const g=this.g, vb=g.createBuffer(), ib=g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,shape.data,g.STATIC_DRAW);
    g.bindVertexArray(null);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,shape.index,g.STATIC_DRAW);
    const geo={vb,ib,size:shape.index.length};this.shapes.set(shape,geo);return geo;
  }
  instances(shape,data,dynamic) {
    const g=this.g, geo=this.geometry(shape), vao=g.createVertexArray(), buffer=g.createBuffer();
    g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,geo.vb);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,geo.ib);
    for(let i=0;i<3;i++){
      g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,36,i*12);
    }
    g.bindBuffer(g.ARRAY_BUFFER,buffer);
    for(let i=0;i<6;i++){
      g.enableVertexAttribArray(i+3);g.vertexAttribPointer(i+3,i===5?1:4,g.FLOAT,false,84,i*16);g.vertexAttribDivisor(i+3,1);
    }
    g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),dynamic?g.DYNAMIC_DRAW:g.STATIC_DRAW);
    return {vao,buffer,size:geo.size,count:data.length/21};
  }
  compile(batch) {
    if(!this.cached.has(batch)){
      this.cached.set(batch,Array.from(batch.groups,([shape,data])=>this.instances(shape,data,false)));
    }
    return this.cached.get(batch);
  }
  prepare(batch) {
    const g=this.g, commands=[];
    for(const [shape,data] of batch.groups){
      let cmd=this.dynamic.get(shape);
      if(!cmd){cmd=this.instances(shape,data,true);this.dynamic.set(shape,cmd);}
      else {g.bindBuffer(g.ARRAY_BUFFER,cmd.buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.DYNAMIC_DRAW);cmd.count=data.length/21;}
      commands.push(cmd);
    }
    return commands;
  }
  draws(commands){
    const g=this.g;
    for(const cmd of commands){g.bindVertexArray(cmd.vao);g.drawElementsInstanced(g.TRIANGLES,cmd.size,g.UNSIGNED_SHORT,0,cmd.count);}
  }
  fullscreen(program, values, target){
    const g=this.g;g.bindFramebuffer(g.FRAMEBUFFER,target?.fb??null);
    g.viewport(0,0,target?.w??this.width,target?.h??this.height);
    this.use(program,values);g.bindVertexArray(this.blank);g.drawArrays(g.TRIANGLES,0,3);
  }
  expose(draw,t,a,b){
    if(!this.exposureTargets){
      this.exposureTargets=[this.target(this.width,this.height),this.target(this.width,this.height)];
    }
    const [first,second]=this.exposureTargets;
    draw(t+a,{present:first});draw(t+b,{present:second});
    this.fullscreen('exposure',{a:first.tex,b:second.tex});
  }
  frame({camera,look,roll=0,fov=46,lightTarget,lightRadius=60,env,batches,washes,actor,particles,lines,time,seedAt,seedLight=0,focus=[1,0],fade=1,flash=0,titleAlpha=0,shadows=true,present=null}){
    const g=this.g, w=this.width, h=this.height, aspect=w/h;
    const axes=basis(camera,look,roll), vp=mul(projection(fov,aspect),view(camera,axes));
    const lightEye=add(lightTarget,scale(env.sun,lightRadius*1.22));
    const lightVP=mul(ortho(lightRadius,.3,lightRadius*2.6),view(lightEye,basis(lightEye,lightTarget)));
    const still=batches.flatMap(b=>this.compile(b)), special=washes.flatMap(b=>this.compile(b)), move=this.prepare(actor);
    if(shadows){
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,null);
      g.bindFramebuffer(g.FRAMEBUFFER,this.shadowFb);
      g.viewport(0,0,this.shadowSize,this.shadowSize);g.enable(g.DEPTH_TEST);g.depthMask(true);
      g.disable(g.CULL_FACE);g.clear(g.DEPTH_BUFFER_BIT);
      this.use('depth',{vp:lightVP,lightVP,time});this.draws(still);this.draws(move);
    }
    g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.depthMask(true);
    this.fullscreen('sky',{...env,eye:camera,right:axes[0],up:axes[1],forward:axes[2],aspect,tanFov:Math.tan(fov*PI/360),time},{fb:this.msaa,w,h});
    g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);
    this.use('mesh',{...env,vp,lightVP,eye:camera,shadowMap:this.shadow,shadowOn:shadows?1:0,time,seedAt,seedLight});
    this.draws(special);this.draws(still);this.draws(move);
    if(particles.length||lines.length){
      g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.depthMask(false);
      g.bindVertexArray(this.parts);g.bindBuffer(g.ARRAY_BUFFER,this.pv);
      if(lines.length){
        this.use('lines',{vp});
        g.bufferData(g.ARRAY_BUFFER,new Float32Array(lines),g.DYNAMIC_DRAW);
        g.drawArrays(g.LINES,0,lines.length/8);
      }
      if(particles.length){
        this.use('particles',{vp,pixelScale:h/(2*Math.tan(fov*PI/360))});
        g.bufferData(g.ARRAY_BUFFER,new Float32Array(particles),g.DYNAMIC_DRAW);
        g.drawArrays(g.POINTS,0,particles.length/8);
      }
      g.disable(g.BLEND);g.depthMask(true);
    }
    g.disable(g.DEPTH_TEST);
    g.bindFramebuffer(g.READ_FRAMEBUFFER,this.msaa);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.sceneTarget.fb);
    g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT,g.NEAREST);
    this.fullscreen('blur',{image:this.sceneTarget.tex,delta:[1/this.blurA.w,0],extract:1},this.blurA);
    this.fullscreen('blur',{image:this.blurA.tex,delta:[0,1/this.blurA.h],extract:0},this.blurB);
    this.fullscreen('post',{scene:this.sceneTarget.tex,glow:this.blurB.tex,titles:this.titles,depthTex:this.depthTex,
      pixel:[1/w,1/h],focus,time,fade,flash,titleAlpha},present);
  }
}
