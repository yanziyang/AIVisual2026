// every picture is one point of the lens; a small blur the size of the gap between points hides the steps
in vec2 uv;out vec4 o;uniform sampler2D uLit;uniform vec2 uRes;uniform vec3 uCoc;
float coc(float d){return min(uCoc.x*abs(d-uCoc.y)/max(d,1.),uCoc.z);}
void main(){vec4 c=texture(uLit,uv);seed(gl_FragCoord.xy,uSeedF.w);float R=coc(c.a),a=rnd()*6.283;for(int i=0;i<4;i++){float t=a+float(i)*1.5708;R=max(R,min(coc(texture(uLit,uv+vec2(cos(t),sin(t))*uCoc.z*.6/uRes).a),uCoc.z)*step(texture(uLit,uv+vec2(cos(t),sin(t))*uCoc.z*.6/uRes).a,c.a));}
  if(R<.7){o=vec4(c.rgb,1.);return;}vec3 s=c.rgb;float w=1.;for(int i=0;i<10;i++){float f=sqrt((float(i)+.5)/10.)*R,t=a+float(i)*2.39996;vec4 q=texture(uLit,uv+vec2(cos(t),sin(t))*f/uRes);float k=(q.a>=c.a*.98?step(f,coc(c.a)+1.):step(f,coc(q.a)+1.));s+=q.rgb*k;w+=k;}o=vec4(s/w,1.);}
