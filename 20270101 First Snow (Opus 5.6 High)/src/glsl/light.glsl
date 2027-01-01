// Light: a large warm window in front of her to the left, blue dusk sky above, snow below, two street lamps behind.
uniform vec3 uEye, uKeyDir, uKeyCol, uSky, uGround, uRimA, uRimB, uRimACol, uRimBCol;
uniform mat4 uShM; uniform highp sampler2DShadow uShadow; uniform sampler2D uShadowZ; uniform float uSeed, uSoft;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec3 ambient(vec3 n){ float u = n.y*.5 + .5; vec3 c = mix(uGround, uSky, smoothstep(.05, .95, u)); return c*(1. + .25*n.z); }
float shadow(vec3 P, vec3 N, float bias){
  vec4 q = uShM*vec4(P + N*bias, 1.); vec3 s = q.xyz*.5 + .5; if (any(greaterThan(abs(s - .5), vec3(.499)))) return 1.;
  float a = (hash(gl_FragCoord.xy + uSeed*17.13))*6.2832, d = 0., n = 0.; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 6; i++) { float f = float(i)*2.39996, r = sqrt((float(i) + .5)/6.)*.022; float z = textureLod(uShadowZ, s.xy + R*vec2(cos(f), sin(f))*r, 0.).r; if (z < s.z - .002) { d += z; n++; } }
  if (n < .5) return 1.; float pen = clamp((s.z - d/n)*.55*uSoft, .0012, .020), v = 0.;
  for (int i = 0; i < 12; i++) { float f = float(i)*2.39996, r = sqrt((float(i) + .5)/12.)*pen; v += textureLod(uShadow, vec3(s.xy + R*vec2(cos(f), sin(f))*r, s.z - .0006 - r*.25), 0.); }
  return v/12.; }
float ggx(vec3 n, vec3 v, vec3 l, float r, float f0){ vec3 h = normalize(l + v); float a = r*r, a2 = a*a, nh = max(dot(n, h), 0.), nv = max(dot(n, v), .03), nl = max(dot(n, l), 0.), vh = max(dot(v, h), 0.); float d = nh*nh*(a2 - 1.) + 1.; float k = a*.5; return a2/(3.1416*d*d)*(f0 + (1. - f0)*pow(max(1. - vh, 0.), 5.))/(4.*(nv*(1. - k) + k)*(nl*(1. - k) + k))*nl; }
// what a mirror would see
vec3 mirror(vec3 d, float blur){
  vec3 c = ambient(d)*.55; vec3 x = normalize(cross(vec3(0., 1., 0.), uKeyDir)), y = cross(uKeyDir, x); float z = dot(d, uKeyDir); vec2 q = vec2(dot(d, x), dot(d, y))/max(z, .05);
  vec2 w = smoothstep(vec2(.40, .52) + blur, vec2(.40, .52) - blur, abs(q)); float bars = mix(1., smoothstep(.012, .030, abs(q.x))*smoothstep(.012, .030, abs(q.y + .12)), smoothstep(.25, .02, blur));
  return c + uKeyCol*step(0., z)*w.x*w.y*bars*1.5; }
