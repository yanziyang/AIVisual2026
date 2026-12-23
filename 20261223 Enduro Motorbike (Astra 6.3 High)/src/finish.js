// Surface wear, wet clearcoat and knit detail. Anchored in each part's own space.
function patina(){
 let seen=new Set()
 car.traverse(o=>{
  if(!o.isMesh||!o.material.isMeshPhongMaterial||seen.has(o.material))return
  const m=o.material;seen.add(m)
  let fabric=[leather,suit,cloth,bone].includes(m),metal=[gold,steel,alloy].includes(m)
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{storm:noiseU,sceneProbe:env,basis:lookQ,wet:U(fabric?.02:metal?.49:m===rubber?.036:.16),knit:U(+fabric)})
   shader.vertexShader='varying vec3 coord,worldPt;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    coord=position;
    worldPt=(modelMatrix*vec4(position,1.)).xyz;`)
   shader.fragmentShader=`varying vec3 coord,worldPt;uniform sampler2D storm;uniform samplerCube sceneProbe;uniform mat3 basis;uniform float wet,knit;
   `+shader.fragmentShader.replace('#include <colorspace_fragment>',`
    vec2 a=vec2(coord.x-coord.z*.75,coord.y+coord.z*.46+coord.x*.38);
    vec3 f=texture2D(storm,a*1.12).rgb;
    vec3 g=texture2D(storm,a*3.72).rgb;
    vec3 h=texture2D(storm,a*4.7).rgb;
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 I=normalize(worldPt-cameraPosition);
    vec3 R=basis*reflect(I,wn);
    float fr=pow(1.-clamp(dot(-I,wn),0.,1.),3.);
    vec3 reflection=textureCube(sceneProbe,R,1.65).rgb;
    vec3 colour=sRGBTransferOETF(gl_FragColor).rgb;
    colour*=.78+.29*f.r+.09*g.g;
    colour+=wet*(.26+fr*1.96)*reflection*reflection;
    colour+=(h.b-.5)*(.033+.076*knit);
    float edge=1.-smoothstep(.24,1.66,worldPt.y);
    float stain=f.r*.29+g.r*.25+h.g*.14+g.g*.17+f.b*.15;
    float splat=smoothstep(.708,.751,stain+.114*edge);
    float dust=smoothstep(.34,.86,stain)*edge;
    colour=mix(colour,vec3(.254,.178,.111)*(.5+g.g+.47*(h.b-.5)),min(.92,splat*.91+.38*dust));
    colour+=max(0.,g.g-.875)*reflection*.76;
    gl_FragColor.rgb=colour;`)
  }
 })
}
patina()
filmBuffer.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
finish.uniforms.zTex=U(filmBuffer.depthTexture)
finish.fragmentShader=`uniform sampler2D zTex;
 float depthOf(vec2 p){return .018/(1.000106-texture2D(zTex,p).r);}
 `+finish.fragmentShader.replace('float glow=',`
  float dep=depthOf(u);
  if(dep<8.){
   float ao=0.;
   float spin=6.28*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
   for(int j=0;j<18;j++){
    float i=float(j);
    float r=.002+.063*(i/18.)*(i/18.);
    vec2 offset=vec2(cos(i*2.4+spin),sin(i*2.4+spin))*r/max(.33,dep)*vec2(.56,1.);
    float a=dep-depthOf(u+offset),b=dep-depthOf(u-offset);
    ao+=max(0.,clamp(a/r,-1.,1.)*exp(-abs(a)*6.)+clamp(b/r,-1.,1.)*exp(-abs(b)*6.)-.09);
   }
   c*=1.-min(.6,ao*.051);
  }
  float glow=`).replace('c*=1.08-.51*d','c*=1.11-.72*d').replace('c.g+=.008;c.b+=.009;','c=1.075*c-.024;c.g+=.012;c.b+=.021;')

