// Textures, all computed on the graphics chip from tiling noise; and the lettering, drawn on a canvas.
const TS = 1024, LAYERS = 8;
const TN = `
float hh(vec2 p){p=fract(p*vec2(.1031,.1030)+.11);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float hs(vec2 p,float P,float s){p=mod(p,P)+s*19.7;return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 u,float P,float s){vec2 p=u*P,i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i,P,s),hs(i+vec2(1,0),P,s),f.x),mix(hs(i+vec2(0,1),P,s),hs(i+vec2(1,1),P,s),f.x),f.y);}
float fb(vec2 u,float P,float s,int o){float a=.5,v=0.,n=0.;for(int i=0;i<o;i++){v+=a*vn(u,P,s+float(i));n+=a;a*=.52;P*=2.;}return v/n;}
vec2 wo(vec2 u,float P,float s){vec2 p=u*P,i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hs(i+g,P,s),hs(i+g,P,s+5.));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const FS_NOISE = TN + `in vec2 vUv;out vec4 oC;float H(vec2 u){return smoothstep(.12,.88,fb(u,6.,1.,6));}void main(){float e=1./512.,a=H(vUv);oC=vec4(a,.5+(H(vUv+vec2(e,0))-a)*9.,.5+(H(vUv+vec2(0,e))-a)*9.,fb(vUv,64.,9.,2));}`;
const FS_MAT = TN + `in vec2 vUv;layout(location=0) out vec4 oA;layout(location=1) out vec4 oN;
float rough_=.6;vec3 col;
float H(vec2 u,bool full){float h=0.;
 if(uLay==0){float a=fb(u,5.,1.,7),r=1.-abs(2.*fb(u,9.,4.,5)-1.);vec2 w=wo(u,26.,3.);h=a*.62+r*.18+(1.-smoothstep(.0,.5,w.x))*.13*step(.55,hs(floor(u*26.),26.,8.));if(full){col=mix(vec3(.030,.025,.021),vec3(.092,.077,.062),smoothstep(.25,.8,h+fb(u,40.,6.,3)*.25-.1));rough_=.6;}}
 else if(uLay==1){float a=fb(u,7.,1.,7),b=fb(u,38.,2.,4);vec2 w=wo(u,19.,3.);float pit=smoothstep(.28,.05,w.x)*step(.5,hs(floor(u*19.),19.,2.));float fl=smoothstep(.5,.62,a);h=.5+.28*fl+.18*b-.22*pit;if(full){col=mix(vec3(.066,.027,.013),vec3(.20,.088,.034),smoothstep(.25,.8,b*.7+a*.35));col=mix(col,vec3(.040,.026,.020),fl*.75);rough_=mix(.86,.58,fl);}}
 else if(uLay==2){float a=fb(u,5.,3.,7),b=fb(u,60.,2.,3),c=fb(u*vec2(1.,1.),16.,7.,5);float chip=smoothstep(.60,.66,a*.7+c*.36);float sc=smoothstep(.985,1.,fb(vec2(u.x+u.y*.5,u.y),4.,1.,2)+b*.5);h=.6-.09*chip+.03*b;if(full){col=mix(vec3(.21)*(.8+.4*c),mix(vec3(.07,.030,.015),vec3(.17,.075,.03),b),chip);rough_=mix(.36+.16*c,.85,chip);}}
 else if(uLay==3){vec2 q=u*180.;float we=.5+.25*sin(q.x*6.2832)*sign(sin(q.y*3.1416))+.25*sin(q.y*6.2832);float a=fb(u,6.,1.,6),r=1.-abs(2.*fb(u*vec2(1.,1.),4.,8.,5)-1.);h=a*.35+r*.42+we*.07;if(full){float m=fb(u,3.,5.,5),m2=fb(u,5.,15.,5);col=vec3(.115,.108,.085);col=mix(col,vec3(.050,.052,.042),smoothstep(.50,.55,m));col=mix(col,vec3(.165,.145,.105),smoothstep(.56,.60,m2)*.8);col*=.75+.5*we*.5+.25*a;rough_=.88;}}
 else if(uLay==4){float a=fb(u,5.,2.,7),b=fb(u,70.,4.,3);vec2 w=wo(u,9.,3.);float cr=smoothstep(.035,.0,w.y-w.x)*smoothstep(.45,.6,fb(u,4.,9.,3));h=.55+.2*a+.12*b-.4*cr;if(full){col=vec3(.17,.16,.145)*(.45+.9*a)*(1.-.6*cr)*(.85+.3*b);rough_=.82;}}
 else if(uLay==5){float b=fb(u,120.,2.,2),a=fb(u,8.,3.,5);h=.5+.16*b;if(full){col=vec3(.105)*(.8+.4*a);rough_=.50+.16*a;}}
 else if(uLay==6){float a=fb(u,40.,2.,4);h=.5+.12*a;if(full){col=vec3(.42,.25,.18)*(.85+.3*a);rough_=.5;}}
 else{vec2 q=u*vec2(90.,24.);float rib=abs(fract(q.y)-.5)*2.,th=.5+.5*sin(q.x*6.2832);float st=smoothstep(.04,.0,abs(fract(u.y*6.)-.5)-.02);float a=fb(u,9.,3.,5);h=.45*smoothstep(.0,.35,rib)+.08*th+.2*a;if(full){col=vec3(.12,.112,.09)*(.65+.5*a)*(.75+.25*rib)*(1.-.4*st);rough_=.82;}}
 return h;}
