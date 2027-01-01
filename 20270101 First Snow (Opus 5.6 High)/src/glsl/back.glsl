in vec2 uv; uniform mat4 uInv; uniform float uTime, uBlur;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec2 h2(float n){ return fract(sin(vec2(n*12.9898, n*78.233))*43758.5453); }
void main(){
  vec4 a = uInv*vec4(uv*2. - 1., 1., 1.); vec3 d = normalize(a.xyz/a.w - uEye); vec2 q = vec2(atan(d.x, -d.z), d.y); float y = q.y;
  vec3 c = mix(vec3(.060, .085, .150), vec3(.020, .034, .078), smoothstep(-.10, .36, y)); c += vec3(.16, .085, .045)*exp(-pow((y + .02)/.10, 2.))*.55; c = mix(c, vec3(.085, .105, .165), smoothstep(-.07, -.24, y));
  // street far out of focus: soft dark houses, then discs of light
  for (int i = 0; i < 9; i++) { vec2 r = h2(float(i) + 3.); float x = (float(i) - 4.)*.17 + r.x*.08, w = .05 + .05*r.y; c *= 1. - .38*smoothstep(w + .035, w - .035, abs(q.x - x))*smoothstep(.06 + .16*r.y, .0 + .10*r.y, y)*smoothstep(-.16, -.05, y); }
  for (int i = 0; i < 27; i++) { float lay = float(i/9); vec2 g = vec2(i%3, (i/3)%3) - 1., cell = floor(q/.062 + lay*.37) + g; float f = dot(cell, vec2(17., 131.)) + lay*57.; vec2 r = h2(mod(f, 97.) + 11.), s = h2(mod(f, 89.) + 71.); vec2 p = (cell + .2 + .6*r.yx - lay*.37)*.062; float on = step(h2(mod(f, 61.) + 5.).x, .62*smoothstep(.13, .0, p.y)*smoothstep(-.15, -.06, p.y)); if (on < .5) continue; float R = mix(.009, .025, s.y), D = length(q - p); float disc = smoothstep(R, R*.90, D)*(.72 + .28*smoothstep(R*.6, R, D));
    vec3 k = s.x < .58 ? vec3(1., .56, .24) : s.x < .78 ? vec3(1., .78, .52) : s.x < .9 ? vec3(.95, .20, .16) : vec3(.35, .60, 1.); c += k*disc*(.06 + .42*r.x*r.x)*(.9 + .1*sin(uTime*.7 + f)); }
  o0 = vec4(c, 1.); o1 = vec4(0.); o2 = vec4(0.);
}
