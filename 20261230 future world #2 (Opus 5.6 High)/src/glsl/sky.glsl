in vec2 uv;out vec4 o;uniform sampler2D uNoise;uniform vec3 uSunD;uniform float uNight,uTime;
// evening sky, drawn once per frame into a round-the-world map. uNight 0: sun just above the horizon, 1: blue hour
float fb(vec2 p){return texture(uNoise,p).r*.5+texture(uNoise,p*2.1+.3).g*.27+texture(uNoise,p*4.3+.7).b*.15+texture(uNoise,p*9.1).a*.08;}
void main(){float a=(uv.x-.5)*2.*PI,t=uv.y*PI;vec3 d=vec3(sin(t)*cos(a),cos(t),sin(t)*sin(a));float h=max(d.y,0.),c=dot(d,uSunD),az=dot(normalize(d.xz),normalize(uSunD.xz))*.5+.5;
vec3 zen=mix(vec3(.040,.085,.165),vec3(.010,.020,.048),uNight),mid=mix(vec3(.15,.225,.32),vec3(.030,.058,.110),uNight),hor=mix(mix(vec3(.235,.235,.27),vec3(1.65,.60,.19),pow(az,5.)),mix(vec3(.050,.060,.095),vec3(.32,.115,.070),pow(az,4.)),uNight);
vec3 s=mix(zen,mid,exp(-h*3.2));s=mix(s,hor,exp(-h*8.5));s+=mix(vec3(1.5,.55,.16),vec3(.10,.030,.02),uNight)*pow(sat(c),24.)*exp(-h*5.);s+=vec3(3.2,1.4,.5)*pow(sat(c),350.)*(1.-uNight);
if(d.y>.005){vec2 p=d.xz/(d.y+.10);float w=fb(p*.030+vec2(.004*uTime*.2,0.)),w2=fb(p*.030+normalize(uSunD.xz)*.012);float cl=smoothstep(.50,.72,w)*smoothstep(.01,.10,d.y);float lit=sat((w-w2)*9.+.45);vec3 cc=mix(mix(vec3(.11,.12,.165),vec3(1.9,.66,.24),lit*pow(az,1.5)*exp(-h*1.8)),mix(vec3(.014,.020,.038),vec3(.20,.075,.062),lit*pow(az,2.)*exp(-h*2.5)),uNight);s=mix(s,cc,cl*.82);}
if(d.y<0.){s=mix(s,mix(vec3(.030,.034,.042),vec3(.008,.011,.018),uNight)*(1.+1.5*pow(az,3.)*(1.-uNight)),smoothstep(-.10,-.5,d.y));}
float disc=smoothstep(.99965,.99985,c);s+=disc*vec3(90.,42.,14.)*(1.-smoothstep(.15,.6,uNight))*step(0.,d.y);o=vec4(s,1.);}
