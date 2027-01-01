// The sculpture. head(p) is a signed distance in centimetres; x = her left, y = up, z = forward, origin between the pupils.
// Large forms come from three tables (profile, half width, where the head is widest). Everything else is pushed, added or carved.
const vec3 EYE = vec3(3.04, 0., -.36);
const float EYER = 1.2;
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float bump(vec3 p, vec3 c, vec3 r){ vec3 q = (p - c) / r; return exp(-dot(q, q)); }
float ell(vec3 p, vec3 r){ float a = length(p / r), b = length(p / (r*r)); return a * (a - 1.) / max(b, 1e-4); }
float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d*t) - mix(ra, rb, t); }
//                         y = -12    -11    -10     -9     -8     -7     -6     -5     -4     -3     -2     -1      0      1      2      3      4      5      6      7      8      9     10
const float ZF[23] = float[23](-3.9,  -1.9,   .30,  1.02,  1.16,  1.32,  1.50,  1.56,  1.48,  1.36,  1.24,  1.14,  1.16,  1.42,  1.72,  1.86,  1.80,  1.55,  1.10,   .40,  -.65, -2.10, -4.20);
const float HW[23] = float[23](  .60,  1.00,  1.85,  2.78,  3.62,  4.38,  5.00,  5.48,  5.94,  6.22,  6.42,  6.50,  6.50,  6.54,  6.66,  6.82,  6.92,  6.95,  6.85,  6.62,  6.20,  5.50,  4.40);
const float ZC[23] = float[23](-3.8,  -2.4,  -1.5,  -2.2,  -3.6,  -4.9,  -5.8,  -6.2,  -6.2,  -6.0,  -5.9,  -6.0,  -6.3,  -6.6,  -7.0,  -7.3,  -7.5,  -7.6,  -7.7,  -7.8,  -7.9,  -8.0,  -8.1);
const float BK[23] = float[23](  .2,    .8,   1.6,   2.6,   3.6,   5.0,   7.5,   9.0,   9.3,   9.5,   9.6,   9.8,  10.0,  10.2,  10.3,  10.3,  10.2,  10.0,   9.6,   9.0,   8.2,   7.0,   5.4);
float cr(float a, float b, float c, float d, float t){ return b + .5*t*(c - a + t*(2.*a - 5.*b + 4.*c - d + t*(3.*(b - c) + d - a))); }
#define TAB(T) cr(T[max(i-1,0)], T[i], T[i+1], T[min(i+2,22)], f)
// eyelid edges, in front view around one eye: u = across (towards the temple), returns heights of the upper and the lower edge
const float UI = -1.48, UO = 1.52;
vec2 lids(float u){
  float s = clamp((u - UI) / (UO - UI), 0., 1.), ch = mix(-.27, .17, s);
  float a = pow(max(4.*s*(1. - s), 0.), .62) * (1. + .10*(.5 - s)), b = pow(max(4.*s*(1. - s), 0.), .78) * (1. + .30*(s - .5));
  return vec2(ch + .55*a, ch - .47*b);
}
// lips, in front view: x = one side. Returns upper edge, seam, lower edge
const float MW = 1.78;
vec3 lips(float x){
  float t = clamp(x / MW, 0., 1.), e = sqrt(max(1. - t*t, 0.));
  float seam = -6.06 + .045*cos(t*5.2)*(1. - t) + .13*t*t;
  float up = seam + ((.72*pow(max(1. - t, 0.), .74) + .10*(1. - t)*t)) * (1. - .16*exp(-x*x/.035)) ;
  float lo = seam - .80*pow(e, 1.45)*(1. - .10*t);
  return vec3(up, seam, lo);
}
// A short, young lower face, and nobody is a mirror image. The paint uses this too, so colour and form stay together.
vec3 warp(vec3 p){
  p.y = p.y < -1. ? -1. + (p.y + 1.)*1.125 : p.y;
  p.x += .05*exp(-pow((p.y + 3.4)/1.6, 2.)) - .05*exp(-pow((p.y + 9.)/2., 2.));
  p.y += .021*p.x*exp(-pow((p.y + 6.)/1.3, 2.));
  return p;
}
float head(vec3 p){
  p = warp(p);
  float ax = sqrt(p.x*p.x + .0004);
  vec3 q = vec3(ax, p.yz);
  float yy = clamp(p.y + 12., 0., 21.999); int i = int(yy); float f = yy - float(i);
  float zf = TAB(ZF), hw = max(TAB(HW), .05), zc = TAB(ZC), bk = TAB(BK);
  float dz = p.z - zc, D = dz > 0. ? max(zf - zc, .1) : bk;
  float n = mix(2.0, 2.32, smoothstep(-9., -3., p.y)) ;
  float rho = pow(pow(ax/hw, n) + pow(abs(dz)/D, n), 1./n);
  float L = length(vec2(ax, dz)), d = L*(1. - 1./max(rho, .02));
  if (rho < .02) d = -4.;
  d = max(d, abs(p.y + 1.) - 11.5 > 0. ? abs(p.y + 1.) - 11.5 : -9.);
  // neck
  d = smin(d, capsule(p, vec3(0., -8., -7.6), vec3(0., -20., -9.2), 4.3, 4.6), 2.4);
  // soft forms
  d -= .26*bump(q, vec3(4.5, -2.1, -.4), vec3(1.9, 1.5, 2.4));      // cheekbone
  d -= .42*bump(q, vec3(3.2, -3.7, .6), vec3(2.0, 1.9, 2.2));       // cheek
  d += .62*bump(q, vec3(2.75, .45, 1.0), vec3(1.75, .95, 1.9));     // eye socket
  d += .20*bump(q, vec3(1.5, .1, 1.1), vec3(.55, .9, 1.2));         // beside the nose bridge
  d -= .10*bump(q, vec3(2.9, 2.0, 1.0), vec3(1.9, .7, 1.4));        // brow
  d += .22*bump(q, vec3(6.4, 2.0, -2.2), vec3(1.2, 2.2, 2.4));      // temple
  d -= .30*bump(q, vec3(0., -5.7, 1.5), vec3(2.3, 1.7, 1.8));       // over the teeth
  d += .22*bump(q, vec3(0., -7.72, 1.5), vec3(1.5, .52, 1.2));      // under the lower lip
  d -= .26*bump(q, vec3(0., -9.05, 1.0), vec3(1.25, .85, 1.2));     // chin
  d += .10*bump(q, vec3(2.75, -6.2, 1.0), vec3(.55, .8, 1.2));      // beside the mouth corners
  // nose
  float br = capsule(q, vec3(0., .9, .72), vec3(0., -2.55, 2.06), .50, .44);
  d = smin(d, br, 1.15);
  float tip = ell(q - vec3(0., -2.86, 2.28), vec3(.62, .58, .68));
  float ala = ell(q - vec3(.75, -3.24, 1.60), vec3(.39, .41, .76));
  float nose = smin(tip, ala, .78);
  nose = smin(nose, capsule(q, vec3(0., -3.30, 2.45), vec3(0., -3.86, 1.72), .25, .31), .45);
  d = smin(d, nose, .36);
  vec3 h = q - vec3(.45, -3.76, 1.98); h.xz = mat2(.90, .43, -.43, .90)*h.xz; h.yz = mat2(.97, -.24, .24, .97)*h.yz;
  d = smax(d, -ell(h, vec3(.20, .30, .36)), .18);
  // groove between nose and lip
  d += .045*exp(-pow(ax/.24, 2.))*exp(-pow((p.y + 4.85)/.42, 2.))*smoothstep(0., 1., p.z);
  d -= .022*exp(-pow((ax - .42)/.20, 2.))*exp(-pow((p.y + 4.95)/.45, 2.))*smoothstep(0., 1., p.z);
  // lips
  if (ax < 3.2 && p.y < -4.2 && p.y > -8.2 && p.z > -1.) {
    vec3 l = lips(ax); float t = clamp(ax/MW, 0., 1.), arc = 1.91 - .20*ax*ax - .012*ax*ax*ax*ax, k = sqrt(max(1. - t*t, 0.));
    float ru = max((l.x - l.y)*.66, .03), rl = max((l.y - l.z)*.60, .03);
    vec2 a = vec2(p.y - (l.y + ru*.80), p.z - (arc - .36)), b = vec2(p.y - (l.y - rl*.86), p.z - (arc - .40));
    vec2 sa = vec2(ru, .22 + .38*k), sb = vec2(rl, .18 + .48*k);
    float over = max(ax - MW, 0.);
    float du = (length(a/sa) - 1.)*min(sa.x, sa.y), dl = (length(b/sb) - 1.)*min(sb.x, sb.y);
    du = length(vec2(max(du, 0.), over)) + min(du, 0.); dl = length(vec2(max(dl, 0.), over)) + min(dl, 0.);
    float lp = smin(du, dl, .07);
    d = smin(d, lp, .42);
    // the line between the lips, and its small dimple at each corner
    float sl = abs(p.y - l.y);
    d += .10*exp(-pow(sl/.065, 2.))*smoothstep(MW + .12, MW - .35, ax)*smoothstep(-.2, .6, p.z);
    d += .07*bump(q, vec3(MW + .02, -5.94, .95), vec3(.24, .22, .6));
  }
  // eyelids: a shell around the eyeball, opened along the two lid edges
  vec3 e = q - EYE; float r = length(e);
  if (r < 3.) {
    float sh = r - (EYER + .135);
    d = smin(d, max(sh, -e.z - .6), .62);
    vec2 c = lids(e.x); float fr = smoothstep(.0, .5, e.z);
    float in1 = smoothstep(UI + .1, UI + .9, e.x), out1 = smoothstep(UO + .45, UO - .2, e.x);
    float cy = c.x + mix(.10, .20, in1) - .02*e.x;                                   // crease of the upper lid
    d += .055*exp(-pow((e.y - cy)/.050, 2.))*in1*out1*fr;
    d -= .060*exp(-pow((e.y - cy - .17)/.15, 2.))*in1*out1*fr;
    d -= .060*exp(-pow((e.y - c.y + .24)/.13, 2.))*smoothstep(UI + .2, UI + .9, e.x)*smoothstep(UO + .1, UO - .5, e.x)*fr;   // soft roll under the eye
    d += .035*exp(-pow((e.y - c.y + .50)/.12, 2.))*smoothstep(UI, UI + .8, e.x)*smoothstep(UO + .1, UO - .6, e.x)*fr;
    float over = max(max(UI - e.x, e.x - UO), 0.);
    float op = max(e.y - c.x, c.y - e.y)*.9; op = over > 0. ? length(vec2(over, max(op, 0.))) : op;
    float cut = max(max(op, EYER - .03 - r), -e.z);
    d = smax(d, -cut, .07);
  }
  return d;
}
