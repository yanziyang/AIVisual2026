// light that both the surfaces and the water need
uniform sampler2D uGobo,uCau;uniform vec3 uSunDir,uSunCol,uSunIn,uGR,uGU,uScat;uniform vec4 uGOff;uniform vec2 uGoboK;uniform vec3 uAbs;uniform vec4 uClr;uniform float uClrK;
// holes in the leaf roof: two layers of leaves drifting apart in the wind; already blurred by the size of the sun
float gobo(vec3 p){vec2 q=vec2(dot(p,uGR),dot(p,uGU));float a=texture(uGobo,q/190.+uGOff.xy).r*texture(uGobo,q.yx/250.+uGOff.zw).g;float v=mix(1.,a*uGoboK.y,uGoboK.x);vec3 e=p-uSunDir*p.y/uSunDir.y;return v*mix(uClrK,1.,smoothstep(uClr.w,uClr.z,length(e.xz-uClr.xy)));}   // uClr: a clearing in the roof
vec3 entry(vec3 p){return p+uSunIn*max(-p.y,0.)/uSunIn.y;}
float caustic(vec3 e,float d){vec4 c=texture(uCau,vec2(e.x/65.+.5,e.z/47.+.5));float v=d<3.?mix(1.,c.x,d/3.):d<7.?mix(c.x,c.y,(d-3.)/4.):d<12.?mix(c.y,c.z,(d-7.)/5.):mix(c.z,c.w,sat((d-12.)/5.));return v;}
float fresnel(float c,float n){float g=n*n-1.+c*c;if(g<=0.)return 1.;g=sqrt(g);float a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.);return .5*a*a*(1.+b*b);}
