// The shape of the land. 02-land in JavaScript uses the same numbers.
float landH(vec2 p){float r2=dot(p,p),r=sqrt(r2);float h=-13.*(1.-exp(-r2/9800.));float f=smoothstep(90.,520.,r);h+=f*(26.+24.*sin(p.x*.0061+1.3)*cos(p.y*.0053+.4)+13.*sin(p.x*.013+p.y*.009+2.)+7.*sin(p.x*.021-p.y*.017));h+=smoothstep(600.,1500.,r)*(70.+60.*sin(p.x*.0021+.6)*sin(p.y*.0019+2.2));
 return h+smoothstep(.8,6.,r)*(.10*sin(p.x*.41+.7)*sin(p.y*.37+1.9)+.05*sin(p.x*.93+p.y*.71)+.35*sin(p.x*.083+1.)*sin(p.y*.071));}
vec3 landN(vec2 p,float e){return normalize(vec3(landH(p-vec2(e,0))-landH(p+vec2(e,0)),2.*e,landH(p-vec2(0,e))-landH(p+vec2(0,e))));}
