// everything beyond the garden: trunks, bushes in and out of the sun, and the leaf roof with the sky behind it
in vec2 uv;out vec4 o;
void main(){float az=(uv.x-.5)*2.*PI,el=PI*.5-uv.y*PI;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));float y=d.y;vec3 c;
  vec3 w=d*6.;float a=fbm(w*1.4),b=fbm(w*4.+9.),e=fbm(w*11.+3.);
  vec3 bush=mix(vec3(.018,.034,.008),vec3(.13,.21,.035),smoothstep(.38,.68,a*.55+b*.45));bush+=vec3(.55,.75,.12)*smoothstep(.57,.72,b*.6+e*.4)*smoothstep(.45,.62,a);bush*=.6+.8*e;
  float tr=0.;for(int i=0;i<13;i++){float h=fract(sin(float(i)*91.7)*437.5),q=(float(i)+h*.8)/13.*2.*PI-PI,wd=.018+.045*fract(h*17.),x=abs(mod(az-q-.05*sin(y*4.+h*9.)+PI,2.*PI)-PI);tr=max(tr,smoothstep(wd,wd*.75,x)*step(.25,h));}bush=mix(bush,vec3(.055,.043,.03)*(.5+1.2*b),tr*smoothstep(-.12,.0,y));
  vec2 p=d.xz/(max(y,0.)+.42);vec3 q=vec3(p*7.,2.);float f=fbm(q*1.6)*.55+fbm(q*5.+4.)*.30+fbm(q*13.)*.15,gap=smoothstep(.505,.56,f+.05*y),lit=smoothstep(.40,.52,f);
  vec3 leaf=mix(vec3(.035,.06,.012),vec3(.30,.46,.07),lit*(.5+.8*fbm(q*9.)));vec3 sky=vec3(4.3,4.6,4.7)*(.85+.4*y);vec3 roof=mix(leaf,sky,gap);
  c=mix(bush,roof,smoothstep(.10,.42,y+.18*(a-.5)));float bk=smoothstep(.64,.70,fbm(w*2.6+40.))*smoothstep(-.02,.12,y)*smoothstep(.45,.2,y);c+=vec3(2.6,2.7,1.5)*bk;
  c=mix(c,vec3(.05,.055,.022)*(.5+b),smoothstep(-.02,-.25,y));o=vec4(c,1.);}
