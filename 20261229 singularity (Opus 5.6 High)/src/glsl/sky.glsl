// The Milky Way behind everything: light, dust lanes and coloured gas. Stars are added later, one by one.
out vec4 o;
float f3(vec3 p){ return texture(tN,p).r*.6+texture(tN,p*2.3+.3).r*.28+texture(tN,p*5.1+.7).r*.12; }
void main(){ vec2 u=gl_FragCoord.xy/vec2(4096.,2048.); float a=(u.x-.5)*TAU,b=(u.y-.5)*PI; vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
  vec3 n=normalize(vec3(.42,.80,-.43)),c=normalize(cross(n,vec3(.3,.1,1.))); vec3 w=vec3(f3(d*.35),f3(d*.35+.4),f3(d*.35+.8))-.5; vec3 q=normalize(d+w*.35); float h=dot(q,n),l=dot(q,c);
  float core=exp(-sq(h/.16))*(.35+.65*smoothstep(-.6,1.,l)),bul=exp(-(sq(h/.22)+sq(acos(clamp(l,-1.,1.))/.55)));
  float cl=f3(d*.8+w*.2),fi=texture(tN,d*1.3+w*.3).b,ds=smoothstep(.42,.70,f3(d*1.05+w*.6+.2)+.22*exp(-sq(h/.05))-.06*fi);
  vec3 col=vec3(.62,.70,1.)*core*smoothstep(.30,.75,cl)*.55+vec3(1.,.80,.56)*bul*.9; col*=mix(1.,.06,ds*smoothstep(.35,.0,abs(h)));
  float g1=smoothstep(.55,.82,f3(d*.6+.55)),g2=smoothstep(.56,.8,f3(d*.7+.13)); col+=vec3(.9,.16,.22)*g1*fi*.10*(core+.12)+vec3(.08,.30,.52)*g2*fi*.13*(core+.2);
  col+=vec3(.010,.013,.022)*cl; float gr=pow(texture(tN,d*9.).a,3.)*texture(tN,d*17.).a; col*=.7+1.5*gr; o=vec4(col*.34,1); }
