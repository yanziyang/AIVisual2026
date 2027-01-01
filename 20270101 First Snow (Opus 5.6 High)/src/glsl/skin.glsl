in vec3 vP, vR, vN, vRN; in float vA;
uniform sampler2D uPores;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float g3(vec3 p, vec3 c, vec3 r){ vec3 q = (p - c)/r; return exp(-dot(q, q)); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 k = vec2(0., 1.); float z = i.z*37.3, w = z + 37.3; return mix(mix(mix(hash(i.xy + z), hash(i.xy + k.yx + z), f.x), mix(hash(i.xy + k.xy + z), hash(i.xy + k.yy + z), f.x), f.y), mix(mix(hash(i.xy + w), hash(i.xy + k.yx + w), f.x), mix(hash(i.xy + k.xy + w), hash(i.xy + k.yy + w), f.x), f.y), f.z); }
void main(){
  vec3 N = normalize(vN), RN = normalize(vRN), V = normalize(uEye - vP), R = vR, W = warp(vR), q = vec3(abs(W.x), W.yz), e = q - EYE; float ax = q.x, r = length(e);
  // where things are
  vec3 L = lips(ax); float front = smoothstep(-.5, .5, W.z), mouth = smoothstep(.07, -.09, max(W.y - L.x, L.z - W.y))*smoothstep(MW + .05, MW - .18, ax)*front;
  vec2 c = lids(e.x); float op = max(e.y - c.x, c.y - e.y), isEye = smoothstep(2.1, 1.7, r)*smoothstep(-.2, .2, e.z), span = smoothstep(UI - .05, UI + .2, e.x)*smoothstep(UO + .05, UO - .15, e.x);
  float rim = isEye*span*smoothstep(.10, .0, op), inner = isEye*smoothstep(EYER + .05, EYER - .01, r)*step(op, .05);
  float eyelid = isEye*smoothstep(.75, .25, op);
  float nostril = g3(q, vec3(.44, -3.62, 1.9), vec3(.24, .28, .42));
  // colour
  vec3 A = vec3(.755, .510, .390);
  float m1 = vn(R*1.3 + 4.), m2 = vn(R*4.7), m3 = vn(R*17.);
  A *= 1. + (m1 - .5)*vec3(.06, .13, .13) + (m2 - .5)*vec3(.04, .11, .11) + (m3 - .5)*vec3(.04, .08, .08);
  float blush = .62*g3(q, vec3(3.9, -2.7, .3), vec3(1.7, 1.25, 2.4)) + .55*g3(q, vec3(0., -2.9, 2.9), vec3(.75, .6, .9)) + .28*g3(q, vec3(0., -9., 1.3), vec3(1.2, .8, 1.5)) + .30*g3(q, vec3(.95, -3.4, 1.9), vec3(.5, .5, .9));
  A = mix(A, A*vec3(1.02, .72, .74), blush);
  A = mix(A, A*vec3(.93, .80, .80), eyelid*.55 + .30*isEye*g3(e, vec3(.9, .55, .9), vec3(1., .45, .8)));                    // eyelids, a little warm shadow
  A = mix(A, A*vec3(.94, .86, .92), .45*g3(q, vec3(2.2, -1.05, .9), vec3(1.1, .45, 1.)));                                    // under the eyes
  A = mix(A, A*vec3(.94, .80, .78), .5*g3(q, vec3(MW + .1, -5.95, .9), vec3(.35, .3, .7)));
  A *= 1. - .32*exp(-pow(length(R - vec3(3.55, -1.95, .98))/.055, 2.));                                                      // one small mole
  float lipT = clamp((W.y - L.z)/max(L.x - L.z, .05), 0., 1.), seam = exp(-pow((W.y - L.y)/.09, 2.));
  vec3 lipC = mix(vec3(.66, .250, .225), vec3(.50, .085, .095), clamp(seam + .55*exp(-pow((W.y - L.y)/.28, 2.))*smoothstep(MW, .3, ax), 0., 1.)); lipC *= 1. + (vn(vec3(R.x*9., R.y*2., 0.)) - .5)*.16;
  A = mix(A, lipC, mouth*.86);
  A = mix(A, vec3(.62, .27, .23), rim*.55*step(e.y, c.y + .3)); A = mix(A, vec3(.40, .42, .42), inner);
  A = mix(A, vec3(.10, .045, .035), isEye*span*smoothstep(.085, .02, abs(e.y - c.x - .02))*smoothstep(-.9, .6, e.x)*.80);      // the lash line
  A *= 1. - .80*nostril*smoothstep(.2, -.4, RN.y + .2);
  // pores and fine lines: the same small tile laid from three sides
  vec3 tw = pow(abs(RN), vec3(4.)); tw /= tw.x + tw.y + tw.z; float K = 1./2.3;
  vec4 tx = texture(uPores, R.zy*K), ty = texture(uPores, R.xz*K), tz = texture(uPores, R.xy*K);
  vec3 dh = tw.x*vec3(0., tx.g, tx.r) + tw.y*vec3(ty.r, 0., ty.g) + tw.z*vec3(tz.r, tz.g, 0.); float ph = tw.x*tx.b + tw.y*ty.b + tw.z*tz.b;
  float pore = (.30 + .9*g3(q, vec3(1.4, -2.9, 1.8), vec3(1.7, 1.6, 1.8)) + .35*g3(q, vec3(0., 3., 1.8), vec3(3., 1.6, 2.)))*(1. - mouth)*(1. - .7*eyelid)*(1. - inner);
  A *= 1. - vec3(.16, .24, .26)*pore*ph;
  float lw = mouth*(1. - .5*seam); vec2 lr = vec2(vn(vec3(R.x*11. + 50., W.y*1.6, 3.)) - vn(vec3(R.x*11. + 50.6, W.y*1.6, 3.)), 0.);
  dh += vec3(lr.x*1.1, 0., 0.)*lw;
  vec3 bend = dh*(1.15*pore*(1. - mouth) + mouth*.8); bend -= RN*dot(bend, RN); vec3 n = normalize(N - bend);
  // light reaching the skin
  float ao = vA*(1. - .75*nostril), sh = shadow(vP, N, .06), nl = dot(n, uKeyDir), ng = dot(N, uKeyDir);
  vec3 aoc = pow(vec3(max(ao, .02)), vec3(.80, 1.05, 1.15));
  vec3 E = uKeyCol*max(mix(nl, ng, .4), 0.)*sh + ambient(N)*aoc;
  float ro = mix(.10, .8, smoothstep(4.5, 6.5, abs(R.x)))*ao*ao; E += (uRimACol*max(dot(N, uRimA), 0.) + uRimBCol*max(dot(N, uRimB), 0.))*ro;
  E += uKeyCol*vec3(.07, .022, .012)*smoothstep(-.35, .05, ng)*smoothstep(.45, .0, ng)*sh;
  // shine: a broad lobe and a tight one
  float oil = .55 + .55*g3(q, vec3(0., -1.6, 2.4), vec3(.8, 2.2, 1.4)) + .35*g3(q, vec3(0., 3.2, 1.8), vec3(2.6, 1.3, 1.5)) + .45*g3(q, vec3(4., -1.5, .4), vec3(1.4, .8, 1.6)) + .25*g3(q, vec3(0., -9., 1.3), vec3(1., .7, 1.)), wet = max(mouth*.42, max(inner, rim*.8*step(e.y, c.y + .25)));
  float r1 = mix(.50, .30, wet), r2 = mix(.33, .15, wet), f0 = .028; oil = mix(oil, 1.7, wet)*(1. - .7*nostril);
  vec3 S = uKeyCol*sh*(.66*ggx(n, V, uKeyDir, r1, f0) + .34*ggx(n, V, uKeyDir, r2, f0))*3.1416*.95;
  S += (uRimACol*ggx(n, V, uRimA, .42, f0) + uRimBCol*ggx(n, V, uRimB, .42, f0))*3.*ro;
  float fr = f0 + (1. - f0)*pow(1. - clamp(dot(n, V), 0., 1.), 5.)*.55; S += mirror(reflect(-V, n), mix(.5, .16, wet))*fr*ao*ao*mix(.55, 1., sh);
  S *= oil*(1. - .75*g3(q, vec3(MW + .04, -5.95, .9), vec3(.22, .20, .8)));
  S += (ambient(N)*.5 + uKeyCol*.10*sh*max(ng + .3, 0.) + uRimACol*.05 + uRimBCol*.05)*pow(1. - clamp(dot(N, V), 0., 1.), 3.5)*.16*ao*(1. - mouth);          // the soft edge that fine down gives
  o0 = vec4(S, 1.); o1 = vec4(E, 1.); o2 = vec4(A, 1.);
}