void main(){float e=1./${TS}.,s=uLay==3?2.2:uLay==7?2.:uLay==0?7.:3.6;float hx=H(vUv+vec2(e,0),false)-H(vUv-vec2(e,0),false),hy=H(vUv+vec2(0,e),false)-H(vUv-vec2(0,e),false);float h=H(vUv,true);vec2 n=vec2(-hx,-hy)*s*${TS / 256}.;n/=sqrt(1.+dot(n,n));
 float lo=H(vUv+vec2(.012,.0),false)+H(vUv-vec2(.012,.0),false)+H(vUv+vec2(.0,.012),false)+H(vUv-vec2(.0,.012),false);float ao=clamp(1.-(lo*.25-h)*2.2,.45,1.);oA=vec4(sqrt(clamp(col,0.,1.)),clamp(h,0.,1.));oN=vec4(n*.5+.5,rough_,ao);}`;
let texNz, texA, texN, texDecal;
function makeTextures() {
  const lv = s => floor(Math.log2(s)) + 1; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  texNz = tex2(512, 512, gl.RGBA8, { wrap: gl.REPEAT, levels: lv(512), min: gl.LINEAR_MIPMAP_LINEAR }); let fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texNz, 0); gl.viewport(0, 0, 512, 512); use(program(FSQ, FS_NOISE)); fsq(); gl.bindTexture(gl.TEXTURE_2D, texNz); gl.generateMipmap(gl.TEXTURE_2D);
  const arr = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv(TS), gl.RGBA8, TS, TS, LAYERS); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (ANISO) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ANISO.TEXTURE_MAX_ANISOTROPY_EXT, 6); return t; };
  gl.activeTexture(gl.TEXTURE0); texA = arr(); texN = arr(); const PL = Array.from({ length: LAYERS }, (_, l) => CACHE['tex' + l] ? null : program(FSQ, FS_MAT, 'uLay=' + l)); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, TS, TS);
  for (let l = 0; l < LAYERS; l++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texA, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, texN, 0, l); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); const hit = CACHE['tex' + l]; if (hit) { gl.activeTexture(gl.TEXTURE0); [texA, texN].forEach((t, k) => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(hit, k * TS * TS * 4, TS * TS * 4)); }); } else { use(PL[l]); fsq(); const b = new Uint8Array(TS * TS * 8); for (const k of [0, 1]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, TS, TS, gl.RGBA, gl.UNSIGNED_BYTE, b.subarray(k * TS * TS * 4)); } putCache('tex' + l, b); } }
  for (const t of [texA, texN]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  // decals: quarter 0 = ship's name, middle half = tally of names scratched on the radio room wall
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 190px "Bahnschrift", "Arial Narrow", sans-serif'; g.save(); g.translate(1024, 134); g.scale(1.45, 1); g.fillText('ORSOLA BELL', 0, 0); g.restore();
  const R = Rng(31); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let r = 0; r < 5; r++) for (let q = 0; q < 11; q++) { const x = 120 + q * 170 + R.r(-8, 8), y = 300 + r * 92 + R.r(-6, 6); for (let s = 0; s < 4; s++) { g.lineWidth = R.r(3, 6); g.beginPath(); g.moveTo(x + s * 22 + R.r(-4, 4), y + R.r(-4, 4)); g.lineTo(x + s * 22 + R.r(-6, 6), y + 62 + R.r(-6, 6)); g.stroke(); } g.beginPath(); g.moveTo(x - 14, y + 50); g.lineTo(x + 84, y + 10); g.stroke(); }
  texDecal = tex2(2048, 1024, gl.R8, { levels: 11, min: gl.LINEAR_MIPMAP_LINEAR }); gl.bindTexture(gl.TEXTURE_2D, texDecal); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
}
