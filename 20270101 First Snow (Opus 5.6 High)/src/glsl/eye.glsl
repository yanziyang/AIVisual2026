in vec3 vP, vL, vN, vRest; in float vSide;
uniform mat3 uGaze; uniform float uPupil;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vP); mat3 T = transpose(turnM()*uGaze); vec3 vl = T*V, p = vL;
  float rr = length(p.xy); vec3 n = N; const float IR = .625;
  // the eyelids shade the ball: distance to the lid edges, in front view
  vec3 e = vRest; vec2 c = lidLine(e.x*vSide); c.x = mix(c.x, c.y, uFace.x); float du = c.x - e.y, dl = e.y - c.y;
  float ao = mix(.12, 1., smoothstep(-.04, .50, du))*mix(.55, 1., smoothstep(-.04, .22, dl))*mix(.35, 1., smoothstep(-1.5, -.95, e.x*vSide))*mix(.45, 1., smoothstep(1.48, 1.0, e.x*vSide));
  float sh = shadow(vP, N, .30)*smoothstep(-.02, .24, du);
  // white of the eye
  vec3 w = vec3(.62, .585, .57); float side = smoothstep(.55, 1.25, rr); w = mix(w, vec3(.72, .52, .48), side*.55);
  float a = atan(p.y, p.x), vein = 0.; for (int i = 0; i < 2; i++) { float s = 7. + float(i)*9.; vein += smoothstep(.05, .0, abs(vn2(vec2(a*s, rr*2.5 + float(i)*7.)) - .5 + .25*(vn2(vec2(a*s*3., rr*9.)) - .5)))*(.6 - .25*float(i)); }
  w = mix(w, vec3(.60, .24, .20), vein*side*.40);
  vec3 E = uKeyCol*max(dot(N, uKeyDir)*.8 + .2, 0.)*sh + ambient(N)*ao; vec3 col = w*E*.92;
  // iris, seen through the cornea
  if (p.z > 0. && rr < .80) {
    vec3 q = p, d = refract(-vl, normalize(vec3(p.xy*1.25, sqrt(max(1.2*1.2 - rr*rr, .01)))), 1./1.34); float t = (.93 - q.z)/min(d.z, -.1); q += d*max(t, 0.); float ir = length(q.xy), x = ir/IR, ia = atan(q.y, q.x);
    float f1 = vn2(vec2(ia*26., x*2.2)), f2 = vn2(vec2(ia*61. + 9., x*4.)), coll = smoothstep(.52, .40, x + .05*vn2(vec2(ia*9., 1.)));
    vec3 ic = mix(vec3(.060, .026, .013), vec3(.235, .110, .045), .25 + .75*f1*f2*1.6); ic = mix(ic, vec3(.27, .135, .055), coll*.45*(.4 + f2)); ic *= mix(1., .22, smoothstep(.74, 1., x));
    vec3 kl = T*uKeyDir; float caust = .55 + 1.5*smoothstep(-.1, .9, dot(normalize(q.xy + 1e-4), -normalize(kl.xy + 1e-4)))*smoothstep(.2, .8, x);
    ic *= (uKeyCol*sh*caust*.95 + ambient(N)*ao*1.1); ic *= smoothstep(uPupil - .02, uPupil + .035, ir);
    ic *= vec3(.235, .225, .25); col = mix(col, ic, smoothstep(1.07, .93, x));
  }
  // wet surface: the window, the snow, and a thin line of tears along the lower lid
  vec3 rf = reflect(-V, N); float fr = .024 + .976*pow(1. - clamp(dot(N, V), 0., 1.), 5.); float cut = smoothstep(.02, .16, du)*ao;
  vec3 mr = mirror(rf, .035); mr += max(mr - 1.1, 0.)*7.; col += mr*fr*cut*1.9 + vec3(smoothstep(.055, .01, dl)*.16)*(uKeyCol*sh + ambient(N))*(.4 + .6*smoothstep(.2, .9, dot(N, uKeyDir)));
  o0 = vec4(col, 1.); o1 = vec4(0.); o2 = vec4(0.);
}
