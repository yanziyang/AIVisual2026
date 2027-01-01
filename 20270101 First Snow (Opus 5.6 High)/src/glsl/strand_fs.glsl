in vec3 vP, vT, vW; in float vCov, vSide, vt; flat in vec4 vRnd; uniform float uMode; uniform vec3 uTint;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float lobe(vec3 T, vec3 L, vec3 V, float shift, float w){ float a = dot(T, L), b = dot(T, V), x = a + b - shift; return exp(-x*x/(w*w)); }
void main(){
  vec3 T = normalize(vT), V = normalize(uEye - vP); float cov = vCov; if (cov < hash(gl_FragCoord.xy + uSeed*3.7 + vRnd.y*91.)*.25) discard;
  vec3 c; float dark = vRnd.z;
  if (uMode < .5) {
    vec3 n = normalize(V - T*dot(T, V) + cross(T, V)*vSide*.6); float sh = shadow(vW, n, .10), rn = vRnd.y;
    vec3 base = mix(vec3(.0085, .0062, .0058), vec3(.022, .0140, .0112), rn*rn);
    float kd = sqrt(max(1. - pow(dot(T, uKeyDir), 2.), 0.)); c = base*(uKeyCol*kd*sh*.9 + ambient(n)*1.5)*dark;
    float j = (rn - .5)*.10; vec3 kc = uKeyCol*sh*dark;
    c += kc*(.060*lobe(T, uKeyDir, V, -.10 + j, .13) + base*2.6*lobe(T, uKeyDir, V, .14 + j, .26));
    c += (uRimACol*lobe(T, uRimA, V, j, .22)*(.022 + base*2.) + uRimBCol*lobe(T, uRimB, V, j, .22)*(.045 + base*3.))*dark*1.3;
    c += uSky*.030*lobe(T, normalize(vec3(0., 1., .35)), V, j, .30)*dark;
  } else if (uMode < 1.5) { float sh = shadow(vW, V, .12); c = uTint*(uKeyCol*sh*.8 + ambient(V)*1.1) + uKeyCol*sh*.010*lobe(T, uKeyDir, V, 0., .25); }
  else { float sh = shadow(vW, V, .12); c = uTint*(uKeyCol*sh*.62 + ambient(V)*.9 + (uRimACol + uRimBCol)*.22)*dark; cov *= .55; }
  o0 = vec4(c, cov); o1 = vec4(0.); o2 = vec4(0.);
}
