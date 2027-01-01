// Everything that moves with the head: blinking, smiling, brows, and the turn of the head, which fades out down the neck.
uniform vec4 uFace;      // blink, smile, brows up, breath
uniform vec4 uTurn;      // yaw, pitch, roll, time
const vec3 EYEc = vec3(3.04, 0., -.36);
vec2 lidLine(float u){ float s = clamp((u + 1.48)/3.0, 0., 1.), ch = mix(-.27, .17, s); float k = max(4.*s*(1. - s), 0.); return vec2(ch + .55*pow(k, .62)*(1. + .10*(.5 - s)), ch - .47*pow(k, .78)*(1. + .30*(s - .5))); }
vec3 expression(vec3 p){
  float sx = p.x < 0. ? -1. : 1.; vec3 q = vec3(abs(p.x), p.yz);
  vec3 e = q - EYEc; float r = length(e);
  if (r < 2.6 && e.z > -.5) {
    vec2 c = lidLine(e.x); float R = max(length(e.yz), .2), phi = atan(e.y, max(e.z, .02)), up = asin(clamp(c.x/R, -1., 1.)), lo = asin(clamp((c.y + .03)/R, -1., 1.));
    float near = smoothstep(2.3, 1.45, r)*smoothstep(-.1, .35, e.z);
    float w = (1. - smoothstep(up, up + .95, phi))*step(mix(up, lo, .5), phi)*near;
    float cl = uFace.x*(up - lo)*w - uFace.x*.06*(1. - step(mix(up, lo, .5), phi))*near*smoothstep(lo - .5, lo, phi);
    cl -= uFace.y*.09*(1. - step(mix(up, lo, .5), phi))*near*smoothstep(lo - .8, lo, phi);
    float a = cl; e.yz = mat2(cos(a), sin(a), -sin(a), cos(a))*e.yz; q = e + EYEc;
  }
  float sm = uFace.y;
  vec3 m = q - vec3(2.05, -5.15, .9); float g = exp(-dot(m/vec3(1.35, .95, 1.8), m/vec3(1.35, .95, 1.8)));
  q += sm*g*vec3(.26, .24, -.16);
  m = q - vec3(3.35, -2.95, .8); g = exp(-dot(m/vec3(1.5, 1.3, 2.), m/vec3(1.5, 1.3, 2.))); q += sm*g*vec3(.06, .17, .16);
  m = q - vec3(2.9, 2.2, 1.); g = exp(-dot(m/vec3(2.4, 1.1, 2.), m/vec3(2.4, 1.1, 2.))); q.y += uFace.z*g*.32;
  return vec3(q.x*sx, q.yz);
}
uniform mat3 uHead; mat3 turnM(){ return uHead; }
vec3 turnHead(vec3 p){ float w = smoothstep(-17., -8., p.y); vec3 o = vec3(0., -9., -7.); p = mix(p, turnM()*(p - o) + o, w); p.y += uFace.w*(1. - w)*.16; p.z += uFace.w*(1. - w)*.10; return p; }
