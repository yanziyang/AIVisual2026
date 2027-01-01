// Light spreads under the skin: blurred sideways, then up and down, red furthest.
in vec2 uv; uniform sampler2D uA, uB, uC; uniform vec2 uDir; uniform int uStep; uniform float uSeed2, uVig, uExpo; out vec4 o;
vec3 film(vec3 x){ x *= uExpo; return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
void main(){
  if (uStep == 0) { vec4 c0 = texture(uA, uv); if (c0.a < .01) { o = vec4(0.); return; } vec3 s = vec3(0.), w = vec3(0.); float al = 0.;
    for (int i = -10; i <= 10; i++) { float x = float(i)/10.; x = x*abs(x)*.62 + x*.06; vec4 c = texture(uA, uv + uDir*x); float dx = .06 + abs(float(i))/10.*.124;
      vec3 g = (.55*exp(-x*x/vec3(.0072, .0018, .0009)) + .45*exp(-x*x/vec3(.075, .012, .0035))*vec3(.50, .36, .30))*dx; s += c.rgb*g; w += g*c.a; } o = vec4(s/max(w, 1e-4)*c0.a, c0.a); }
  else if (uStep == 1) { vec4 i = texture(uB, uv); o = vec4(texture(uA, uv).rgb + i.rgb/max(i.a, .02)*texture(uC, uv).rgb, 1.); }
  else if (uStep == 2) { vec3 s = vec3(0.); for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec3 c = min(texture(uA, uv + vec2(i, j)*uDir).rgb, 6.); s += c*exp(-float(i*i + j*j)*.35); } o = vec4(s/8.43, 1.); }
  else if (uStep == 4) { o = vec4(texture(uA, uv).rgb, uDir.x); }
  else { vec3 c = texture(uA, uv).rgb; c += texture(uB, uv).rgb*.05 + texture(uC, uv).rgb*.045; vec2 q = uv - .5; c *= 1. - uVig*dot(q, q); c = film(c); c = pow(c, vec3(1./2.2)); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.05); c += (h1(gl_FragCoord.xy + uSeed2*61.) - .5)*.018; o = vec4(c, 1.); }
}
