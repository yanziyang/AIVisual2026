// lens and film: glow, vignette, tone curve, muted cool grade, grain
uniform sampler2D uC,uB;uniform vec2 uRes;uniform float uT,uFade;out vec4 o;
vec3 tone(vec3 x){x*=1.0;return clamp((x*(2.51*x+.05))/(x*(2.43*x+.60)+.13),0.,1.);}
void main(){vec2 u=gl_FragCoord.xy/uRes,q=u-.5;vec2 ca=q*dot(q,q)*.0016;
  vec3 c=vec3(texture(uC,u+ca).x,texture(uC,u).y,texture(uC,u-ca).z);vec3 b=texture(uB,u).xyz;c=mix(c,b,.055)+b*vec3(.03,.018,.012)*.6;
  c*=1.-.42*smoothstep(.12,.62,dot(q*vec2(1.,.86),q*vec2(1.,.86))*1.6);
  c=tone(c);c=max(c-.012,0.)/(1.-.012);c*=mix(.62,1.,smoothstep(.0,.16,dot(c,vec3(.3,.59,.11))));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.90);
  c=mix(c,c*vec3(.995,.99,1.025),(1.-smoothstep(.0,.45,l))*.8);c=mix(c,c*vec3(1.02,1.0,.975),smoothstep(.4,.9,l));
  c=pow(c,vec3(1./2.2));c=vec3(.012,.016,.018)+c*vec3(.968,.958,.945);
  vec3 h=hash3(ivec3(gl_FragCoord.xy,int(uT*24.+.5)));vec3 h2=hash3(ivec3(gl_FragCoord.xy*.5+900.,int(uT*24.+.5)));float gr=(h.x+h.y-1.)*.55+(h2.x+h2.y-1.)*.45;l=dot(c,vec3(.3,.59,.11));c+=gr*.020*(1.-.55*l);
  o=vec4(clamp(c*uFade,0.,1.),1);}
