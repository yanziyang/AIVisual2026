// Lens and print: bloom, exposure, film curve, colour, vignette, grain, title
in vec2 uv;out vec4 o;uniform sampler2D tC,tB,tTx;uniform float uExp,uBloom,uSat,uCon,uVig,uFade,uWhite,uFrame,uTxt;uniform vec3 uLift,uGain,uWhiteC;uniform vec2 uTxP;
vec3 aces(vec3 x){x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;x=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
void main(){vec2 q=uv-.5;float r2=dot(q*vec2(1.,.5625),q*vec2(1.,.5625));vec2 d=q*r2*.0040;vec3 c=vec3(texture(tC,uv-d).r,texture(tC,uv).g,texture(tC,uv+d).b),b=texture(tB,uv).rgb/6.;c=mix(c,b,uBloom);
 c*=uExp*(1.-uVig*r2*2.6);c=mix(c,uWhiteC*2.5,uWhite);c=aces(c*1.6);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,uSat),0.);c*=mix(uLift,uGain,smoothstep(0.,.7,l));c=mix(c,c*c*(3.-2.*c),uCon);c*=uFade;
 if(uTxt>0.){float t=texture(tTx,uv).r,s=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;s+=textureLod(tTx,uv+vec2(cos(a),sin(a)*1.777)*.0035,0.).r;}c*=1.-min(s/8.,1.)*uTxt*.45;c=mix(c,vec3(1.,.985,.95),t*uTxt);}
 c=pow(max(c,0.),vec3(1./2.2));float g=h2(floor(gl_FragCoord.xy/1.3)+fract(uFrame*vec2(.7548,.5698))*513.)-.5;c+=g*.017*(1.-l*.6);o=vec4(c+(ign(gl_FragCoord.xy)-.5)/255.,1.);}
