// Render in display space to keep the film pass independent of the output device.
const filmBuffer=target(),filmScene=new T.Scene(),texel=U(new T.Vector2())
filmBuffer.samples=renderer.capabilities.isWebGL2?min(4,renderer.capabilities.maxSamples):0
function applyFilmTransfer(){
 const processed=new Set()
 car.traverse(o=>{
  if(!o.isMesh||o.material.isShaderMaterial||processed.has(o.material))return
  processed.add(o.material)
  o.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
    'gl_FragColor = sRGBTransferOETF(gl_FragColor);')
  }
 })
}
applyFilmTransfer()
const finish=new T.ShaderMaterial({
 uniforms:{image:U(filmBuffer.texture),grain:noiseU,pixel:texel,time:clockU},
 depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 st;uniform sampler2D image,grain;uniform vec2 pixel;uniform float time;
 vec3 sampleFilm(vec2 p){return texture2D(image,p).rgb;}
 void main(){
  vec2 n=st-.5;
  vec2 u=st+n*.032*(dot(n,n)-.50);
  float d=dot(n,n);
  vec2 a=vec2(.75,.37)*pixel;
  vec2 b=vec2(-.37,.75)*pixel;
  vec3 c=sampleFilm(u);
  vec3 soft=(sampleFilm(u-a)+sampleFilm(u+a)+sampleFilm(u-b)+sampleFilm(u+b))*.25;
  vec2 sh=n*d*pixel*2.24;
  c.r=mix(c.r,sampleFilm(u+sh).r,.59);
  c.b=mix(c.b,sampleFilm(u-sh).b,.65);
  c=mix(c,soft,.32+.37*d);
  vec3 haze=vec3(0.);
  for(int i=0;i<3;i++){
   float s=4.+float(i*i)*5.;
   haze+=sampleFilm(u-s*a)+sampleFilm(u+s*a)+sampleFilm(u-s*b)+sampleFilm(u+s*b);
  }
  haze/=12.;
  float glow=pow(max(0.,haze.g-.34),1.65);
  c+=glow*vec3(.29,.3,.30);
  c=mix(c,haze,.036+.04*d);
  c*=1.08-.51*d;
  c=mix(c,vec3(dot(c,vec3(.29,.62,.09))),.094);
  c=1.04*c+(.016-.041*c)*(1.-c);
  c=c/(1.+max(c-.825,0.)*.61);
  c.g+=.008;c.b+=.009;
  float g=texture2D(grain,gl_FragCoord.xy/512.+vec2(0.,fract(time*38.127))).b;
  c+=(g-.5)*.018;
  gl_FragColor=vec4(c,1.);
 }`
})
mesh(filmScene,new T.PlaneGeometry(2,2),finish)
