in vec3 vP, vN, vT, vQ; uniform vec3 uTint; uniform float uShell;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  vec3 N = normalize(vN), T = normalize(vT), V = normalize(uEye - vP); float ply = fract(vQ.x*3.2 + vQ.y*2.), tw = sin(ply*6.2832), fib = hash(floor(vec2(vQ.x*26. + vQ.y*14., vQ.y*34. - vQ.x*9.)));
  N = normalize(N + T*tw*.35 + (fib - .5)*.35*cross(N, T)); float ao = smoothstep(-.15, .95, vQ.z)*mix(.55, 1., smoothstep(-1., -.2, tw)); ao = mix(ao, .10, uShell);
  float sh = shadow(vP, normalize(vN), .14), nl = dot(N, uKeyDir); vec3 c = uTint*(.86 + .28*fib);
  vec3 L = uKeyCol*smoothstep(-.35, 1., nl)*sh*(.35 + .65*ao) + ambient(N)*ao + uRimACol*max(dot(N, uRimA) + .2, 0.)*.75*ao + uRimBCol*max(dot(N, uRimB) + .2, 0.)*.75*ao;
  vec3 col = c*L; col = mix(col, col*col/max(max(col.r, col.g), .001), .0) + c*(ambient(N)*.5 + uKeyCol*sh*.12 + uRimACol*.1 + uRimBCol*.1)*pow(1. - clamp(dot(N, V), 0., 1.), 3.)*.7*ao;
  o0 = vec4(col, 1.); o1 = vec4(0.); o2 = vec4(0.);
}
